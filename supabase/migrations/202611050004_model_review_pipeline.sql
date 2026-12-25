create table public.mr_learning_pilot_enrolments (
 learner_id uuid not null references public.mr_learners(id),protocol text not null check(length(protocol) between 10 and 160),
 purpose text not null check(length(purpose) between 30 and 1000),enabled boolean not null default false,
 authorised_by uuid not null references public.mr_profiles(id),updated_at timestamptz not null default now(),primary key(learner_id,protocol)
);
alter table public.mr_learning_pilot_enrolments enable row level security;
revoke all on public.mr_learning_pilot_enrolments from public,anon,authenticated;
create function myrank_private.pilot_enrolment_active(p_learner_id uuid,p_protocol text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.mr_learning_pilot_enrolments e join public.mr_parent_learner_links l on l.learner_id=e.learner_id and l.parent_id=e.authorised_by and l.status='active' join public.mr_profiles p on p.id=e.authorised_by and p.disabled_at is null join auth.users u on u.id=p.id and u.email_confirmed_at is not null where e.learner_id=p_learner_id and e.protocol=p_protocol and e.enabled);
$$;
revoke all on function myrank_private.pilot_enrolment_active(uuid,text) from public,anon,authenticated;
create table public.mr_response_process_reviews (
 id uuid primary key default gen_random_uuid(),attempt_id uuid not null references public.mr_attempts(id) on delete cascade,
 question_version_id uuid not null,label text not null check(label in ('review_needed','no_evidence_of_issue','uncertain')),
 rationale text not null check(length(rationale) between 20 and 1000),protocol text not null check(length(protocol) between 10 and 160),
 reviewed_by uuid not null references public.mr_profiles(id),reviewed_at timestamptz not null default now()
);
alter table public.mr_response_process_reviews enable row level security;
revoke all on public.mr_response_process_reviews from public,anon,authenticated;
create table myrank_private.training_salt (id boolean primary key default true check(id),secret text not null);
insert into myrank_private.training_salt values(true,encode(extensions.gen_random_bytes(32),'hex'));
create table myrank_private.training_exports (
 id uuid primary key,digest text not null,source text not null,rows_count integer not null,learner_count integer not null,
 protocol text not null,context jsonb not null,exported_by uuid not null references public.mr_profiles(id),exported_at timestamptz not null default now()
);
revoke all on myrank_private.training_salt,myrank_private.training_exports from public,anon,authenticated;
create function public.review_response_process(p_attempt_id uuid,p_question_version_id uuid,p_label text,p_rationale text,p_protocol text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts;v_id uuid;
begin
 perform myrank_private.require_role(array['admin']);
 if not myrank_private.pilot_enrolment_active((select learner_id from public.mr_attempts where id=p_attempt_id),trim(p_protocol)) then raise exception 'An active guardian-authorised pilot enrolment is required' using errcode='42501'; end if;
 select * into a from public.mr_attempts where id=p_attempt_id and status='submitted';
 if a.id is null or not exists(select 1 from myrank_private.attempt_keys where attempt_id=a.id and question_version_id=p_question_version_id) then raise exception 'Submitted response unavailable'; end if;
 if p_label not in ('review_needed','no_evidence_of_issue','uncertain') or length(trim(p_rationale)) not between 20 and 1000 or length(trim(p_protocol)) not between 10 and 160 then raise exception 'Reviewed process label, rationale and pilot protocol required'; end if;
 insert into public.mr_response_process_reviews(attempt_id,question_version_id,label,rationale,protocol,reviewed_by) values(a.id,p_question_version_id,p_label,trim(p_rationale),trim(p_protocol),auth.uid()) returning id into v_id;
 perform myrank_private.audit('response.process_reviewed',a.id,a.learner_id,jsonb_build_object('review_id',v_id,'label',p_label));
 return jsonb_build_object('id',v_id);
end; $$;

create function public.export_response_training_set(p_protocol text,p_context jsonb,p_validation_context text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid:=gen_random_uuid();v_salt text;v_rows jsonb;v_data jsonb;v_source text;v_digest text;v_count integer;v_learners integer;
begin
 perform myrank_private.require_role(array['admin']);
 if length(trim(p_protocol))<10 or length(trim(p_validation_context))<30 or jsonb_typeof(p_context->'modes') is distinct from 'array' or jsonb_typeof(p_context->'year_groups') is distinct from 'array' then raise exception 'Pilot protocol and explicit validation context required'; end if;
 p_context:=p_context||jsonb_build_object('extra_time_percents',coalesce(p_context->'extra_time_percents','[0]'::jsonb));
 if jsonb_typeof(p_context->'extra_time_percents') is distinct from 'array' or jsonb_array_length(p_context->'extra_time_percents')=0 or exists(select 1 from jsonb_array_elements(p_context->'extra_time_percents') x where jsonb_typeof(x)<>'number' or x::text::numeric not in (0,25,50,100)) then raise exception 'Exact extra-time validation settings required'; end if;
 select secret into v_salt from myrank_private.training_salt where id;
 with latest as materialized (
  select distinct on(r.attempt_id,r.question_version_id) r.*,a.learner_id,(p.is_sample or q.is_sample) as is_sample
  from public.mr_response_process_reviews r join public.mr_attempts a on a.id=r.attempt_id join public.mr_papers p on p.id=a.paper_id join public.mr_question_versions q on q.id=r.question_version_id
  where r.protocol=trim(p_protocol) and myrank_private.pilot_enrolment_active(a.learner_id,r.protocol) order by r.attempt_id,r.question_version_id,r.reviewed_at desc,r.id desc
 ), learner_data as materialized (
  select distinct learner_id,public.get_learning_evidence(learner_id) as evidence from latest
 ), observations as materialized (
  select d.learner_id,o.item from learner_data d cross join lateral jsonb_array_elements(d.evidence->'observations') o(item)
 )
 select coalesce(jsonb_agg(jsonb_build_object('learner_id',encode(extensions.digest(r.learner_id::text||v_salt,'sha256'),'hex'),
  'label',case r.label when 'review_needed' then 1 else 0 end,'reviewer_id',encode(extensions.digest(r.reviewed_by::text||v_salt,'sha256'),'hex'),
  'review_note',r.rationale,'observation',jsonb_build_object('attempt_id',encode(extensions.digest(r.attempt_id::text||v_salt,'sha256'),'hex'),'question_version_id',o.item->'question_version_id','stem',o.item->'stem','options',o.item->'options','mode',o.item->'mode','year_group',o.item->'year_group','source','online_server_marked',
   'events',(select jsonb_agg(e-'received_at') from jsonb_array_elements(o.item->'events') e),'previous_exposures',o.item->'previous_exposures','helped',o.item->'helped','recorded_revisions',o.item->'recorded_revisions','position',o.item->'position','max_score',o.item->'max_score','extra_time_percent',o.item->'extra_time_percent'))),'[]'),
  case when coalesce(bool_or(r.is_sample),false) then 'synthetic_development' else 'reviewed_pilot' end,count(*),count(distinct r.learner_id)
 into v_rows,v_source,v_count,v_learners from latest r join observations o on o.learner_id=r.learner_id and o.item->>'attempt_id'=r.attempt_id::text and o.item->>'question_version_id'=r.question_version_id::text
 where o.item->>'content_status'='published' and r.label<>'uncertain' and coalesce((o.item->>'previous_exposures')::integer,0)=0 and not coalesce((o.item->>'helped')::boolean,false)
 and not coalesce(o.item->'context_note'->>'category','') in ('external_help','interruption','technical_problem')
 and p_context->'modes' ? (o.item->>'mode') and p_context->'year_groups' @> jsonb_build_array((o.item->>'year_group')::integer)
 and p_context->'extra_time_percents' @> jsonb_build_array(coalesce((o.item->>'extra_time_percent')::integer,0))
 and not exists(select 1 from jsonb_array_elements(o.item->'events') e where coalesce((e->>'capture_gap')::boolean,false))
 and (select count(distinct e->>'session_id') from jsonb_array_elements(o.item->'events') e where e->>'kind'='view')=1
 and exists(select 1 from jsonb_array_elements(o.item->'events') e where e->>'kind'='decision' and (e->>'active_ms')::integer>0 and (e->>'elapsed_ms')::integer>=(e->>'active_ms')::integer
  and (o.item->>'mode'<>'timed' or ((e->>'window_ms')::integer>0 and (e->>'remaining_ms')::integer>=0)));
 if v_count=0 then raise exception 'No eligible reviewed responses in the current analysis window'; end if;
 v_data:=jsonb_build_object('training_export_id',v_id,'source',v_source,'reviewed',true,'protocol',p_protocol,'validation_context',p_validation_context,'context',p_context,'rows',v_rows);
 v_digest:=encode(extensions.digest(v_data::text,'sha256'),'hex');
 insert into myrank_private.training_exports values(v_id,v_digest,v_source,v_count,v_learners,p_protocol,p_context,auth.uid(),now());
 perform myrank_private.audit('model.training_exported',v_id,null,jsonb_build_object('source',v_source,'rows',v_count));
 return jsonb_build_object('dataset_json',v_data::text,'sha256',v_digest,'source',v_source,'rows',v_count,'learners',v_learners);
end; $$;

create function myrank_private.validate_response_context(p_context jsonb,p_evaluation jsonb) returns void language plpgsql set search_path='' as $$
begin
 if jsonb_typeof(p_context->'year_groups') is distinct from 'array' or jsonb_typeof(p_context->'modes') is distinct from 'array' or jsonb_typeof(p_context->'extra_time_percents') is distinct from 'array' or jsonb_typeof(p_evaluation->'by_context') is distinct from 'array' then raise exception 'Explicit context and held-out context evaluations required'; end if;
 if jsonb_array_length(p_context->'year_groups')=0 or jsonb_array_length(p_context->'modes')=0 or jsonb_array_length(p_context->'extra_time_percents')=0 then raise exception 'Validation context cannot be empty'; end if;
 if exists(select 1 from jsonb_array_elements(p_context->'year_groups') y cross join jsonb_array_elements_text(p_context->'modes') m cross join jsonb_array_elements(p_context->'extra_time_percents') ex where not exists(select 1 from jsonb_array_elements(p_evaluation->'by_context') c where c->'year_group'=y and c->>'mode'=m and c->'extra_time_percent'=ex and (c->>'negative_count')::integer>=100 and (c->>'positive_count')::integer>=40 and (c->>'false_positive_upper95')::numeric between 0 and .05 and (c->>'recall')::numeric between .5 and 1)) then raise exception 'Each declared year, mode and exact extra-time context must have sufficient held-out evidence'; end if;
end; $$;
revoke all on function myrank_private.validate_response_context(jsonb,jsonb) from public,anon,authenticated;

alter function public.approve_behaviour_model(jsonb,text) set schema myrank_private;
alter function myrank_private.approve_behaviour_model(jsonb,text) rename to approve_behaviour_model_base;
revoke all on function myrank_private.approve_behaviour_model_base(jsonb,text) from public,anon,authenticated;
create function public.approve_behaviour_model(p_artifact jsonb,p_review_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r myrank_private.training_exports;
begin
 perform myrank_private.require_role(array['admin']);
 select * into r from myrank_private.training_exports where id=(p_artifact->'dataset'->>'registry_id')::uuid;
 if r.id is null or r.source<>'reviewed_pilot' or r.digest is distinct from p_artifact->'dataset'->>'sha256' or r.rows_count is distinct from (p_artifact->'dataset'->>'rows')::integer or r.learner_count is distinct from (p_artifact->'dataset'->>'learners')::integer then raise exception 'A registered export from real reviewed pilot responses is required. Development fixtures cannot be activated.'; end if;
 if r.context is distinct from p_artifact->'context' then raise exception 'Model context must match its registered pilot export'; end if;
 perform myrank_private.validate_response_context(p_artifact->'context',p_artifact->'evaluation');
 if coalesce((p_artifact->'evaluation'->>'context_coverage_passed')::boolean,false) is not true or coalesce((p_artifact->'evaluation'->'threshold_validation'->>'false_positive_upper95')::numeric,1)>.05 then raise exception 'Every declared context and the separate threshold-validation cohort must pass'; end if;
 if coalesce((p_artifact->'evaluation'->'activity_patterns'->>'rows')::integer,0)<100 or coalesce((p_artifact->'evaluation'->'activity_patterns'->>'negative_count')::integer,0)<75 or coalesce((p_artifact->'evaluation'->'activity_patterns'->>'positive_count')::integer,0)<20 or coalesce((p_artifact->'evaluation'->'activity_patterns'->>'false_positive_upper95')::numeric,1)>.05 or coalesce((p_artifact->'evaluation'->'activity_patterns'->>'recall')::numeric,0)<.5 then raise exception 'Held-out complete-activity evaluation is required for repeated-pattern judgements'; end if;
 return myrank_private.approve_behaviour_model_base(p_artifact,p_review_note);
end; $$;
revoke all on function public.review_response_process(uuid,uuid,text,text,text),public.export_response_training_set(text,jsonb,text),public.approve_behaviour_model(jsonb,text) from public,anon,authenticated;
grant execute on function public.review_response_process(uuid,uuid,text,text,text),public.export_response_training_set(text,jsonb,text),public.approve_behaviour_model(jsonb,text) to authenticated;
