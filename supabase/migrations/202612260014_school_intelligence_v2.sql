-- Phase 14: School Intelligence 2.0 & UK 11+ Admissions Preparation
-- Adds shortlist priority ordering, admissions preparation calendar, learning-school alignment,
-- and extended school data verification statuses while preserving parent-only isolation.

alter table myrank_private.schools
  drop constraint if exists schools_verification_status_check;
alter table myrank_private.schools
  add constraint schools_verification_status_check
  check (verification_status in (
    'verified','school_published','third_party','awaiting_verification','unavailable',
    'needs_review','outdated','rejected'
  ));

alter table public.mr_school_shortlists
  add column if not exists priority_order integer not null default 0;

create or replace function public.list_school_shortlist(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role = 'tutor' then
    raise exception 'Tutors cannot access parent-only school shortlists' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'shortlist_id', sl.id,
      'school_id', s.id,
      'name', s.name,
      'town', s.town,
      'area', s.area,
      'nation', s.nation,
      'state_or_independent', s.state_or_independent,
      'school_type', s.school_type,
      'age_range', s.age_range,
      'exam_provider', coalesce(nullif(s.exam_provider, ''), s.admissions_route),
      'application_deadline', s.application_deadline,
      'fees_info', s.fees_info,
      'verification_status', s.verification_status,
      'last_verified_at', s.last_verified_at,
      'is_favourite', sl.is_favourite,
      'priority_order', sl.priority_order,
      'notes', sl.notes,
      'created_at', sl.created_at
    ) order by sl.priority_order asc, sl.created_at asc)
    from public.mr_school_shortlists sl
    join myrank_private.schools s on s.id = sl.school_id
    where sl.learner_id = p_learner_id
  ), '[]'::jsonb);
end $$;

create or replace function public.reorder_school_shortlist(
  p_learner_id uuid,
  p_school_ids text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_idx integer := 0;
  v_sid text;
begin
  if v_uid is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role = 'tutor' then
    raise exception 'Tutors cannot reorder parent-only school shortlists' using errcode = '42501';
  end if;

  foreach v_sid in array coalesce(p_school_ids, array[]::text[]) loop
    v_idx := v_idx + 1;
    update public.mr_school_shortlists
    set priority_order = v_idx
    where learner_id = p_learner_id and school_id = v_sid;
  end loop;

  return public.list_school_shortlist(p_learner_id);
end $$;

create or replace function public.get_admissions_calendar(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role = 'tutor' then
    raise exception 'Tutors cannot access parent-only admissions calendar' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(row_to_json(ev) order by ev.event_date asc nulls last)
    from (
      select a.school_id, s.name as school_name, 'Open Day'::text as milestone, a.open_day_date as event_date, a.status
      from public.mr_school_applications a
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and a.open_day_date is not null
      union all
      select a.school_id, s.name as school_name, 'Registration Deadline'::text as milestone, a.registration_deadline as event_date, a.status
      from public.mr_school_applications a
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and a.registration_deadline is not null
      union all
      select a.school_id, s.name as school_name, 'Application Deadline'::text as milestone, a.application_deadline as event_date, a.status
      from public.mr_school_applications a
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and a.application_deadline is not null
      union all
      select a.school_id, s.name as school_name, 'Entrance Examination'::text as milestone, a.exam_date as event_date, a.status
      from public.mr_school_applications a
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and a.exam_date is not null
      union all
      select a.school_id, s.name as school_name, 'Interview'::text as milestone, a.interview_date as event_date, a.status
      from public.mr_school_applications a
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and a.interview_date is not null
      union all
      select a.school_id, s.name as school_name, t.title as milestone, t.due_date as event_date,
             case when t.completed_at is not null then 'completed' else 'pending' end as status
      from public.mr_school_application_tasks t
      join public.mr_school_applications a on a.id = t.application_id
      join myrank_private.schools s on s.id = a.school_id
      where a.learner_id = p_learner_id and t.due_date is not null
    ) ev
  ), '[]'::jsonb);
end $$;

create or replace function public.get_school_preparation_alignment(
  p_learner_id uuid,
  p_school_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_school myrank_private.schools;
begin
  if v_uid is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role = 'tutor' then
    raise exception 'Tutors cannot access parent-only school preparation alignment' using errcode = '42501';
  end if;

  select * into strict v_school from myrank_private.schools where id = p_school_id;

  return jsonb_build_object(
    'school_id', v_school.id,
    'school_name', v_school.name,
    'verification_status', v_school.verification_status,
    'exam_provider', coalesce(nullif(v_school.exam_provider, ''), v_school.admissions_route, 'Awaiting verification'),
    'admission_guarantee', false,
    'disclaimer', 'Preparation suggestions reflect recorded MyRank practice accuracy only and do not predict or guarantee school admission.',
    'subject_suggestions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', sub.subject,
        'recorded_accuracy', sub.acc,
        'attempts_count', sub.cnt,
        'suggestion', case
          when sub.cnt = 0 then format('Complete foundation %s practice to establish a baseline.', sub.subject)
          when sub.acc < 0.65 then format('Prioritise %s revision (%s%% recorded accuracy).', sub.subject, round(sub.acc * 100))
          else format('Maintain %s confidence (%s%% recorded accuracy) with timed mixed sets.', sub.subject, round(sub.acc * 100))
        end
      ) order by sub.sort_order)
      from (
        select s_name as subject,
               s_ord as sort_order,
               coalesce((
                 select round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end), 2)
                 from public.mr_responses r
                 join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
                 join public.mr_question_versions qv on qv.id = r.question_version_id
                 join public.mr_questions q on q.id = qv.question_id
                 where q.subject = s_name
               ), 0) as acc,
               (
                 select count(*)::int
                 from public.mr_responses r
                 join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
                 join public.mr_question_versions qv on qv.id = r.question_version_id
                 join public.mr_questions q on q.id = qv.question_id
                 where q.subject = s_name
               ) as cnt
        from (values
          ('Mathematics', 1),
          ('English', 2),
          ('Verbal Reasoning', 3),
          ('Non-Verbal Reasoning', 4)
        ) as t(s_name, s_ord)
      ) sub
    ), '[]'::jsonb)
  );
end $$;

revoke all on function
  public.reorder_school_shortlist(uuid, text[]),
  public.get_admissions_calendar(uuid),
  public.get_school_preparation_alignment(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.reorder_school_shortlist(uuid, text[]),
  public.get_admissions_calendar(uuid),
  public.get_school_preparation_alignment(uuid, text)
to authenticated;
