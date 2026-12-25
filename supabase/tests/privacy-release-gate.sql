-- Operator release check. Read-only; deliberately fails while installation is incomplete.
do $$begin
 if to_regprocedure('myrank_private.apply_privacy_retention(boolean)') is null then
  raise exception 'Privacy retention worker is not installed; do not publish the retention notice yet';
 end if;
 if not exists(select 1 from pg_extension where extname='pg_cron') then
  raise exception 'Privacy retention scheduler is not installed';
 end if;
 if not exists(select 1 from cron.job where jobname='myrank-privacy-retention' and active and schedule='17 3 * * *') then
  raise exception 'Daily privacy retention job is not active';
 end if;
 if not exists(select 1 from myrank_private.audit_events where action='retention.housekeeping'
  and detail->>'policy_version'='2026-12-01' and occurred_at>now()-interval '1 day') then
  raise exception 'A verified retention execution for the current policy is required';
 end if;
 if exists(select 1 from myrank_private.feature_flags where name in ('learning_telemetry','learning_pilot','tutors') and enabled)
  or exists(select 1 from public.mr_behaviour_models where active) then
  raise exception 'Privacy defaults differ from the assessed launch configuration';
 end if;
 if has_function_privilege('authenticated','myrank_private.apply_privacy_retention(boolean)','execute') then
  raise exception 'Private retention operation exposed';
 end if;
end $$;
select 'PASS: retention installation, schedule, verified execution and assessed privacy defaults' as release_gate;
