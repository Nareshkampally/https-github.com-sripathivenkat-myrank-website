-- Phase 1: Academic Curriculum Engine (36-week, 5-phase UK 11+ programme)

create table public.mr_curriculum_programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(trim(slug)) between 2 and 80),
  title text not null check (char_length(trim(title)) between 1 and 160),
  target_age text not null default '10-11' check (char_length(trim(target_age)) between 1 and 40),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mr_curriculum_phases (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.mr_curriculum_programmes(id) on delete cascade,
  phase_number integer not null check (phase_number between 1 and 5),
  title text not null check (char_length(trim(title)) between 1 and 160),
  week_start integer not null check (week_start between 1 and 36),
  week_end integer not null check (week_end between 1 and 36 and week_end >= week_start),
  description text not null default '',
  unique (programme_id, phase_number)
);

create table public.mr_curriculum_weeks (
  id uuid primary key default gen_random_uuid(),
  phase_id uuid not null references public.mr_curriculum_phases(id) on delete cascade,
  week_number integer not null check (week_number between 1 and 36),
  title text not null check (char_length(trim(title)) between 1 and 160),
  summary text not null default '',
  status text not null default 'draft' check (status in ('draft','published')),
  unique (phase_id, week_number)
);

create table public.mr_curriculum_topics (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  title text not null check (char_length(trim(title)) between 1 and 160),
  slug text not null unique check (char_length(trim(slug)) between 2 and 100),
  parent_topic_id uuid references public.mr_curriculum_topics(id) on delete set null,
  position integer not null default 0
);

create table public.mr_learning_objectives (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.mr_curriculum_weeks(id) on delete cascade,
  topic_id uuid not null references public.mr_curriculum_topics(id) on delete restrict,
  subtopic text not null default '',
  title text not null check (char_length(trim(title)) between 1 and 200),
  skill text not null default '',
  prerequisites jsonb not null default '[]'::jsonb check (jsonb_typeof(prerequisites) = 'array'),
  position integer not null default 0
);

create table public.mr_week_activities (
  id uuid primary key default gen_random_uuid(),
  objective_id uuid not null references public.mr_learning_objectives(id) on delete cascade,
  step_kind text not null check (step_kind in ('lesson','worked_example','guided_practice','independent_practice','homework','knowledge_check','assessment')),
  title text not null check (char_length(trim(title)) between 1 and 160),
  paper_id uuid references public.mr_papers(id) on delete set null,
  lesson_key text,
  position integer not null default 0,
  status text not null default 'draft' check (status in ('draft','published'))
);

