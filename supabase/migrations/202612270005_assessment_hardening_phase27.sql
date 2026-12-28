-- Phase 27: Assessment Engine Hardening & Editorial Publication Readiness
-- 1. Remediates marking_rules for all DRAFT non-MCQ question versions (zero published items touched).
-- 2. Adds strict server-side marking-rule validator & editorial publication readiness gate.
-- 3. Adds editorial publication diagnostics RPC (staff only).

-- 1. Backfill myrank_private.answer_keys.marking_rules for DRAFT items ONLY
update myrank_private.answer_keys k
set marking_rules = jsonb_strip_nulls(jsonb_build_object(
  'numeric_value', case
    when k.correct_answer ~ '^-?[0-9]+(\.[0-9]+)?$' then (k.correct_answer::numeric)
    when k.correct_answer ~ '^-?[0-9]+/[1-9][0-9]*$' then round(split_part(k.correct_answer, '/', 1)::numeric / split_part(k.correct_answer, '/', 2)::numeric, 6)
    else null
  end,
  'tolerance', coalesce((qv.answer_config->>'tolerance')::numeric, 0)
))
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type = 'numeric'
  and not (k.marking_rules ? 'numeric_value');

update myrank_private.answer_keys k
set marking_rules = jsonb_build_object('correct_order', qv.answer_config->'order')
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type = 'ordering'
  and jsonb_typeof(qv.answer_config->'order') = 'array'
  and not (k.marking_rules ? 'correct_order');

update myrank_private.answer_keys k
set marking_rules = jsonb_build_object('correct_choices', qv.answer_config->'correct_ids')
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type = 'multi_select'
  and jsonb_typeof(qv.answer_config->'correct_ids') = 'array'
  and not (k.marking_rules ? 'correct_choices');

update myrank_private.answer_keys k
set marking_rules = jsonb_build_object('pairs', qv.answer_config->'pairs')
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type = 'matching'
  and jsonb_typeof(qv.answer_config->'pairs') = 'object'
  and not (k.marking_rules ? 'pairs');

update myrank_private.answer_keys k
set marking_rules = jsonb_build_object('steps', qv.answer_config->'steps')
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type = 'multi_step'
  and jsonb_typeof(qv.answer_config->'steps') = 'object'
  and not (k.marking_rules ? 'steps');

update myrank_private.answer_keys k
set marking_rules = jsonb_strip_nulls(jsonb_build_object(
  'acceptable_answers', qv.answer_config->'acceptable_answers',
  'case_sensitive', coalesce((qv.answer_config->>'case_sensitive')::boolean, false)
))
from public.mr_question_versions qv
where qv.id = k.question_version_id
  and qv.status = 'draft'
  and qv.question_type in ('short_text','sequence','math_expression')
  and jsonb_typeof(qv.answer_config->'acceptable_answers') = 'array'
  and not (k.marking_rules ? 'acceptable_answers');

