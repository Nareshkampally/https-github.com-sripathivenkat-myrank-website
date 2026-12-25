begin;

-- The approved cohort and paper review are kept private. A paper alone cannot
-- enable readiness. The same cohort uses a common mark count and benchmark.
create table myrank_private.school_practice_papers (
  route_id text not null references myrank_private.school_routes(id),
  paper_id uuid not null references public.mr_papers(id),
  primary key(route_id,paper_id)
);
revoke all on myrank_private.school_practice_papers from public,anon,authenticated;

create table myrank_private.readiness_cohorts (
  id uuid primary key default gen_random_uuid(),
  route_id text not null references myrank_private.school_routes(id),
  intake_year integer not null,
  exam_language text not null check(exam_language in ('English','Gaeilge')),
  extra_time_percent integer not null check(extra_time_percent in (0,25,50,100)),
  max_marks integer not null check(max_marks>0),
  benchmark_marks integer not null check(benchmark_marks between 1 and max_marks),
  max_spread_marks integer not null check(max_spread_marks between 1 and max_marks),
  review_reference text not null check(length(trim(review_reference))>=12),
  withdrawn_at timestamptz
);
create unique index one_current_readiness_cohort
  on myrank_private.readiness_cohorts(route_id,intake_year,exam_language,extra_time_percent)
  where withdrawn_at is null;

