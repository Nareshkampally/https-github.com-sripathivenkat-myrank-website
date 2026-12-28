-- Phase 23: AI Tutor 3.0 & Personalised Learning Intelligence
-- Adds Mistake Intelligence RPCs (strictly scoped to submitted, owned attempts),
-- enhanced AI Revision Planner (never invents dates; retains parent approval),
-- and enriched Parent/Tutor AI summary with repeated misconceptions (zero private transcripts/notes).

-- 1. List recent incorrect responses from SUBMITTED attempts owned by the authorised learner
create or replace function public.list_learner_recent_mistakes(
  p_limit integer default 6,
  p_learner_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_lim integer := greatest(1, least(coalesce(p_limit, 6), 20));
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'attempt_id', row_data.attempt_id,
      'question_version_id', row_data.question_version_id,
      'subject', row_data.subject,
      'skill', row_data.skill,
      'difficulty', row_data.difficulty,
      'stem', row_data.stem,
      'given_answer', row_data.given_answer,
      'submitted_at', row_data.submitted_at
    ) order by row_data.submitted_at desc)
    from (
      select r.attempt_id,
             r.question_version_id,
             a.subject,
             q.skill,
             q.difficulty,
             qv.stem,
             r.answer as given_answer,
             a.submitted_at
      from public.mr_responses r
      join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
      join public.mr_question_versions qv on qv.id = r.question_version_id and qv.status = 'published'
      join public.mr_questions q on q.id = qv.question_id
      where coalesce(r.marks_awarded, 0) = 0
      order by a.submitted_at desc
      limit v_lim
    ) row_data
  ), '[]'::jsonb);
end $$;

