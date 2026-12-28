-- Phase 4: Advanced Question & Assessment Engine

create table public.mr_passages (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 180),
  subject text not null default 'English' check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  body_blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(body_blocks) = 'array'),
  media_refs jsonb not null default '[]'::jsonb,
  created_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.mr_media_assets (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 160),
  alt_text text not null check (char_length(trim(alt_text)) between 1 and 300),
  mime_type text not null default 'image/svg+xml' check (mime_type in ('image/svg+xml','image/png','image/jpeg','image/webp')),
  svg_markup text,
  storage_path text,
  sha256 text,
  created_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table myrank_private.question_import_batches (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid references public.mr_profiles(id) on delete set null,
  filename text not null,
  row_count integer not null default 0,
  imported_count integer not null default 0,
  rejected_rows jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.mr_passages enable row level security;
alter table public.mr_media_assets enable row level security;
alter table myrank_private.question_import_batches enable row level security;

revoke all on public.mr_passages, public.mr_media_assets, myrank_private.question_import_batches
from public, anon, authenticated;

-- Extend mr_questions & mr_question_versions while preserving all historical data
alter table public.mr_questions
  add column if not exists topic_id uuid references public.mr_curriculum_topics(id) on delete set null,
  add column if not exists objective_id uuid references public.mr_learning_objectives(id) on delete set null,
  add column if not exists subtopic text not null default '';

alter table public.mr_question_versions
  drop constraint if exists mr_question_versions_options_check;

alter table public.mr_question_versions
  add column if not exists question_type text not null default 'text_mcq' check (question_type in (
    'text_mcq','numeric','short_text','math_expression','image_question','diagram_question',
    'passage_question','matching','ordering','sequence','matrix','multi_select',
    'table_question','chart_question','multi_step'
  )),
  add column if not exists instructions text not null default '',
  add column if not exists prompt_blocks jsonb not null default '[]'::jsonb,
  add column if not exists answer_config jsonb not null default '{}'::jsonb,
  add column if not exists passage_id uuid references public.mr_passages(id) on delete set null,
  add column if not exists marks integer not null default 1 check (marks between 1 and 20),
  add column if not exists estimated_seconds integer not null default 60 check (estimated_seconds between 10 and 1800),
  add column if not exists rights_metadata text not null default 'MyRank Original';

alter table public.mr_question_versions
  add constraint mr_question_versions_options_check
  check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 0 and 8);

alter table myrank_private.answer_keys
  drop constraint if exists answer_keys_correct_answer_check;

alter table myrank_private.answer_keys
  add column if not exists marking_rules jsonb not null default '{}'::jsonb;

alter table myrank_private.attempt_keys
  add column if not exists question_type text not null default 'text_mcq',
  add column if not exists marking_rules jsonb not null default '{}'::jsonb,
  add column if not exists marks integer not null default 1;

alter table public.mr_responses
  drop constraint if exists mr_responses_answer_check;

alter table public.mr_responses
  add column if not exists answer_payload jsonb,
  add column if not exists marks_awarded numeric(6,2);

