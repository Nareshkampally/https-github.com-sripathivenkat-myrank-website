-- Snapshot age context; historical unknown context must not inherit today's year group.
alter table public.mr_attempt_context add column year_group integer;
create function myrank_private.snapshot_learning_year() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select l.year_group into new.year_group from public.mr_attempts a join public.mr_learners l on l.id=a.learner_id where a.id=new.attempt_id;
 return new;
end; $$;
create trigger snapshot_learning_year before insert on public.mr_attempt_context for each row execute function myrank_private.snapshot_learning_year();

alter function public.get_learning_evidence(uuid) set schema myrank_private;
alter function myrank_private.get_learning_evidence(uuid) rename to learning_evidence_context_base;
revoke all on function myrank_private.learning_evidence_context_base(uuid) from public,anon,authenticated;
create function public.get_learning_evidence(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb;v_items jsonb;
begin
 b:=myrank_private.learning_evidence_context_base(p_learner_id);
 select coalesce(jsonb_agg(item||jsonb_build_object('year_group',c.year_group,'assessment_kind',c.kind)),'[]') into v_items
 from jsonb_array_elements(b->'observations') item left join public.mr_attempt_context c on c.attempt_id=(item->>'attempt_id')::uuid;
 return b||jsonb_build_object('observations',v_items);
end; $$;

create function public.get_assessment_configuration(p_paper_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin','editor']);
 return (select jsonb_build_object('paper',to_jsonb(p),'question_count',(select count(*) from public.mr_paper_items where paper_id=p.id),
 'configuration',coalesce((select to_jsonb(s) from public.mr_assessment_settings s where s.paper_id=p.id),jsonb_build_object('kind','practice','sections','[]'::jsonb,'instructions','','format_label',''))) from public.mr_papers p where p.id=p_paper_id);
end; $$;

create or replace function public.get_offline_answer_detail(p_result_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.mr_offline_results;
begin
 select * into o from public.mr_offline_results where id=p_result_id;
 if o.id is null or not myrank_private.can_assign(o.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 return jsonb_build_object('result',to_jsonb(o),'items',(select jsonb_agg(jsonb_build_object('question_version_id',i->>'id','stem',i->>'stem','options',i->'options','answer',r.answer,'recorded',r.result_id is not null,'correct_answer',k->>'correct_answer','is_correct',r.is_correct) order by (i->>'position')::integer)
 from public.mr_print_manifests m cross join lateral jsonb_array_elements(m.content_manifest) i
 join myrank_private.print_keys p on p.manifest_id=m.id cross join lateral jsonb_array_elements(p.answer_pack) k
 left join public.mr_offline_item_responses r on r.result_id=o.id and r.question_version_id=(i->>'id')::uuid
 where m.id=o.manifest_id and k->>'question_version_id'=i->>'id'),
 'history',(select coalesce(jsonb_agg(to_jsonb(h) order by recorded_at desc),'[]') from public.mr_offline_answer_history h where h.result_id=o.id));
end; $$;

create function public.correct_offline_answers(p_result_id uuid,p_answers jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.mr_offline_results;m public.mr_print_manifests;v_key jsonb;v_score integer;
begin
 select * into o from public.mr_offline_results where id=p_result_id for update;
 if o.id is null or not myrank_private.can_assign(o.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_reason is null or length(trim(p_reason)) not between 10 and 1000 then raise exception 'Explain the answer correction'; end if;
 select * into m from public.mr_print_manifests where id=o.manifest_id;
 if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers)<>m.max_score or (select count(distinct value->>'question_version_id') from jsonb_array_elements(p_answers))<>m.max_score then raise exception 'Record one answer or blank for each question'; end if;
 if exists(select 1 from jsonb_array_elements(p_answers) x where not exists(select 1 from jsonb_array_elements(m.content_manifest) q where q->>'id'=x->>'question_version_id') or coalesce(x->>'answer','') not in ('','A','B','C','D')) then raise exception 'Invalid paper answers'; end if;
 select answer_pack into v_key from myrank_private.print_keys where manifest_id=m.id;
 select count(*) filter(where a->>'answer'=k->>'correct_answer') into v_score from jsonb_array_elements(p_answers) a join jsonb_array_elements(v_key) k on k->>'question_version_id'=a->>'question_version_id';
 insert into public.mr_offline_answer_history(result_id,answers,reason,recorded_by)
 select o.id,coalesce(jsonb_agg(to_jsonb(r)),'[]'),trim(p_reason),auth.uid() from public.mr_offline_item_responses r where r.result_id=o.id;
 delete from public.mr_offline_item_responses where result_id=o.id;
 update public.mr_offline_results set raw_score=v_score,verified_at=null,verified_by=null,note=left('Answer correction: '||trim(p_reason),1000) where id=o.id;
 insert into public.mr_offline_item_responses(result_id,question_version_id,answer,is_correct)
 select o.id,(a->>'question_version_id')::uuid,nullif(a->>'answer',''),coalesce(a->>'answer'=k->>'correct_answer',false) from jsonb_array_elements(p_answers) a join jsonb_array_elements(v_key) k on k->>'question_version_id'=a->>'question_version_id';
 delete from public.mr_reward_events where source='offline_adult_verified' and source_id=o.id;
 perform myrank_private.audit('offline.answers_corrected',o.id,o.learner_id,jsonb_build_object('previous_raw_score',o.raw_score,'raw_score',v_score,'reason',trim(p_reason)));
 return jsonb_build_object('id',o.id,'raw_score',v_score,'max_score',o.max_score,'verified',false);
end; $$;

-- Retain participation in each controlled export so later privacy reviews can find copies.
create table myrank_private.training_export_members (
 export_id uuid not null references myrank_private.training_exports(id),learner_id uuid not null references public.mr_learners(id),primary key(export_id,learner_id)
);
revoke all on myrank_private.training_export_members from public,anon,authenticated;
alter function public.export_response_training_set(text,jsonb,text) set schema myrank_private;
alter function myrank_private.export_response_training_set(text,jsonb,text) rename to export_training_base;
revoke all on function myrank_private.export_training_base(text,jsonb,text) from public,anon,authenticated;
create function public.export_response_training_set(p_protocol text,p_context jsonb,p_validation_context text) returns jsonb language plpgsql security definer set search_path='' as $$
declare b jsonb;v_id uuid;v_salt text;
begin
 b:=myrank_private.export_training_base(p_protocol,p_context,p_validation_context);
 v_id:=((b->>'dataset_json')::jsonb->>'training_export_id')::uuid;
 select secret into v_salt from myrank_private.training_salt where id;
 insert into myrank_private.training_export_members(export_id,learner_id)
 select distinct v_id,l.id from public.mr_learners l join jsonb_array_elements((b->>'dataset_json')::jsonb->'rows') r on r->>'learner_id'=encode(extensions.digest(l.id::text||v_salt,'sha256'),'hex');
 return b;
end; $$;

alter function public.export_learner_data(uuid) set schema myrank_private;
alter function myrank_private.export_learner_data(uuid) rename to export_learning_base;
revoke all on function myrank_private.export_learning_base(uuid) from public,anon,authenticated;
create function public.export_learner_data(p_learner_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare b jsonb;
begin
 b:=myrank_private.export_learning_base(p_learner_id);
 return b||jsonb_build_object('response_process_reviews',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_response_process_reviews r join public.mr_attempts a on a.id=r.attempt_id where a.learner_id=p_learner_id),
 'training_exports',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'exported_at',e.exported_at,'protocol',e.protocol,'source',e.source)),'[]') from myrank_private.training_exports e join myrank_private.training_export_members m on m.export_id=e.id where m.learner_id=p_learner_id));
end; $$;
revoke all on function public.get_learning_evidence(uuid),public.get_assessment_configuration(uuid),public.correct_offline_answers(uuid,jsonb,text),public.export_response_training_set(text,jsonb,text),public.export_learner_data(uuid) from public,anon,authenticated;
grant execute on function public.get_learning_evidence(uuid),public.get_assessment_configuration(uuid),public.correct_offline_answers(uuid,jsonb,text),public.export_response_training_set(text,jsonb,text),public.export_learner_data(uuid) to authenticated;
revoke all on function myrank_private.snapshot_learning_year() from public,anon,authenticated;