-- 2. Mistake Intelligence Diagnosis
-- Keyed by composite primary key (attempt_id, question_version_id).
-- Only works for SUBMITTED attempts owned by the authorised learner.
-- Never claims certainty when evidence is insufficient.
-- Recommends one unseen similar published question via Phase 22's select_intelligent_practice_set().
create or replace function public.diagnose_learner_mistake(
  p_attempt_id uuid,
  p_question_version_id uuid,
  p_learner_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_resp record;
  v_obj_id uuid;
  v_obj_title text;
  v_repeat_count integer := 0;
  v_confidence text := 'insufficient_evidence';
  v_hypothesis text;
  v_explanation text;
  v_worked_example text;
  v_similar_set jsonb := '[]'::jsonb;
  v_similar jsonb := null;
  v_rec_id uuid;
  v_resp_key text := p_attempt_id::text || ':' || p_question_version_id::text;
begin
  select r.attempt_id,
         r.question_version_id,
         r.answer as given_answer,
         r.marks_awarded,
         a.learner_id,
         a.status as attempt_status,
         a.subject,
         qv.id as version_id,
         qv.stem,
         q.id as question_id,
         q.skill,
         q.difficulty,
         k.explanation as verified_explanation
  into v_resp
  from public.mr_responses r
  join public.mr_attempts a on a.id = r.attempt_id
  join public.mr_question_versions qv on qv.id = r.question_version_id
  join public.mr_questions q on q.id = qv.question_id
  left join myrank_private.answer_keys k on k.question_version_id = qv.id
  where r.attempt_id = p_attempt_id
    and r.question_version_id = p_question_version_id;

  if not found then
    raise exception 'Response not found' using errcode = 'P0002';
  end if;

  if v_resp.learner_id <> v_learner then
    raise exception 'Not authorised for this learner response' using errcode = '42501';
  end if;

  if v_resp.attempt_status <> 'submitted' then
    raise exception 'Mistake diagnosis is only available after the attempt is submitted' using errcode = '42501';
  end if;

  if coalesce(v_resp.marks_awarded, 0) > 0 then
    return jsonb_build_object(
      'attempt_id', v_resp.attempt_id,
      'question_version_id', v_resp.question_version_id,
      'is_mistake', false,
      'subject', v_resp.subject,
      'skill', v_resp.skill,
      'message', 'This answer was marked correct. Great work—try a stretch question next!'
    );
  end if;

  -- Map to the closest published curriculum objective in the same subject/skill
  select ob.id, ob.title into v_obj_id, v_obj_title
  from public.mr_learning_objectives ob
  join public.mr_curriculum_topics tp on tp.id = ob.topic_id and tp.subject = v_resp.subject
  join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.status = 'published'
  where lower(ob.skill) = lower(v_resp.skill)
     or ob.title ilike '%' || v_resp.skill || '%'
  order by (case when lower(ob.skill) = lower(v_resp.skill) then 0 else 1 end), wk.week_number
  limit 1;

  -- Evidence count: how many incorrect submitted responses exist in the same skill
  select count(*)::int into v_repeat_count
  from public.mr_responses r
  join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
  join public.mr_question_versions qv on qv.id = r.question_version_id
  join public.mr_questions q on q.id = qv.question_id
  where q.subject = v_resp.subject
    and q.skill = v_resp.skill
    and coalesce(r.marks_awarded, 0) = 0;

  if v_repeat_count >= 2 then
    v_confidence := 'supported_by_pattern';
    v_hypothesis := format(
      'You have missed %s questions on "%s" recently. This pattern suggests it is worth revising the core %s method before attempting more timed items.',
      v_repeat_count, v_resp.skill, v_resp.subject
    );
  else
    v_confidence := 'insufficient_evidence';
    v_hypothesis := 'There is only one recorded mistake on this skill so far, so we cannot be sure why it happened without seeing your working. Share your steps with the AI Tutor for a closer check.';
  end if;

  v_explanation := format(
    'In "%s" (%s), your submitted answer did not match the expected solution. Take one calm step back, re-read what the question asks for, and check the method below.',
    v_resp.skill, v_resp.subject
  );

  v_worked_example := coalesce(
    nullif(trim(v_resp.verified_explanation), ''),
    'Review the worked example in your matching MyRank textbook lesson before trying the similar question.'
  );

  -- Recommend a similar unseen published question (no answer key returned)
  v_similar_set := public.select_intelligent_practice_set(
    v_resp.subject,
    v_resp.difficulty,
    1,
    v_learner,
    p_child_token
  );
  if jsonb_array_length(v_similar_set) > 0 then
    v_similar := v_similar_set->0;
  end if;

  -- Record an explainable learning recommendation (deduplicated if already pending for this objective)
  if not exists (
    select 1 from public.mr_ai_recommendations rec
    where rec.learner_id = v_learner
      and rec.subject = v_resp.subject
      and rec.status = 'pending'
      and ((v_obj_id is not null and rec.objective_id = v_obj_id) or rec.evidence_refs->>'response_key' = v_resp_key)
  ) then
    insert into public.mr_ai_recommendations (
      learner_id, subject, objective_id, recommendation_type, reason, evidence_refs, difficulty, status
    ) values (
      v_learner,
      v_resp.subject,
      v_obj_id,
      'revision',
      left(format('Review "%s" (%s): %s', v_resp.skill, v_resp.subject, case when v_repeat_count >= 2 then v_repeat_count || ' recent mistakes recorded.' else 'revisit the worked example and try one similar question.' end), 990),
      jsonb_build_object(
        'response_key', v_resp_key,
        'skill', v_resp.skill,
        'repeat_count', v_repeat_count,
        'confidence', v_confidence
      ),
      'foundation',
      'pending'
    ) returning id into v_rec_id;
  end if;

  return jsonb_build_object(
    'attempt_id', v_resp.attempt_id,
    'question_version_id', v_resp.question_version_id,
    'is_mistake', true,
    'subject', v_resp.subject,
    'skill', v_resp.skill,
    'objective_id', v_obj_id,
    'objective_title', v_obj_title,
    'repeat_count', v_repeat_count,
    'confidence', v_confidence,
    'likely_misconception', v_hypothesis,
    'simple_explanation', v_explanation,
    'worked_example', v_worked_example,
    'recommended_question', v_similar,
    'recommendation_id', v_rec_id
  );
end $$;

-- 3. AI Revision Planner (balanced weekly revision; never invents exam dates; retains parent approval)
create or replace function public.generate_ai_revision_plan(
  p_week_number integer default 1,
  p_daily_minutes integer default 45,
  p_learner_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_plan_id uuid;
  v_mins integer := least(180, greatest(15, coalesce(p_daily_minutes, 45)));
  v_week integer := least(36, greatest(1, coalesce(p_week_number, 1)));
  v_upcoming_hw jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'homework_id', hw.id,
    'subject', hw.subject,
    'title', hw.title,
    'due_at', hw.due_at
  ) order by hw.due_at asc nulls last), '[]'::jsonb)
  into v_upcoming_hw
  from public.mr_homework_assignments hw
  where hw.learner_id = v_learner
    and hw.status = 'assigned';

  insert into public.mr_ai_study_plans (learner_id, week_number, available_minutes_per_day, status)
  values (v_learner, v_week, v_mins, 'proposed')
  returning id into v_plan_id;

  insert into public.mr_ai_study_plan_items (
    plan_id, objective_id, subject, title, recommended_day, estimated_minutes, kind, reason
  )
  select
    v_plan_id,
    ranked.id,
    ranked.subject,
    ranked.title,
    ((row_number() over (order by ranked.priority asc, ranked.position asc) - 1) % 5) + 1,
    least(v_mins, case when ranked.priority = 0 then 25 else 20 end),
    ranked.item_kind,
    ranked.item_reason
  from (
    select
      ob.id,
      tp.subject,
      ob.title,
      ob.position,
      case
        when exists (
          select 1 from public.mr_homework_assignments hw
          where hw.learner_id = v_learner and hw.objective_id = ob.id and hw.status = 'assigned'
        ) then 0
        when exists (
          select 1 from public.mr_responses r
          join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
          join public.mr_question_versions qv on qv.id = r.question_version_id
          join public.mr_questions q on q.id = qv.question_id
          where q.subject = tp.subject and lower(q.skill) = lower(ob.skill) and coalesce(r.marks_awarded, 0) = 0
        ) then 1
        else 2
      end as priority,
      case
        when exists (
          select 1 from public.mr_homework_assignments hw
          where hw.learner_id = v_learner and hw.objective_id = ob.id and hw.status = 'assigned'
        ) then 'homework'
        when exists (
          select 1 from public.mr_responses r
          join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
          join public.mr_question_versions qv on qv.id = r.question_version_id
          join public.mr_questions q on q.id = qv.question_id
          where q.subject = tp.subject and lower(q.skill) = lower(ob.skill) and coalesce(r.marks_awarded, 0) = 0
        ) then 'revision'
        else 'practice'
      end as item_kind,
      case
        when exists (
          select 1 from public.mr_homework_assignments hw
          where hw.learner_id = v_learner and hw.objective_id = ob.id and hw.status = 'assigned'
        ) then 'Prioritised because linked homework is currently assigned.'
        when exists (
          select 1 from public.mr_responses r
          join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
          join public.mr_question_versions qv on qv.id = r.question_version_id
          join public.mr_questions q on q.id = qv.question_id
          where q.subject = tp.subject and lower(q.skill) = lower(ob.skill) and coalesce(r.marks_awarded, 0) = 0
        ) then 'Prioritised for revision because recent submitted answers showed mistakes in this skill.'
        else 'Balanced four-subject weekly practice within your daily study budget.'
      end as item_reason
    from public.mr_learning_objectives ob
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.week_number = v_week and wk.status = 'published'
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
  ) ranked
  order by ranked.priority asc, ranked.position asc;

  return jsonb_build_object(
    'plan', (select to_jsonb(p) from public.mr_ai_study_plans p where p.id = v_plan_id),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.recommended_day, i.title) from public.mr_ai_study_plan_items i where i.plan_id = v_plan_id), '[]'::jsonb),
    'upcoming_homework', v_upcoming_hw,
    'requires_parent_approval', true
  );
