begin;
create function myrank_private.apply_privacy_retention(p_dry_run boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c jsonb; n_sessions bigint;n_invites bigint;n_events bigint;n_audit bigint;n_cases bigint;
begin
 if p_dry_run is null then raise exception 'Choose dry run or execution explicitly' using errcode='22023';end if;
 if coalesce((select enabled from myrank_private.feature_flags where name='privacy_retention_hold'),false) then
  return jsonb_build_object('held',true,'dry_run',p_dry_run);
 end if;
 -- One-day headroom keeps a normally running daily job within public outer
 -- limits of 7/30/90 days and 24 months. Live child/guardian work is not erased.
 select count(*) into n_sessions from myrank_private.child_sessions
  where least(expires_at,coalesce(revoked_at,expires_at))<=now()-interval '6 days';
 select count(*) into n_invites from myrank_private.invitations
  where least(expires_at,coalesce(accepted_at,expires_at),coalesce(revoked_at,expires_at))<=now()-interval '29 days';
 select count(*) into n_events from public.mr_learning_events where received_at<=now()-interval '29 days';
 select count(*) into n_audit from myrank_private.audit_events where
  (action like 'privacy.%' and occurred_at<=now()-interval '24 months'+interval '1 day') or
  (action not like 'privacy.%' and occurred_at<=now()-interval '89 days');
 select count(*) into n_cases from public.mr_privacy_requests
  where status in ('completed','declined') and resolved_at<=now()-interval '24 months'+interval '1 day';
 c:=jsonb_build_object('child_sessions',n_sessions,'invitations',n_invites,'raw_timing',n_events,'audit_records',n_audit,'resolved_cases',n_cases);
 if p_dry_run then return jsonb_build_object('dry_run',true,'eligible',c);end if;
 delete from myrank_private.child_sessions where least(expires_at,coalesce(revoked_at,expires_at))<=now()-interval '6 days';
 delete from myrank_private.invitations where least(expires_at,coalesce(accepted_at,expires_at),coalesce(revoked_at,expires_at))<=now()-interval '29 days';
 delete from public.mr_learning_events where received_at<=now()-interval '29 days';
 delete from myrank_private.audit_events where
  (action like 'privacy.%' and occurred_at<=now()-interval '24 months'+interval '1 day') or
  (action not like 'privacy.%' and occurred_at<=now()-interval '89 days');
 delete from public.mr_privacy_requests where status in ('completed','declined') and resolved_at<=now()-interval '24 months'+interval '1 day';
 insert into myrank_private.audit_events(action,detail) values('retention.housekeeping',jsonb_build_object('eligible_before_run',c,'policy_version','2026-12-01'));
 return jsonb_build_object('dry_run',false,'eligible_before_run',c);
end;$$;
revoke all on function myrank_private.apply_privacy_retention(boolean) from public,anon,authenticated,service_role;
commit;
