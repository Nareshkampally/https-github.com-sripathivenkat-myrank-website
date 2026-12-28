-- Phase 5: AI Tutor, Adaptive Learning Engine, Study Planner & Usage Accounting

create table myrank_private.ai_plan_limits (
  plan text primary key check (plan in ('starter','practice-plus','family')),
  daily_requests integer not null check (daily_requests > 0),
  monthly_requests integer not null check (monthly_requests > 0),
  max_input_tokens integer not null check (max_input_tokens > 0),
  max_output_tokens integer not null check (max_output_tokens > 0),
  monthly_cost_cap_usd numeric(10,4) not null check (monthly_cost_cap_usd >= 0)
);

insert into myrank_private.ai_plan_limits (plan, daily_requests, monthly_requests, max_input_tokens, max_output_tokens, monthly_cost_cap_usd) values
  ('starter', 15, 20, 4000, 1000, 1.0000),
  ('practice-plus', 60, 500, 6000, 1500, 10.0000),
  ('family', 120, 1200, 8000, 2000, 25.0000)
on conflict (plan) do nothing;

create table public.mr_ai_tutor_sessions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  subject text not null default 'Mathematics' check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  objective_id uuid references public.mr_learning_objectives(id) on delete set null,
  lesson_id uuid references public.mr_book_lessons(id) on delete set null,
  question_version_id uuid references public.mr_question_versions(id) on delete set null,
  mode text not null default 'explain' check (mode in ('explain','hint','check','practice','revision')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mr_ai_tutor_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.mr_ai_tutor_sessions(id) on delete cascade,
  role text not null check (role in ('learner','tutor')),
  mode text not null check (mode in ('explain','hint','check','practice','revision')),
  hint_level integer not null default 1 check (hint_level between 1 and 3),
  content text not null check (char_length(content) between 1 and 6000),
  grounding_refs jsonb not null default '[]'::jsonb,
  safety_flagged boolean not null default false,
  created_at timestamptz not null default now()
);

create table myrank_private.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.mr_profiles(id) on delete set null,
  learner_id uuid references public.mr_learners(id) on delete set null,
  correlation_id uuid not null default gen_random_uuid(),
  service text not null check (service in ('ai-tutor','generate-question','training-scan')),
  mode text not null default '',
  provider text not null default 'myrank',
  model text not null default '',
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost_usd numeric(10,6) not null default 0 check (estimated_cost_usd >= 0),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  validation_ok boolean not null default true,
  safety_event text not null default '',
  created_at timestamptz not null default now()
);

