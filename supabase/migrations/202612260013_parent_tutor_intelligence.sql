-- Phase 13: Parent Portal 2.0 & Tutor Intelligence
-- Adds tutor interventions, adult notifications, tutor dashboard/learner profile RPCs,
-- and strict isolation of parent-only school data, private AI transcripts, and student notes.

create table if not exists public.mr_tutor_interventions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  tutor_id uuid references auth.users(id) on delete set null,
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning','General')),
  title text not null check (char_length(trim(title)) between 3 and 200),
  evidence_summary text not null check (char_length(trim(evidence_summary)) between 3 and 1000),
  recommended_action text not null default '',
  status text not null default 'suggested' check (status in ('suggested','accepted','modified','dismissed')),
  tutor_note text not null default '' check (char_length(tutor_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mr_tutor_interventions enable row level security;

create policy tutor_interventions_read on public.mr_tutor_interventions
  for select to authenticated
  using (myrank_private.can_read(learner_id));

create table if not exists public.mr_adult_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  learner_id uuid references public.mr_learners(id) on delete cascade,
  category text not null check (category in ('homework','deadline','assessment','progress','tutor_feedback','action')),
  title text not null check (char_length(trim(title)) between 3 and 200),
  body text not null default '' check (char_length(body) <= 1000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.mr_adult_notifications enable row level security;

create policy adult_notifications_own_read on public.mr_adult_notifications
  for select to authenticated
  using (recipient_id = auth.uid());

-- Tutor Dashboard: aggregates all explicitly authorised learners for the authenticated tutor
create or replace function public.get_tutor_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('tutor', 'admin') then
    raise exception 'Tutor or admin access required' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'learner_id', l.id,
      'display_name', l.display_name,
      'year_group', l.year_group,
      'completed_steps', (
        select count(*)::int from public.mr_objective_step_progress p
        where p.learner_id = l.id and p.status = 'completed'
      ),
      'submitted_exams', (
        select count(*)::int from public.mr_attempts a
        where a.learner_id = l.id and a.status = 'submitted'
      ),
      'pending_homework', (
        select count(*)::int from public.mr_homework_assignments h
        where h.learner_id = l.id and h.status in ('assigned', 'submitted')
      ),
      'weak_topics', coalesce((
        select jsonb_agg(w.skill order by w.acc asc)
        from (
          select q.skill, avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) as acc
          from public.mr_responses r
          join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = l.id and a.status = 'submitted'
          join public.mr_question_versions qv on qv.id = r.question_version_id
          join public.mr_questions q on q.id = qv.question_id
          group by q.skill
          having avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
          limit 3
        ) w
      ), '[]'::jsonb),
      'open_interventions', (
        select count(*)::int from public.mr_tutor_interventions ti
        where ti.learner_id = l.id and ti.status = 'suggested'
      )
    ) order by l.display_name)
    from public.mr_learners l
    where myrank_private.can_read(l.id)
  ), '[]'::jsonb);
end $$;

-- Tutor Learner Profile: permitted progress, exam history, homework, AI summary & interventions.
-- Explicitly excludes parent-only school shortlists/applications, private AI transcripts & student notes.
create or replace function public.get_tutor_learner_profile(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.mr_learners;
begin
  if p_learner_id is null or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  select * into strict v_learner from public.mr_learners where id = p_learner_id;

  return jsonb_build_object(
    'learner', jsonb_build_object(
      'id', v_learner.id,
      'display_name', v_learner.display_name,
      'year_group', v_learner.year_group
    ),
    'subject_performance', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', s.subject,
        'attempts', s.attempts,
        'raw_score', s.raw_score,
        'max_score', s.max_score
      ) order by s.subject)
      from (
        select a.subject, count(*)::int as attempts,
               coalesce(sum(a.raw_score), 0)::int as raw_score,
               coalesce(sum(a.max_score), 0)::int as max_score
        from public.mr_attempts a
        where a.learner_id = p_learner_id and a.status = 'submitted'
        group by a.subject
      ) s
    ), '[]'::jsonb),
    'homework', coalesce((
      select jsonb_agg(to_jsonb(h) order by h.created_at desc)
      from public.mr_homework_assignments h
      where h.learner_id = p_learner_id
    ), '[]'::jsonb),
    'exam_history', public.list_examination_history(p_learner_id, null),
    'ai_summary', public.get_learner_ai_summary(p_learner_id),
    'interventions', coalesce((
      select jsonb_agg(to_jsonb(ti) order by ti.created_at desc)
      from public.mr_tutor_interventions ti
      where ti.learner_id = p_learner_id
    ), '[]'::jsonb)
  );
end $$;

