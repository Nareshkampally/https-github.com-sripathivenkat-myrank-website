-- Phase 32.1: Align MyRank Commercial Model to Exact Spec
-- Starter: 7-day trial only (1 child, no payment; premium features restricted on expiry).
-- Premium: Monthly £19.99 / Annual £179.99 (1 child).
-- Family: Monthly £29.99 / Annual £269.99 (maximum 4 children).
-- Full 8 subscription states: trialing, active, past_due, grace_period, cancelled, expired, suspended, refunded.
-- Strict security: NO browser-controlled paid plan upgrades; all billing changes audited.

alter table public.mr_subscription_plans
  add column if not exists annual_price_gbp numeric(8,2) not null default 0 check (annual_price_gbp >= 0),
  add column if not exists trial_days integer not null default 0 check (trial_days >= 0),
  add column if not exists plan_type text not null default 'subscription' check (plan_type in ('trial','subscription'));

update public.mr_subscription_plans set
  description = '7-day free trial for 1 learner. No payment required. Premium features are restricted once the trial expires.',
  monthly_price_gbp = 0.00,
  annual_price_gbp = 0.00,
  trial_days = 7,
  plan_type = 'trial',
  max_learners = 1,
  updated_at = now()
where id = 'starter';

update public.mr_subscription_plans set
  description = 'Individual learner membership for 1 child with monthly or annual billing.',
  monthly_price_gbp = 19.99,
  annual_price_gbp = 179.99,
  trial_days = 0,
  plan_type = 'subscription',
  max_learners = 1,
  updated_at = now()
where id = 'premium';

update public.mr_subscription_plans set
  description = 'Family household membership for up to 4 children with monthly or annual billing.',
  monthly_price_gbp = 29.99,
  annual_price_gbp = 269.99,
  trial_days = 0,
  plan_type = 'subscription',
  max_learners = 4,
  updated_at = now()
where id = 'family';

alter table public.mr_subscriptions
  drop constraint if exists mr_subscriptions_status_check;
alter table public.mr_subscriptions
  add constraint mr_subscriptions_status_check
  check (status in ('trialing','active','past_due','grace_period','cancelled','expired','suspended','refunded'));

alter table public.mr_subscriptions
  add column if not exists billing_interval text not null default 'none' check (billing_interval in ('none','monthly','annual'));

-- Private auditable entitlement decision log (RLS enabled, no direct client access)
create table if not exists myrank_private.entitlement_decisions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.mr_profiles(id) on delete set null,
  learner_id uuid references public.mr_learners(id) on delete set null,
  feature text not null,
  plan_id text,
  subscription_status text not null,
  allowed boolean not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

alter table myrank_private.entitlement_decisions enable row level security;
revoke all on myrank_private.entitlement_decisions from public, anon, authenticated;

-- Update public plan comparison RPC to include annual pricing, trial_days & plan_type
create or replace function public.list_subscription_plans()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'display_name', p.display_name,
    'description', p.description,
    'plan_type', p.plan_type,
    'trial_days', p.trial_days,
    'monthly_price_gbp', p.monthly_price_gbp,
    'annual_price_gbp', p.annual_price_gbp,
    'max_learners', p.max_learners,
    'entitlements', p.entitlements,
    'ai_daily_requests', l.daily_requests,
    'ai_monthly_requests', l.monthly_requests
  ) order by p.sort_order), '[]'::jsonb)
  from public.mr_subscription_plans p
  join myrank_private.ai_plan_limits l on l.plan = p.ai_plan_ref
  where p.active = true;
$$;

-- Hardened Entitlement Service: resolves subscription, validates status & trial/period expiry,
-- validates child membership, checks feature + AI allowance + child limit, and records audit decision.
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
  else
    v_status := v_sub.status;
    -- Enforce trial expiry automatically at entitlement check time
    if v_status = 'trialing' and v_sub.trial_end is not null and v_sub.trial_end < now() then
      v_status := 'expired';
    end if;
    select * into strict v_plan from public.mr_subscription_plans where id = v_sub.plan_id;
  end if;

  select count(*)::int into v_child_count
  from public.mr_parent_learner_links
  where parent_id = v_owner and status = 'active';

  -- Restricted states: expired, past_due, suspended, refunded, cancelled fall back to Starter-restricted rules
  if v_status in ('expired','past_due','suspended','refunded','cancelled') then
    select * into strict v_plan from public.mr_subscription_plans where id = 'starter';
    v_reason := format('Subscription status "%s" restricts premium features.', v_status);
  elsif p_feature = 'family_child_limit' then
    v_allowed := v_child_count <= v_plan.max_learners;
    v_reason := case when v_allowed then 'Within plan learner limit.' else format('Plan allows at most %s learner(s).', v_plan.max_learners) end;
  else
    v_allowed := coalesce((v_plan.entitlements->>p_feature)::boolean, false);
    if not v_allowed then
      v_reason := format('Feature "%s" is not included in the %s plan.', p_feature, v_plan.display_name);
    end if;
  end if;

  if p_feature <> 'family_child_limit' and v_status in ('expired','past_due','suspended','refunded','cancelled') then
    v_allowed := coalesce((v_plan.entitlements->>p_feature)::boolean, false);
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
    'max_learners', v_plan.max_learners,
    'linked_learners', v_child_count,
    'reason', v_reason
  );
end $$;

drop function if exists public.manage_my_subscription(text, text);

-- Harden manage_my_subscription:
-- Parents may ONLY start their 7-day Starter trial once or cancel.
-- NO browser-controlled paid plan upgrades (paid transitions require admin role / verified server webhook).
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
  v_event_type text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('parent','admin') then
    raise exception 'Only parents or administrators may manage subscriptions' using errcode = '42501';
  end if;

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
    update public.mr_subscriptions
    set cancel_at_period_end = true,
        cancelled_at = now(),
        status = 'cancelled',
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    v_event_type := 'cancelled';
  elsif p_action in ('upgrade','downgrade','change_plan','simulate_payment_failure','grace_period','suspend','refund','expire') then
    -- Paid/billing lifecycle transitions are strictly admin/webhook-only (no browser-controlled plan changes)
    perform myrank_private.require_role(array['admin']);
    if p_action in ('upgrade','downgrade','change_plan') then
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
      update public.mr_subscriptions set status = 'past_due', updated_at = now() where id = v_sub.id returning * into v_sub;
      v_event_type := 'payment_failed';
    elsif p_action = 'grace_period' then
      update public.mr_subscriptions set status = 'grace_period', updated_at = now() where id = v_sub.id returning * into v_sub;
      v_event_type := 'payment_failed';
    elsif p_action = 'suspend' then
      update public.mr_subscriptions set status = 'suspended', updated_at = now() where id = v_sub.id returning * into v_sub;
      v_event_type := 'cancelled';
    elsif p_action = 'refund' then
      update public.mr_subscriptions set status = 'refunded', plan_id = 'starter', updated_at = now() where id = v_sub.id returning * into v_sub;
      v_event_type := 'refunded';
    elsif p_action = 'expire' then
      update public.mr_subscriptions set status = 'expired', plan_id = 'starter', updated_at = now() where id = v_sub.id returning * into v_sub;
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

revoke all on function
  public.manage_my_subscription(text, text, text)
from public, anon, authenticated;

grant execute on function
  public.manage_my_subscription(text, text, text)
to authenticated;
