-- Phase 6: Parent Portal & School Intelligence

alter table myrank_private.schools
  add column if not exists school_type text not null default 'Grammar / Selective',
  add column if not exists state_or_independent text not null default 'State' check (state_or_independent in ('State','Independent','Unknown')),
  add column if not exists selective_status text not null default 'Selective' check (selective_status in ('Selective','Partially Selective','Non-Selective','Unknown')),
  add column if not exists day_or_boarding text not null default 'Day' check (day_or_boarding in ('Day','Boarding','Day & Boarding','Unknown')),
  add column if not exists gender_policy text not null default 'Unknown' check (gender_policy in ('Co-educational','Boys','Girls','Unknown')),
  add column if not exists age_range text not null default '11-18',
  add column if not exists entry_ages jsonb not null default '[11]'::jsonb,
  add column if not exists exam_provider text not null default '',
  add column if not exists subjects_assessed jsonb not null default '[]'::jsonb,
  add column if not exists admissions_process text not null default '',
  add column if not exists application_deadline text not null default '',
  add column if not exists open_day_info text not null default '',
  add column if not exists fees_info text not null default '',
  add column if not exists scholarships_info text not null default '',
  add column if not exists verification_status text not null default 'awaiting_verification' check (verification_status in ('verified','school_published','third_party','awaiting_verification','unavailable')),
  add column if not exists last_verified_at timestamptz,
  add column if not exists archived_at timestamptz;

update myrank_private.schools
set exam_provider = admissions_route,
    verification_status = case when learning_route in ('csse','seag') then 'verified' else 'awaiting_verification' end
where exam_provider = '';

create table myrank_private.school_sources (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references myrank_private.schools(id) on delete cascade,
  source_url text not null,
  source_type text not null default 'official_school' check (source_type in ('official_school','local_authority','exam_board','third_party')),
  accessed_at timestamptz not null default now(),
  verified_by uuid references public.mr_profiles(id) on delete set null,
  verification_status text not null default 'awaiting_verification',
  next_review_date date,
  notes text not null default ''
);

create table myrank_private.school_verification_history (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references myrank_private.schools(id) on delete cascade,
  changed_by uuid references public.mr_profiles(id) on delete set null,
  previous_status text,
  new_status text not null,
  change_summary text not null default '',
  created_at timestamptz not null default now()
);

create table public.mr_school_shortlists (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.mr_profiles(id) on delete cascade,
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  school_id text not null references myrank_private.schools(id) on delete cascade,
  is_favourite boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (learner_id, school_id)
);

create table public.mr_school_applications (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.mr_profiles(id) on delete cascade,
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  school_id text not null references myrank_private.schools(id) on delete cascade,
  status text not null default 'interested' check (status in (
    'interested','shortlisted','open_day_booked','registration_pending',
    'applied','exam_scheduled','interview_scheduled','offer_received',
    'accepted','declined','withdrawn'
  )),
  open_day_date date,
  registration_deadline date,
  application_deadline date,
  exam_date date,
  interview_date date,
  required_documents jsonb not null default '[]'::jsonb,
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (learner_id, school_id)
);