-- 2. Structured Server-Side Marking Rule Validator (staff only)
create or replace function public.admin_validate_marking_rules(
  p_question_type text,
  p_correct_answer text,
  p_marking_rules jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := coalesce(p_marking_rules, '{}'::jsonb);
  v_errors text[] := array[]::text[];
  v_tol numeric;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_question_type = 'numeric' then
    if not (v_rules ? 'numeric_value') or jsonb_typeof(v_rules->'numeric_value') <> 'number' then
      v_errors := array_append(v_errors, 'numeric requires numeric_value (number) in marking_rules.');
    end if;
    if v_rules ? 'tolerance' then
      begin
        v_tol := (v_rules->>'tolerance')::numeric;
        if v_tol < 0 then
          v_errors := array_append(v_errors, 'tolerance must be >= 0.');
        end if;
      exception when others then
        v_errors := array_append(v_errors, 'tolerance must be a valid number.');
      end;
    end if;
  elsif p_question_type = 'ordering' then
    if coalesce(jsonb_typeof(v_rules->'correct_order'), 'null') <> 'array' or jsonb_array_length(v_rules->'correct_order') = 0 then
      v_errors := array_append(v_errors, 'ordering requires a non-empty correct_order array in marking_rules.');
    end if;
  elsif p_question_type = 'multi_select' then
    if coalesce(jsonb_typeof(v_rules->'correct_choices'), 'null') <> 'array' or jsonb_array_length(v_rules->'correct_choices') = 0 then
      v_errors := array_append(v_errors, 'multi_select requires a non-empty correct_choices array in marking_rules.');
    end if;
  elsif p_question_type = 'matching' then
    if coalesce(jsonb_typeof(v_rules->'pairs'), 'null') <> 'object' or not exists (select 1 from jsonb_object_keys(v_rules->'pairs')) then
      v_errors := array_append(v_errors, 'matching requires a non-empty pairs object in marking_rules.');
    end if;
  elsif p_question_type = 'multi_step' then
    if coalesce(jsonb_typeof(v_rules->'steps'), 'null') <> 'object' or not exists (select 1 from jsonb_object_keys(v_rules->'steps')) then
      v_errors := array_append(v_errors, 'multi_step requires a non-empty steps object in marking_rules.');
    end if;
  elsif p_question_type in ('short_text','sequence','math_expression') then
    if coalesce(trim(p_correct_answer), '') = ''
       and (coalesce(jsonb_typeof(v_rules->'acceptable_answers'), 'null') <> 'array' or jsonb_array_length(v_rules->'acceptable_answers') = 0) then
      v_errors := array_append(v_errors, format('%s requires correct_answer or a non-empty acceptable_answers array.', p_question_type));
    end if;
  elsif p_question_type in ('text_mcq','image_question','diagram_question','passage_question','table_question','chart_question','matrix') then
    if upper(trim(coalesce(p_correct_answer, ''))) not in ('A','B','C','D') then
      v_errors := array_append(v_errors, format('%s requires correct_answer in A, B, C, or D.', p_question_type));
    end if;
  else
    v_errors := array_append(v_errors, format('Unsupported question_type: %s', p_question_type));
  end if;

  return jsonb_build_object(
    'question_type', p_question_type,
    'valid', coalesce(array_length(v_errors, 1), 0) = 0,
    'errors', to_jsonb(v_errors)
  );
end $$;

-- 3. Editorial Publication Readiness Gate (staff only; AI cannot approve/publish)
create or replace function public.admin_check_publication_gate(p_question_version_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qv public.mr_question_versions;
  v_q public.mr_questions;
  v_key myrank_private.answer_keys;
  v_rules_check jsonb;
  v_blockers text[] := array[]::text[];
  v_err text;
begin
  perform myrank_private.require_role(array['admin','editor']);

  select * into strict v_qv from public.mr_question_versions where id = p_question_version_id;
  select * into strict v_q from public.mr_questions where id = v_qv.question_id;
  select * into v_key from myrank_private.answer_keys where question_version_id = v_qv.id;

  if not found then
    v_blockers := array_append(v_blockers, 'Missing answer key row in myrank_private.answer_keys.');
  else
    v_rules_check := public.admin_validate_marking_rules(v_qv.question_type, v_key.correct_answer, v_key.marking_rules);
    if not coalesce((v_rules_check->>'valid')::boolean, false) then
      for v_err in select jsonb_array_elements_text(v_rules_check->'errors') loop
        v_blockers := array_append(v_blockers, v_err);
      end loop;
    end if;
    if coalesce(char_length(trim(v_key.explanation)), 0) < 20 then
      v_blockers := array_append(v_blockers, 'Explanation is missing or shorter than 20 characters.');
    end if;
  end if;

  if coalesce(trim(v_q.subject), '') = '' then
    v_blockers := array_append(v_blockers, 'Subject is missing.');
  end if;
  if coalesce(trim(v_q.difficulty), '') = '' then
    v_blockers := array_append(v_blockers, 'Difficulty tier is missing.');
  end if;
  if v_qv.status <> 'approved' and v_qv.status <> 'published' then
    v_blockers := array_append(v_blockers, format('Human approval required (current status: %s).', v_qv.status));
  end if;

  return jsonb_build_object(
    'question_version_id', v_qv.id,
    'question_type', v_qv.question_type,
    'status', v_qv.status,
    'ready_to_publish', coalesce(array_length(v_blockers, 1), 0) = 0,
    'blockers', to_jsonb(v_blockers),
    'ai_approval_permitted', false
  );
end $$;

-- 4. Editorial Publication Diagnostics Dashboard RPC (staff only)
create or replace function public.admin_get_publication_diagnostics()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_missing_keys integer;
  v_weak_exp integer;
  v_invalid_rules integer;
  v_unapproved integer;
begin
  perform myrank_private.require_role(array['admin','editor']);

  select count(*)::int into v_missing_keys
  from public.mr_question_versions qv
  left join myrank_private.answer_keys k on k.question_version_id = qv.id
  where k.question_version_id is null;

  select count(*)::int into v_weak_exp
  from public.mr_question_versions qv
  left join myrank_private.answer_keys k on k.question_version_id = qv.id
  where k.question_version_id is null or coalesce(char_length(trim(k.explanation)), 0) < 20;

  select count(*)::int into v_invalid_rules
  from public.mr_question_versions qv
  left join myrank_private.answer_keys k on k.question_version_id = qv.id
  where not coalesce((public.admin_validate_marking_rules(qv.question_type, k.correct_answer, k.marking_rules)->>'valid')::boolean, false);

  select count(*)::int into v_unapproved
  from public.mr_question_versions
  where status not in ('approved','published');

  return jsonb_build_object(
    'total_versions', (select count(*)::int from public.mr_question_versions),
    'missing_answer_keys', v_missing_keys,
    'invalid_marking_rules', v_invalid_rules,
    'weak_explanations', v_weak_exp,
    'awaiting_human_approval', v_unapproved,
    'blocked_from_publication', (
      select count(*)::int
      from public.mr_question_versions qv
      where qv.status <> 'published'
        and not coalesce((public.admin_check_publication_gate(qv.id)->>'ready_to_publish')::boolean, false)
    )
  );
end $$;

revoke all on function
  public.admin_validate_marking_rules(text, text, jsonb),
  public.admin_check_publication_gate(uuid),
  public.admin_get_publication_diagnostics()
from public, anon, authenticated;

grant execute on function
  public.admin_validate_marking_rules(text, text, jsonb),
  public.admin_check_publication_gate(uuid),
  public.admin_get_publication_diagnostics()
to authenticated;
