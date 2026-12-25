begin;
insert into myrank_private.feature_flags(name,enabled) values('learning_telemetry',false) on conflict(name) do nothing;
alter function public.record_learning_events(uuid,jsonb,text) set schema myrank_private;
alter function myrank_private.record_learning_events(uuid,jsonb,text) rename to record_learning_events_approved;
revoke all on function myrank_private.record_learning_events_approved(uuid,jsonb,text) from public,anon,authenticated;
create function public.record_learning_events(p_attempt_id uuid,p_events jsonb,p_child_token text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not coalesce((select enabled from myrank_private.feature_flags where name='learning_telemetry'),false) then
 -- Older deployed clients can drain their queue without retaining observations
 -- or interrupting answer saves while the frontend rolls forward.
 return jsonb_build_object('disabled',true,'closed',true,'accepted',0);
 end if;
 return myrank_private.record_learning_events_approved(p_attempt_id,p_events,p_child_token);
end;$$;
revoke all on function public.record_learning_events(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.record_learning_events(uuid,jsonb,text) to anon,authenticated;
commit;
