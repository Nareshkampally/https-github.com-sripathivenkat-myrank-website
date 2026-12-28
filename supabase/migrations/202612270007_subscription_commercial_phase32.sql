-- Phase 32: Subscription, Membership & Commercial Platform
-- Integrates directly with existing myrank_private.ai_plan_limits and myrank_private.ai_accounts.
-- Supports Starter (Free), Premium (Individual), and Family (Multiple learners).
-- ZERO live Stripe credentials or real payment processing.

-- 1. Configurable Subscription Plans & Entitlements
create table if not exists public.mr_subscription_plans (
  id text primary key check (id in ('starter','premium','family')),
  display_name text not null,
  description text not null default '',
  monthly_price_gbp numeric(8,2) not null check (monthly_price_gbp >= 0),
  ai_plan_ref text not null check (ai_plan_ref in ('starter','practice-plus','family')),
  max_learners integer not null check (max_learners >= 1),
  entitlements jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.mr_subscription_plans (
  id, display_name, description, monthly_price_gbp, ai_plan_ref, max_learners, entitlements, sort_order
) values
  ('starter', 'Starter', 'Free foundation access for one learner to explore MyRank.', 0.00, 'starter', 1,
   '{"subjects":["Mathematics","English","Verbal Reasoning","Non-Verbal Reasoning"],"practice_questions":true,"digital_textbooks":false,"homework":true,"mock_exams":false,"ai_tutor":true,"progress_reports":true,"parent_intelligence":false}'::jsonb, 1),
  ('premium', 'Premium', 'Individual learner subscription with full books, mock exams and expanded AI Tutor.', 14.99, 'practice-plus', 1,
   '{"subjects":["Mathematics","English","Verbal Reasoning","Non-Verbal Reasoning"],"practice_questions":true,"digital_textbooks":true,"homework":true,"mock_exams":true,"ai_tutor":true,"progress_reports":true,"parent_intelligence":true}'::jsonb, 2),
  ('family', 'Family', 'Multi-learner household membership covering up to 4 children with full entitlements.', 24.99, 'family', 4,
   '{"subjects":["Mathematics","English","Verbal Reasoning","Non-Verbal Reasoning"],"practice_questions":true,"digital_textbooks":true,"homework":true,"mock_exams":true,"ai_tutor":true,"progress_reports":true,"parent_intelligence":true}'::jsonb, 3)
on conflict (id) do nothing;

-- 2. Family / Parent Subscription Records (RLS enabled: owner parent or admin only)
create table if not exists public.mr_subscriptions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null unique references public.mr_profiles(id) on delete cascade,
  plan_id text not null default 'starter' references public.mr_subscription_plans(id),
  status text not null default 'active' check (status in ('trialing','active','past_due','cancelled','expired')),
  provider text not null default 'none' check (provider in ('none','stripe','synthetic')),
  provider_customer_ref text not null default '',
  provider_subscription_ref text not null default '',
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  trial_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Auditable Billing & Refund Events (no card numbers or raw payment secrets stored)
create table if not exists public.mr_billing_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.mr_subscriptions(id) on delete cascade,
  parent_id uuid not null references public.mr_profiles(id) on delete cascade,
  event_type text not null check (
    event_type in ('plan_changed','trial_started','renewed','payment_succeeded','payment_failed','cancelled','expired','refunded','webhook_received')
  ),
  amount_gbp numeric(8,2) not null default 0 check (amount_gbp >= 0),
  currency text not null default 'GBP',
  provider_event_ref text not null default '',
  is_synthetic boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.mr_subscription_plans enable row level security;
alter table public.mr_subscriptions enable row level security;
alter table public.mr_billing_events enable row level security;

drop policy if exists sub_plans_read_all on public.mr_subscription_plans;
create policy sub_plans_read_all on public.mr_subscription_plans
  for select to anon, authenticated using (active = true);

drop policy if exists subs_owner_or_admin_read on public.mr_subscriptions;
create policy subs_owner_or_admin_read on public.mr_subscriptions
  for select to authenticated
  using (
    parent_id = auth.uid()
    or exists (select 1 from public.mr_profiles p where p.id = auth.uid() and p.role = 'admin')
  );

drop policy if exists billing_events_owner_or_admin_read on public.mr_billing_events;
create policy billing_events_owner_or_admin_read on public.mr_billing_events
  for select to authenticated
  using (
    parent_id = auth.uid()
    or exists (select 1 from public.mr_profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- 4. Public Plan Comparison RPC (no PII)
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
    'monthly_price_gbp', p.monthly_price_gbp,
    'max_learners', p.max_learners,
    'entitlements', p.entitlements,
    'ai_daily_requests', l.daily_requests,
    'ai_monthly_requests', l.monthly_requests
  ) order by p.sort_order), '[]'::jsonb)
  from public.mr_subscription_plans p
  join myrank_private.ai_plan_limits l on l.plan = p.ai_plan_ref
  where p.active = true;
