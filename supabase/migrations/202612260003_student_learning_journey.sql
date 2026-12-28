-- Phase 3: Structured Student Learning Journey

alter table public.mr_homework_assignments
  add column if not exists description text not null default '',
  add column if not exists subject text not null default '',
  add column if not exists topic_title text not null default '',
  add column if not exists estimated_minutes integer not null default 20 check (estimated_minutes between 1 and 240),
  add column if not exists kind text not null default 'homework' check (kind in ('reading','lesson','practice','worksheet','knowledge_check','assessment','homework')),
  add column if not exists attempt_id uuid references public.mr_attempts(id) on delete set null;

create table public.mr_journey_rules (
  programme_id uuid primary key references public.mr_curriculum_programmes(id) on delete cascade,
  mastery_threshold numeric(4,2) not null default 0.75 check (mastery_threshold between 0.30 and 0.99),
  min_independent_attempts integer not null default 5 check (min_independent_attempts between 1 and 50),
  default_lesson_minutes integer not null default 20 check (default_lesson_minutes between 5 and 120),
  homework_grace_days integer not null default 3 check (homework_grace_days between 0 and 30),
  allow_reschedule boolean not null default true,
  require_prerequisites boolean not null default false,
  step_sequence jsonb not null default '[
    {"step":1,"key":"understand_concept","title":"Understand the concept"},
    {"step":2,"key":"read_lesson","title":"Read the textbook lesson"},
    {"step":3,"key":"worked_examples","title":"Study worked examples"},
    {"step":4,"key":"guided_practice","title":"Complete guided practice"},
    {"step":5,"key":"independent_practice","title":"Complete independent practice"},
    {"step":6,"key":"homework","title":"Complete assigned homework"},
    {"step":7,"key":"knowledge_check","title":"Take a knowledge check"},
    {"step":8,"key":"topic_assessment","title":"Complete a topic assessment"},
    {"step":9,"key":"review_feedback","title":"Review feedback and mistakes"},
    {"step":10,"key":"next_objective","title":"Progress to next objective"}
  ]'::jsonb,
  updated_by uuid references public.mr_profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.mr_student_plan_items (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  week_id uuid not null references public.mr_curriculum_weeks(id) on delete cascade,
  objective_id uuid not null references public.mr_learning_objectives(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  scheduled_day integer not null default 1 check (scheduled_day between 1 and 7),
  rescheduled_from_day integer check (rescheduled_from_day between 1 and 7),
  estimated_minutes integer not null default 20 check (estimated_minutes between 5 and 180),
  status text not null default 'pending' check (status in ('pending','in_progress','completed','missed')),
  updated_at timestamptz not null default now(),
  unique (learner_id, objective_id)
);

create table public.mr_objective_step_progress (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  objective_id uuid not null references public.mr_learning_objectives(id) on delete cascade,
  step_number integer not null check (step_number between 1 and 10),
  step_key text not null,
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed')),
  attempt_id uuid references public.mr_attempts(id) on delete set null,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (learner_id, objective_id, step_number)
);

create table public.mr_saved_questions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  question_version_id uuid not null references public.mr_question_versions(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (learner_id, question_version_id)
);

create index mr_plan_items_learner_week_idx on public.mr_student_plan_items(learner_id, week_id, scheduled_day);
create index mr_step_progress_learner_obj_idx on public.mr_objective_step_progress(learner_id, objective_id);

alter table public.mr_journey_rules enable row level security;
alter table public.mr_student_plan_items enable row level security;
alter table public.mr_objective_step_progress enable row level security;
alter table public.mr_saved_questions enable row level security;

revoke all on public.mr_journey_rules,
  public.mr_student_plan_items,
  public.mr_objective_step_progress,
  public.mr_saved_questions
from public, anon, authenticated;

-- Seed default journey rules for the 36-week programme
insert into public.mr_journey_rules (programme_id)
select id from public.mr_curriculum_programmes where slug = '11-plus-36-week'
on conflict (programme_id) do nothing;

create function public.get_journey_rules(p_programme_slug text default '11-plus-36-week')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_journey_rules;
begin
  select r.* into v_row
  from public.mr_journey_rules r
  join public.mr_curriculum_programmes p on p.id = r.programme_id
  where p.slug = coalesce(nullif(trim(p_programme_slug), ''), '11-plus-36-week')
  limit 1;
  return coalesce(to_jsonb(v_row), '{}'::jsonb);
end $$;

create function public.admin_save_journey_rules(
  p_programme_id uuid,
  p_mastery_threshold numeric default 0.75,
  p_min_independent_attempts integer default 5,
  p_default_lesson_minutes integer default 20,
  p_homework_grace_days integer default 3,
  p_allow_reschedule boolean default true,
  p_require_prerequisites boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_journey_rules;
begin
  perform myrank_private.require_role(array['admin','editor']);

  insert into public.mr_journey_rules (
    programme_id, mastery_threshold, min_independent_attempts,
    default_lesson_minutes, homework_grace_days, allow_reschedule,
    require_prerequisites, updated_by, updated_at
  )
  values (
    p_programme_id, p_mastery_threshold, p_min_independent_attempts,
    p_default_lesson_minutes, p_homework_grace_days, p_allow_reschedule,
    p_require_prerequisites, v_actor, now()
  )
  on conflict (programme_id) do update
  set mastery_threshold = excluded.mastery_threshold,
      min_independent_attempts = excluded.min_independent_attempts,
      default_lesson_minutes = excluded.default_lesson_minutes,
      homework_grace_days = excluded.homework_grace_days,
      allow_reschedule = excluded.allow_reschedule,
      require_prerequisites = excluded.require_prerequisites,
      updated_by = v_actor,
      updated_at = now()
  returning * into v_row;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'journey_rules_saved', p_programme_id, jsonb_build_object('mastery_threshold', p_mastery_threshold));

  return to_jsonb(v_row);
end $$;

-- Materialise & return weekly learning plan for a learner without mutating base curriculum
create function public.get_weekly_learning_plan(
  p_week_number integer default 1,
  p_child_token text default null,
  p_learner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
  v_week public.mr_curriculum_weeks;
  v_phase public.mr_curriculum_phases;
  v_prog public.mr_curriculum_programmes;
  v_rules public.mr_journey_rules;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
      raise exception 'Not authorised to view weekly plan for this learner';
    end if;
    v_learner := p_learner_id;
  end if;

  select wk.* into v_week
  from public.mr_curriculum_weeks wk
  join public.mr_curriculum_phases ph on ph.id = wk.phase_id
  join public.mr_curriculum_programmes pr on pr.id = ph.programme_id
  where pr.slug = '11-plus-36-week' and pr.status = 'published'
    and wk.week_number = coalesce(p_week_number, 1) and wk.status = 'published'
  limit 1;

  if not found then
    return jsonb_build_object('week', null, 'items', '[]'::jsonb, 'rules', '{}'::jsonb);
  end if;

  select * into strict v_phase from public.mr_curriculum_phases where id = v_week.phase_id;
  select * into strict v_prog from public.mr_curriculum_programmes where id = v_phase.programme_id;
  select * into v_rules from public.mr_journey_rules where programme_id = v_prog.id;

  -- Seed individual plan items for any published week objectives not yet in learner's plan
  insert into public.mr_student_plan_items (learner_id, week_id, objective_id, title, subject, scheduled_day, estimated_minutes)
  select
    v_learner,
    v_week.id,
    ob.id,
    ob.title,
    tp.subject,
    ((row_number() over (order by ob.position, ob.title) - 1) % 5) + 1,
    coalesce(v_rules.default_lesson_minutes, 20)
  from public.mr_learning_objectives ob
  join public.mr_curriculum_topics tp on tp.id = ob.topic_id
  where ob.week_id = v_week.id
  on conflict (learner_id, objective_id) do nothing;

  return jsonb_build_object(
    'programme', jsonb_build_object('id', v_prog.id, 'title', v_prog.title, 'slug', v_prog.slug),
    'phase', jsonb_build_object('phase_number', v_phase.phase_number, 'title', v_phase.title, 'week_start', v_phase.week_start, 'week_end', v_phase.week_end),
    'week', jsonb_build_object('id', v_week.id, 'week_number', v_week.week_number, 'title', v_week.title, 'summary', v_week.summary),
    'rules', coalesce(to_jsonb(v_rules), '{}'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pi.id,
        'objective_id', pi.objective_id,
        'title', pi.title,
        'subject', pi.subject,
        'topic_title', tp.title,
        'skill', ob.skill,
        'scheduled_day', pi.scheduled_day,
        'rescheduled_from_day', pi.rescheduled_from_day,
        'estimated_minutes', pi.estimated_minutes,
        'status', pi.status,
        'completed_steps', (
          select count(*)::int from public.mr_objective_step_progress sp
          where sp.learner_id = v_learner and sp.objective_id = pi.objective_id and sp.status = 'completed'
        ),
        'lesson_id', (
          select l.id from public.mr_book_lessons l
          join public.mr_book_chapters c on c.id = l.chapter_id
          join public.mr_books b on b.id = c.book_id
          where l.objective_id = pi.objective_id and l.status = 'published' and b.status = 'published'
          limit 1
        )
      ) order by pi.scheduled_day, pi.title)
      from public.mr_student_plan_items pi
      join public.mr_learning_objectives ob on ob.id = pi.objective_id
      join public.mr_curriculum_topics tp on tp.id = ob.topic_id
      where pi.learner_id = v_learner and pi.week_id = v_week.id
    ), '[]'::jsonb)
  );