create table myrank_private.readiness_forms (
  paper_id uuid primary key references public.mr_papers(id),
  cohort_id uuid not null references myrank_private.readiness_cohorts(id),
  approved_manifest jsonb not null,
  section_coverage text[] not null,
  approved_by uuid not null references public.mr_profiles(id),
  approved_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create table myrank_private.readiness_attempts (
  attempt_id uuid primary key references public.mr_attempts(id) on delete cascade,
  cohort_id uuid not null references myrank_private.readiness_cohorts(id),
  paper_id uuid not null references myrank_private.readiness_forms(paper_id)
);
revoke all on myrank_private.readiness_cohorts,myrank_private.readiness_forms,myrank_private.readiness_attempts
 from public,anon,authenticated;

create function myrank_private.school_form_manifest(p_paper_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('sections',s.sections,'questions',(
    select jsonb_agg(jsonb_build_object('id',i.question_version_id,'position',i.position) order by i.position)
    from public.mr_paper_items i where i.paper_id=p.id))
  from public.mr_papers p join public.mr_assessment_settings s on s.paper_id=p.id
  where p.id=p_paper_id and p.status='published' and not p.is_sample
    and s.kind='mock' and s.reviewed_by is not null
    and exists(select 1 from public.mr_paper_items i where i.paper_id=p.id)
    and not exists(
      select 1 from public.mr_paper_items i
      join public.mr_question_versions q on q.id=i.question_version_id
      where i.paper_id=p.id and (q.status<>'published' or q.is_sample or q.approved_by is null)
    );
$$;

create function public.review_school_mock(p_cohort_id uuid,p_paper_id uuid,p_sections text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_cohort myrank_private.readiness_cohorts;
  v_route myrank_private.school_routes;
  v_manifest jsonb;
  v_reviewer uuid:=auth.uid();
begin
  perform myrank_private.require_role(array['admin']);
  select * into v_cohort from myrank_private.readiness_cohorts where id=p_cohort_id and withdrawn_at is null for update;
  select * into v_route from myrank_private.school_routes where id=v_cohort.route_id;
  v_manifest:=myrank_private.school_form_manifest(p_paper_id);
  if v_manifest is null or v_cohort.id is null or p_sections is null
    or not (v_route.required_sections <@ p_sections and p_sections <@ v_route.required_sections)
    or cardinality(p_sections)<>cardinality(v_route.required_sections)
    or jsonb_array_length(v_manifest->'questions')<>v_cohort.max_marks then
    raise exception 'A published, reviewed mock with the required coverage and cohort mark count is needed.';
  end if;
  -- The approved cohort measures MyRank timed skills practice. It cannot
  -- certify a full official exam. CSSE's writing coverage is currently absent.
  if v_route.id='csse' then
    raise exception 'Full CSSE mock readiness requires reviewed written-answer scoring.';
  end if;
  if exists(select 1 from public.mr_assessment_settings where paper_id=p_paper_id and reviewed_by=v_reviewer) then
    raise exception 'A second reviewer must approve this readiness form.';
  end if;
  insert into myrank_private.readiness_forms(paper_id,cohort_id,approved_manifest,section_coverage,approved_by)
    values(p_paper_id,p_cohort_id,v_manifest,p_sections,v_reviewer);
  perform myrank_private.audit('school_mock.reviewed',p_paper_id,null,jsonb_build_object('cohort_id',p_cohort_id));
  return jsonb_build_object('approved',true);
end;
$$;

create function myrank_private.capture_school_mock()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_cohort uuid;
begin
  -- Child sessions carry a scoped token with no adult identity.
  if new.mode<>'timed' or auth.uid() is not null then return new; end if;
  select c.id into v_cohort
    from myrank_private.readiness_forms f
    join myrank_private.readiness_cohorts c on c.id=f.cohort_id
    join myrank_private.learner_school_plans p on p.learner_id=new.learner_id
    where f.paper_id=new.paper_id and f.withdrawn_at is null and c.withdrawn_at is null
    and p.intake_year=c.intake_year and c.exam_language=(case when c.route_id='csse' then 'English' else p.exam_language end)
    and cardinality(p.school_ids)>=3 and c.extra_time_percent=new.extra_time_percent
    and exists(select 1 from myrank_private.schools s where s.id=any(p.school_ids) and s.learning_route=c.route_id)
    and f.approved_manifest=myrank_private.school_form_manifest(f.paper_id)
    and f.approved_manifest->'questions'=(
      select jsonb_agg(jsonb_build_object('id',q->'id','position',q->'position') order by (q->>'position')::integer)
      from jsonb_array_elements(new.content_manifest) q
    );
  if v_cohort is null then return new; end if;
  if exists (
    select 1 from jsonb_array_elements(new.content_manifest) item
    where exists (
      select 1 from public.mr_attempts prior
      cross join lateral jsonb_array_elements(prior.content_manifest) seen
      where prior.learner_id=new.learner_id and prior.id<>new.id
      and seen->>'question_id'=item->>'question_id'
    ) or exists (
      select 1 from public.mr_offline_results o join public.mr_print_manifests m on m.id=o.manifest_id
      cross join lateral jsonb_array_elements(m.content_manifest) seen
      join public.mr_question_versions v on v.id=(seen->>'id')::uuid
      where o.learner_id=new.learner_id and v.question_id=(item->>'question_id')::uuid
    )
  ) then return new; end if;
  insert into myrank_private.readiness_attempts values(new.id,v_cohort,new.paper_id);
  return new;
end;
$$;
create trigger capture_school_mock after insert on public.mr_attempts
 for each row execute function myrank_private.capture_school_mock();

create function myrank_private.school_route_evidence(p_learner_id uuid,p_route_id text,p_intake_year integer,p_language text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  v_cohort myrank_private.readiness_cohorts;
  v_records jsonb;
  v_count integer;
  v_low integer;
  v_high integer;
  v_status text;
begin
  select * into v_cohort from myrank_private.readiness_cohorts
    where route_id=p_route_id and intake_year=p_intake_year and exam_language=(case when p_route_id='csse' then 'English' else p_language end) and withdrawn_at is null
    and extra_time_percent=coalesce((select extra_time_percent from public.mr_learner_settings where learner_id=p_learner_id),0);
  if v_cohort.id is null then
    return jsonb_build_object('state','unavailable','required',3,'completed',0,'recent','[]'::jsonb);
  end if;
  with eligible as (
    select a.id,a.title,a.submitted_at,a.raw_score,a.max_score,
      row_number() over(partition by (a.started_at at time zone 'Europe/London')::date order by a.submitted_at desc,a.id) as day_rank
    from myrank_private.readiness_attempts r
    join myrank_private.readiness_forms f on f.paper_id=r.paper_id
    join public.mr_attempts a on a.id=r.attempt_id
    join public.mr_attempt_context context on context.attempt_id=a.id
    where r.cohort_id=v_cohort.id and a.learner_id=p_learner_id and f.withdrawn_at is null
      and myrank_private.school_form_manifest(f.paper_id)=f.approved_manifest
      and context.configuration_snapshot->'sections'=f.approved_manifest->'sections'
      and a.status='submitted' and a.submitted_at>=now()-interval '90 days' and a.help_used=0
      and a.raw_score is not null and a.max_score=v_cohort.max_marks
      and exists(select 1 from public.mr_attempt_sections s where s.attempt_id=a.id)
      and not exists(select 1 from public.mr_attempt_sections s where s.attempt_id=a.id and (s.started_at is null or s.closed_at is null))
      and not exists(select 1 from public.mr_attempt_context_notes n where n.attempt_id=a.id
        and n.category in ('interruption','external_help','technical_problem','review_requested'))
  ), recent as (
    select id,title,submitted_at,raw_score,max_score from eligible where day_rank=1
    order by submitted_at desc,id limit 3
  )
  select coalesce(jsonb_agg(to_jsonb(recent) order by submitted_at desc,id),'[]'),count(*),min(raw_score),max(raw_score)
    into v_records,v_count,v_low,v_high from recent;
  v_status:=case when v_count<3 then 'collecting'
    when v_high-v_low>v_cohort.max_spread_marks then 'variable' else 'ready' end;
  return jsonb_build_object('state',v_status,'required',3,'completed',v_count,'recent',v_records,
    'observed_low',v_low,'observed_high',v_high,'max_marks',v_cohort.max_marks,
    'benchmark',case when v_status='ready' then v_cohort.benchmark_marks else null end,
    'next_paper_id',(select f.paper_id from myrank_private.readiness_forms f
      where f.cohort_id=v_cohort.id and f.withdrawn_at is null
      and myrank_private.school_form_manifest(f.paper_id)=f.approved_manifest
      and not exists(select 1 from public.mr_attempts a where a.paper_id=f.paper_id and a.learner_id=p_learner_id)
      order by f.approved_at,f.paper_id limit 1));
end;
$$;

create function public.get_school_readiness(p_learner_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  v_plan myrank_private.learner_school_plans;
  v_owner boolean;
  v_credential text;
begin
  perform myrank_private.require_role(array['parent']);
  if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
  select * into v_plan from myrank_private.learner_school_plans where learner_id=p_learner_id;
  select exists(select 1 from public.mr_parent_learner_links where learner_id=p_learner_id
    and parent_id=auth.uid() and relationship='owner' and status='active') into v_owner;
  if v_owner then
    select username into v_credential from myrank_private.child_credentials where learner_id=p_learner_id;
  end if;
  return jsonb_build_object('plan',to_jsonb(v_plan)-'learner_id','owner',v_owner,'credential_username',v_credential,
    'schools',(
      with selected as (
        select s.*,u.position
        from unnest(v_plan.school_ids) with ordinality u(id,position) join myrank_private.schools s using(id)
      ), route_evidence as materialized (
        select r.id,myrank_private.school_route_evidence(p_learner_id,r.id,v_plan.intake_year,v_plan.exam_language) evidence
        from myrank_private.school_routes r
        where cardinality(v_plan.school_ids)>=3 and exists(select 1 from selected s where s.learning_route=r.id)
      )
      select coalesce(jsonb_agg(to_jsonb(s)-'position'||jsonb_build_object(
        'format_note',r.format_note,'reference_intake',r.reference_intake,'exam_source',r.source_url,'evidence',e.evidence
      ) order by s.position),'[]')
      from selected s left join myrank_private.school_routes r on r.id=s.learning_route
      left join route_evidence e on e.id=s.learning_route
    ));
end;
$$;

create function public.get_target_practice(p_child_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_learner uuid:=myrank_private.child_learner(p_child_token);
begin
  return (
    with plan as materialized (
      select * from myrank_private.learner_school_plans where learner_id=v_learner and cardinality(school_ids)>=3
    ), tracks as materialized (
      select r.id,r.title,r.practice_skills,p.exam_language,
        myrank_private.school_route_evidence(v_learner,r.id,p.intake_year,p.exam_language)->>'next_paper_id' as next_mock
      from plan p cross join myrank_private.school_routes r
      where exists(select 1 from myrank_private.schools s where s.id=any(p.school_ids) and s.learning_route=r.id)
    ), exposed as materialized (
      select v.question_id
      from public.mr_attempts a
      cross join lateral jsonb_array_elements(a.content_manifest) q
      join public.mr_question_versions v on v.id=(q->>'id')::uuid
      where a.learner_id=v_learner
      union
      select v.question_id from public.mr_offline_results o
      join public.mr_print_manifests m on m.id=o.manifest_id
      cross join lateral jsonb_array_elements(m.content_manifest) q
      join public.mr_question_versions v on v.id=(q->>'id')::uuid
      where o.learner_id=v_learner
    ), results as materialized (
      select k.question_version_id,a.submitted_at,coalesce(res.answer=k.correct_answer,false) correct
      from public.mr_attempts a join myrank_private.attempt_keys k on k.attempt_id=a.id
      left join public.mr_responses res on res.attempt_id=a.id and res.question_version_id=k.question_version_id
      where a.learner_id=v_learner and a.status='submitted' and a.help_used=0
      and a.submitted_at>=now()-interval '90 days'
      and not exists(select 1 from public.mr_attempt_context_notes n where n.attempt_id=a.id
        and n.category in ('interruption','external_help','technical_problem','review_requested'))
    ), skills as (
      select q.skill,count(*) filter(where not results.correct) as gaps
      from (select distinct on (question_version_id) * from results order by question_version_id,submitted_at desc) results
      join public.mr_question_versions v on v.id=results.question_version_id join public.mr_questions q on q.id=v.question_id
      group by q.skill
    ), candidates as (
      select t.id,p.id paper_id,p.subject,sp.paper_id is not null as route_pack,
        count(*) filter(where q.skill=any(t.practice_skills) and seen.question_id is null) as fresh,
        sum(coalesce(k.gaps,0)) filter(where q.skill=any(t.practice_skills) and seen.question_id is null) as need
      from tracks t cross join public.mr_papers p
      join public.mr_paper_items i on i.paper_id=p.id join public.mr_question_versions v on v.id=i.question_version_id
      join public.mr_questions q on q.id=v.question_id
      left join public.mr_assessment_settings cfg on cfg.paper_id=p.id
      left join myrank_private.school_practice_papers sp on sp.paper_id=p.id and sp.route_id=t.id
      left join exposed seen on seen.question_id=q.id
      left join skills k on k.skill=q.skill
      where p.status='published' and coalesce(cfg.kind,'practice')='practice'
      and not exists(select 1 from myrank_private.school_practice_papers other where other.paper_id=p.id and other.route_id<>t.id)
      and not exists(select 1 from public.mr_paper_items ii join public.mr_question_versions vv on vv.id=ii.question_version_id
        where ii.paper_id=p.id and vv.status<>'published')
      and (p.subject='Mathematics' or (p.subject='English' and (t.id<>'seag' or t.exam_language='English')))
      group by t.id,p.id,p.subject,sp.paper_id
    ), ranked as (
      select *,row_number() over(partition by id,subject order by need desc,route_pack desc,fresh desc,paper_id) rank
      from candidates where fresh>0
    )
    select coalesce(jsonb_agg(jsonb_build_object('route',t.title,'mock_id',t.next_mock,
      'paper_ids',(select coalesce(jsonb_agg(r.paper_id order by r.need desc,r.route_pack desc,r.fresh desc,r.paper_id),'[]')
        from ranked r where r.id=t.id and r.rank<=2)) order by t.title),'[]')
    from tracks t
  );
end;
$$;

revoke all on function public.review_school_mock(uuid,uuid,text[]),public.get_school_readiness(uuid),
 public.get_target_practice(text) from public,anon,authenticated;
grant execute on function public.review_school_mock(uuid,uuid,text[]),public.get_school_readiness(uuid) to authenticated;
grant execute on function public.get_target_practice(text) to anon,authenticated;

notify pgrst,'reload schema';
commit;
