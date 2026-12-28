-- Phase 15: Editorial Studio 2.0 & Educational Content Intelligence
-- Adds editorial audit log, revision_requested workflow, unified Editorial Studio dashboard,
-- deterministic question validation, and evidence-based content analytics.

alter table public.mr_books
  drop constraint if exists mr_books_status_check;
alter table public.mr_books
  add constraint mr_books_status_check
  check (status in ('draft','review','revision_requested','approved','published','archived'));

alter table public.mr_book_lessons
  drop constraint if exists mr_book_lessons_status_check;
alter table public.mr_book_lessons
  add constraint mr_book_lessons_status_check
  check (status in ('draft','review','revision_requested','approved','published','archived'));

create table if not exists public.mr_editorial_audit_log (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('book','lesson','question')),
  target_id uuid not null,
  from_status text not null default '',
  to_status text not null,
  reviewer_id uuid references auth.users(id) on delete set null,
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.mr_editorial_audit_log enable row level security;

create policy editorial_audit_staff_read on public.mr_editorial_audit_log
  for select to authenticated
  using (exists(select 1 from public.mr_profiles p where p.id = auth.uid() and p.role in ('admin','editor')));

-- Full editorial workflow transition with revision_requested & audit trail
create or replace function public.admin_review_editorial_item(
  p_target_type text,
  p_target_id uuid,
  p_to_status text,
  p_comment text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_from text := '';
  v_lesson public.mr_book_lessons;
  v_book public.mr_books;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_to_status not in ('draft','review','revision_requested','approved','published','archived') then
    raise exception 'Invalid editorial status: %', p_to_status;
  end if;
  if p_to_status = 'published' then
    perform myrank_private.require_role(array['admin']);
  end if;

  if p_target_type = 'lesson' then
    select * into strict v_lesson from public.mr_book_lessons where id = p_target_id for update;
    v_from := v_lesson.status;
    update public.mr_book_lessons
    set status = p_to_status
    where id = p_target_id
    returning * into v_lesson;
  elsif p_target_type = 'book' then
    select * into strict v_book from public.mr_books where id = p_target_id for update;
    v_from := v_book.status;
    update public.mr_books
    set status = p_to_status,
        version = case when p_to_status = 'published' and v_book.status <> 'published' then v_book.version + 1 else v_book.version end,
        updated_at = now()
    where id = p_target_id
    returning * into v_book;
  else
    raise exception 'Unsupported editorial target type: %', p_target_type;
  end if;

  insert into public.mr_editorial_audit_log (target_type, target_id, from_status, to_status, reviewer_id, comment)
  values (p_target_type, p_target_id, v_from, p_to_status, v_actor, left(trim(coalesce(p_comment, '')), 1000));

  return jsonb_build_object(
    'target_type', p_target_type,
    'target_id', p_target_id,
    'from_status', v_from,
    'to_status', p_to_status,
    'comment', coalesce(p_comment, '')
  );
end $$;

-- Unified Editorial Studio 2.0 dashboard
create or replace function public.admin_get_editorial_studio_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'total_books', (select count(*)::int from public.mr_books),
    'books_by_status', jsonb_build_object(
      'draft', (select count(*)::int from public.mr_books where status = 'draft'),
      'review', (select count(*)::int from public.mr_books where status = 'review'),
      'revision_requested', (select count(*)::int from public.mr_books where status = 'revision_requested'),
      'approved', (select count(*)::int from public.mr_books where status = 'approved'),
      'published', (select count(*)::int from public.mr_books where status = 'published')
    ),
    'total_chapters', (select count(*)::int from public.mr_book_chapters),
    'total_lessons', (select count(*)::int from public.mr_book_lessons),
    'lessons_awaiting_review', (select count(*)::int from public.mr_book_lessons where status in ('review','revision_requested')),
    'questions_awaiting_review', (select count(*)::int from public.mr_question_versions where status = 'review'),
    'missing_curriculum_mappings', (
      select count(*)::int from public.mr_book_lessons l
      where l.objective_id is null
        and not exists (select 1 from public.mr_book_curriculum_mappings m where m.lesson_id = l.id)
    ),
    'quality_warnings', (
      select count(*)::int from public.mr_book_lessons l
      where coalesce(char_length(trim(l.summary)), 0) < 10
         or not exists (select 1 from public.mr_book_content_blocks b where b.lesson_id = l.id)
    ),
    'recent_activity', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.created_at desc)
      from (
        select * from public.mr_editorial_audit_log
        order by created_at desc limit 10
      ) a
    ), '[]'::jsonb)
  );
