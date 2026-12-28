-- Phase 32.1: Subscription Lifecycle Hardening & Commercial Acceptance
-- Fixes premature cancellation access loss, adds configurable grace period & payment recovery,
-- adds webhook idempotency/ordering guard, and adds explicit family child-limit verification.
-- Zero live Stripe credentials; zero real payment processing; protected files untouched.

-- 1. Server-side configurable billing settings (RLS enabled, no direct client access)
create table if not exists myrank_private.billing_config (
  id integer primary key default 1 check (id = 1),
  grace_period_days integer not null default 7 check (grace_period_days between 1 and 30),
  max_payment_retries integer not null default 3 check (max_payment_retries between 1 and 10),
  webhook_replay_window_seconds integer not null default 300 check (webhook_replay_window_seconds between 60 and 3600),
  updated_at timestamptz not null default now()
);

insert into myrank_private.billing_config (id, grace_period_days, max_payment_retries, webhook_replay_window_seconds)
values (1, 7, 3, 300)
on conflict (id) do nothing;

alter table myrank_private.billing_config enable row level security;
revoke all on myrank_private.billing_config from public, anon, authenticated;

-- 2. Grace period, retry counter, and monotonic provider event timestamp on mr_subscriptions
alter table public.mr_subscriptions
  add column if not exists grace_period_end timestamptz,
  add column if not exists payment_retry_count integer not null default 0 check (payment_retry_count >= 0),
  add column if not exists last_provider_event_at timestamptz;

-- 3. Idempotent webhook event deduplication table (RLS enabled, server-only)
create table if not exists myrank_private.provider_webhook_events (
  provider_event_ref text primary key,
  provider text not null default 'synthetic',
  event_type text not null,
  parent_id uuid references public.mr_profiles(id) on delete set null,
  event_created_at timestamptz not null,
  received_at timestamptz not null default now()
);

alter table myrank_private.provider_webhook_events enable row level security;
revoke all on myrank_private.provider_webhook_events from public, anon, authenticated;