-- Deterministic server-side scoring for all 15 question types
create function myrank_private.score_question_response(
  p_question_type text,
  p_correct_answer text,
  p_marking_rules jsonb,
  p_answer text,
  p_answer_payload jsonb,
  p_max_marks integer
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_rules jsonb := coalesce(p_marking_rules, '{}'::jsonb);
  v_ans text := trim(coalesce(p_answer, ''));
  v_num numeric;
  v_target numeric;
  v_tol numeric;
  v_expected jsonb;
  v_given jsonb;
  v_hits integer := 0;
  v_total integer := 0;
  v_item text;
  v_key text;
begin
  if p_question_type = 'text_mcq' or p_question_type in ('image_question','diagram_question','passage_question','table_question','chart_question','matrix') and p_correct_answer in ('A','B','C','D') then
    return case when v_ans = p_correct_answer then p_max_marks else 0 end;
  end if;

  if p_question_type = 'numeric' then
    if v_ans = '' then return 0; end if;
    begin
      if v_ans ~ '^-?[0-9]+/[1-9][0-9]*$' then
        v_num := split_part(v_ans, '/', 1)::numeric / split_part(v_ans, '/', 2)::numeric;
      else
        v_num := v_ans::numeric;
      end if;
    exception when others then
      return 0;
    end;
    v_target := (v_rules->>'numeric_value')::numeric;
    v_tol := coalesce((v_rules->>'tolerance')::numeric, 0);
    if v_target is not null and abs(v_num - v_target) <= v_tol then
      return p_max_marks;
    end if;
    if jsonb_typeof(v_rules->'acceptable_answers') = 'array' then
      for v_item in select jsonb_array_elements_text(v_rules->'acceptable_answers') loop
        if lower(v_ans) = lower(trim(v_item)) then return p_max_marks; end if;
      end loop;
    end if;
    return 0;
  end if;

  if p_question_type in ('short_text','math_expression','sequence') then
    if v_ans = '' then return 0; end if;
    if jsonb_typeof(v_rules->'acceptable_answers') = 'array' then
      for v_item in select jsonb_array_elements_text(v_rules->'acceptable_answers') loop
        if coalesce((v_rules->>'case_sensitive')::boolean, false) then
          if v_ans = trim(v_item) then return p_max_marks; end if;
        else
          if lower(v_ans) = lower(trim(v_item)) then return p_max_marks; end if;
        end if;
      end loop;
    end if;
    if lower(v_ans) = lower(trim(coalesce(p_correct_answer, ''))) then
      return p_max_marks;
    end if;
    return 0;
  end if;

  if p_question_type = 'multi_select' then
    v_expected := coalesce(v_rules->'correct_choices', '[]'::jsonb);
    v_given := coalesce(p_answer_payload->'choices', '[]'::jsonb);
    v_total := jsonb_array_length(v_expected);
    if v_total = 0 then return 0; end if;
    select count(*)::int into v_hits
    from jsonb_array_elements_text(v_expected) e
    where exists (select 1 from jsonb_array_elements_text(v_given) g where g = e);
    if v_hits = v_total and jsonb_array_length(v_given) = v_total then
      return p_max_marks;
    end if;
    if coalesce((v_rules->>'partial_credit')::boolean, false) and v_hits > 0 and jsonb_array_length(v_given) <= v_total then
      return round((p_max_marks::numeric * v_hits) / v_total, 2);
    end if;
    return 0;
  end if;

  if p_question_type = 'ordering' then
    v_expected := coalesce(v_rules->'correct_order', '[]'::jsonb);
    v_given := coalesce(p_answer_payload->'order', '[]'::jsonb);
    return case when v_expected = v_given and jsonb_array_length(v_expected) > 0 then p_max_marks else 0 end;
  end if;

  if p_question_type in ('matching','multi_step') then
    v_expected := coalesce(v_rules->'pairs', v_rules->'steps', '{}'::jsonb);
    v_given := coalesce(p_answer_payload->'pairs', p_answer_payload->'steps', '{}'::jsonb);
    select count(*)::int into v_total from jsonb_object_keys(v_expected);
    if v_total = 0 then return 0; end if;
    for v_key in select jsonb_object_keys(v_expected) loop
      if lower(trim(coalesce(v_given->>v_key, ''))) = lower(trim(coalesce(v_expected->>v_key, ''))) then
        v_hits := v_hits + 1;
      end if;
    end loop;
    if v_hits = v_total then return p_max_marks; end if;
    if coalesce((v_rules->>'partial_credit')::boolean, true) and v_hits > 0 then
      return round((p_max_marks::numeric * v_hits) / v_total, 2);
    end if;
    return 0;
  end if;

  return 0;
end $$;

-- Update save_answer_base to support both legacy A-D and structured payloads
create or replace function myrank_private.save_answer_base(
  p_attempt_id uuid,
  p_question_version_id uuid,
  p_answer text,
  p_revision integer default 1,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mr_attempts;
  r public.mr_responses;
  v_qtype text;
  v_payload jsonb := null;
  v_clean_answer text := p_answer;
begin
  select * into v from public.mr_attempts where id = p_attempt_id for update;
  if v.id is null then raise exception 'Attempt unavailable' using errcode = '42501'; end if;
  perform myrank_private.require_learner(v.learner_id, p_child_token, true);
  perform myrank_private.consume_limit('save_answer', 180, 60, p_child_token);
  if v.status <> 'in_progress' then raise exception 'This attempt is already submitted'; end if;
  if v.deadline_at is not null and now() > v.deadline_at then raise exception 'Time has ended; submit your saved answers'; end if;

  select ak.question_type into v_qtype
  from myrank_private.attempt_keys ak
  where ak.attempt_id = v.id and ak.question_version_id = p_question_version_id;
  if v_qtype is null then raise exception 'Question is not in this attempt'; end if;

  if p_revision is null or p_revision < 1 or p_revision > 1000000 then raise exception 'Invalid response revision'; end if;

  if v_qtype = 'text_mcq' then
    if p_answer is not null and p_answer not in ('A','B','C','D') then
      raise exception 'Choose one of the available answers';
    end if;
  else
    if p_answer is not null and left(trim(p_answer), 1) = '{' then
      begin
        v_payload := p_answer::jsonb;
      exception when others then
        v_payload := null;
      end;
    end if;
    if p_answer is not null and char_length(p_answer) > 2000 then
      raise exception 'Answer is too long';
    end if;
  end if;

  select * into r from public.mr_responses where attempt_id = v.id and question_version_id = p_question_version_id;
  if r.revision > p_revision then
    return jsonb_build_object('saved', true, 'revision', r.revision, 'saved_at', r.saved_at, 'stale', true, 'answer', r.answer);
  end if;
  if r.revision = p_revision then
    if r.answer is distinct from v_clean_answer then
      raise exception 'Answer conflict: refresh this attempt before continuing';
    end if;
    return jsonb_build_object('saved', true, 'revision', r.revision, 'saved_at', r.saved_at, 'answer', r.answer);
  end if;

  insert into public.mr_responses (attempt_id, question_version_id, answer, answer_payload, revision)
  values (v.id, p_question_version_id, v_clean_answer, v_payload, p_revision)
  on conflict (attempt_id, question_version_id) do update
  set answer = excluded.answer,
      answer_payload = excluded.answer_payload,
      revision = excluded.revision,
      saved_at = now()
  returning * into r;

  return jsonb_build_object('saved', true, 'revision', r.revision, 'saved_at', r.saved_at, 'answer', r.answer);
end $$;

-- Update submit_attempt_base to score using deterministic scorer
create or replace function myrank_private.submit_attempt_base(
  p_attempt_id uuid,
  p_request_id uuid,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mr_attempts;
  v_score numeric := 0;
  v_int_score integer := 0;
begin
  select * into v from public.mr_attempts where id = p_attempt_id for update;
  if v.id is null then raise exception 'Attempt unavailable' using errcode = '42501'; end if;
  perform myrank_private.require_learner(v.learner_id, p_child_token, true);
  perform myrank_private.consume_limit('submit_attempt', 60, 3600, p_child_token);
  if v.status = 'submitted' then return myrank_private.attempt_payload(v.id); end if;
  if p_request_id is null then raise exception 'Submission reference required'; end if;

  update public.mr_responses r
  set marks_awarded = myrank_private.score_question_response(
    k.question_type, k.correct_answer, k.marking_rules, r.answer, r.answer_payload, k.marks
  )
  from myrank_private.attempt_keys k
  where k.attempt_id = v.id and r.attempt_id = v.id and r.question_version_id = k.question_version_id;

  select coalesce(sum(
    myrank_private.score_question_response(
      k.question_type, k.correct_answer, k.marking_rules, r.answer, r.answer_payload, k.marks
    )
  ), 0) into v_score
  from myrank_private.attempt_keys k
  left join public.mr_responses r on r.attempt_id = k.attempt_id and r.question_version_id = k.question_version_id
  where k.attempt_id = v.id;

  v_int_score := least(v.max_score, greatest(0, round(v_score)::integer));

  update public.mr_attempts
  set raw_score = v_int_score, status = 'submitted', submitted_at = now(), submit_request_id = p_request_id
  where id = v.id;

  insert into public.mr_reward_events (learner_id, source, source_id, xp)
  values (v.learner_id, 'online_server_marked', v.id, 50)
  on conflict do nothing;

  perform myrank_private.audit('attempt.submitted', v.id, v.learner_id, jsonb_build_object('raw_score', v_int_score, 'max_score', v.max_score));
  return myrank_private.attempt_payload(v.id);
end $$;

-- Passage & Media RPCs
create function public.admin_save_passage(
  p_id uuid default null,
  p_title text default '',
  p_subject text default 'English',
  p_body_blocks jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_passages;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_id is not null then
    update public.mr_passages
    set title = trim(p_title), subject = p_subject, body_blocks = p_body_blocks
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_passages (title, subject, body_blocks, created_by)
    values (trim(p_title), p_subject, p_body_blocks, v_actor)
    returning * into v_row;
  end if;
  return to_jsonb(v_row);
end $$;

create function public.list_passages()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from public.mr_passages p), '[]'::jsonb);
end $$;

create function public.admin_save_media_asset(
  p_title text,
  p_alt_text text,
  p_mime_type text default 'image/svg+xml',
  p_svg_markup text default null,
  p_storage_path text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_media_assets;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_svg_markup is not null and (p_svg_markup ~* '<script|on\w+\s*=|javascript:') then
    raise exception 'Unsafe SVG markup rejected';
  end if;
  insert into public.mr_media_assets (title, alt_text, mime_type, svg_markup, storage_path, created_by)
  values (trim(p_title), trim(p_alt_text), p_mime_type, p_svg_markup, p_storage_path, v_actor)
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

create function public.list_media_assets()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc) from public.mr_media_assets m), '[]'::jsonb);
end $$;