create table public.mr_school_application_tasks (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.mr_school_applications(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.mr_parent_preferences (
  parent_id uuid primary key references public.mr_profiles(id) on delete cascade,
  notify_homework boolean not null default true,
  notify_mocks boolean not null default true,
  notify_weekly_summary boolean not null default true,
  notify_study_plans boolean not null default true,
  notify_school_deadlines boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.mr_parent_feedback (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.mr_profiles(id) on delete cascade,
  learner_id uuid references public.mr_learners(id) on delete set null,
  category text not null default 'feedback' check (category in ('support','concern','feedback')),
  message text not null check (char_length(trim(message)) between 3 and 2000),
  created_at timestamptz not null default now()
);

alter table myrank_private.school_sources enable row level security;
alter table myrank_private.school_verification_history enable row level security;
alter table public.mr_school_shortlists enable row level security;
alter table public.mr_school_applications enable row level security;
alter table public.mr_school_application_tasks enable row level security;
alter table public.mr_parent_preferences enable row level security;
alter table public.mr_parent_feedback enable row level security;

revoke all on myrank_private.school_sources,
  myrank_private.school_verification_history,
  public.mr_school_shortlists,
  public.mr_school_applications,
  public.mr_school_application_tasks,
  public.mr_parent_preferences,
  public.mr_parent_feedback
from public, anon, authenticated;

-- 6B: Detailed Parent Learning Report (real evidence only; selectable period; no private AI transcripts)
create function public.get_parent_learning_report(
  p_learner_id uuid,
  p_period text default '30d'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
begin
  if not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  v_since := case p_period
    when '7d' then now() - interval '7 days'
    when '30d' then now() - interval '30 days'
    when '90d' then now() - interval '90 days'
    when 'term' then now() - interval '120 days'
    else '1970-01-01'::timestamptz
  end;

  return jsonb_build_object(
    'period', p_period,
    'since', v_since,
    'attempts_count', (
      select count(*)::int from public.mr_attempts
      where learner_id = p_learner_id and status = 'submitted' and submitted_at >= v_since
    ),
    'by_subject', coalesce((
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'attempts', s.cnt, 'raw_score', s.raw_sum, 'max_score', s.max_sum))
      from (
        select subject, count(*)::int as cnt, coalesce(sum(raw_score), 0)::int as raw_sum, coalesce(sum(max_score), 0)::int as max_sum
        from public.mr_attempts
        where learner_id = p_learner_id and status = 'submitted' and submitted_at >= v_since
        group by subject
      ) s
    ), '[]'::jsonb),
    'by_question_type', coalesce((
      select jsonb_agg(jsonb_build_object('question_type', qt.qtype, 'answered', qt.cnt, 'marks_awarded', qt.awarded, 'max_marks', qt.possible))
      from (
        select qv.question_type as qtype, count(*)::int as cnt, coalesce(sum(r.marks_awarded), 0) as awarded, coalesce(sum(qv.marks), count(*)) as possible
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted' and a.submitted_at >= v_since
        join public.mr_question_versions qv on qv.id = r.question_version_id
        group by qv.question_type
      ) qt
    ), '[]'::jsonb),
    'by_difficulty', coalesce((
      select jsonb_agg(jsonb_build_object('difficulty', df.diff, 'answered', df.cnt, 'marks_awarded', df.awarded))
      from (
        select q.difficulty as diff, count(*)::int as cnt, coalesce(sum(r.marks_awarded), 0) as awarded
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted' and a.submitted_at >= v_since
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions q on q.id = qv.question_id
        group by q.difficulty
      ) df
    ), '[]'::jsonb),
    'homework_summary', jsonb_build_object(
      'assigned', (select count(*)::int from public.mr_homework_assignments where learner_id = p_learner_id and status = 'assigned'),
      'submitted', (select count(*)::int from public.mr_homework_assignments where learner_id = p_learner_id and status = 'submitted'),
      'reviewed', (select count(*)::int from public.mr_homework_assignments where learner_id = p_learner_id and status = 'reviewed')
    ),
    'reading_summary', jsonb_build_object(
      'completed_lessons', (select count(*)::int from public.mr_student_reading_progress where learner_id = p_learner_id and completed_at is not null),
      'in_progress_lessons', (select count(*)::int from public.mr_student_reading_progress where learner_id = p_learner_id and completed_at is null)
    ),
    'curriculum_steps_completed', (
      select count(*)::int from public.mr_objective_step_progress where learner_id = p_learner_id and status = 'completed'
    ),
    'ai_summary', public.get_learner_ai_summary(p_learner_id)
  );
end $$;

-- 6F: School Search & Discovery
create function public.search_schools_directory(
  p_query text default '',
  p_nation text default '',
  p_region text default '',
  p_school_type text default '',
  p_exam_provider text default '',
  p_include_archived boolean default false,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q text := lower(trim(coalesce(p_query, '')));
  v_total integer;
begin
  if auth.uid() is null or myrank_private.role() is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  select count(*)::int into v_total
  from myrank_private.schools s
  where (p_include_archived or s.archived_at is null)
    and (v_q = '' or lower(s.name) like '%' || v_q || '%' or lower(s.town) like '%' || v_q || '%' or lower(s.postcode) like '%' || v_q || '%' or lower(s.area) like '%' || v_q || '%')
    and (coalesce(p_nation, '') = '' or s.nation = p_nation)
    and (coalesce(p_region, '') = '' or lower(s.area) = lower(p_region))
    and (coalesce(p_school_type, '') = '' or s.school_type = p_school_type)
    and (coalesce(p_exam_provider, '') = '' or lower(s.exam_provider) like '%' || lower(p_exam_provider) || '%');

  return jsonb_build_object(
    'total', v_total,
    'schools', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'nation', s.nation,
        'area', s.area,
        'town', s.town,
        'postcode', s.postcode,
        'school_type', s.school_type,
        'state_or_independent', s.state_or_independent,
        'selective_status', s.selective_status,
        'day_or_boarding', s.day_or_boarding,
        'gender_policy', s.gender_policy,
        'exam_provider', s.exam_provider,
        'admissions_route', s.admissions_route,
        'source_url', s.source_url,
        'verification_status', s.verification_status,
        'last_verified_at', s.last_verified_at,
        'age_11_test', s.age_11_test
      ) order by s.name)
      from (
        select *
        from myrank_private.schools s
        where (p_include_archived or s.archived_at is null)
          and (v_q = '' or lower(s.name) like '%' || v_q || '%' or lower(s.town) like '%' || v_q || '%' or lower(s.postcode) like '%' || v_q || '%' or lower(s.area) like '%' || v_q || '%')
          and (coalesce(p_nation, '') = '' or s.nation = p_nation)
          and (coalesce(p_region, '') = '' or lower(s.area) = lower(p_region))
          and (coalesce(p_school_type, '') = '' or s.school_type = p_school_type)
          and (coalesce(p_exam_provider, '') = '' or lower(s.exam_provider) like '%' || lower(p_exam_provider) || '%')
        order by s.name
        limit least(50, greatest(1, coalesce(p_limit, 25)))
        offset greatest(0, coalesce(p_offset, 0))
      ) s
    ), '[]'::jsonb)
  );