end $$;

-- Deterministic question validation + duplicate detection
create or replace function public.admin_validate_question_version(p_question_version_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qv public.mr_question_versions;
  v_q public.mr_questions;
  v_key myrank_private.answer_keys;
  v_warnings text[] := array[]::text[];
  v_dups uuid[];
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into strict v_qv from public.mr_question_versions where id = p_question_version_id;
  select * into strict v_q from public.mr_questions where id = v_qv.question_id;
  select * into v_key from myrank_private.answer_keys where question_version_id = v_qv.id;

  if coalesce(char_length(trim(v_qv.stem)), 0) < 8 then
    v_warnings := array_append(v_warnings, 'Question stem is missing or too short.');
  end if;
  if coalesce(char_length(trim(v_key.explanation)), 0) < 10 then
    v_warnings := array_append(v_warnings, 'Worked explanation is missing or too brief.');
  end if;
  if v_qv.question_type = 'mcq' and coalesce(jsonb_array_length(v_qv.options), 0) < 2 then
    v_warnings := array_append(v_warnings, 'Multiple-choice question requires at least 2 options.');
  end if;
  if coalesce(trim(v_key.correct_answer), '') = '' and v_qv.answer_config is null then
    v_warnings := array_append(v_warnings, 'Missing answer key or marking rule.');
  end if;
  if coalesce(trim(v_q.skill), '') = '' then
    v_warnings := array_append(v_warnings, 'Missing skill / curriculum topic mapping.');
  end if;

  select array_agg(other.id) into v_dups
  from public.mr_question_versions other
  where other.id <> v_qv.id
    and lower(trim(other.stem)) = lower(trim(v_qv.stem));

  if coalesce(array_length(v_dups, 1), 0) > 0 then
    v_warnings := array_append(v_warnings, format('Duplicate stem detected (%s matching version(s)).', array_length(v_dups, 1)));
  end if;

  return jsonb_build_object(
    'question_version_id', v_qv.id,
    'valid', coalesce(array_length(v_warnings, 1), 0) = 0,
    'warnings', to_jsonb(v_warnings),
    'duplicate_ids', to_jsonb(coalesce(v_dups, array[]::uuid[]))
  );
end $$;

-- Evidence-based content analytics for editors/admins
create or replace function public.admin_get_content_analytics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'evidence_note', 'Low lesson completion or high incorrect rates require human editorial review alongside learner difficulty context.',
    'frequently_opened_lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'lesson_id', s.lesson_id,
        'title', s.title,
        'opens', s.opens,
        'completions', s.completions
      ) order by s.opens desc)
      from (
        select rp.lesson_id, l.title, count(*)::int as opens,
               count(*) filter (where rp.completed_at is not null)::int as completions
        from public.mr_student_reading_progress rp
        join public.mr_book_lessons l on l.id = rp.lesson_id
        group by rp.lesson_id, l.title
        order by opens desc limit 8
      ) s
    ), '[]'::jsonb),
    'challenging_questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'question_version_id', q.qv_id,
        'subject', q.subject,
        'skill', q.skill,
        'attempts', q.cnt,
        'incorrect_rate', q.inc_rate
      ) order by q.inc_rate desc)
      from (
        select r.question_version_id as qv_id, mq.subject, mq.skill, count(*)::int as cnt,
               round(avg(case when coalesce(r.marks_awarded, 0) = 0 then 1.0 else 0.0 end), 2) as inc_rate
        from public.mr_responses r
        join public.mr_attempts a on a.id = r.attempt_id and a.status = 'submitted'
        join public.mr_question_versions qv on qv.id = r.question_version_id
        join public.mr_questions mq on mq.id = qv.question_id
        group by r.question_version_id, mq.subject, mq.skill
        having count(*) >= 2 and avg(case when coalesce(r.marks_awarded, 0) = 0 then 1.0 else 0.0 end) >= 0.5
        order by inc_rate desc limit 8
      ) q
    ), '[]'::jsonb)
  );
end $$;

revoke all on function
  public.admin_review_editorial_item(text, uuid, text, text),
  public.admin_get_editorial_studio_dashboard(),
  public.admin_validate_question_version(uuid),
  public.admin_get_content_analytics()
from public, anon, authenticated;

grant execute on function
  public.admin_review_editorial_item(text, uuid, text, text),
  public.admin_get_editorial_studio_dashboard(),
  public.admin_validate_question_version(uuid),
  public.admin_get_content_analytics()
to authenticated;
