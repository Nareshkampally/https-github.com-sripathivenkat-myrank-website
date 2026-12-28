-- Phase 11: Advanced Assessment & Examination Experience

alter table public.mr_assessment_settings
  add column if not exists exam_category text not null default 'practice' check (exam_category in (
    'practice','full_mock','math_mock','english_mock','vr_mock','nvr_mock','topic_test','custom'
  )),
  add column if not exists auto_submit boolean not null default true,
  add column if not exists allow_back_navigation boolean not null default true,
  add column if not exists show_results_immediately boolean not null default true;

create function public.admin_configure_examination(
  p_paper_id uuid,
  p_exam_category text default 'full_mock',
  p_format_label text default '11+ Examination',
  p_instructions text default '',
  p_sections jsonb default '[]'::jsonb,
  p_auto_submit boolean default true,
  p_allow_back_navigation boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := case when p_exam_category = 'practice' then 'practice' else 'mock' end;
  v_row public.mr_assessment_settings;
begin
  perform myrank_private.require_role(array['admin','editor']);

  insert into public.mr_assessment_settings (
    paper_id, kind, format_label, instructions, sections, exam_category, auto_submit, allow_back_navigation
  )
  values (
    p_paper_id, v_kind, coalesce(p_format_label, '11+ Examination'), coalesce(p_instructions, ''),
    coalesce(p_sections, '[]'::jsonb), p_exam_category, coalesce(p_auto_submit, true), coalesce(p_allow_back_navigation, true)
  )
  on conflict (paper_id) do update
  set kind = excluded.kind,
      format_label = excluded.format_label,
      instructions = excluded.instructions,
      sections = excluded.sections,
      exam_category = excluded.exam_category,
      auto_submit = excluded.auto_submit,
      allow_back_navigation = excluded.allow_back_navigation
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

create function public.admin_retire_paper(p_paper_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_papers;
begin
  perform myrank_private.require_role(array['admin','editor']);
  update public.mr_papers set status = 'withdrawn' where id = p_paper_id returning * into strict v_row;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'paper_retired', p_paper_id, jsonb_build_object('title', v_row.title));

  return to_jsonb(v_row);
end $$;

create function public.admin_get_assessment_metrics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'paper_id', p.id,
      'title', p.title,
      'subject', p.subject,
      'status', p.status,
      'submitted_attempts', (select count(*)::int from public.mr_attempts a where a.paper_id = p.id and a.status = 'submitted'),
      'average_percent', (
        select round(avg((a.raw_score::numeric / nullif(a.max_score, 0)) * 100), 1)
        from public.mr_attempts a where a.paper_id = p.id and a.status = 'submitted'
      )
    ) order by p.created_at desc)
    from public.mr_papers p
  ), '[]'::jsonb);
end $$;

-- Post-submission analytics (strictly refuses in-progress attempts so answer keys cannot leak)
create function public.get_attempt_analytics(
  p_attempt_id uuid,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att public.mr_attempts;
  v_correct integer := 0;
  v_incorrect integer := 0;
  v_unanswered integer := 0;
  v_pct numeric := 0;
begin
  select * into v_att from public.mr_attempts where id = p_attempt_id;
  if v_att.id is null then raise exception 'Attempt unavailable' using errcode = '42501'; end if;
  perform myrank_private.require_learner(v_att.learner_id, p_child_token, false);

  if v_att.status <> 'submitted' then
    raise exception 'Results and explanations are only available after submission' using errcode = '42501';
  end if;

  select
    count(*) filter (where r.answer is not null and coalesce(r.marks_awarded, case when r.answer = k.correct_answer then k.marks else 0 end) > 0)::int,
    count(*) filter (where r.answer is not null and coalesce(r.marks_awarded, case when r.answer = k.correct_answer then k.marks else 0 end) = 0)::int,
    count(*) filter (where r.answer is null)::int
  into v_correct, v_incorrect, v_unanswered
  from myrank_private.attempt_keys k
  left join public.mr_responses r on r.attempt_id = k.attempt_id and r.question_version_id = k.question_version_id
  where k.attempt_id = v_att.id;

  v_pct := case when v_att.max_score > 0 then round((coalesce(v_att.raw_score, 0)::numeric / v_att.max_score) * 100, 1) else 0 end;

  return jsonb_build_object(
    'attempt_id', v_att.id,
    'title', v_att.title,
    'subject', v_att.subject,
    'mode', v_att.mode,
    'raw_score', coalesce(v_att.raw_score, 0),
    'max_score', v_att.max_score,
    'percentage', v_pct,
    'correct_count', v_correct,
    'incorrect_count', v_incorrect,
    'unanswered_count', v_unanswered,
    'by_skill', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skill', sk.skill,
        'subject', sk.subject,
        'total', sk.cnt,
        'correct', sk.hits
      ))
      from (
        select
          coalesce(x->>'skill', 'General') as skill,
          coalesce(x->>'subject', v_att.subject) as subject,
          count(*)::int as cnt,
          count(*) filter (where coalesce(r.marks_awarded, case when r.answer = k.correct_answer then k.marks else 0 end) > 0)::int as hits
        from jsonb_array_elements(v_att.content_manifest) x
        join myrank_private.attempt_keys k on k.attempt_id = v_att.id and k.question_version_id = (x->>'id')::uuid
        left join public.mr_responses r on r.attempt_id = v_att.id and r.question_version_id = k.question_version_id
        group by 1, 2
      ) sk
    ), '[]'::jsonb),
    'recommended_revision_topics', coalesce((
      select jsonb_agg(distinct coalesce(x->>'skill', 'General'))
      from jsonb_array_elements(v_att.content_manifest) x
      join myrank_private.attempt_keys k on k.attempt_id = v_att.id and k.question_version_id = (x->>'id')::uuid
      left join public.mr_responses r on r.attempt_id = v_att.id and r.question_version_id = k.question_version_id
      where coalesce(r.marks_awarded, case when r.answer = k.correct_answer then k.marks else 0 end) = 0
    ), '[]'::jsonb)
  );
end $$;

-- Examination History & Trends (works for child, parent, or authorised tutor)
create function public.list_examination_history(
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
      'attempt_id', a.id,
      'paper_id', a.paper_id,
      'title', a.title,
      'subject', a.subject,
      'mode', a.mode,
      'raw_score', coalesce(a.raw_score, 0),
      'max_score', a.max_score,
      'percentage', case when a.max_score > 0 then round((coalesce(a.raw_score, 0)::numeric / a.max_score) * 100, 1) else 0 end,
      'duration_seconds', extract(epoch from (a.submitted_at - a.started_at))::integer,
      'started_at', a.started_at,
      'submitted_at', a.submitted_at
    ) order by a.submitted_at desc)
    from public.mr_attempts a
    where a.learner_id = v_learner and a.status = 'submitted'
  ), '[]'::jsonb);
end $$;

revoke all on function
  public.admin_configure_examination(uuid, text, text, text, jsonb, boolean, boolean),
  public.admin_retire_paper(uuid),
  public.admin_get_assessment_metrics(),
  public.get_attempt_analytics(uuid, text),
  public.list_examination_history(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.get_attempt_analytics(uuid, text),
  public.list_examination_history(uuid, text)
to anon, authenticated;

grant execute on function
  public.admin_configure_examination(uuid, text, text, text, jsonb, boolean, boolean),
  public.admin_retire_paper(uuid),
  public.admin_get_assessment_metrics()
to authenticated;