create table public.mr_homework_assignments (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  objective_id uuid not null references public.mr_learning_objectives(id) on delete cascade,
  paper_id uuid references public.mr_papers(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  due_at timestamptz,
  assigned_by uuid not null references public.mr_profiles(id) on delete restrict,
  status text not null default 'assigned' check (status in ('assigned','submitted','reviewed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mr_curriculum_programmes enable row level security;
alter table public.mr_curriculum_phases enable row level security;
alter table public.mr_curriculum_weeks enable row level security;
alter table public.mr_curriculum_topics enable row level security;
alter table public.mr_learning_objectives enable row level security;
alter table public.mr_week_activities enable row level security;
alter table public.mr_homework_assignments enable row level security;

revoke all on public.mr_curriculum_programmes,
  public.mr_curriculum_phases,
  public.mr_curriculum_weeks,
  public.mr_curriculum_topics,
  public.mr_learning_objectives,
  public.mr_week_activities,
  public.mr_homework_assignments
from public, anon, authenticated;

-- Seed default 36-week 11+ programme, 5 phases, 36 weeks, and foundational topics
do $$
declare
  v_prog_id uuid;
  v_p1 uuid;
  v_p2 uuid;
  v_p3 uuid;
  v_p4 uuid;
  v_p5 uuid;
  v_w1 uuid;
  v_t_math uuid;
  v_t_eng uuid;
  v_t_vr uuid;
  v_t_nvr uuid;
  v_obj_id uuid;
  w integer;
begin
  insert into public.mr_curriculum_programmes (slug, title, target_age, status)
  values ('11-plus-36-week', 'MyRank 11+ 36-Week Academy Programme', '10-11', 'published')
  returning id into v_prog_id;

  insert into public.mr_curriculum_phases (programme_id, phase_number, title, week_start, week_end, description)
  values (v_prog_id, 1, 'Foundation and Diagnostic', 1, 4, 'Establish baseline fluency, core arithmetic, reading comprehension, and reasoning habits.')
  returning id into v_p1;

  insert into public.mr_curriculum_phases (programme_id, phase_number, title, week_start, week_end, description)
  values (v_prog_id, 2, 'Core Learning', 5, 16, 'Systematic coverage of core 11+ syllabus topics across all four subjects.')
  returning id into v_p2;

  insert into public.mr_curriculum_phases (programme_id, phase_number, title, week_start, week_end, description)
  values (v_prog_id, 3, 'Application and Advanced Skills', 17, 24, 'Multi-step problem solving, inference, complex codes, and spatial transformations.')
  returning id into v_p3;

  insert into public.mr_curriculum_phases (programme_id, phase_number, title, week_start, week_end, description)
  values (v_prog_id, 4, 'Examination Preparation', 25, 32, 'Timed section pacing, mock examinations, and targeted misconception repair.')
  returning id into v_p4;

  insert into public.mr_curriculum_phases (programme_id, phase_number, title, week_start, week_end, description)
  values (v_prog_id, 5, 'Final Revision and Readiness', 33, 36, 'High-yield revision, calm exam routines, and final readiness checks.')
  returning id into v_p5;

  for w in 1..36 loop
    insert into public.mr_curriculum_weeks (phase_id, week_number, title, summary, status)
    values (
      case
        when w <= 4 then v_p1
        when w <= 16 then v_p2
        when w <= 24 then v_p3
        when w <= 32 then v_p4
        else v_p5
      end,
      w,
      'Week ' || w,
      'Structured 4-subject weekly plan for Week ' || w || '.',
      'published'
    );
  end loop;

  insert into public.mr_curriculum_topics (subject, title, slug, position) values
    ('Mathematics', 'Number & Place Value', 'math-number-place-value', 1),
    ('Mathematics', 'Fractions, Decimals & Percentages', 'math-fractions-decimals-percentages', 2),
    ('Mathematics', 'Ratio, Algebra & Geometry', 'math-ratio-algebra-geometry', 3),
    ('English', 'Reading Comprehension & Inference', 'eng-comprehension-inference', 1),
    ('English', 'Vocabulary, Synonyms & Antonyms', 'eng-vocabulary', 2),
    ('English', 'Grammar, Punctuation & Spelling', 'eng-gps', 3),
    ('Verbal Reasoning', 'Word Relationships & Codes', 'vr-word-codes', 1),
    ('Verbal Reasoning', 'Letter & Number Sequences', 'vr-sequences', 2),
    ('Verbal Reasoning', 'Analogies & Logical Deduction', 'vr-logic', 3),
    ('Non-Verbal Reasoning', 'Pattern Sequences & Matrices', 'nvr-sequences-matrices', 1),
    ('Non-Verbal Reasoning', 'Rotation, Reflection & Analogies', 'nvr-transformations', 2),
    ('Non-Verbal Reasoning', 'Spatial Reasoning, Nets & Folding', 'nvr-spatial-nets', 3);

  select id into v_w1 from public.mr_curriculum_weeks where week_number = 1 limit 1;
  select id into v_t_math from public.mr_curriculum_topics where slug = 'math-number-place-value';
  select id into v_t_eng from public.mr_curriculum_topics where slug = 'eng-comprehension-inference';
  select id into v_t_vr from public.mr_curriculum_topics where slug = 'vr-word-codes';
  select id into v_t_nvr from public.mr_curriculum_topics where slug = 'nvr-sequences-matrices';

  insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
  values (v_w1, v_t_math, 'Place Value & Rounding', 'Read, write and round whole numbers up to 10,000,000', 'Place Value', '[]'::jsonb, 1)
  returning id into v_obj_id;

  insert into public.mr_week_activities (objective_id, step_kind, title, position, status) values
    (v_obj_id, 'lesson', 'Understanding Place Value Columns', 1, 'published'),
    (v_obj_id, 'worked_example', 'Rounding Large Numbers Step by Step', 2, 'published'),
    (v_obj_id, 'guided_practice', 'Guided Place Value Practice', 3, 'published'),
    (v_obj_id, 'homework', 'Week 1 Maths Homework', 4, 'published'),
    (v_obj_id, 'knowledge_check', 'Place Value Knowledge Check', 5, 'published');

  insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position) values
    (v_w1, v_t_eng, 'Literal & Inferential Retrieval', 'Identify key evidence and implied meaning in short passages', 'Comprehension', '[]'::jsonb, 2),
    (v_w1, v_t_vr, 'Alphabetical & Cipher Codes', 'Decode letter-shift and paired word codes accurately', 'Codes', '[]'::jsonb, 3),
    (v_w1, v_t_nvr, 'Counting & Progression Rules', 'Track element count and shading changes in shape sequences', 'Shape Sequences', '[]'::jsonb, 4);
end $$;

create function public.get_curriculum_overview(
  p_programme_slug text default '11-plus-36-week',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid;
  v_role text;
  v_is_staff boolean := false;
  v_prog public.mr_curriculum_programmes;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if auth.uid() is null then
      raise exception 'Sign in required';
    end if;
    v_role := myrank_private.role();
    if v_role is null then
      raise exception 'Active account required';
    end if;
    v_is_staff := v_role in ('admin', 'editor');
  end if;

  select * into v_prog
  from public.mr_curriculum_programmes
  where slug = coalesce(nullif(trim(p_programme_slug), ''), '11-plus-36-week')
    and (v_is_staff or status = 'published')
  limit 1;

  if not found then
    return jsonb_build_object('programme', null, 'phases', '[]'::jsonb, 'weeks', '[]'::jsonb, 'topics', '[]'::jsonb, 'objectives', '[]'::jsonb, 'activities', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'programme', jsonb_build_object(
      'id', v_prog.id,
      'slug', v_prog.slug,
      'title', v_prog.title,
      'target_age', v_prog.target_age,
      'status', v_prog.status
    ),
    'phases', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ph.id,
        'phase_number', ph.phase_number,
        'title', ph.title,
        'week_start', ph.week_start,
        'week_end', ph.week_end,
        'description', ph.description
      ) order by ph.phase_number)
      from public.mr_curriculum_phases ph
      where ph.programme_id = v_prog.id
    ), '[]'::jsonb),
    'weeks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', wk.id,
        'phase_id', wk.phase_id,
        'week_number', wk.week_number,
        'title', wk.title,
        'summary', wk.summary,
        'status', wk.status
      ) order by wk.week_number)
      from public.mr_curriculum_weeks wk
      join public.mr_curriculum_phases ph on ph.id = wk.phase_id
      where ph.programme_id = v_prog.id
        and (v_is_staff or wk.status = 'published')
    ), '[]'::jsonb),
    'topics', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', tp.id,
        'subject', tp.subject,
        'title', tp.title,
        'slug', tp.slug,
        'parent_topic_id', tp.parent_topic_id,
        'position', tp.position
      ) order by tp.subject, tp.position, tp.title)
      from public.mr_curriculum_topics tp
    ), '[]'::jsonb),
    'objectives', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ob.id,
        'week_id', ob.week_id,
        'topic_id', ob.topic_id,
        'subject', tp.subject,
        'topic_title', tp.title,
        'subtopic', ob.subtopic,
        'title', ob.title,
        'skill', ob.skill,
        'prerequisites', ob.prerequisites,
        'position', ob.position
      ) order by wk.week_number, ob.position, ob.title)
      from public.mr_learning_objectives ob
      join public.mr_curriculum_weeks wk on wk.id = ob.week_id
      join public.mr_curriculum_phases ph on ph.id = wk.phase_id
      join public.mr_curriculum_topics tp on tp.id = ob.topic_id
      where ph.programme_id = v_prog.id
        and (v_is_staff or wk.status = 'published')
    ), '[]'::jsonb),
    'activities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ac.id,
        'objective_id', ac.objective_id,
        'step_kind', ac.step_kind,
        'title', ac.title,
        'paper_id', ac.paper_id,
        'lesson_key', ac.lesson_key,
        'position', ac.position,
        'status', ac.status
      ) order by ac.position, ac.title)
      from public.mr_week_activities ac
      join public.mr_learning_objectives ob on ob.id = ac.objective_id
      join public.mr_curriculum_weeks wk on wk.id = ob.week_id
      join public.mr_curriculum_phases ph on ph.id = wk.phase_id
      where ph.programme_id = v_prog.id
        and (v_is_staff or (wk.status = 'published' and ac.status = 'published'))
    ), '[]'::jsonb)
  );
