create table public.mr_attempt_context_notes (
 id uuid primary key default gen_random_uuid(),attempt_id uuid not null references public.mr_attempts(id) on delete cascade,
 category text not null check(category in ('interruption','external_help','technical_problem','review_requested','no_change')),
 note text not null check(length(note) between 10 and 500),recorded_by uuid not null references public.mr_profiles(id),created_at timestamptz not null default now()
);
alter table public.mr_attempt_context_notes enable row level security;
revoke all on public.mr_attempt_context_notes from public,anon,authenticated;
create table public.mr_offline_answer_history (
 id uuid primary key default gen_random_uuid(),result_id uuid not null references public.mr_offline_results(id) on delete cascade,
 answers jsonb not null,reason text not null,recorded_by uuid not null references public.mr_profiles(id),recorded_at timestamptz not null default now()
);
alter table public.mr_offline_answer_history enable row level security;
revoke all on public.mr_offline_answer_history from public,anon,authenticated;

create function public.record_attempt_context(p_attempt_id uuid,p_category text,p_note text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.mr_attempts;v_id uuid;
begin
 select * into a from public.mr_attempts where id=p_attempt_id;
 if a.id is null or not myrank_private.can_assign(a.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_category not in ('interruption','external_help','technical_problem','review_requested','no_change') or length(trim(p_note)) not between 10 and 500 then raise exception 'Choose a context and add a short explanation'; end if;
 insert into public.mr_attempt_context_notes(attempt_id,category,note,recorded_by) values(a.id,p_category,trim(p_note),auth.uid()) returning id into v_id;
 perform myrank_private.audit('attempt.context_recorded',a.id,a.learner_id,jsonb_build_object('category',p_category,'note_id',v_id));
 return jsonb_build_object('id',v_id);
end; $$;

create function public.get_question_features(p_version_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin','editor']);
 return (select to_jsonb(f) from public.mr_question_features f where question_version_id=p_version_id);
end; $$;
create function public.get_learning_model_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 return jsonb_build_object('models',(select coalesce(jsonb_agg(to_jsonb(m) order by approved_at desc),'[]') from public.mr_behaviour_models m));
end; $$;
create function public.deactivate_behaviour_model(p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin']);
 if length(trim(p_reason))<20 then raise exception 'Record why this model is being deactivated'; end if;
 update public.mr_behaviour_models set active=false where active;
 perform myrank_private.audit('model.deactivated',null,null,jsonb_build_object('reason',left(p_reason,1000)));
 return jsonb_build_object('active',false);
end; $$;

create function public.get_offline_answer_detail(p_result_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o public.mr_offline_results;
begin
 select * into o from public.mr_offline_results where id=p_result_id;
 if o.id is null or not myrank_private.can_assign(o.learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
 return jsonb_build_object('result',to_jsonb(o),'items',(select coalesce(jsonb_agg(jsonb_build_object('question_version_id',r.question_version_id,'stem',q.stem,'options',q.options,'answer',r.answer,'correct_answer',k.item->>'correct_answer','is_correct',r.is_correct) order by (k.item->>'position')::integer),'[]')
 from public.mr_offline_item_responses r join public.mr_question_versions q on q.id=r.question_version_id
 cross join myrank_private.print_keys p cross join lateral jsonb_array_elements(p.answer_pack) k(item)
 where r.result_id=o.id and p.manifest_id=o.manifest_id and k.item->>'question_version_id'=r.question_version_id::text));
end; $$;

create function myrank_private.invalidate_offline_breakdown() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.raw_score is distinct from old.raw_score and exists(select 1 from public.mr_offline_item_responses where result_id=old.id) then
  insert into public.mr_offline_answer_history(result_id,answers,reason,recorded_by)
  select old.id,coalesce(jsonb_agg(to_jsonb(r)),'[]'),'Total score changed; prior breakdown withdrawn',coalesce(new.recorded_by,old.recorded_by) from public.mr_offline_item_responses r where r.result_id=old.id;
  delete from public.mr_offline_item_responses where result_id=old.id;
 end if;
 return new;
end; $$;
create trigger invalidate_offline_detail before update of raw_score on public.mr_offline_results for each row execute function myrank_private.invalidate_offline_breakdown();

alter function public.get_learning_evidence(uuid) set schema myrank_private;
alter function myrank_private.get_learning_evidence(uuid) rename to learning_evidence_base;
revoke all on function myrank_private.learning_evidence_base(uuid) from public,anon,authenticated;
create function public.get_learning_evidence(p_learner_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb;v_items jsonb;
begin
 b:=myrank_private.learning_evidence_base(p_learner_id);
 select coalesce(jsonb_agg(item||jsonb_build_object('context_note',(select jsonb_build_object('category',n.category,'note',n.note,'recorded_at',n.created_at,'by',p.display_name) from public.mr_attempt_context_notes n join public.mr_profiles p on p.id=n.recorded_by where n.attempt_id=(item->>'attempt_id')::uuid order by n.created_at desc,n.id desc limit 1),'prerequisites',coalesce(f.prerequisites,'{}'::text[]))),'[]') into v_items
 from jsonb_array_elements(b->'observations') item left join public.mr_question_features f on f.question_version_id=(item->>'question_version_id')::uuid;
 return b||jsonb_build_object('observations',v_items);
end; $$;

alter function public.export_learner_data(uuid) set schema myrank_private;
alter function myrank_private.export_learner_data(uuid) rename to export_learner_base;
revoke all on function myrank_private.export_learner_base(uuid) from public,anon,authenticated;
create function public.export_learner_data(p_learner_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare b jsonb;
begin
 b:=myrank_private.export_learner_base(p_learner_id);
 return b||jsonb_build_object(
 'learning_events',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from public.mr_learning_events e join public.mr_attempts a on a.id=e.attempt_id where a.learner_id=p_learner_id),
 'answer_history',(select coalesce(jsonb_agg(to_jsonb(h)),'[]') from public.mr_answer_history h join public.mr_attempts a on a.id=h.attempt_id where a.learner_id=p_learner_id),
 'assessment_context',(select coalesce(jsonb_agg(to_jsonb(c)),'[]') from public.mr_attempt_context c join public.mr_attempts a on a.id=c.attempt_id where a.learner_id=p_learner_id),
 'context_notes',(select coalesce(jsonb_agg(to_jsonb(n)),'[]') from public.mr_attempt_context_notes n join public.mr_attempts a on a.id=n.attempt_id where a.learner_id=p_learner_id),
 'offline_answers',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_offline_item_responses r join public.mr_offline_results o on o.id=r.result_id where o.learner_id=p_learner_id),
 'offline_answer_history',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from public.mr_offline_answer_history r join public.mr_offline_results o on o.id=r.result_id where o.learner_id=p_learner_id));
end; $$;
revoke all on function public.get_learning_evidence(uuid),public.export_learner_data(uuid),public.record_attempt_context(uuid,text,text),public.get_question_features(uuid),public.get_learning_model_status(),public.deactivate_behaviour_model(text),public.get_offline_answer_detail(uuid) from public,anon,authenticated;
grant execute on function public.get_learning_evidence(uuid),public.export_learner_data(uuid),public.record_attempt_context(uuid,text,text),public.get_question_features(uuid),public.get_learning_model_status(),public.deactivate_behaviour_model(text),public.get_offline_answer_detail(uuid) to authenticated;
revoke all on function myrank_private.invalidate_offline_breakdown() from public,anon,authenticated;