create table public.mr_ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  objective_id uuid references public.mr_learning_objectives(id) on delete cascade,
  recommendation_type text not null check (recommendation_type in ('practice','revision','next_lesson','prerequisite_gap','difficulty_step')),
  reason text not null check (char_length(trim(reason)) between 3 and 1000),
  evidence_refs jsonb not null default '{}'::jsonb,
  recommended_paper_id uuid references public.mr_papers(id) on delete set null,
  recommended_lesson_id uuid references public.mr_book_lessons(id) on delete set null,
  difficulty text not null default 'foundation' check (difficulty in ('foundation','developing','stretch')),
  status text not null default 'pending' check (status in ('pending','accepted','dismissed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.mr_ai_study_plans (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  week_number integer not null check (week_number between 1 and 36),
  available_minutes_per_day integer not null default 45 check (available_minutes_per_day between 15 and 180),
  status text not null default 'proposed' check (status in ('proposed','approved','dismissed')),
  approved_by uuid references public.mr_profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.mr_ai_study_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.mr_ai_study_plans(id) on delete cascade,
  objective_id uuid not null references public.mr_learning_objectives(id) on delete cascade,
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  title text not null,
  recommended_day integer not null check (recommended_day between 1 and 7),
  estimated_minutes integer not null default 20 check (estimated_minutes between 5 and 120),
  kind text not null check (kind in ('lesson','practice','homework','revision','catch_up')),
  reason text not null default ''
);

create table public.mr_ai_feedback (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.mr_ai_tutor_messages(id) on delete cascade,
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  rating text not null check (rating in ('helpful','not_helpful')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index mr_ai_sessions_learner_idx on public.mr_ai_tutor_sessions(learner_id, updated_at desc);
create index mr_ai_messages_session_idx on public.mr_ai_tutor_messages(session_id, created_at);
create index mr_ai_recs_learner_idx on public.mr_ai_recommendations(learner_id, status, created_at desc);
create index mr_ai_usage_parent_idx on myrank_private.ai_usage_events(parent_id, created_at desc);

alter table myrank_private.ai_plan_limits enable row level security;
alter table public.mr_ai_tutor_sessions enable row level security;
alter table public.mr_ai_tutor_messages enable row level security;
alter table myrank_private.ai_usage_events enable row level security;
alter table public.mr_ai_recommendations enable row level security;
alter table public.mr_ai_study_plans enable row level security;
alter table public.mr_ai_study_plan_items enable row level security;
alter table public.mr_ai_feedback enable row level security;

revoke all on myrank_private.ai_plan_limits,
  public.mr_ai_tutor_sessions,
  public.mr_ai_tutor_messages,
  myrank_private.ai_usage_events,
  public.mr_ai_recommendations,
  public.mr_ai_study_plans,
  public.mr_ai_study_plan_items,
  public.mr_ai_feedback
from public, anon, authenticated;

-- Helper: resolve learner from child token or authorised parent/tutor
create function myrank_private.resolve_authorised_learner(p_learner_id uuid default null, p_child_token text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
begin
  if p_child_token is not null then
    return myrank_private.child_learner(p_child_token);
  end if;
  if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  return p_learner_id;
end $$;

-- 5C: Curriculum-aware Context Assembly (published content only; zero answer keys or draft leaks)
create function public.get_ai_tutor_context(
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
      'difficulty', q.difficulty
    ) into v_question
    from public.mr_question_versions qv
    join public.mr_questions q on q.id = qv.question_id
    where qv.id = p_question_version_id and qv.status = 'published';
  end if;

  return jsonb_build_object(
    'learner_year', (select year_group from public.mr_learners where id = v_learner),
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
    )
  );
end $$;

-- 5G: Transactional Usage Accounting & Rate Limiting (prevents concurrent bypass)
create function public.consume_ai_tutor_budget(
  p_learner_id uuid default null,
  p_service text default 'ai-tutor',
  p_mode text default 'explain',
  p_input_tokens integer default 0,
  p_output_tokens integer default 0,
  p_latency_ms integer default 0,
  p_provider text default 'myrank',
  p_model text default '',
  p_safety_event text default '',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.resolve_authorised_learner(p_learner_id, p_child_token);
  v_owner uuid;
  v_account myrank_private.ai_accounts;
  v_limits myrank_private.ai_plan_limits;
  v_month_start date := date_trunc('month', now() at time zone 'Europe/London')::date;
  v_today_count integer;
  v_cost numeric(10,6);
begin
  perform myrank_private.consume_limit('ai_tutor_burst', 20, 60, coalesce(p_child_token, auth.uid()::text));

  if exists(select 1 from public.mr_attempts where learner_id = v_learner and status = 'in_progress' and mode in ('timed','independent')) then
    return jsonb_build_object('ok', false, 'locked', true, 'reason', 'Finish your timed or independent activity first.');
  end if;

  select parent_id into v_owner
  from public.mr_parent_learner_links
  where learner_id = v_learner and status = 'active'
  order by case when relationship = 'owner' then 0 else 1 end
  limit 1;

  if v_owner is null then raise exception 'No active family account for this learner'; end if;

  insert into myrank_private.ai_accounts (parent_id, period) values (v_owner, v_month_start)
  on conflict (parent_id) do nothing;

  select * into strict v_account from myrank_private.ai_accounts where parent_id = v_owner for update;
  select * into strict v_limits from myrank_private.ai_plan_limits where plan = v_account.plan;

  if v_account.period <> v_month_start then
    v_account.used := 0;
  end if;

  select count(*)::int into v_today_count
  from myrank_private.ai_usage_events
  where parent_id = v_owner and created_at >= date_trunc('day', now() at time zone 'Europe/London');

  if v_today_count >= v_limits.daily_requests then
    return jsonb_build_object('ok', false, 'remaining', 0, 'reason', 'Daily AI tutor limit reached.');
  end if;

  if v_account.used + 1 > v_limits.monthly_requests then
    return jsonb_build_object('ok', false, 'remaining', 0, 'reason', 'Monthly AI tutor credit limit reached.');
  end if;

  v_cost := round(((coalesce(p_input_tokens, 0) * 0.00000015) + (coalesce(p_output_tokens, 0) * 0.00000060))::numeric, 6);

  update myrank_private.ai_accounts
  set period = v_month_start, used = v_account.used + 1
  where parent_id = v_owner;

  insert into myrank_private.ai_usage_events (
    parent_id, learner_id, service, mode, provider, model, input_tokens, output_tokens, estimated_cost_usd, latency_ms, safety_event
  )
  values (
    v_owner, v_learner, p_service, coalesce(p_mode, ''), coalesce(p_provider, 'myrank'), coalesce(p_model, ''),
    greatest(0, coalesce(p_input_tokens, 0)), greatest(0, coalesce(p_output_tokens, 0)), v_cost, greatest(0, coalesce(p_latency_ms, 0)), coalesce(p_safety_event, '')
  );

  return jsonb_build_object(
    'ok', true,
    'remaining', greatest(0, v_limits.monthly_requests - (v_account.used + 1)),
    'cap', v_limits.monthly_requests,
    'plan', v_account.plan,
    'daily_used', v_today_count + 1,
    'daily_cap', v_limits.daily_requests
  );
end $$;

-- Persist tutor turn (learner message + validated tutor reply)
create function public.record_ai_tutor_turn(
  p_session_id uuid default null,
  p_learner_id uuid default null,
  p_subject text default 'Mathematics',
  p_mode text default 'explain',
  p_user_message text default '',
  p_tutor_reply text default '',
  p_hint_level integer default 1,
  p_grounding_refs jsonb default '[]'::jsonb,
  p_safety_flagged boolean default false,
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
  v_sid uuid := p_session_id;
  v_tutor_msg public.mr_ai_tutor_messages;
begin
  if v_sid is null then
    insert into public.mr_ai_tutor_sessions (learner_id, subject, objective_id, lesson_id, question_version_id, mode)
    values (v_learner, p_subject, p_objective_id, p_lesson_id, p_question_version_id, p_mode)
    returning id into v_sid;
  else
    update public.mr_ai_tutor_sessions set mode = p_mode, updated_at = now()
    where id = v_sid and learner_id = v_learner;
  end if;

  if trim(coalesce(p_user_message, '')) <> '' then
    insert into public.mr_ai_tutor_messages (session_id, role, mode, hint_level, content, safety_flagged)
    values (v_sid, 'learner', p_mode, p_hint_level, left(trim(p_user_message), 6000), p_safety_flagged);
  end if;

  insert into public.mr_ai_tutor_messages (session_id, role, mode, hint_level, content, grounding_refs, safety_flagged)
  values (v_sid, 'tutor', p_mode, p_hint_level, left(trim(p_tutor_reply), 6000), coalesce(p_grounding_refs, '[]'::jsonb), p_safety_flagged)
  returning * into v_tutor_msg;

  return jsonb_build_object('session_id', v_sid, 'message', to_jsonb(v_tutor_msg));
end $$;

create function public.submit_ai_feedback(
  p_message_id uuid,
  p_rating text,
  p_note text default '',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
  v_row public.mr_ai_feedback;
begin
  select s.learner_id into strict v_learner
  from public.mr_ai_tutor_messages m
  join public.mr_ai_tutor_sessions s on s.id = m.session_id
  where m.id = p_message_id;

  perform myrank_private.resolve_authorised_learner(v_learner, p_child_token);

  insert into public.mr_ai_feedback (message_id, learner_id, rating, note)
  values (p_message_id, v_learner, p_rating, left(trim(coalesce(p_note, '')), 500))
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

-- 5E: Explainable Adaptive Recommendation Engine (uses real evidence, never auto-promotes mastery)
create function public.generate_adaptive_recommendations(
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
  v_obj record;
  v_paper_id uuid;
  v_lesson_id uuid;
  v_mistake_count integer;
begin
  -- Generate explainable recommendations for published Week 1-4 objectives if not already pending
  for v_obj in
    select ob.id, ob.title, ob.skill, ob.prerequisites, tp.subject
    from public.mr_learning_objectives ob
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.status = 'published'
    order by wk.week_number, ob.position
    limit 4
  loop
    if exists (
      select 1 from public.mr_ai_recommendations r
      where r.learner_id = v_learner and r.objective_id = v_obj.id and r.status = 'pending'
    ) then
      continue;
    end if;

    select count(*)::int into v_mistake_count
    from public.mr_responses resp
    join public.mr_attempts att on att.id = resp.attempt_id and att.learner_id = v_learner and att.status = 'submitted'
    join public.mr_question_versions qv on qv.id = resp.question_version_id
    join public.mr_questions q on q.id = qv.question_id
    where q.subject = v_obj.subject and coalesce(resp.marks_awarded, 0) = 0;

    select id into v_paper_id from public.mr_papers
    where status = 'published' and subject = v_obj.subject
    order by created_at desc limit 1;

    select l.id into v_lesson_id
    from public.mr_book_lessons l
    join public.mr_book_chapters c on c.id = l.chapter_id
    join public.mr_books b on b.id = c.book_id and b.status = 'published'
    where l.objective_id = v_obj.id and l.status = 'published'
    limit 1;

    insert into public.mr_ai_recommendations (
      learner_id, subject, objective_id, recommendation_type, reason, evidence_refs, recommended_paper_id, recommended_lesson_id, difficulty
    )
    values (
      v_learner,
      v_obj.subject,
      v_obj.id,
      case when v_mistake_count >= 2 then 'revision' when v_lesson_id is not null then 'next_lesson' else 'practice' end,
      case
        when v_mistake_count >= 2 then format('Recent %s answers show %s mistake(s); targeted revision is recommended.', v_obj.subject, v_mistake_count)
        else format('Continue building mastery in %s (%s).', v_obj.title, v_obj.subject)
      end,
      jsonb_build_object('recent_mistakes', v_mistake_count, 'skill', v_obj.skill),
      v_paper_id,
      v_lesson_id,
      case when v_mistake_count >= 2 then 'foundation' else 'developing' end
    );
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'subject', r.subject,
      'objective_id', r.objective_id,
      'objective_title', ob.title,
      'recommendation_type', r.recommendation_type,
      'reason', r.reason,
      'evidence_refs', r.evidence_refs,
      'recommended_paper_id', r.recommended_paper_id,
      'recommended_lesson_id', r.recommended_lesson_id,
      'difficulty', r.difficulty,
      'status', r.status,
      'created_at', r.created_at
    ) order by r.created_at desc)
    from public.mr_ai_recommendations r
    left join public.mr_learning_objectives ob on ob.id = r.objective_id
    where r.learner_id = v_learner
  ), '[]'::jsonb);
end $$;

create function public.respond_adaptive_recommendation(
  p_recommendation_id uuid,
  p_status text,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_ai_recommendations;
begin
  if p_status not in ('accepted','dismissed') then raise exception 'Invalid recommendation status'; end if;
  select * into strict v_row from public.mr_ai_recommendations where id = p_recommendation_id;
  perform myrank_private.resolve_authorised_learner(v_row.learner_id, p_child_token);

  update public.mr_ai_recommendations
  set status = p_status, decided_at = now()
  where id = p_recommendation_id
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

-- 5F: AI Study Planner (proposes schedule; never mutates official curriculum or homework without approval)
create function public.generate_ai_study_plan(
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
begin
  insert into public.mr_ai_study_plans (learner_id, week_number, available_minutes_per_day, status)
  values (v_learner, coalesce(p_week_number, 1), v_mins, 'proposed')
  returning id into v_plan_id;

  insert into public.mr_ai_study_plan_items (plan_id, objective_id, subject, title, recommended_day, estimated_minutes, kind, reason)
  select
    v_plan_id,
    ob.id,
    tp.subject,
    ob.title,
    ((row_number() over (order by ob.position, ob.title) - 1) % 5) + 1,
    least(v_mins, 20),
    case when exists(select 1 from public.mr_homework_assignments hw where hw.learner_id = v_learner and hw.objective_id = ob.id and hw.status = 'assigned') then 'homework' else 'practice' end,
    'Balanced 4-subject weekly proposal within your daily study budget.'
  from public.mr_learning_objectives ob
  join public.mr_curriculum_weeks wk on wk.id = ob.week_id and wk.week_number = coalesce(p_week_number, 1) and wk.status = 'published'
  join public.mr_curriculum_topics tp on tp.id = ob.topic_id
  order by ob.position, ob.title;

  return jsonb_build_object(
    'plan', (select to_jsonb(p) from public.mr_ai_study_plans p where p.id = v_plan_id),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.recommended_day) from public.mr_ai_study_plan_items i where i.plan_id = v_plan_id), '[]'::jsonb)
  );
end $$;

create function public.approve_ai_study_plan(
  p_plan_id uuid,
  p_approve boolean,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.mr_ai_study_plans;
  v_allow boolean := true;
  v_item record;
begin
  select * into strict v_plan from public.mr_ai_study_plans where id = p_plan_id for update;
  perform myrank_private.resolve_authorised_learner(v_plan.learner_id, p_child_token);

  if not p_approve then
    update public.mr_ai_study_plans set status = 'dismissed', approved_at = now() where id = p_plan_id returning * into v_plan;
    return to_jsonb(v_plan);
  end if;

  select coalesce(r.allow_reschedule, true) into v_allow
  from public.mr_journey_rules r
  join public.mr_curriculum_programmes pr on pr.id = r.programme_id
  where pr.slug = '11-plus-36-week' limit 1;

  if v_allow then
    for v_item in select * from public.mr_ai_study_plan_items where plan_id = p_plan_id loop
      update public.mr_student_plan_items
      set rescheduled_from_day = coalesce(rescheduled_from_day, scheduled_day),
          scheduled_day = v_item.recommended_day,
          estimated_minutes = v_item.estimated_minutes,
          updated_at = now()
      where learner_id = v_plan.learner_id and objective_id = v_item.objective_id;
    end loop;
  end if;

  update public.mr_ai_study_plans
  set status = 'approved', approved_by = auth.uid(), approved_at = now()
  where id = p_plan_id
  returning * into v_plan;

  return to_jsonb(v_plan);
end $$;

-- 5I: Parent & Tutor AI Visibility (usage summary & recommendations; never exposes private chat transcripts)
create function public.get_learner_ai_summary(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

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
    ), '[]'::jsonb)
  );
end $$;

revoke all on function
  myrank_private.resolve_authorised_learner(uuid, text),
  public.get_ai_tutor_context(uuid, uuid, uuid, uuid, text),
  public.consume_ai_tutor_budget(uuid, text, text, integer, integer, integer, text, text, text, text),
  public.record_ai_tutor_turn(uuid, uuid, text, text, text, text, integer, jsonb, boolean, uuid, uuid, uuid, text),
  public.submit_ai_feedback(uuid, text, text, text),
  public.generate_adaptive_recommendations(uuid, text),
  public.respond_adaptive_recommendation(uuid, text, text),
  public.generate_ai_study_plan(integer, integer, uuid, text),
  public.approve_ai_study_plan(uuid, boolean, text),
  public.get_learner_ai_summary(uuid)
from public, anon, authenticated;

grant execute on function
  public.get_ai_tutor_context(uuid, uuid, uuid, uuid, text),
  public.consume_ai_tutor_budget(uuid, text, text, integer, integer, integer, text, text, text, text),
  public.record_ai_tutor_turn(uuid, uuid, text, text, text, text, integer, jsonb, boolean, uuid, uuid, uuid, text),
  public.submit_ai_feedback(uuid, text, text, text),
  public.generate_adaptive_recommendations(uuid, text),
  public.respond_adaptive_recommendation(uuid, text, text),
  public.generate_ai_study_plan(integer, integer, uuid, text),
  public.approve_ai_study_plan(uuid, boolean, text)
to anon, authenticated;

grant execute on function
  public.get_learner_ai_summary(uuid)
to authenticated;

-- Harden training_credits with per-minute burst rate limiting
create or replace function public.training_credits(p_action text, p_child_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := myrank_private.child_learner(p_child_token);
  owner_id uuid;
  account myrank_private.ai_accounts;
  month_start date := date_trunc('month', now() at time zone 'Europe/London')::date;
  cost integer := case p_action when 'balance' then 0 when 'reply' then 1 when 'scan' then 3 end;
  cap integer;
begin
  if cost is null then raise exception 'Unknown training action'; end if;
  perform myrank_private.consume_limit('training_credits', 60, 60, p_child_token);
  if exists(select 1 from public.mr_attempts where learner_id = learner and status = 'in_progress' and mode in ('timed','independent')) then
    return jsonb_build_object('locked', true);
  end if;
  select parent_id into strict owner_id from myrank_private.child_sessions
    where token_hash = encode(extensions.digest(p_child_token, 'sha256'), 'hex') and learner_id = learner;
  insert into myrank_private.ai_accounts (parent_id, period) values (owner_id, month_start)
    on conflict (parent_id) do nothing;
  select * into strict account from myrank_private.ai_accounts where parent_id = owner_id for update;
  cap := case account.plan when 'family' then 1200 when 'practice-plus' then 500 else 20 end;
  if account.period <> month_start then account.used := 0; end if;
  if account.used + cost > cap then
    return jsonb_build_object('ok', false, 'remaining', greatest(0, cap - account.used), 'cap', cap, 'plan', account.plan);
  end if;
  update myrank_private.ai_accounts set period = month_start, used = account.used + cost where parent_id = owner_id;
  return jsonb_build_object('ok', true, 'remaining', cap - account.used - cost, 'cap', cap, 'plan', account.plan);
end $$;