-- 4. Hardened Entitlement Service:
--    - Retains paid access when cancellation is requested until current_period_end passes.
--    - Retains paid access during grace_period while grace_period_end >= now().
--    - Automatically restricts premium features once trial_end, current_period_end, or grace_period_end passes.
--    - Records every decision in myrank_private.entitlement_decisions.
create or replace function public.check_learner_entitlement(
  p_feature text,
  p_learner_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_owner uuid;
  v_sub public.mr_subscriptions;
  v_plan public.mr_subscription_plans;
  v_status text := 'trialing';
  v_effective_plan_id text := 'starter';
  v_allowed boolean := false;
  v_reason text := 'ok';
  v_child_count integer := 0;
begin
  select parent_id into v_owner
  from public.mr_parent_learner_links
  where learner_id = v_learner and status = 'active'
  order by case when relationship = 'owner' then 0 else 1 end
  limit 1;

  if v_owner is null then
    return jsonb_build_object('allowed', false, 'reason', 'No active family account found.', 'plan_id', null);
  end if;

  select * into v_sub from public.mr_subscriptions where parent_id = v_owner;
  if not found then
    select * into strict v_plan from public.mr_subscription_plans where id = 'starter';
    v_status := 'trialing';
    v_effective_plan_id := 'starter';
  else
    v_status := v_sub.status;
    v_effective_plan_id := v_sub.plan_id;

    -- Auto-expire trial when trial_end has passed
    if v_status = 'trialing' and v_sub.trial_end is not null and v_sub.trial_end < now() then
      v_status := 'expired';
      v_effective_plan_id := 'starter';
      v_reason := 'Trial period has expired; premium features are restricted.';
    -- Auto-expire grace period when grace_period_end has passed (prevents indefinite access)
    elsif v_status = 'grace_period' and v_sub.grace_period_end is not null and v_sub.grace_period_end < now() then
      v_status := 'expired';
      v_effective_plan_id := 'starter';
      v_reason := 'Grace period has expired without payment recovery.';
    -- Retain paid access when cancelled UNTIL current_period_end passes
    elsif v_status = 'cancelled' and v_sub.current_period_end is not null and v_sub.current_period_end > now() then
      v_reason := 'Cancellation scheduled at end of paid period; access retained until paid-through date.';
    -- Restrict once cancelled past paid-through date, expired, past_due, suspended, or refunded
    elsif v_status in ('expired','past_due','suspended','refunded','cancelled') then
      v_effective_plan_id := 'starter';
      v_reason := format('Subscription status "%s" restricts premium features.', v_status);
    -- Also catch active paid subscriptions whose period_end has lapsed with no renewal event
    elsif v_status = 'active' and v_sub.plan_id <> 'starter' and v_sub.current_period_end is not null and v_sub.current_period_end < now() then
      v_status := 'expired';
      v_effective_plan_id := 'starter';
      v_reason := 'Paid period ended without renewal confirmation.';
    end if;

    select * into strict v_plan from public.mr_subscription_plans where id = v_effective_plan_id;
  end if;

  select count(*)::int into v_child_count
  from public.mr_parent_learner_links
  where parent_id = v_owner and status = 'active';

  if p_feature = 'family_child_limit' then
    v_allowed := v_child_count <= v_plan.max_learners;
    v_reason := case when v_allowed then 'Within plan learner limit.' else format('Plan allows at most %s learner(s).', v_plan.max_learners) end;
  else
    v_allowed := coalesce((v_plan.entitlements->>p_feature)::boolean, false);
    if not v_allowed and v_reason = 'ok' then
      v_reason := format('Feature "%s" is not included in the %s plan.', p_feature, v_plan.display_name);
    end if;
  end if;

  insert into myrank_private.entitlement_decisions (
    parent_id, learner_id, feature, plan_id, subscription_status, allowed, reason
  ) values (
    v_owner, v_learner, left(coalesce(p_feature, ''), 80), v_plan.id, v_status, v_allowed, left(v_reason, 240)
  );

  return jsonb_build_object(
    'allowed', v_allowed,
    'feature', p_feature,
    'plan_id', v_plan.id,
    'subscription_status', v_status,
    'cancel_at_period_end', coalesce(v_sub.cancel_at_period_end, false),
    'current_period_end', v_sub.current_period_end,
    'grace_period_end', v_sub.grace_period_end,
    'max_learners', v_plan.max_learners,
    'linked_learners', v_child_count,
    'reason', v_reason
  );
end $$;

-- 5. Hardened manage_my_subscription with proper end-of-period cancellation,
--    immediate authorised cancellation, grace period with configurable days, and payment recovery.
create or replace function public.manage_my_subscription(
  p_action text,
  p_plan_id text default null,
  p_billing_interval text default 'monthly'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_sub public.mr_subscriptions;
  v_plan public.mr_subscription_plans;
  v_cfg myrank_private.billing_config;
  v_event_type text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('parent','admin') then
    raise exception 'Only parents or administrators may manage subscriptions' using errcode = '42501';
  end if;

  select * into strict v_cfg from myrank_private.billing_config where id = 1;

  insert into public.mr_subscriptions (parent_id, plan_id, status, provider, billing_interval, trial_end)
  values (v_uid, 'starter', 'trialing', 'none', 'none', now() + interval '7 days')
  on conflict (parent_id) do nothing;

  select * into strict v_sub from public.mr_subscriptions where parent_id = v_uid for update;

  if p_action = 'start_trial' then
    update public.mr_subscriptions
    set plan_id = 'starter',
        status = 'trialing',
        billing_interval = 'none',
        trial_end = coalesce(trial_end, now() + interval '7 days'),
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    v_event_type := 'trial_started';
  elsif p_action = 'cancel' then
    -- End-of-period cancellation: retain access through paid period if current_period_end > now()
    update public.mr_subscriptions
    set cancel_at_period_end = true,
        cancelled_at = now(),
        status = case
          when current_period_end is not null and current_period_end > now() then status
          else 'cancelled'
        end,
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    v_event_type := 'cancelled';
  elsif p_action in ('cancel_immediate','upgrade','downgrade','change_plan','simulate_payment_failure','grace_period','payment_recovered','suspend','refund','expire') then
    perform myrank_private.require_role(array['admin']);
    if p_action = 'cancel_immediate' then
      update public.mr_subscriptions
      set cancel_at_period_end = false,
          cancelled_at = now(),
          current_period_end = now(),
          status = 'cancelled',
          plan_id = 'starter',
          updated_at = now()
      where id = v_sub.id
      returning * into v_sub;
      insert into myrank_private.ai_accounts (parent_id, plan, period)
      values (v_uid, 'starter', date_trunc('month', now() at time zone 'Europe/London')::date)
      on conflict (parent_id) do update set plan = 'starter';
      v_event_type := 'cancelled';
    elsif p_action in ('upgrade','downgrade','change_plan') then
      if p_plan_id not in ('starter','premium','family') then
        raise exception 'Invalid subscription plan: %', p_plan_id using errcode = '22023';
      end if;
      if p_billing_interval not in ('none','monthly','annual') then
        raise exception 'Invalid billing interval: %', p_billing_interval using errcode = '22023';
      end if;
      select * into strict v_plan from public.mr_subscription_plans where id = p_plan_id;
      update public.mr_subscriptions
      set plan_id = p_plan_id,
          status = case when p_plan_id = 'starter' then 'trialing' else 'active' end,
          billing_interval = case when p_plan_id = 'starter' then 'none' else p_billing_interval end,
          provider = case when p_plan_id = 'starter' then 'none' else 'synthetic' end,
          cancel_at_period_end = false,
          cancelled_at = null,
          grace_period_end = null,
          payment_retry_count = 0,
          current_period_start = now(),
          current_period_end = case
            when p_plan_id = 'starter' then null
            when p_billing_interval = 'annual' then now() + interval '365 days'
            else now() + interval '30 days'
          end,
          updated_at = now()
      where id = v_sub.id
      returning * into v_sub;
      insert into myrank_private.ai_accounts (parent_id, plan, period)
      values (v_uid, v_plan.ai_plan_ref, date_trunc('month', now() at time zone 'Europe/London')::date)
      on conflict (parent_id) do update set plan = excluded.plan;
      v_event_type := 'plan_changed';
    elsif p_action = 'simulate_payment_failure' then
      update public.mr_subscriptions
      set status = 'past_due',
          payment_retry_count = payment_retry_count + 1,
          updated_at = now()
      where id = v_sub.id
      returning * into v_sub;
      v_event_type := 'payment_failed';
    elsif p_action = 'grace_period' then
      update public.mr_subscriptions
      set status = 'grace_period',
          grace_period_end = now() + (v_cfg.grace_period_days || ' days')::interval,
          updated_at = now()
      where id = v_sub.id
      returning * into v_sub;
      v_event_type := 'payment_failed';
    elsif p_action = 'payment_recovered' then
      update public.mr_subscriptions
      set status = 'active',
          grace_period_end = null,
          payment_retry_count = 0,
          updated_at = now()
      where id = v_sub.id
      returning * into v_sub;
      v_event_type := 'payment_succeeded';
    elsif p_action = 'suspend' then
      update public.mr_subscriptions set status = 'suspended', updated_at = now() where id = v_sub.id returning * into v_sub;
      v_event_type := 'cancelled';
    elsif p_action = 'refund' then
      update public.mr_subscriptions set status = 'refunded', plan_id = 'starter', current_period_end = now(), updated_at = now() where id = v_sub.id returning * into v_sub;
      insert into myrank_private.ai_accounts (parent_id, plan, period)
      values (v_uid, 'starter', date_trunc('month', now() at time zone 'Europe/London')::date)
      on conflict (parent_id) do update set plan = 'starter';
      v_event_type := 'refunded';
    elsif p_action = 'expire' then
      update public.mr_subscriptions set status = 'expired', plan_id = 'starter', grace_period_end = null, updated_at = now() where id = v_sub.id returning * into v_sub;
      insert into myrank_private.ai_accounts (parent_id, plan, period)
      values (v_uid, 'starter', date_trunc('month', now() at time zone 'Europe/London')::date)
      on conflict (parent_id) do update set plan = 'starter';
      v_event_type := 'expired';
    end if;
  else
    raise exception 'Unsupported subscription action: %', p_action using errcode = '22023';
  end if;

  insert into public.mr_billing_events (
    subscription_id, parent_id, event_type, amount_gbp, is_synthetic, metadata
  ) values (
    v_sub.id, v_uid, v_event_type, 0.00, true, jsonb_build_object('action', p_action, 'plan_id', v_sub.plan_id, 'interval', v_sub.billing_interval)
  );

  return jsonb_build_object('subscription', to_jsonb(v_sub), 'live_payments_enabled', false);
end $$;

-- 6. Webhook Security Boundary Simulation (admin-only; idempotency + ordering + signature check)
create or replace function public.admin_process_webhook_event(
  p_event_ref text,
  p_event_type text,
  p_parent_id uuid,
  p_plan_id text,
  p_billing_interval text,
  p_event_created_at timestamptz,
  p_signature_valid boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.mr_subscriptions;
  v_plan public.mr_subscription_plans;
  v_cfg myrank_private.billing_config;
begin
  perform myrank_private.require_role(array['admin']);
  select * into strict v_cfg from myrank_private.billing_config where id = 1;

  if not coalesce(p_signature_valid, false) then
    raise exception 'Invalid webhook signature' using errcode = '42501';
  end if;
  if coalesce(trim(p_event_ref), '') = '' then
    raise exception 'Missing webhook event reference' using errcode = '22023';
  end if;
  if p_plan_id not in ('starter','premium','family') then
    raise exception 'Invalid plan id in webhook: %', p_plan_id using errcode = '22023';
  end if;
  if p_billing_interval not in ('none','monthly','annual') then
    raise exception 'Invalid billing interval in webhook: %', p_billing_interval using errcode = '22023';
  end if;

  -- Replay window check (reject stale events older than replay window)
  if p_event_created_at < now() - (v_cfg.webhook_replay_window_seconds || ' seconds')::interval then
    return jsonb_build_object('accepted', false, 'reason', 'stale_replay_rejected');
  end if;

  -- Idempotency check (duplicate provider_event_ref ignored safely)
  if exists (select 1 from myrank_private.provider_webhook_events where provider_event_ref = p_event_ref) then
    return jsonb_build_object('accepted', false, 'duplicate', true, 'reason', 'duplicate_event_ignored');
  end if;

  insert into public.mr_subscriptions (parent_id, plan_id, status, provider, billing_interval)
  values (p_parent_id, 'starter', 'trialing', 'synthetic', 'none')
  on conflict (parent_id) do nothing;

  select * into strict v_sub from public.mr_subscriptions where parent_id = p_parent_id for update;

  -- Monotonic event ordering guard (never downgrade from a newer event)
  if v_sub.last_provider_event_at is not null and p_event_created_at < v_sub.last_provider_event_at then
    return jsonb_build_object('accepted', false, 'reason', 'out_of_order_event_ignored');
  end if;

  insert into myrank_private.provider_webhook_events (provider_event_ref, event_type, parent_id, event_created_at)
  values (p_event_ref, p_event_type, p_parent_id, p_event_created_at);

  select * into strict v_plan from public.mr_subscription_plans where id = p_plan_id;

  update public.mr_subscriptions
  set plan_id = p_plan_id,
      billing_interval = p_billing_interval,
      status = case when p_event_type = 'payment_failed' then 'grace_period' when p_event_type = 'refunded' then 'refunded' else 'active' end,
      last_provider_event_at = p_event_created_at,
      updated_at = now()
  where id = v_sub.id
  returning * into v_sub;

  return jsonb_build_object('accepted', true, 'duplicate', false, 'subscription', to_jsonb(v_sub));
end $$;

-- 7. Explicit Family Child Limit Check Helper (enforces max 1 on Starter/Premium, max 4 on Family)
create or replace function public.check_family_can_add_learner(p_parent_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.mr_subscriptions;
  v_plan public.mr_subscription_plans;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if auth.uid() <> p_parent_id and not exists (select 1 from public.mr_profiles p where p.id = auth.uid() and p.role = 'admin') then
    raise exception 'Not authorised for this family account' using errcode = '42501';
  end if;

  select * into v_sub from public.mr_subscriptions where parent_id = p_parent_id;
  select * into strict v_plan from public.mr_subscription_plans where id = coalesce(v_sub.plan_id, 'starter');

  select count(*)::int into v_count
  from public.mr_parent_learner_links
  where parent_id = p_parent_id and status = 'active';

  return jsonb_build_object(
    'can_add', v_count < v_plan.max_learners,
    'current_children', v_count,
    'max_learners', v_plan.max_learners,
    'plan_id', v_plan.id,
    'reason', case when v_count < v_plan.max_learners then 'Within family child limit.' else format('Plan limit of %s child(ren) reached.', v_plan.max_learners) end
  );
end $$;

revoke all on function
  public.admin_process_webhook_event(text, text, uuid, text, text, timestamptz, boolean),
  public.check_family_can_add_learner(uuid)
from public, anon, authenticated;

grant execute on function
  public.admin_process_webhook_event(text, text, uuid, text, text, timestamptz, boolean),
  public.check_family_can_add_learner(uuid)
to authenticated;
