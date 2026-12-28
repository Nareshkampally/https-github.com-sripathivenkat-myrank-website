-- Phase 12: AI Tutor 2.0 & Adaptive Learning Intelligence
-- Extends Phase 5 AI Tutor with 9 learning modes, curriculum/exam-aware context,
-- saved explanations, adaptive question selection, and parent/tutor AI intelligence summaries.

alter table public.mr_ai_tutor_sessions
  drop constraint if exists mr_ai_tutor_sessions_mode_check;
alter table public.mr_ai_tutor_sessions
  add constraint mr_ai_tutor_sessions_mode_check
  check (mode in (
    'explain','hint','check','practice','revision',
    'explain_mistake','similar_question','step_by_step','exam_prep'
  ));

alter table public.mr_ai_tutor_messages
  drop constraint if exists mr_ai_tutor_messages_mode_check;
alter table public.mr_ai_tutor_messages
  add constraint mr_ai_tutor_messages_mode_check
  check (mode in (
    'explain','hint','check','practice','revision',
    'explain_mistake','similar_question','step_by_step','exam_prep'
  ));

create table if not exists public.mr_ai_saved_explanations (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  mode text not null default 'explain',
  title text not null check (char_length(trim(title)) between 1 and 200),
  explanation_text text not null check (char_length(trim(explanation_text)) between 1 and 6000),
  objective_id uuid references public.mr_learning_objectives(id) on delete set null,
  lesson_id uuid references public.mr_book_lessons(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.mr_ai_saved_explanations enable row level security;

create policy ai_saved_explanations_read on public.mr_ai_saved_explanations
  for select to authenticated
  using (myrank_private.can_read(learner_id));

-- Harden resolve_authorised_learner so a child token cannot be paired with another learner_id
create or replace function myrank_private.resolve_authorised_learner(p_learner_id uuid default null, p_child_token text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
    if p_learner_id is not null and v_learner <> p_learner_id then
      raise exception 'Not authorised for this learner' using errcode = '42501';
    end if;
    return v_learner;
  end if;
  if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  return p_learner_id;
end $$;

-- Enriched curriculum-aware & exam-aware context (published content only; zero PII or cross-learner leakage)
create or replace function public.get_ai_tutor_context(
  p_learner_id uuid default null,
  p_objective_id uuid default null,
  p_lesson_id uuid default null,
  p_question_version_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_obj jsonb := null;
  v_lesson jsonb := null;
  v_question jsonb := null;
  v_curr_pos jsonb := null;
begin
  if p_objective_id is not null then
    select jsonb_build_object(
      'id', ob.id,
      'title', ob.title,
      'subtopic', ob.subtopic,
      'skill', ob.skill,
      'prerequisites', ob.prerequisites,
      'subject', tp.subject,
      'topic_title', tp.title,
      'week_number', wk.week_number,
      'week_title', wk.title,
      'phase_number', ph.phase_number,
      'phase_title', ph.title,
      'programme_title', pr.title
    ) into v_obj
    from public.mr_learning_objectives ob
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.status = 'published'
    join public.mr_curriculum_phases ph on ph.id = wk.phase_id
    join public.mr_curriculum_programmes pr on pr.id = ph.programme_id and pr.status = 'published'
    where ob.id = p_objective_id;
  end if;

  if p_lesson_id is not null then
    select jsonb_build_object(
      'id', l.id,
      'title', l.title,
      'introduction', l.introduction,
      'summary', l.summary,
      'chapter_title', c.title,
      'book_title', b.title,
      'subject', b.subject,
      'blocks', coalesce((
        select jsonb_agg(jsonb_build_object('block_type', blk.block_type, 'content', blk.content) order by blk.position)
        from public.mr_book_content_blocks blk
        where blk.lesson_id = l.id
      ), '[]'::jsonb)
    ) into v_lesson
    from public.mr_book_lessons l
    join public.mr_book_chapters c on c.id = l.chapter_id
    join public.mr_books b on b.id = c.book_id and b.status = 'published'
    where l.id = p_lesson_id and l.status = 'published';
  end if;

  if p_question_version_id is not null then
    select jsonb_build_object(
      'id', qv.id,
      'question_type', qv.question_type,
      'instructions', qv.instructions,
      'stem', qv.stem,
      'options', qv.options,
      'subject', q.subject,
      'skill', q.skill,
      'difficulty', q.difficulty,
      'passage_id', qv.passage_id
    ) into v_question
    from public.mr_question_versions qv
    join public.mr_questions q on q.id = qv.question_id
    where qv.id = p_question_version_id
      and qv.status = 'published';
  end if;

  select jsonb_build_object(
    'phase_number', coalesce(max(ph.phase_number), 1),
    'week_number', coalesce(max(wk.week_number), 1)
  ) into v_curr_pos
  from public.mr_objective_step_progress lp
  join public.mr_learning_objectives ob on ob.id = lp.objective_id
  join public.mr_curriculum_weeks wk on wk.id = ob.week_id
  join public.mr_curriculum_phases ph on ph.id = wk.phase_id
  where lp.learner_id = v_learner;

  return jsonb_build_object(
    'learner_year', (select year_group from public.mr_learners where id = v_learner),
    'curriculum_position', v_curr_pos,
    'objective', v_obj,
    'lesson', v_lesson,
    'question', v_question,
    'recent_mistakes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', a.subject,
        'skill', q.skill,
        'stem', qv.stem,
        'given_answer', r.answer
      ) order by a.submitted_at desc)
      from public.mr_responses r
      join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
      join public.mr_question_versions qv on qv.id = r.question_version_id and qv.status = 'published'
      join public.mr_questions q on q.id = qv.question_id
      where coalesce(r.marks_awarded, 0) = 0
      limit 5
    ), '[]'::jsonb),
    'homework_pending', (
      select count(*)::int from public.mr_homework_assignments
      where learner_id = v_learner and status = 'assigned'
    ),
    'strengths', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc, 'evidence_count', s.cnt) order by s.acc desc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) >= 0.7
      ) s
    ), '[]'::jsonb),
    'weak_topics', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc, 'evidence_count', s.cnt) order by s.acc asc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc, count(*)::int as cnt
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
      ) s
    ), '[]'::jsonb),
    'recent_exams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', p.title,
        'subject', p.subject,
        'mode', a.mode,
        'raw_score', a.raw_score,
        'max_score', a.max_score,
        'submitted_at', a.submitted_at
      ) order by a.submitted_at desc)
      from (
        select * from public.mr_attempts
        where learner_id = v_learner and status = 'submitted'
        order by submitted_at desc limit 3
      ) a
      join public.mr_papers p on p.id = a.paper_id
    ), '[]'::jsonb),
    'study_plan', (
      select jsonb_build_object(
        'id', sp.id,
        'week_number', sp.week_number,
        'status', sp.status,
        'items_count', (select count(*)::int from public.mr_ai_study_plan_items spi where spi.plan_id = sp.id)
      )
      from public.mr_ai_study_plans sp
      where sp.learner_id = v_learner
      order by sp.created_at desc limit 1
    )
  );