end $$;

create function public.reschedule_plan_item(
  p_plan_item_id uuid,
  p_new_day integer,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_row public.mr_student_plan_items;
  v_allow boolean := true;
begin
  if p_new_day not between 1 and 7 then
    raise exception 'Day must be between 1 and 7';
  end if;

  select * into strict v_row from public.mr_student_plan_items
  where id = p_plan_item_id and learner_id = v_learner;

  select coalesce(r.allow_reschedule, true) into v_allow
  from public.mr_curriculum_weeks wk
  join public.mr_curriculum_phases ph on ph.id = wk.phase_id
  left join public.mr_journey_rules r on r.programme_id = ph.programme_id
  where wk.id = v_row.week_id;

  if not v_allow then
    raise exception 'Rescheduling is currently disabled by your academy administrator';
  end if;

  update public.mr_student_plan_items
  set rescheduled_from_day = coalesce(rescheduled_from_day, scheduled_day),
      scheduled_day = p_new_day,
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create function public.get_objective_journey(
  p_objective_id uuid,
  p_child_token text default null,
  p_learner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
  v_obj record;
  v_rules public.mr_journey_rules;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
      raise exception 'Not authorised for this learner';
    end if;
    v_learner := p_learner_id;
  end if;

  select ob.*, tp.subject, tp.title as topic_title, wk.week_number, wk.title as week_title, ph.programme_id
  into strict v_obj
  from public.mr_learning_objectives ob
  join public.mr_curriculum_topics tp on tp.id = ob.topic_id
  join public.mr_curriculum_weeks wk on wk.id = ob.week_id
  join public.mr_curriculum_phases ph on ph.id = wk.phase_id
  where ob.id = p_objective_id;

  select * into v_rules from public.mr_journey_rules where programme_id = v_obj.programme_id;

  return jsonb_build_object(
    'objective', jsonb_build_object(
      'id', v_obj.id,
      'title', v_obj.title,
      'subject', v_obj.subject,
      'topic_title', v_obj.topic_title,
      'subtopic', v_obj.subtopic,
      'skill', v_obj.skill,
      'week_number', v_obj.week_number,
      'week_title', v_obj.week_title
    ),
    'estimated_minutes', coalesce(v_rules.default_lesson_minutes, 20),
    'steps_template', coalesce(v_rules.step_sequence, '[]'::jsonb),
    'step_progress', coalesce((
      select jsonb_agg(to_jsonb(sp) order by sp.step_number)
      from public.mr_objective_step_progress sp
      where sp.learner_id = v_learner and sp.objective_id = p_objective_id
    ), '[]'::jsonb),
    'activities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ac.id,
        'step_kind', ac.step_kind,
        'title', ac.title,
        'paper_id', ac.paper_id,
        'lesson_key', ac.lesson_key
      ) order by ac.position)
      from public.mr_week_activities ac
      where ac.objective_id = p_objective_id and ac.status = 'published'
    ), '[]'::jsonb),
    'book_lesson', (
      select jsonb_build_object('lesson_id', l.id, 'title', l.title, 'book_title', b.title, 'book_id', b.id)
      from public.mr_book_lessons l
      join public.mr_book_chapters c on c.id = l.chapter_id
      join public.mr_books b on b.id = c.book_id
      where l.objective_id = p_objective_id and l.status = 'published' and b.status = 'published'
      limit 1
    ),
    'next_objective_id', (
      select ob2.id from public.mr_learning_objectives ob2
      where ob2.week_id = v_obj.week_id and (ob2.position > v_obj.position or (ob2.position = v_obj.position and ob2.id > v_obj.id))
      order by ob2.position, ob2.id
      limit 1
    )
  );