-- Evidence-based tutor intervention generation (no fabricated evidence)
create or replace function public.generate_tutor_interventions(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_weak record;
  v_hw_overdue integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('tutor', 'admin') or not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  for v_weak in
    select q.subject, q.skill, round(avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) * 100)::int as pct, count(*)::int as cnt
    from public.mr_responses r
    join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = p_learner_id and a.status = 'submitted'
    join public.mr_question_versions qv on qv.id = r.question_version_id
    join public.mr_questions q on q.id = qv.question_id
    group by q.subject, q.skill
    having count(*) >= 1 and avg(case when coalesce(r.marks_awarded, 0) > 0 then 1.0 else 0.0 end) < 0.6
    order by pct asc
    limit 2
  loop
    insert into public.mr_tutor_interventions (learner_id, tutor_id, subject, title, evidence_summary, recommended_action)
    select p_learner_id, v_uid, v_weak.subject,
           format('Targeted revision: %s', v_weak.skill),
           format('Recorded %s%% accuracy across %s submitted question(s) in %s.', v_weak.pct, v_weak.cnt, v_weak.skill),
           'Assign foundation-level guided practice and review worked examples together.'
    where not exists (
      select 1 from public.mr_tutor_interventions
      where learner_id = p_learner_id and title = format('Targeted revision: %s', v_weak.skill) and status = 'suggested'
    );
  end loop;

  select count(*)::int into v_hw_overdue
  from public.mr_homework_assignments
  where learner_id = p_learner_id and status = 'assigned' and due_at is not null and due_at < now();

  if v_hw_overdue > 0 then
    insert into public.mr_tutor_interventions (learner_id, tutor_id, subject, title, evidence_summary, recommended_action)
    select p_learner_id, v_uid, 'General',
           'Homework completion follow-up',
           format('%s assigned homework item(s) have passed their due date.', v_hw_overdue),
           'Check workload balance and schedule a short catch-up block.'
    where not exists (
      select 1 from public.mr_tutor_interventions
      where learner_id = p_learner_id and title = 'Homework completion follow-up' and status = 'suggested'
    );
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(ti) order by ti.created_at desc)
    from public.mr_tutor_interventions ti
    where ti.learner_id = p_learner_id
  ), '[]'::jsonb);
end $$;

create or replace function public.respond_tutor_intervention(
  p_intervention_id uuid,
  p_decision text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_row public.mr_tutor_interventions;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select role into v_role from public.mr_profiles where id = v_uid;
  if v_role not in ('tutor', 'admin') then
    raise exception 'Tutor or admin access required' using errcode = '42501';
  end if;
  if p_decision not in ('accepted', 'modified', 'dismissed') then
    raise exception 'Invalid intervention decision';
  end if;

  select * into strict v_row from public.mr_tutor_interventions where id = p_intervention_id;
  if not myrank_private.can_read(v_row.learner_id) then
    raise exception 'Not authorised for this learner' using errcode = '42501';
  end if;

  update public.mr_tutor_interventions
  set status = p_decision,
      tutor_id = v_uid,
      tutor_note = left(trim(coalesce(p_note, '')), 1000),
      updated_at = now()
  where id = p_intervention_id
  returning * into v_row;

  insert into public.mr_adult_notifications (recipient_id, learner_id, category, title, body)
  select l.parent_id, v_row.learner_id, 'tutor_feedback',
         format('Tutor update: %s', v_row.title),
         coalesce(nullif(v_row.tutor_note, ''), v_row.recommended_action)
  from public.mr_parent_learner_links l
  where l.learner_id = v_row.learner_id and l.status = 'active' and l.relationship = 'owner';

  return to_jsonb(v_row);
end $$;

create or replace function public.list_adult_notifications()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(n) order by n.created_at desc)
    from public.mr_adult_notifications n
    where n.recipient_id = v_uid
  ), '[]'::jsonb);
end $$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_adult_notifications;
begin
  update public.mr_adult_notifications
  set is_read = true
  where id = p_notification_id and recipient_id = auth.uid()
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Notification not found or unauthorised' using errcode = '42501';
  end if;
  return to_jsonb(v_row);
end $$;

revoke all on function
  public.get_tutor_dashboard(),
  public.get_tutor_learner_profile(uuid),
  public.generate_tutor_interventions(uuid),
  public.respond_tutor_intervention(uuid, text, text),
  public.list_adult_notifications(),
  public.mark_notification_read(uuid)
from public, anon, authenticated;

grant execute on function
  public.get_tutor_dashboard(),
  public.get_tutor_learner_profile(uuid),
  public.generate_tutor_interventions(uuid),
  public.respond_tutor_intervention(uuid, text, text),
  public.list_adult_notifications(),
  public.mark_notification_read(uuid)
to authenticated;