$$;

-- 5. Parent Subscription Summary RPC (strictly owner parent or admin; tutors & children denied)
create or replace function public.get_my_subscription()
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
  v_ai_limits myrank_private.ai_plan_limits;
  v_learner_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('parent','admin') then
    raise exception 'Only parents or administrators may access billing and subscriptions' using errcode = '42501';
  end if;

  insert into public.mr_subscriptions (parent_id, plan_id, status, provider)
  values (v_uid, 'starter', 'active', 'none')
  on conflict (parent_id) do nothing;

  select * into strict v_sub from public.mr_subscriptions where parent_id = v_uid;
  select * into strict v_plan from public.mr_subscription_plans where id = v_sub.plan_id;
  select * into strict v_ai_limits from myrank_private.ai_plan_limits where plan = v_plan.ai_plan_ref;

  select count(*)::int into v_learner_count
  from public.mr_parent_learner_links
  where parent_id = v_uid and status = 'active';

  return jsonb_build_object(
    'subscription', to_jsonb(v_sub),
    'plan', to_jsonb(v_plan),
    'linked_learners', v_learner_count,
    'max_learners', v_plan.max_learners,
    'ai_limits', jsonb_build_object(
      'daily_requests', v_ai_limits.daily_requests,
      'monthly_requests', v_ai_limits.monthly_requests
    ),
    'billing_events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at desc)
      from (select * from public.mr_billing_events where parent_id = v_uid order by created_at desc limit 10) e
    ), '[]'::jsonb),
    'live_payments_enabled', false
  );
end $$;

-- 6. Server-Side Entitlement Checker (works for adult JWT OR child token)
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
  v_plan public.mr_subscription_plans;
  v_status text := 'active';
  v_allowed boolean := false;
begin
  select parent_id into v_owner
  from public.mr_parent_learner_links
  where learner_id = v_learner and status = 'active'
  order by case when relationship = 'owner' then 0 else 1 end
  limit 1;

  if v_owner is null then
    return jsonb_build_object('allowed', false, 'reason', 'No active family account found.', 'plan_id', null);
  end if;

  select p.*, coalesce(s.status, 'active')
  into v_plan
  from public.mr_subscription_plans p
  left join public.mr_subscriptions s on s.parent_id = v_owner
  where p.id = coalesce(s.plan_id, 'starter');

  select coalesce(status, 'active') into v_status
  from public.mr_subscriptions
  where parent_id = v_owner;

  if v_status in ('expired','past_due') then
    -- Fall back to Starter entitlements safely when paid membership lapses
    select * into strict v_plan from public.mr_subscription_plans where id = 'starter';
  end if;

  v_allowed := coalesce((v_plan.entitlements->>p_feature)::boolean, false);

  return jsonb_build_object(
    'allowed', v_allowed,
    'feature', p_feature,
    'plan_id', v_plan.id,
    'subscription_status', coalesce(v_status, 'active'),
    'max_learners', v_plan.max_learners
  );
end $$;

