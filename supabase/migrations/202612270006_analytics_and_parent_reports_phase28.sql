-- Phase 28: Student Examination Experience, Performance Analytics & Parent Progress Intelligence
-- Uses ONLY submitted attempts for final analytics; excludes unsubmitted/in_progress attempts.
-- Never invents trends, mastery scores, or school admission probabilities.
-- Never exposes answer keys, private AI transcripts, or private textbook notes.

-- 1. Consistent Four-Subject Performance Model (authorised learner, submitted responses only)
create or replace function public.get_four_subject_performance(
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
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'subject', sub.subject,
      'questions_attempted', coalesce(st.attempted, 0),
      'questions_correct', coalesce(st.correct, 0),
      'accuracy', case when coalesce(st.attempted, 0) > 0 then round((st.correct::numeric / st.attempted::numeric) * 100, 1) else null end,
      'insufficient_data', coalesce(st.attempted, 0) = 0,
      'status_label', case when coalesce(st.attempted, 0) = 0 then 'Not enough data yet' else format('%s / %s correct (%s%%)', st.correct, st.attempted, round((st.correct::numeric / st.attempted::numeric) * 100)) end
    ) order by sub.ord)
    from (values
      (1, 'Mathematics'),
      (2, 'English'),
      (3, 'Verbal Reasoning'),
      (4, 'Non-Verbal Reasoning')
    ) as sub(ord, subject)
    left join (
      select q.subject,
             count(*)::int as attempted,
             count(*) filter (where coalesce(r.marks_awarded, 0) > 0)::int as correct
      from public.mr_responses r
      join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
      join public.mr_question_versions qv on qv.id = r.question_version_id
      join public.mr_questions q on q.id = qv.question_id
      group by q.subject
    ) st on st.subject = sub.subject
  ), '[]'::jsonb);
end $$;

-- 2. Chronological Immutable Performance History (submitted attempts only; zero answer keys)
create or replace function public.get_chronological_performance_history(
  p_limit integer default 20,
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
  v_lim integer := greatest(1, least(coalesce(p_limit, 20), 100));
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'attempt_id', row_data.id,
      'title', row_data.title,
      'subject', row_data.subject,
      'mode', row_data.mode,
      'attempt_kind', case when row_data.mode = 'timed' then 'mock_exam' else 'practice' end,
      'raw_score', row_data.raw_score,
      'max_score', row_data.max_score,
      'percentage', case when coalesce(row_data.max_score, 0) > 0 then round((coalesce(row_data.raw_score, 0)::numeric / row_data.max_score::numeric) * 100) else null end,
      'submitted_at', row_data.submitted_at
    ) order by row_data.submitted_at desc)
    from (
      select a.id, a.title, a.subject, a.mode, a.raw_score, a.max_score, a.submitted_at
      from public.mr_attempts a
      where a.learner_id = v_learner
        and a.status = 'submitted'
      order by a.submitted_at desc
      limit v_lim
    ) row_data
  ), '[]'::jsonb);
end $$;

-- 3. Parent Downloadable Progress Report (adult authorised only; zero private transcripts/notes)
create or replace function public.generate_parent_progress_report(
  p_learner_id uuid,
  p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer := greatest(7, least(coalesce(p_days, 30), 365));
  v_learner_name text;
  v_year integer;
  v_lessons_completed integer;
  v_hw_assigned integer;
  v_hw_completed integer;
  v_subjects jsonb;
  v_history jsonb;
  v_ai_summary jsonb;
begin
  if auth.uid() is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner report' using errcode = '42501';
  end if;

  select display_name, year_group into v_learner_name, v_year
  from public.mr_learners where id = p_learner_id;

  select count(*)::int into v_lessons_completed
  from public.mr_student_reading_progress
  where learner_id = p_learner_id and completed_at is not null;

  select count(*) filter (where status = 'assigned')::int,
         count(*) filter (where status = 'completed')::int
  into v_hw_assigned, v_hw_completed
  from public.mr_homework_assignments
  where learner_id = p_learner_id;

  v_subjects := public.get_four_subject_performance(p_learner_id, null);
  v_history := public.get_chronological_performance_history(10, p_learner_id, null);
  v_ai_summary := public.get_learner_ai_summary(p_learner_id);

  return jsonb_build_object(
    'learner_id', p_learner_id,
    'learner_name', v_learner_name,
    'year_group', v_year,
    'reporting_period_days', v_days,
    'generated_at', now(),
    'lessons_completed', coalesce(v_lessons_completed, 0),
    'homework', jsonb_build_object(
      'assigned', coalesce(v_hw_assigned, 0),
      'completed', coalesce(v_hw_completed, 0)
    ),
    'subject_performance', v_subjects,
    'examination_history', v_history,
    'strengths', coalesce(v_ai_summary->'strengths', '[]'::jsonb),
    'areas_needing_attention', coalesce(v_ai_summary->'topics_needing_attention', '[]'::jsonb),
    'recommended_next_activities', coalesce(v_ai_summary->'exam_prep_recommendations', '[]'::jsonb),
    'privacy_note', 'Private AI Tutor conversations and private textbook notes are excluded from parent reports.',
    'admission_disclaimer', 'Results reflect recorded MyRank activity only and do not predict or guarantee admission to any school.'
  );
end $$;

revoke all on function
  public.get_four_subject_performance(uuid, text),
  public.get_chronological_performance_history(integer, uuid, text),
  public.generate_parent_progress_report(uuid, integer)
from public, anon, authenticated;

grant execute on function
  public.get_four_subject_performance(uuid, text),
  public.get_chronological_performance_history(integer, uuid, text)
to anon, authenticated;

grant execute on function
  public.generate_parent_progress_report(uuid, integer)
to authenticated;
