create function public.get_learning_recommendations(p_learner_id uuid,p_skills text[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform myrank_private.require_learner(p_learner_id,null,false);
 if p_skills is null or coalesce(array_length(p_skills,1),0)>12 or exists(select 1 from unnest(p_skills) s where s is null or length(s) not between 1 and 100) then raise exception 'Choose up to twelve specific skills'; end if;
 return (with exposed as materialized (
  select distinct v.question_id from public.mr_attempts a join myrank_private.attempt_keys k on k.attempt_id=a.id join public.mr_question_versions v on v.id=k.question_version_id where a.learner_id=p_learner_id and a.status='submitted'
  union
  select distinct v.question_id from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id cross join lateral jsonb_array_elements(m.content_manifest) i join public.mr_question_versions v on v.id=(i->>'id')::uuid where o.learner_id=p_learner_id and o.verified_at is not null
 ), candidates as (
  select s.skill,p.id,p.title,p.subject,p.is_sample,count(*) as question_count,
   count(*) filter(where q.skill=s.skill and e.question_id is null) as fresh_skill_questions,
   count(*) filter(where q.skill=s.skill) as skill_questions
  from (select distinct unnest(p_skills) as skill) s cross join public.mr_papers p
  join public.mr_paper_items i on i.paper_id=p.id join public.mr_question_versions v on v.id=i.question_version_id join public.mr_questions q on q.id=v.question_id
  left join public.mr_assessment_settings c on c.paper_id=p.id left join exposed e on e.question_id=q.id
  where p.status='published' and coalesce(c.kind,'practice')<>'mock'
   and not exists(select 1 from public.mr_paper_items i2 join public.mr_question_versions v2 on v2.id=i2.question_version_id where i2.paper_id=p.id and v2.status<>'published')
  group by s.skill,p.id,p.title,p.subject,p.is_sample
 ), ranked as (
  select *,row_number() over(partition by skill order by is_sample,fresh_skill_questions::numeric/question_count desc,least(fresh_skill_questions,8) desc,question_count,id) as rank
  from candidates where fresh_skill_questions>0
 ) select coalesce(jsonb_agg(to_jsonb(r)-'rank'),'[]') from ranked r where rank<=3);
end; $$;
revoke all on function public.get_learning_recommendations(uuid,text[]) from public,anon,authenticated;
grant execute on function public.get_learning_recommendations(uuid,text[]) to authenticated;

notify pgrst,'reload schema';