end $$;

create function public.record_journey_step(
  p_objective_id uuid,
  p_step_number integer,
  p_status text default 'in_progress',
  p_attempt_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_key text;
  v_row public.mr_objective_step_progress;
  v_completed_count integer;
begin
  if p_step_number not between 1 and 10 then
    raise exception 'Step number must be between 1 and 10';
  end if;
  if p_status not in ('not_started','in_progress','completed') then
    raise exception 'Invalid step status';
  end if;

  v_key := case p_step_number
    when 1 then 'understand_concept'
    when 2 then 'read_lesson'
    when 3 then 'worked_examples'
    when 4 then 'guided_practice'
    when 5 then 'independent_practice'
    when 6 then 'homework'
    when 7 then 'knowledge_check'
    when 8 then 'topic_assessment'
    when 9 then 'review_feedback'
    else 'next_objective'
  end;

  insert into public.mr_objective_step_progress (learner_id, objective_id, step_number, step_key, status, attempt_id, completed_at, updated_at)
  values (
    v_learner,
    p_objective_id,
    p_step_number,
    v_key,
    p_status,
    p_attempt_id,
    case when p_status = 'completed' then now() else null end,
    now()
  )
  on conflict (learner_id, objective_id, step_number) do update
  set status = case
        when public.mr_objective_step_progress.status = 'completed' then 'completed'
        else excluded.status
      end,
      attempt_id = coalesce(excluded.attempt_id, public.mr_objective_step_progress.attempt_id),
      completed_at = coalesce(public.mr_objective_step_progress.completed_at, excluded.completed_at),
      updated_at = now()
  returning * into v_row;

  select count(*)::int into v_completed_count
  from public.mr_objective_step_progress
  where learner_id = v_learner and objective_id = p_objective_id and status = 'completed';

  update public.mr_student_plan_items
  set status = case when v_completed_count >= 10 then 'completed' else 'in_progress' end,
      updated_at = now()
  where learner_id = v_learner and objective_id = p_objective_id;

  return to_jsonb(v_row);
end $$;

create function public.complete_homework_assignment(
  p_homework_id uuid,
  p_attempt_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_row public.mr_homework_assignments;
begin
  update public.mr_homework_assignments
  set status = 'submitted',
      attempt_id = coalesce(p_attempt_id, attempt_id),
      updated_at = now()
  where id = p_homework_id and learner_id = v_learner
  returning * into strict v_row;

  return to_jsonb(v_row);
end $$;

create function public.review_homework_assignment(
  p_homework_id uuid,
  p_status text default 'reviewed'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_homework_assignments;
begin
  select * into strict v_row from public.mr_homework_assignments where id = p_homework_id;
  if not myrank_private.can_assign(v_row.learner_id) then
    raise exception 'Not authorised to review homework for this learner';
  end if;
  if p_status not in ('assigned','submitted','reviewed') then
    raise exception 'Invalid homework status';
  end if;

  update public.mr_homework_assignments
  set status = p_status, updated_at = now()
  where id = p_homework_id
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create function public.toggle_saved_question(
  p_question_version_id uuid,
  p_note text default '',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_existing uuid;
  v_row public.mr_saved_questions;
begin
  select id into v_existing from public.mr_saved_questions
  where learner_id = v_learner and question_version_id = p_question_version_id;

  if v_existing is not null then
    delete from public.mr_saved_questions where id = v_existing;
    return jsonb_build_object('saved', false, 'id', v_existing);
  end if;

  insert into public.mr_saved_questions (learner_id, question_version_id, note)
  values (v_learner, p_question_version_id, left(trim(coalesce(p_note, '')), 500))
  returning * into v_row;

  return jsonb_build_object('saved', true, 'item', to_jsonb(v_row));
end $$;

create function public.get_revision_centre(
  p_child_token text default null,
  p_learner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
      raise exception 'Not authorised for this learner';
    end if;
    v_learner := p_learner_id;
  end if;

  return jsonb_build_object(
    'saved_questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sq.id,
        'question_version_id', sq.question_version_id,
        'note', sq.note,
        'stem', qv.stem,
        'subject', q.subject,
        'skill', q.skill,
        'created_at', sq.created_at
      ) order by sq.created_at desc)
      from public.mr_saved_questions sq
      join public.mr_question_versions qv on qv.id = sq.question_version_id
      join public.mr_questions q on q.id = qv.question_id
      where sq.learner_id = v_learner and qv.status = 'published'
    ), '[]'::jsonb),
    'homework_pending', (
      select count(*)::int from public.mr_homework_assignments
      where learner_id = v_learner and status = 'assigned'
    ),
    'completed_steps', (
      select count(*)::int from public.mr_objective_step_progress
      where learner_id = v_learner and status = 'completed'
    )
  );
end $$;

revoke all on function
  public.get_journey_rules(text),
  public.admin_save_journey_rules(uuid, numeric, integer, integer, integer, boolean, boolean),
  public.get_weekly_learning_plan(integer, text, uuid),
  public.reschedule_plan_item(uuid, integer, text),
  public.get_objective_journey(uuid, text, uuid),
  public.record_journey_step(uuid, integer, text, uuid, text),
  public.complete_homework_assignment(uuid, uuid, text),
  public.review_homework_assignment(uuid, text),
  public.toggle_saved_question(uuid, text, text),
  public.get_revision_centre(text, uuid)
from public, anon, authenticated;

grant execute on function
  public.get_journey_rules(text),
  public.get_weekly_learning_plan(integer, text, uuid),
  public.reschedule_plan_item(uuid, integer, text),
  public.get_objective_journey(uuid, text, uuid),
  public.record_journey_step(uuid, integer, text, uuid, text),
  public.complete_homework_assignment(uuid, uuid, text),
  public.toggle_saved_question(uuid, text, text),
  public.get_revision_centre(text, uuid)
to anon, authenticated;

grant execute on function
  public.admin_save_journey_rules(uuid, numeric, integer, integer, integer, boolean, boolean),
  public.review_homework_assignment(uuid, text)
to authenticated;