end $$;

create function public.get_school_profile(p_school_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school myrank_private.schools;
begin
  if auth.uid() is null or myrank_private.role() is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  select * into strict v_school from myrank_private.schools where id = p_school_id;

  return jsonb_build_object(
    'school', to_jsonb(v_school),
    'sources', coalesce((
      select jsonb_agg(to_jsonb(src) order by src.accessed_at desc)
      from myrank_private.school_sources src
      where src.school_id = p_school_id
    ), '[]'::jsonb)
  );
end $$;

-- 6F/6G: Shortlists & Side-by-Side Comparison
create function public.manage_school_shortlist(
  p_learner_id uuid,
  p_school_id text,
  p_action text default 'add',
  p_is_favourite boolean default false,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_school_shortlists;
begin
  if not myrank_private.is_parent(p_learner_id) then
    raise exception 'Only an authorised parent can manage school shortlists' using errcode = '42501';
  end if;

  if p_action = 'remove' then
    delete from public.mr_school_shortlists where learner_id = p_learner_id and school_id = p_school_id;
    return jsonb_build_object('removed', true, 'school_id', p_school_id);
  end if;

  insert into public.mr_school_shortlists (parent_id, learner_id, school_id, is_favourite, notes)
  values (v_actor, p_learner_id, p_school_id, coalesce(p_is_favourite, false), coalesce(p_notes, ''))
  on conflict (learner_id, school_id) do update
  set is_favourite = excluded.is_favourite, notes = excluded.notes
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create function public.list_school_shortlist(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not myrank_private.is_parent(p_learner_id) then
    raise exception 'Only an authorised parent can view school shortlists' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'shortlist_id', sl.id,
      'is_favourite', sl.is_favourite,
      'notes', sl.notes,
      'school', to_jsonb(s)
    ) order by sl.is_favourite desc, s.name)
    from public.mr_school_shortlists sl
    join myrank_private.schools s on s.id = sl.school_id
    where sl.learner_id = p_learner_id
  ), '[]'::jsonb);
end $$;