end $$;

create function public.admin_save_curriculum_programme(
  p_id uuid default null,
  p_slug text default null,
  p_title text default null,
  p_target_age text default '10-11',
  p_status text default 'draft'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_curriculum_programmes;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_id is not null then
    update public.mr_curriculum_programmes
    set title = coalesce(nullif(trim(p_title), ''), title),
        target_age = coalesce(nullif(trim(p_target_age), ''), target_age),
        status = coalesce(p_status, status),
        updated_at = now()
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_curriculum_programmes (slug, title, target_age, status, created_by)
    values (trim(p_slug), trim(p_title), coalesce(nullif(trim(p_target_age), ''), '10-11'), coalesce(p_status, 'draft'), v_actor)
    returning * into v_row;
  end if;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'curriculum_programme_saved', v_row.id, jsonb_build_object('status', v_row.status));

  return to_jsonb(v_row);
end $$;

create function public.admin_save_curriculum_week(
  p_id uuid,
  p_title text,
  p_summary text default '',
  p_status text default 'draft'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_curriculum_weeks;
begin
  perform myrank_private.require_role(array['admin','editor']);
  update public.mr_curriculum_weeks
  set title = trim(p_title),
      summary = coalesce(p_summary, ''),
      status = p_status
  where id = p_id
  returning * into strict v_row;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'curriculum_week_saved', v_row.id, jsonb_build_object('week', v_row.week_number, 'status', v_row.status));

  return to_jsonb(v_row);
