create function myrank_private.model_participation_current(p_export_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from myrank_private.training_exports where id=p_export_id) and not exists(
 select 1 from myrank_private.training_export_members m join myrank_private.training_exports e on e.id=m.export_id
 where m.export_id=p_export_id and not myrank_private.pilot_enrolment_active(m.learner_id,e.protocol));
$$;
revoke all on function myrank_private.model_participation_current(uuid) from public,anon,authenticated;

alter function public.get_learning_evidence(uuid) set schema myrank_private;
alter function myrank_private.get_learning_evidence(uuid) rename to learning_evidence_snapshot_base;
revoke all on function myrank_private.learning_evidence_snapshot_base(uuid) from public,anon,authenticated;
create function public.get_learning_evidence(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb;
begin
 b:=myrank_private.learning_evidence_snapshot_base(p_learner_id);
 if myrank_private.role()='admin' and not myrank_private.can_read(p_learner_id) then b:=b||jsonb_build_object('offline','[]'::jsonb); end if;
 if b->'model' is not null and b->'model'<>'null'::jsonb and not myrank_private.model_participation_current((b->'model'->'artifact'->'dataset'->>'registry_id')::uuid) then b:=b||jsonb_build_object('model',null); end if;
 return b;
end; $$;
create or replace function public.get_learning_model_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 return jsonb_build_object('models',(select coalesce(jsonb_agg(to_jsonb(m)||jsonb_build_object('effective',m.active and myrank_private.model_participation_current((m.artifact->'dataset'->>'registry_id')::uuid)) order by approved_at desc),'[]') from public.mr_behaviour_models m));
end; $$;
revoke all on function public.get_learning_evidence(uuid),public.get_learning_model_status() from public,anon,authenticated;
grant execute on function public.get_learning_evidence(uuid),public.get_learning_model_status() to authenticated;
notify pgrst,'reload schema';