-- Advanced Question Authoring RPC (supports all 15 question types)
create function public.admin_save_advanced_question(
  p_subject text,
  p_skill text,
  p_stem text,
  p_question_type text default 'text_mcq',
  p_difficulty text default 'foundation',
  p_instructions text default '',
  p_options jsonb default '[]'::jsonb,
  p_prompt_blocks jsonb default '[]'::jsonb,
  p_answer_config jsonb default '{}'::jsonb,
  p_correct_answer text default 'CONFIGURED',
  p_marking_rules jsonb default '{}'::jsonb,
  p_explanation text default '',
  p_provenance text default 'MyRank Editorial',
  p_topic_id uuid default null,
  p_objective_id uuid default null,
  p_passage_id uuid default null,
  p_marks integer default 1,
  p_estimated_seconds integer default 60,
  p_rights_metadata text default 'MyRank Original'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_q public.mr_questions;
  v_qv public.mr_question_versions;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if char_length(trim(coalesce(p_stem, ''))) < 3 then
    raise exception 'Question stem is required (minimum 3 characters)';
  end if;
  if char_length(trim(coalesce(p_explanation, ''))) < 3 then
    raise exception 'Worked explanation is required (minimum 3 characters)';
  end if;
  if char_length(trim(coalesce(p_rights_metadata, ''))) < 3 then
    raise exception 'Rights metadata is required';
  end if;
  if p_question_type = 'text_mcq' and (jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) <> 4 or p_correct_answer not in ('A','B','C','D')) then
    raise exception 'Text MCQ requires exactly 4 options and answer A-D';
  end if;

  insert into public.mr_questions (subject, skill, difficulty, topic_id, objective_id, created_by)
  values (p_subject, trim(p_skill), p_difficulty, p_topic_id, p_objective_id, v_actor)
  returning * into v_q;

  insert into public.mr_question_versions (
    question_id, version, stem, options, status, provenance, created_by,
    question_type, instructions, prompt_blocks, answer_config, passage_id,
    marks, estimated_seconds, rights_metadata
  )
  values (
    v_q.id, 1, trim(p_stem), coalesce(p_options, '[]'::jsonb), 'draft', trim(p_provenance), v_actor,
    p_question_type, coalesce(p_instructions, ''), coalesce(p_prompt_blocks, '[]'::jsonb),
    coalesce(p_answer_config, '{}'::jsonb), p_passage_id, coalesce(p_marks, 1),
    coalesce(p_estimated_seconds, 60), trim(p_rights_metadata)
  )
  returning * into v_qv;

  insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation, marking_rules)
  values (v_qv.id, coalesce(nullif(trim(p_correct_answer), ''), 'CONFIGURED'), trim(p_explanation), coalesce(p_marking_rules, '{}'::jsonb));

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'advanced_question_draft_saved', v_qv.id, jsonb_build_object('question_type', p_question_type, 'subject', p_subject));

  return jsonb_build_object('question', to_jsonb(v_q), 'version', to_jsonb(v_qv));