end $$;

create function public.admin_save_curriculum_topic(
  p_id uuid default null,
  p_subject text default 'Mathematics',
  p_title text default '',
  p_slug text default null,
  p_parent_topic_id uuid default null,
  p_position integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_curriculum_topics;
  v_slug text := coalesce(nullif(trim(p_slug), ''), lower(regexp_replace(trim(p_title), '[^a-zA-Z0-9]+', '-', 'g')));
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_id is not null then
    update public.mr_curriculum_topics
    set subject = p_subject,
        title = trim(p_title),
        parent_topic_id = p_parent_topic_id,
        position = coalesce(p_position, 0)
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_curriculum_topics (subject, title, slug, parent_topic_id, position)
    values (p_subject, trim(p_title), v_slug, p_parent_topic_id, coalesce(p_position, 0))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.admin_save_learning_objective(
  p_id uuid default null,
  p_week_id uuid default null,
  p_topic_id uuid default null,
  p_subtopic text default '',
  p_title text default '',
  p_skill text default '',
  p_prerequisites jsonb default '[]'::jsonb,
  p_position integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_learning_objectives;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_id is not null then
    update public.mr_learning_objectives
    set topic_id = coalesce(p_topic_id, topic_id),
        subtopic = coalesce(p_subtopic, ''),
        title = trim(p_title),
        skill = coalesce(p_skill, ''),
        prerequisites = coalesce(p_prerequisites, '[]'::jsonb),
        position = coalesce(p_position, 0)
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
    values (p_week_id, p_topic_id, coalesce(p_subtopic, ''), trim(p_title), coalesce(p_skill, ''), coalesce(p_prerequisites, '[]'::jsonb), coalesce(p_position, 0))
    returning * into v_row;
  end if;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'curriculum_objective_saved', v_row.id, jsonb_build_object('week_id', v_row.week_id));

  return to_jsonb(v_row);
end $$;

create function public.admin_save_week_activity(
  p_id uuid default null,
  p_objective_id uuid default null,
  p_step_kind text default 'lesson',
  p_title text default '',
  p_paper_id uuid default null,
  p_lesson_key text default null,
  p_position integer default 0,
  p_status text default 'draft'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_week_activities;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_id is not null then
    update public.mr_week_activities
    set step_kind = p_step_kind,
        title = trim(p_title),
        paper_id = p_paper_id,
        lesson_key = nullif(trim(coalesce(p_lesson_key, '')), ''),
        position = coalesce(p_position, 0),
        status = coalesce(p_status, 'draft')
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_week_activities (objective_id, step_kind, title, paper_id, lesson_key, position, status)
    values (p_objective_id, p_step_kind, trim(p_title), p_paper_id, nullif(trim(coalesce(p_lesson_key, '')), ''), coalesce(p_position, 0), coalesce(p_status, 'draft'))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.admin_delete_curriculum_item(p_kind text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_kind = 'activity' then
    delete from public.mr_week_activities where id = p_id;
  elsif p_kind = 'objective' then
    delete from public.mr_learning_objectives where id = p_id;
  elsif p_kind = 'topic' then
    delete from public.mr_curriculum_topics where id = p_id;
  else
    raise exception 'Unknown curriculum item kind';
  end if;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'curriculum_item_deleted', p_id, jsonb_build_object('kind', p_kind));

  return jsonb_build_object('deleted', true, 'kind', p_kind, 'id', p_id);
end $$;

create function public.assign_curriculum_homework(
  p_learner_id uuid,
  p_objective_id uuid,
  p_paper_id uuid default null,
  p_title text default '',
  p_due_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_title text;
  v_row public.mr_homework_assignments;
begin
  if not myrank_private.can_assign(p_learner_id) then
    raise exception 'Not authorised to assign homework for this learner';
  end if;

  select coalesce(nullif(trim(p_title), ''), ob.title) into strict v_title
  from public.mr_learning_objectives ob
  where ob.id = p_objective_id;

  insert into public.mr_homework_assignments (learner_id, objective_id, paper_id, title, due_at, assigned_by)
  values (p_learner_id, p_objective_id, p_paper_id, v_title, p_due_at, v_actor)
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create function public.list_learner_homework(
  p_learner_id uuid default null,
  p_child_token text default null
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
      raise exception 'Not authorised to read homework for this learner';
    end if;
    v_learner := p_learner_id;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', hw.id,
      'learner_id', hw.learner_id,
      'objective_id', hw.objective_id,
      'objective_title', ob.title,
      'week_number', wk.week_number,
      'subject', tp.subject,
      'paper_id', hw.paper_id,
      'title', hw.title,
      'due_at', hw.due_at,
      'status', hw.status,
      'created_at', hw.created_at
    ) order by hw.due_at nulls last, hw.created_at desc)
    from public.mr_homework_assignments hw
    join public.mr_learning_objectives ob on ob.id = hw.objective_id
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
    where hw.learner_id = v_learner
  ), '[]'::jsonb);