end $$;

-- 4. Enrich get_learner_ai_summary with repeated_misconceptions & recent_improvements
-- Strictly NEVER exposes private AI transcripts (mr_ai_tutor_messages) or private book notes (mr_book_notes).
create or replace function public.get_learner_ai_summary(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_active_days integer := 0;
  v_total_attempts integer := 0;
  v_submitted_exams integer := 0;
begin
  if not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  select count(distinct date_trunc('day', submitted_at))::int,
         count(*)::int,
         count(*) filter (where mode = 'timed')::int
  into v_active_days, v_total_attempts, v_submitted_exams
  from public.mr_attempts
  where learner_id = p_learner_id
    and status = 'submitted'
    and submitted_at >= now() - interval '14 days';

  return jsonb_build_object(
    'total_sessions', (select count(*)::int from public.mr_ai_tutor_sessions where learner_id = p_learner_id),
    'subjects_helped', coalesce((
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'sessions', s.cnt))
      from (
        select subject, count(*)::int as cnt
        from public.mr_ai_tutor_sessions
        where learner_id = p_learner_id
        group by subject
      ) s
    ), '[]'::jsonb),
    'recommendations', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at desc)
      from public.mr_ai_recommendations r
      where r.learner_id = p_learner_id
    ), '[]'::jsonb),
    'study_plans', coalesce((
      select jsonb_agg(to_jsonb(sp) order by sp.created_at desc)
      from public.mr_ai_study_plans sp
      where sp.learner_id = p_learner_id
    ), '[]'::jsonb),
    'strengths', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc, 'evidence_count', s.cnt) order by s.acc desc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) >= 0.7
      ) s
    ), '[]'::jsonb),
    'recent_improvements', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc, 'evidence_count', s.cnt) order by s.acc desc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having count(*) >= 2 and avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) >= 0.7
      ) s
    ), '[]'::jsonb),
    'topics_needing_attention', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc, 'evidence_count', s.cnt) order by s.acc asc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
      ) s
    ), '[]'::jsonb),
    'repeated_misconceptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', m.subject,
        'skill', m.skill,
        'mistake_count', m.cnt,
        'evidence_level', case when m.cnt >= 3 then 'high' else 'moderate' end
      ) order by m.cnt desc)
      from (
        select q.subject, q.skill, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        where coalesce(r.marks_awarded, 0) = 0
        group by q.subject, q.skill
        having count(*) >= 2
      ) m
    ), '[]'::jsonb),
    'learning_consistency', jsonb_build_object(
      'active_days_14d', coalesce(v_active_days, 0),
      'submitted_attempts_14d', coalesce(v_total_attempts, 0),
      'submitted_exams_14d', coalesce(v_submitted_exams, 0)
    ),
    'exam_prep_recommendations', coalesce((
      select jsonb_agg(format('Revise %s (current accuracy %s%%) before the next timed practice.', s.skill, round(s.acc * 100)))
      from (
        select q.skill, avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) as acc
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
      ) s
    ), '[]'::jsonb)
  );
end $$;

revoke all on function
  public.list_learner_recent_mistakes(integer, uuid, text),
  public.diagnose_learner_mistake(uuid, uuid, uuid, text),
  public.generate_ai_revision_plan(integer, integer, uuid, text)
from public, anon, authenticated;

grant execute on function
  public.list_learner_recent_mistakes(integer, uuid, text),
  public.diagnose_learner_mistake(uuid, uuid, uuid, text),
  public.generate_ai_revision_plan(integer, integer, uuid, text)
to anon, authenticated;
