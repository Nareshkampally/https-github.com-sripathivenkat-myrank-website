begin;
insert into myrank_private.feature_flags(name,enabled) values
 ('learning_pilot',false),('privacy_retention_hold',false) on conflict(name) do nothing;

alter function public.set_learning_pilot_participation(uuid,text,text,boolean) set schema myrank_private;
alter function myrank_private.set_learning_pilot_participation(uuid,text,text,boolean) rename to set_learning_pilot_participation_approved;
revoke all on function myrank_private.set_learning_pilot_participation_approved(uuid,text,text,boolean) from public,anon,authenticated,service_role;
create function public.set_learning_pilot_participation(p_learner_id uuid,p_protocol text,p_purpose text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_enabled and not coalesce((select enabled from myrank_private.feature_flags where name='learning_pilot'),false) then
  raise exception 'The optional learning-model pilot is not enabled' using errcode='42501';
 end if;
 -- Withdrawal remains possible while enrolment is closed. The approved helper
 -- still verifies a current guardian relationship and the protocol arguments.
 return myrank_private.set_learning_pilot_participation_approved(p_learner_id,p_protocol,p_purpose,p_enabled);
end;$$;
revoke all on function public.set_learning_pilot_participation(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.set_learning_pilot_participation(uuid,text,text,boolean) to authenticated;

alter table public.mr_privacy_requests add column resolved_at timestamptz;
create function myrank_private.stamp_privacy_resolution() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.status is distinct from old.status then
  if new.status in ('completed','declined') then new.resolved_at:=clock_timestamp();
  else new.resolved_at:=null;end if;
 end if;
 return new;
end;$$;
revoke all on function myrank_private.stamp_privacy_resolution() from public,anon,authenticated,service_role;
create trigger privacy_resolution_date before update of status on public.mr_privacy_requests
 for each row execute function myrank_private.stamp_privacy_resolution();
commit;
