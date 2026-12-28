-- Phase 8: Production Readiness, Operational Monitoring & Entitlement Visibility

create function public.admin_get_operations_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin']);

  return jsonb_build_object(
    'accounts_total', (select count(*)::int from public.mr_profiles),
    'learners_total', (select count(*)::int from public.mr_learners),
    'active_child_sessions', (select count(*)::int from myrank_private.child_sessions where revoked_at is null and expires_at > now()),
    'attempts_submitted', (select count(*)::int from public.mr_attempts where status = 'submitted'),
    'privacy_requests_open', (select count(*)::int from public.mr_privacy_requests where resolved_at is null),
    'documents_ingested', (select count(*)::int from myrank_private.exam_documents),
    'ai_usage', jsonb_build_object(
      'total_events', (select count(*)::int from myrank_private.ai_usage_events),
      'input_tokens', (select coalesce(sum(input_tokens), 0)::bigint from myrank_private.ai_usage_events),
      'output_tokens', (select coalesce(sum(output_tokens), 0)::bigint from myrank_private.ai_usage_events),
      'estimated_cost_usd', (select coalesce(sum(estimated_cost_usd), 0)::numeric(10,6) from myrank_private.ai_usage_events),
      'safety_events', (select count(*)::int from myrank_private.ai_usage_events where safety_event <> '')
    ),
    'feature_flags', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'enabled', enabled) order by name)
      from myrank_private.feature_flags
    ), '[]'::jsonb),
    'recent_audit_count_24h', (
      select count(*)::int from myrank_private.audit_events where occurred_at >= now() - interval '24 hours'
    )
  );
end $$;

create function public.get_account_entitlements(p_child_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_id uuid;
  v_learner_id uuid;
  v_plan text := 'starter';
  v_limits myrank_private.ai_plan_limits;
begin
  if p_child_token is not null then
    v_learner_id := myrank_private.child_learner(p_child_token);
    select parent_id into v_parent_id
    from public.mr_parent_learner_links
    where learner_id = v_learner_id and status = 'active'
    order by case when relationship = 'owner' then 0 else 1 end
    limit 1;
  else
    if auth.uid() is null or myrank_private.role() is null then
      raise exception 'Sign in required' using errcode = '42501';
    end if;
    v_parent_id := auth.uid();
  end if;

  if v_parent_id is not null then
    select coalesce(plan, 'starter') into v_plan
    from myrank_private.ai_accounts where parent_id = v_parent_id;
  end if;

  select * into v_limits from myrank_private.ai_plan_limits where plan = coalesce(v_plan, 'starter');

  return jsonb_build_object(
    'plan', coalesce(v_plan, 'starter'),
    'daily_ai_requests', v_limits.daily_requests,
    'monthly_ai_requests', v_limits.monthly_requests,
    'max_input_tokens', v_limits.max_input_tokens,
    'max_output_tokens', v_limits.max_output_tokens,
    'billing_active', false
  );
end $$;

revoke all on function
  public.admin_get_operations_dashboard(),
  public.get_account_entitlements(text)
from public, anon, authenticated;

grant execute on function
  public.get_account_entitlements(text)
to anon, authenticated;

grant execute on function
  public.admin_get_operations_dashboard()
to authenticated;