end $$;

-- Bulk CSV/Excel Question Import (enters draft status only, with duplicate & validation checks)
create function public.admin_import_questions_batch(
  p_filename text,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row jsonb;
  v_idx integer := 0;
  v_imported integer := 0;
  v_rejected jsonb := '[]'::jsonb;
  v_stem text;
  v_subject text;
  v_skill text;
  v_qtype text;
  v_diff text;
  v_expl text;
  v_ans text;
  v_opts jsonb;
  v_rules jsonb;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Import rows must be a JSON array';
  end if;

  for v_row in select jsonb_array_elements(p_rows) loop
    v_idx := v_idx + 1;
    v_stem := trim(coalesce(v_row->>'stem', ''));
    v_subject := trim(coalesce(v_row->>'subject', ''));
    v_skill := trim(coalesce(v_row->>'skill', v_row->>'topic', 'General'));
    v_qtype := coalesce(nullif(trim(v_row->>'question_type'), ''), 'text_mcq');
    v_diff := coalesce(nullif(trim(v_row->>'difficulty'), ''), 'foundation');
    v_expl := trim(coalesce(v_row->>'explanation', ''));
    v_ans := trim(coalesce(v_row->>'correct_answer', ''));
    v_opts := coalesce(v_row->'options', '[]'::jsonb);
    v_rules := coalesce(v_row->'marking_rules', '{}'::jsonb);

    if v_stem = '' or char_length(v_stem) < 3 then
      v_rejected := v_rejected || jsonb_build_object('row', v_idx, 'error', 'Missing or short question stem');
      continue;
    end if;
    if v_subject not in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning') then
      v_rejected := v_rejected || jsonb_build_object('row', v_idx, 'error', 'Invalid subject');
      continue;
    end if;
    if v_expl = '' or char_length(v_expl) < 3 then
      v_rejected := v_rejected || jsonb_build_object('row', v_idx, 'error', 'Missing explanation');
      continue;
    end if;
    if exists (select 1 from public.mr_question_versions qv where lower(trim(qv.stem)) = lower(v_stem)) then
      v_rejected := v_rejected || jsonb_build_object('row', v_idx, 'error', 'Duplicate question stem');
      continue;
    end if;

    begin
      perform public.admin_save_advanced_question(
        p_subject => v_subject,
        p_skill => v_skill,
        p_stem => v_stem,
        p_question_type => v_qtype,
        p_difficulty => v_diff,
        p_options => v_opts,
        p_correct_answer => v_ans,
        p_marking_rules => v_rules,
        p_explanation => v_expl,
        p_provenance => coalesce(nullif(trim(v_row->>'source'), ''), 'Bulk import (' || p_filename || ')'),
        p_marks => coalesce((v_row->>'marks')::integer, 1)
      );
      v_imported := v_imported + 1;
    exception when others then
      v_rejected := v_rejected || jsonb_build_object('row', v_idx, 'error', sqlerrm);
    end;
  end loop;

  insert into myrank_private.question_import_batches (uploaded_by, filename, row_count, imported_count, rejected_rows)
  values (v_actor, coalesce(nullif(trim(p_filename), ''), 'import.csv'), v_idx, v_imported, v_rejected);

  return jsonb_build_object('row_count', v_idx, 'imported_count', v_imported, 'rejected_rows', v_rejected);
end $$;

revoke all on function
  public.admin_save_passage(uuid, text, text, jsonb),
  public.list_passages(),
  public.admin_save_media_asset(text, text, text, text, text),
  public.list_media_assets(),
  public.admin_save_advanced_question(text, text, text, text, text, text, jsonb, jsonb, jsonb, text, jsonb, text, text, uuid, uuid, uuid, integer, integer, text),
  public.admin_import_questions_batch(text, jsonb)
from public, anon, authenticated;

grant execute on function
  public.admin_save_passage(uuid, text, text, jsonb),
  public.list_passages(),
  public.admin_save_media_asset(text, text, text, text, text),
  public.list_media_assets(),
  public.admin_save_advanced_question(text, text, text, text, text, text, jsonb, jsonb, jsonb, text, jsonb, text, text, uuid, uuid, uuid, integer, integer, text),
  public.admin_import_questions_batch(text, jsonb)
to authenticated;

-- Extend start_attempt_base to snapshot Phase 4 question types, passages, marks & marking rules
create or replace function myrank_private.start_attempt_base(
  p_learner_id uuid,
  p_paper_id uuid,
  p_mode text default 'practice',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_paper public.mr_papers;
  v_extra integer;
  v_manifest jsonb;
  v_count integer;
  v_total_marks integer;
begin
  perform myrank_private.require_learner(p_learner_id, p_child_token, true);
  perform myrank_private.consume_limit('start_attempt', 30, 3600, p_child_token);
  if p_mode not in ('practice','independent','timed') then raise exception 'Choose a valid mode'; end if;
  perform 1 from public.mr_learners where id = p_learner_id for update;
  select id into v_id from public.mr_attempts where learner_id = p_learner_id and paper_id = p_paper_id and mode = p_mode and status = 'in_progress';
  if v_id is not null then return myrank_private.attempt_payload(v_id); end if;
  select * into v_paper from public.mr_papers where id = p_paper_id and status = 'published';
  if v_paper.id is null then raise exception 'This paper is unavailable'; end if;
  if exists(select 1 from public.mr_paper_items i join public.mr_question_versions v on v.id = i.question_version_id where i.paper_id = p_paper_id and v.status <> 'published') then
    raise exception 'This paper needs a content review before new attempts';
  end if;

  select jsonb_agg(jsonb_build_object(
    'id', v.id,
    'question_id', q.id,
    'question_type', v.question_type,
    'instructions', v.instructions,
    'stem', v.stem,
    'options', v.options,
    'prompt_blocks', v.prompt_blocks,
    'answer_config', v.answer_config,
    'marks', v.marks,
    'passage_id', v.passage_id,
    'passage', case when ps.id is null then null else jsonb_build_object('id', ps.id, 'title', ps.title, 'body_blocks', ps.body_blocks) end,
    'subject', q.subject,
    'skill', q.skill,
    'position', i.position
  ) order by i.position), count(*), coalesce(sum(v.marks), count(*))
  into v_manifest, v_count, v_total_marks
  from public.mr_paper_items i
  join public.mr_question_versions v on v.id = i.question_version_id
  join public.mr_questions q on q.id = v.question_id
  left join public.mr_passages ps on ps.id = v.passage_id
  where i.paper_id = p_paper_id;

  if coalesce(v_count, 0) = 0 then raise exception 'This paper has no questions'; end if;
  select coalesce((select extra_time_percent from public.mr_learner_settings where learner_id = p_learner_id), 0) into v_extra;

  insert into public.mr_attempts (learner_id, paper_id, title, subject, mode, max_score, deadline_at, extra_time_percent, content_manifest)
  values (
    p_learner_id, p_paper_id, v_paper.title, v_paper.subject, p_mode, v_total_marks,
    case when p_mode = 'timed' then now() + make_interval(secs => v_paper.duration_minutes * 60 * (1 + v_extra / 100.0)) else null end,
    v_extra, v_manifest
  )
  returning id into v_id;

  insert into myrank_private.attempt_keys (attempt_id, question_version_id, correct_answer, explanation, question_type, marking_rules, marks)
  select v_id, i.question_version_id, k.correct_answer, k.explanation, v.question_type, k.marking_rules, v.marks
  from public.mr_paper_items i
  join public.mr_question_versions v on v.id = i.question_version_id
  join myrank_private.answer_keys k on k.question_version_id = i.question_version_id
  where i.paper_id = p_paper_id;

  perform myrank_private.audit('attempt.started', v_id, p_learner_id, jsonb_build_object('mode', p_mode));
  return myrank_private.attempt_payload(v_id);
end $$;

-- Extend publish_question to validate non-MCQ types cleanly while keeping strict MCQ checks
create or replace function public.publish_question(p_version_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mr_question_versions;
  k myrank_private.answer_keys;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into v from public.mr_question_versions where id = p_version_id for update;
  if v.id is null then raise exception 'Question unavailable'; end if;
  if v.question_type = 'text_mcq' then
    perform myrank_private.validate_options(v.options);
  end if;
  select * into k from myrank_private.answer_keys where question_version_id = v.id;
  if k.question_version_id is null or length(k.explanation) < 10 or length(trim(v.stem)) < 10 then
    raise exception 'A complete question, exact key and worked explanation are required';
  end if;
  return myrank_private.publish_reviewed_question(p_version_id);
end $$;