-- 6H: Transparent Evidence-Based Readiness (never invents probabilities or pass marks)
create function public.get_evidence_based_readiness(
  p_learner_id uuid,
  p_school_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school myrank_private.schools;
  v_dims jsonb := '[]'::jsonb;
  v_subj text;
  v_answered integer;
  v_awarded numeric;
  v_possible numeric;
  v_pct numeric;
  v_label text;
  v_scope text := 'general_11_plus';
begin
  if not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  if p_school_id is not null then
    select * into v_school from myrank_private.schools where id = p_school_id;
    if v_school.id is not null and v_school.verification_status = 'verified' then
      v_scope := 'school_specific_verified';
    end if;
  end if;

  foreach v_subj in array array['Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning'] loop
    select count(*)::int, coalesce(sum(r.marks_awarded), 0), coalesce(sum(qv.marks), 0)
    into v_answered, v_awarded, v_possible
    from public.mr_responses r
    join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
    join public.mr_question_versions qv on qv.id = r.question_version_id
    join public.mr_questions q on q.id = qv.question_id
    where q.subject = v_subj;

    if v_answered < 5 or v_possible = 0 then
      v_label := 'Insufficient evidence';
      v_pct := null;
    else
      v_pct := round((v_awarded / v_possible) * 100, 1);
      v_label := case
        when v_pct >= 80 then 'Strong preparation evidence'
        when v_pct >= 60 then 'Developing preparation'
        else 'Further practice recommended'
      end;
    end if;

    v_dims := v_dims || jsonb_build_object(
      'dimension', v_subj,
      'answered_items', v_answered,
      'accuracy_percent', v_pct,
      'indicator', v_label
    );
  end loop;

  return jsonb_build_object(
    'scope', v_scope,
    'school_name', v_school.name,
    'admission_probability', null,
    'disclaimer', case
      when v_scope = 'general_11_plus' then 'General 11+ preparation indicator only. School-specific requirements are awaiting verification; no admission probability or pass mark is predicted.'
      else 'Evidence-based preparation indicator. Does not predict admission probability or school pass marks.'
    end,
    'dimensions', v_dims
  );
end $$;

-- 6I: School Application Tracker
create function public.save_school_application(
  p_learner_id uuid,
  p_school_id text,
  p_status text default 'interested',
  p_open_day_date date default null,
  p_registration_deadline date default null,
  p_application_deadline date default null,
  p_exam_date date default null,
  p_interview_date date default null,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_school_applications;
begin
  if not myrank_private.is_parent(p_learner_id) then
    raise exception 'Only an authorised parent can manage school applications' using errcode = '42501';
  end if;

  insert into public.mr_school_applications (
    parent_id, learner_id, school_id, status, open_day_date, registration_deadline,
    application_deadline, exam_date, interview_date, notes
  )
  values (
    v_actor, p_learner_id, p_school_id, p_status, p_open_day_date, p_registration_deadline,
    p_application_deadline, p_exam_date, p_interview_date, coalesce(p_notes, '')
  )
  on conflict (learner_id, school_id) do update
  set status = excluded.status,
      open_day_date = excluded.open_day_date,
      registration_deadline = excluded.registration_deadline,
      application_deadline = excluded.application_deadline,
      exam_date = excluded.exam_date,
      interview_date = excluded.interview_date,
      notes = excluded.notes,
      updated_at = now()
  returning * into v_row;

  insert into myrank_private.audit_events (actor_id, learner_id, action, target_id, detail)
  values (v_actor, p_learner_id, 'school_application_saved', v_row.id, jsonb_build_object('school_id', p_school_id, 'status', p_status));

  return to_jsonb(v_row);
end $$;

create function public.list_school_applications(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not myrank_private.is_parent(p_learner_id) then
    raise exception 'Only an authorised parent can view school applications' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'application', to_jsonb(app),
      'school_name', s.name,
      'town', s.town,
      'tasks', coalesce((
        select jsonb_agg(to_jsonb(t) order by t.due_date nulls last, t.created_at)
        from public.mr_school_application_tasks t
        where t.application_id = app.id
      ), '[]'::jsonb)
    ) order by app.application_deadline nulls last, s.name)
    from public.mr_school_applications app
    join myrank_private.schools s on s.id = app.school_id
    where app.learner_id = p_learner_id
  ), '[]'::jsonb);
end $$;

