alter function myrank_private.attempt_payload(uuid) rename to attempt_visible_payload_base;
revoke all on function myrank_private.attempt_visible_payload_base(uuid) from public,anon,authenticated;
create function myrank_private.attempt_assessment_payload_raw(p_attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select myrank_private.attempt_payload_base(p_attempt_id)||jsonb_build_object('server_now',now(),
 'sections',(select coalesce(jsonb_agg(to_jsonb(s) order by section_index),'[]') from public.mr_attempt_sections s where attempt_id=p_attempt_id),
 'assessment',coalesce((select jsonb_build_object('kind',c.kind,'format_label',c.format_label,'instructions',c.instructions) from public.mr_attempt_context c where c.attempt_id=p_attempt_id),jsonb_build_object('kind','practice','format_label','','instructions','')));
$$;
revoke all on function myrank_private.attempt_assessment_payload_raw(uuid) from public,anon,authenticated;
-- Replace the old function OID as well: callers with a warm cached plan must
-- receive the same content boundary as newly compiled callers.
create or replace function myrank_private.attempt_visible_payload_base(p_attempt_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b jsonb;s public.mr_attempt_sections;v_questions jsonb;
begin
 b:=myrank_private.attempt_assessment_payload_raw(p_attempt_id);
 if b->'attempt'->>'status'='in_progress' and exists(select 1 from public.mr_attempt_sections where attempt_id=p_attempt_id) then
  select * into s from public.mr_attempt_sections where attempt_id=p_attempt_id and closed_at is null order by section_index limit 1;
  select coalesce(jsonb_agg(case when s.started_at is not null and (q->>'position')::integer between s.first_position and s.last_position then q else jsonb_build_object('id',q->>'id','position',(q->>'position')::integer,'locked',true) end order by (q->>'position')::integer),'[]') into v_questions from jsonb_array_elements(b->'questions') q;
  b:=b||jsonb_build_object('questions',v_questions);
 end if;
 return b;
end; $$;
create function myrank_private.attempt_payload(p_attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$ select myrank_private.attempt_visible_payload_base(p_attempt_id); $$;
revoke all on function myrank_private.attempt_payload(uuid) from public,anon,authenticated;
-- The original public getter predates the first payload wrapper. Refresh its
-- body in place so an older cached reference cannot skip the new boundary.
create or replace function public.get_attempt(p_attempt_id uuid,p_child_token text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.mr_attempts;
begin
 select * into a from public.mr_attempts where id=p_attempt_id;
 if a.id is null then raise exception 'Attempt unavailable' using errcode='42501'; end if;
 perform myrank_private.require_learner(a.learner_id,p_child_token,false);
 return myrank_private.attempt_payload(a.id);
end; $$;
revoke all on function public.get_attempt(uuid,text) from public,anon,authenticated;
grant execute on function public.get_attempt(uuid,text) to anon,authenticated;
notify pgrst,'reload schema';