-- 7. Change Plan / Cancel / Synthetic Lifecycle Transition (owner parent or admin only)
-- Mirrors ai_accounts.plan automatically so AI limits never drift out of sync.
create or replace function public.manage_my_subscription(
  p_action text,
  p_plan_id text default null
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

  insert into public.mr_subscriptions (parent_id, plan_id, status, provider)
  values (v_uid, 'starter', 'active', 'none')
  on conflict (parent_id) do nothing;

  select * into strict v_sub from public.mr_subscriptions where parent_id = v_uid for update;

  if p_action in ('upgrade','downgrade','change_plan') then
    if p_plan_id not in ('starter','premium','family') then
      raise exception 'Invalid subscription plan: %', p_plan_id using errcode = '22023';
    end if;
    select * into strict v_plan from public.mr_subscription_plans where id = p_plan_id;
    update public.mr_subscriptions
    set plan_id = p_plan_id,
        status = 'active',
        provider = case when p_plan_id = 'starter' then 'none' else 'synthetic' end,
        cancel_at_period_end = false,
        cancelled_at = null,
        current_period_start = now(),
        current_period_end = case when p_plan_id = 'starter' then null else now() + interval '30 days' end,
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;

    -- Keep existing AI credit plan in sync without duplicating limits
    insert into myrank_private.ai_accounts (parent_id, plan, period)
    values (v_uid, v_plan.ai_plan_ref, date_trunc('month', now() at time zone 'Europe/London')::date)
    on conflict (parent_id) do update set plan = excluded.plan;

    v_event_type := 'plan_changed';
  elsif p_action = 'cancel' then
    update public.mr_subscriptions
    set cancel_at_period_end = true,
        cancelled_at = now(),
        status = 'cancelled',
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    v_event_type := 'cancelled';
  elsif p_action = 'simulate_payment_failure' then
    update public.mr_subscriptions
    set status = 'past_due',
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    v_event_type := 'payment_failed';
  elsif p_action = 'expire' then
    update public.mr_subscriptions
    set status = 'expired',
        plan_id = 'starter',
        updated_at = now()
    where id = v_sub.id
    returning * into v_sub;
    insert into myrank_private.ai_accounts (parent_id, plan, period)
    values (v_uid, 'starter', date_trunc('month', now() at time zone 'Europe/London')::date)
    on conflict (parent_id) do update set plan = 'starter';
    v_event_type := 'expired';
  else
    raise exception 'Unsupported subscription action: %', p_action using errcode = '22023';
  end if;

  insert into public.mr_billing_events (
    subscription_id, parent_id, event_type, amount_gbp, is_synthetic, metadata
  ) values (
    v_sub.id, v_uid, v_event_type, 0.00, true, jsonb_build_object('action', p_action, 'plan_id', v_sub.plan_id)
  );

  return jsonb_build_object('subscription', to_jsonb(v_sub), 'live_payments_enabled', false);
end $$;

-- 8. Admin Commercial Dashboard RPC (admin only; clearly labelled synthetic status)
create or replace function public.admin_get_commercial_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin']);

  return jsonb_build_object(
    'live_payments_enabled', false,
    'synthetic_mode', true,
    'plans', public.list_subscription_plans(),
    'subscriptions_by_status', jsonb_build_object(
      'active', (select count(*)::int from public.mr_subscriptions where status = 'active'),
      'trialing', (select count(*)::int from public.mr_subscriptions where status = 'trialing'),
      'past_due', (select count(*)::int from public.mr_subscriptions where status = 'past_due'),
      'cancelled', (select count(*)::int from public.mr_subscriptions where status = 'cancelled'),
      'expired', (select count(*)::int from public.mr_subscriptions where status = 'expired')
    ),
    'membership_distribution', coalesce((
      select jsonb_agg(jsonb_build_object('plan_id', p.id, 'count', coalesce(c.cnt, 0)) order by p.sort_order)
      from public.mr_subscription_plans p
      left join (
        select plan_id, count(*)::int as cnt from public.mr_subscriptions group by plan_id
      ) c on c.plan_id = p.id
    ), '[]'::jsonb),
    'recent_billing_events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at desc)
      from (select * from public.mr_billing_events order by created_at desc limit 15) e
    ), '[]'::jsonb)
  );
end $$;

revoke all on function
  public.list_subscription_plans(),
  public.get_my_subscription(),
  public.check_learner_entitlement(text, uuid, text),
  public.manage_my_subscription(text, text),
  public.admin_get_commercial_dashboard()
from public, anon, authenticated;

grant execute on function public.list_subscription_plans() to anon, authenticated;
grant execute on function public.check_learner_entitlement(text, uuid, text) to anon, authenticated;
grant execute on function public.get_my_subscription(), public.manage_my_subscription(text, text), public.admin_get_commercial_dashboard() to authenticated;