create function public.save_application_task(
  p_application_id uuid,
  p_title text,
  p_due_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.mr_school_applications;
  v_row public.mr_school_application_tasks;
begin
  select * into strict v_app from public.mr_school_applications where id = p_application_id;
  if not myrank_private.is_parent(v_app.learner_id) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  insert into public.mr_school_application_tasks (application_id, title, due_date)
  values (p_application_id, trim(p_title), p_due_date)
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

-- 6J: Admin School Intelligence Management
create function public.admin_verify_school(
  p_school_id text,
  p_verification_status text,
  p_source_url text default '',
  p_source_type text default 'official_school',
  p_exam_provider text default null,
  p_application_deadline text default null,
  p_fees_info text default null,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_prev text;
  v_school myrank_private.schools;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into strict v_school from myrank_private.schools where id = p_school_id for update;
  v_prev := v_school.verification_status;

  update myrank_private.schools
  set verification_status = p_verification_status,
      exam_provider = coalesce(p_exam_provider, exam_provider),
      application_deadline = coalesce(p_application_deadline, application_deadline),
      fees_info = coalesce(p_fees_info, fees_info),
      last_verified_at = case when p_verification_status = 'verified' then now() else last_verified_at end
  where id = p_school_id
  returning * into v_school;

  if nullif(trim(coalesce(p_source_url, '')), '') is not null then
    insert into myrank_private.school_sources (school_id, source_url, source_type, verified_by, verification_status, notes)
    values (p_school_id, trim(p_source_url), p_source_type, v_actor, p_verification_status, coalesce(p_notes, ''));
  end if;

  insert into myrank_private.school_verification_history (school_id, changed_by, previous_status, new_status, change_summary)
  values (p_school_id, v_actor, v_prev, p_verification_status, coalesce(p_notes, ''));

  return to_jsonb(v_school);
end $$;

-- 6L / 6C: Parent Preferences & Feedback
create function public.get_parent_preferences()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_parent_preferences;
begin
  if v_actor is null or myrank_private.role() is null then raise exception 'Sign in required'; end if;
  insert into public.mr_parent_preferences (parent_id) values (v_actor) on conflict (parent_id) do nothing;
  select * into strict v_row from public.mr_parent_preferences where parent_id = v_actor;
  return to_jsonb(v_row);
end $$;

create function public.save_parent_preferences(
  p_notify_homework boolean default true,
  p_notify_mocks boolean default true,
  p_notify_weekly_summary boolean default true,
  p_notify_study_plans boolean default true,
  p_notify_school_deadlines boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_parent_preferences;
begin
  if v_actor is null or myrank_private.role() is null then raise exception 'Sign in required'; end if;
  insert into public.mr_parent_preferences (
    parent_id, notify_homework, notify_mocks, notify_weekly_summary, notify_study_plans, notify_school_deadlines, updated_at
  )
  values (
    v_actor, p_notify_homework, p_notify_mocks, p_notify_weekly_summary, p_notify_study_plans, p_notify_school_deadlines, now()
  )
  on conflict (parent_id) do update
  set notify_homework = excluded.notify_homework,
      notify_mocks = excluded.notify_mocks,
      notify_weekly_summary = excluded.notify_weekly_summary,
      notify_study_plans = excluded.notify_study_plans,
      notify_school_deadlines = excluded.notify_school_deadlines,
      updated_at = now()
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

create function public.submit_parent_feedback(
  p_learner_id uuid default null,
  p_category text default 'feedback',
  p_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_parent_feedback;
begin
  if v_actor is null or myrank_private.role() is null then raise exception 'Sign in required'; end if;
  if p_learner_id is not null and not myrank_private.is_parent(p_learner_id) then
    raise exception 'Not authorised for this learner';
  end if;
  insert into public.mr_parent_feedback (parent_id, learner_id, category, message)
  values (v_actor, p_learner_id, p_category, trim(p_message))
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

revoke all on function
  public.get_parent_learning_report(uuid, text),
  public.search_schools_directory(text, text, text, text, text, boolean, integer, integer),
  public.get_school_profile(text),
  public.manage_school_shortlist(uuid, text, text, boolean, text),
  public.list_school_shortlist(uuid),
  public.get_evidence_based_readiness(uuid, text),
  public.save_school_application(uuid, text, text, date, date, date, date, date, text),
  public.list_school_applications(uuid),
  public.save_application_task(uuid, text, date),
  public.admin_verify_school(text, text, text, text, text, text, text, text),
  public.get_parent_preferences(),
  public.save_parent_preferences(boolean, boolean, boolean, boolean, boolean),
  public.submit_parent_feedback(uuid, text, text)
from public, anon, authenticated;

grant execute on function
  public.get_parent_learning_report(uuid, text),
  public.search_schools_directory(text, text, text, text, text, boolean, integer, integer),
  public.get_school_profile(text),
  public.manage_school_shortlist(uuid, text, text, boolean, text),
  public.list_school_shortlist(uuid),
  public.get_evidence_based_readiness(uuid, text),
  public.save_school_application(uuid, text, text, date, date, date, date, date, text),
  public.list_school_applications(uuid),
  public.save_application_task(uuid, text, date),
  public.admin_verify_school(text, text, text, text, text, text, text, text),
  public.get_parent_preferences(),
  public.save_parent_preferences(boolean, boolean, boolean, boolean, boolean),
  public.submit_parent_feedback(uuid, text, text)
to authenticated;
