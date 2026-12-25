-- Admins can review only explicitly enrolled pilot learners. General admin status
-- does not grant access to every family's detailed learning evidence.
create function myrank_private.can_review_pilot(p_learner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select myrank_private.role()='admin' and exists(select 1 from public.mr_learning_pilot_enrolments where learner_id=p_learner_id and enabled and myrank_private.pilot_enrolment_active(learner_id,protocol));
$$;

create function public.set_learning_pilot_participation(p_learner_id uuid,p_protocol text,p_purpose text,p_enabled boolean) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Only an active linked parent or guardian can change pilot participation' using errcode='42501'; end if;
 if p_protocol is null or length(trim(p_protocol)) not between 10 and 160 or p_purpose is null or length(trim(p_purpose)) not between 30 and 1000 or p_enabled is null then raise exception 'Exact protocol, documented purpose and participation choice required'; end if;
 insert into public.mr_learning_pilot_enrolments values(p_learner_id,trim(p_protocol),trim(p_purpose),p_enabled,auth.uid(),now())
 on conflict(learner_id,protocol) do update set purpose=excluded.purpose,enabled=excluded.enabled,authorised_by=auth.uid(),updated_at=now();
 if not p_enabled then
  update public.mr_behaviour_models set active=false where active and (artifact->'dataset'->>'registry_id')::uuid in (
   select m.export_id from myrank_private.training_export_members m join myrank_private.training_exports e on e.id=m.export_id where m.learner_id=p_learner_id and e.protocol=trim(p_protocol));
 end if;
 perform myrank_private.audit('pilot.participation_changed',p_learner_id,p_learner_id,jsonb_build_object('protocol',trim(p_protocol),'enabled',p_enabled));
 return jsonb_build_object('enabled',p_enabled);
end; $$;
create function public.get_learning_pilot_participation(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('effective',myrank_private.pilot_enrolment_active(p.learner_id,p.protocol)) order by updated_at desc),'[]') from public.mr_learning_pilot_enrolments p where learner_id=p_learner_id);
end; $$;
create function public.get_learning_pilot_cohort() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 return (select coalesce(jsonb_agg(jsonb_build_object('learner_id',p.learner_id,'display_name',l.display_name,'year_group',l.year_group,'protocol',p.protocol,'purpose',p.purpose,'updated_at',p.updated_at) order by p.updated_at desc),'[]') from public.mr_learning_pilot_enrolments p join public.mr_learners l on l.id=p.learner_id where p.enabled and myrank_private.pilot_enrolment_active(p.learner_id,p.protocol));
end; $$;

alter function public.approve_behaviour_model(jsonb,text) set schema myrank_private;
alter function myrank_private.approve_behaviour_model(jsonb,text) rename to approve_registered_model;
revoke all on function myrank_private.approve_registered_model(jsonb,text) from public,anon,authenticated;
create function public.approve_behaviour_model(p_artifact jsonb,p_review_note text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 if exists(select 1 from myrank_private.training_export_members m join myrank_private.training_exports e on e.id=m.export_id where m.export_id=(p_artifact->'dataset'->>'registry_id')::uuid and not myrank_private.pilot_enrolment_active(m.learner_id,e.protocol)) then raise exception 'Pilot participation changed after export. Review the cohort and retrain from a new eligible export.'; end if;
 return myrank_private.approve_registered_model(p_artifact,p_review_note);
end; $$;

alter function public.export_learner_data(uuid) set schema myrank_private;
alter function myrank_private.export_learner_data(uuid) rename to export_reviewed_learning_base;
revoke all on function myrank_private.export_reviewed_learning_base(uuid) from public,anon,authenticated;
create function public.export_learner_data(p_learner_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare b jsonb;
begin
 b:=myrank_private.export_reviewed_learning_base(p_learner_id);
 return b||jsonb_build_object('learning_pilot_participation',(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from public.mr_learning_pilot_enrolments p where learner_id=p_learner_id));
end; $$;
revoke all on function myrank_private.can_review_pilot(uuid) from public,anon,authenticated;
revoke all on function public.set_learning_pilot_participation(uuid,text,text,boolean),public.get_learning_pilot_participation(uuid),public.get_learning_pilot_cohort(),public.approve_behaviour_model(jsonb,text),public.export_learner_data(uuid) from public,anon,authenticated;
grant execute on function public.set_learning_pilot_participation(uuid,text,text,boolean),public.get_learning_pilot_participation(uuid),public.get_learning_pilot_cohort(),public.approve_behaviour_model(jsonb,text),public.export_learner_data(uuid) to authenticated;
