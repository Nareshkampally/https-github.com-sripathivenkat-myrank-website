-- Preserve historical marks while preventing withdrawn content from driving a
-- fresh learning recommendation or an unsupported misconception judgement.
alter function public.get_progress(uuid,text) set schema myrank_private;
alter function myrank_private.get_progress(uuid,text) rename to progress_evidence_base;
revoke all on function myrank_private.progress_evidence_base(uuid,text) from public,anon,authenticated;
create function public.get_progress(p_learner_id uuid,p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb;v_mistakes jsonb;
begin
 b:=myrank_private.progress_evidence_base(p_learner_id,p_child_token);
 select coalesce(jsonb_agg(m),'[]') into v_mistakes from jsonb_array_elements(b->'mistakes') m join public.mr_question_versions q on q.id=(m->>'question_version_id')::uuid where q.status<>'withdrawn';
 return b||jsonb_build_object('mistakes',v_mistakes);
end; $$;
revoke all on function public.get_progress(uuid,text) from public,anon,authenticated;
grant execute on function public.get_progress(uuid,text) to anon,authenticated;
notify pgrst,'reload schema';
