create function public.list_editorial_page(p_status text default '',p_subject text default '',p_search text default '',p_page integer default 1,p_limit integer default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_total integer;
begin
 perform myrank_private.require_role(array['admin','editor']);
 if p_page is null or p_page<1 or p_page>50000 or p_limit is null or p_limit not between 1 and 50 or length(p_search)>100 or p_status not in ('','draft','review','approved','published','withdrawn','rejected') then raise exception 'Invalid editorial page'; end if;
 select count(*) into v_total from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id where (p_status='' or v.status=p_status) and (p_subject='' or c.subject=p_subject) and (p_search='' or v.stem ilike '%'||p_search||'%' or c.skill ilike '%'||p_search||'%');
 return jsonb_build_object('questions',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
 select v.*,c.subject,c.skill,c.difficulty,k.correct_answer,k.explanation from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id join myrank_private.answer_keys k on k.question_version_id=v.id
 where (p_status='' or v.status=p_status) and (p_subject='' or c.subject=p_subject) and (p_search='' or v.stem ilike '%'||p_search||'%' or c.skill ilike '%'||p_search||'%') order by v.created_at desc,v.id offset (p_page-1)*p_limit limit p_limit) q),
 'total',v_total,'page',p_page,'limit',p_limit,'counts',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from public.mr_question_versions group by status) s),
 'papers',(select coalesce(jsonb_agg(to_jsonb(p) order by created_at desc),'[]') from public.mr_papers p));
end; $$;
create function public.get_editorial_question(p_version_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin','editor']);
 return (select to_jsonb(v)||jsonb_build_object('subject',c.subject,'skill',c.skill,'difficulty',c.difficulty,'correct_answer',k.correct_answer,'explanation',k.explanation) from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id join myrank_private.answer_keys k on k.question_version_id=v.id where v.id=p_version_id);
end; $$;
create function public.get_published_question_choices(p_subject text default '',p_search text default '',p_page integer default 1,p_limit integer default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_role(array['admin','editor']);
 if p_page is null or p_page<1 or p_page>50000 or p_limit is null or p_limit not between 1 and 50 or length(p_search)>100 then raise exception 'Invalid question-choice page'; end if;
 return jsonb_build_object('questions',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
 select v.id,v.stem,v.version,v.is_sample,c.subject,c.skill from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id where v.status='published' and (p_subject='' or c.subject=p_subject) and (p_search='' or v.stem ilike '%'||p_search||'%' or c.skill ilike '%'||p_search||'%') order by c.subject,c.skill,v.id offset (p_page-1)*p_limit limit p_limit) q),
 'total',(select count(*) from public.mr_question_versions v join public.mr_questions c on c.id=v.question_id where v.status='published' and (p_subject='' or c.subject=p_subject) and (p_search='' or v.stem ilike '%'||p_search||'%' or c.skill ilike '%'||p_search||'%')),'page',p_page,'limit',p_limit);
end; $$;
revoke all on function public.list_editorial_page(text,text,text,integer,integer),public.get_editorial_question(uuid),public.get_published_question_choices(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.list_editorial_page(text,text,text,integer,integer),public.get_editorial_question(uuid),public.get_published_question_choices(text,text,integer,integer) to authenticated;
notify pgrst,'reload schema';