end $$;

revoke all on function
  public.get_curriculum_overview(text, text),
  public.admin_save_curriculum_programme(uuid, text, text, text, text),
  public.admin_save_curriculum_week(uuid, text, text, text),
  public.admin_save_curriculum_topic(uuid, text, text, text, uuid, integer),
  public.admin_save_learning_objective(uuid, uuid, uuid, text, text, text, jsonb, integer),
  public.admin_save_week_activity(uuid, uuid, text, text, uuid, text, integer, text),
  public.admin_delete_curriculum_item(text, uuid),
  public.assign_curriculum_homework(uuid, uuid, uuid, text, timestamptz),
  public.list_learner_homework(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.get_curriculum_overview(text, text),
  public.list_learner_homework(uuid, text)
to anon, authenticated;

grant execute on function
  public.admin_save_curriculum_programme(uuid, text, text, text, text),
  public.admin_save_curriculum_week(uuid, text, text, text),
  public.admin_save_curriculum_topic(uuid, text, text, text, uuid, integer),
  public.admin_save_learning_objective(uuid, uuid, uuid, text, text, text, jsonb, integer),
  public.admin_save_week_activity(uuid, uuid, text, text, uuid, text, integer, text),
  public.admin_delete_curriculum_item(text, uuid),
  public.assign_curriculum_homework(uuid, uuid, uuid, text, timestamptz)
to authenticated;