end $$;

create or replace function public.save_ai_explanation(
  p_subject text,
  p_mode text,
  p_title text,
  p_explanation_text text,
  p_objective_id uuid default null,
  p_lesson_id uuid default null,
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
  v_row public.mr_ai_saved_explanations;
begin
  insert into public.mr_ai_saved_explanations (
    learner_id, subject, mode, title, explanation_text, objective_id, lesson_id
  ) values (
    v_learner,
    coalesce(nullif(trim(p_subject), ''), 'Mathematics'),
    coalesce(nullif(trim(p_mode), ''), 'explain'),
    left(trim(p_title), 200),
    left(trim(p_explanation_text), 6000),
    p_objective_id,
    p_lesson_id
  )
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create or replace function public.list_saved_explanations(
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
    select jsonb_agg(to_jsonb(e) order by e.created_at desc)
    from public.mr_ai_saved_explanations e
    where e.learner_id = v_learner
  ), '[]'::jsonb);
end $$;

create or replace function public.get_adaptive_practice_question(
  p_subject text default 'Mathematics',
  p_topic text default null,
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
  v_mean numeric;
  v_evidence integer := 0;
  v_target_diff text := 'foundation';
  v_reason text;
  v_q jsonb;
begin
  select avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), count(*)::int
  into v_mean, v_evidence
  from public.mr_responses r
  join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner and a.status = 'submitted'
  join public.mr_question_versions qv on qv.id = r.question_version_id
  join public.mr_questions q on q.id = qv.question_id
  where q.subject = p_subject
    and (p_topic is null or q.skill ilike '%' || p_topic || '%');

  if v_evidence < 2 or v_mean is null then
    v_target_diff := 'foundation';
    v_reason := 'Starting at foundation difficulty until enough practice evidence is recorded.';
  elsif v_mean < 0.55 then
    v_target_diff := 'foundation';
    v_reason := format('Recent evidence shows %s%% accuracy; reinforcing core foundations.', round(v_mean * 100));
  elsif v_mean < 0.80 then
    v_target_diff := 'developing';
    v_reason := format('Steady %s%% accuracy recorded; selecting developing practice.', round(v_mean * 100));
  else
    v_target_diff := 'stretch';
    v_reason := format('Strong %s%% accuracy demonstrated; stepping up to stretch practice.', round(v_mean * 100));
  end if;

  select jsonb_build_object(
    'id', qv.id,
    'subject', q.subject,
    'skill', q.skill,
    'difficulty', q.difficulty,
    'question_type', qv.question_type,
    'instructions', qv.instructions,
    'stem', qv.stem,
    'options', qv.options
  ) into v_q
  from public.mr_question_versions qv
  join public.mr_questions q on q.id = qv.question_id
  where qv.status = 'published'
    and q.subject = p_subject
    and (p_topic is null or q.skill ilike '%' || p_topic || '%' or qv.stem ilike '%' || p_topic || '%')
  order by (case when q.difficulty::text = v_target_diff then 0 else 1 end), random()
  limit 1;

  return jsonb_build_object(
    'target_difficulty', v_target_diff,
    'adaptation_reason', v_reason,
    'evidence_count', v_evidence,
    'question', v_q
  );
end $$;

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
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc) order by s.acc desc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) >= 0.7
      ) s
    ), '[]'::jsonb),
    'topics_needing_attention', coalesce((
      select jsonb_agg(jsonb_build_object('skill', s.skill, 'accuracy', s.acc) order by s.acc asc)
      from (
        select q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2) as acc
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.skill
        having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
      ) s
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
  public.save_ai_explanation(text, text, text, text, uuid, uuid, uuid, text),
  public.list_saved_explanations(uuid, text),
  public.get_adaptive_practice_question(text, text, uuid, text)
from public, anon, authenticated;

grant execute on function
  public.save_ai_explanation(text, text, text, text, uuid, uuid, uuid, text),
  public.list_saved_explanations(uuid, text),
  public.get_adaptive_practice_question(text, text, uuid, text)
to anon, authenticated;
