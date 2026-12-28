-- Phase 7: Examination Paper & Content Intelligence Engine

create table myrank_private.exam_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 180),
  publisher text not null default '',
  source_url text not null default '',
  rights_status text not null default 'public_unassessed' check (rights_status in (
    'original_myrank','public_unassessed','licensed_internal','licensed_distribution',
    'permission_required','restricted','rejected'
  )),
  licence_notes text not null default '',
  created_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table myrank_private.exam_documents (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references myrank_private.exam_sources(id) on delete set null,
  school_id text references myrank_private.schools(id) on delete set null,
  title text not null check (char_length(trim(title)) between 2 and 180),
  filename text not null,
  mime_type text not null check (mime_type in (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'image/jpeg',
    'image/png'
  )),
  file_size_bytes integer not null check (file_size_bytes between 1 and 26214400),
  sha256 text not null check (char_length(sha256) = 64),
  exam_year integer check (exam_year is null or exam_year between 1990 and 2100),
  exam_type text not null default '11+ Practice',
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning','Mixed')),
  paper_number text not null default '1',
  time_allowance_minutes integer check (time_allowance_minutes is null or time_allowance_minutes between 1 and 240),
  total_marks integer check (total_marks is null or total_marks between 1 and 500),
  rights_status text not null default 'public_unassessed' check (rights_status in (
    'original_myrank','public_unassessed','licensed_internal','licensed_distribution',
    'permission_required','restricted','rejected'
  )),
  processing_status text not null default 'uploaded' check (processing_status in ('uploaded','validated','extracted','reviewed','rejected')),
  extracted_summary jsonb not null default '{}'::jsonb,
  uploaded_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table myrank_private.extracted_question_candidates (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references myrank_private.exam_documents(id) on delete cascade,
  page_number integer not null default 1 check (page_number >= 1),
  section_name text not null default '',
  question_number text not null default '',
  stem text not null check (char_length(trim(stem)) >= 1),
  options jsonb not null default '[]'::jsonb,
  passage_text text not null default '',
  has_diagram boolean not null default false,
  has_table boolean not null default false,
  detected_subject text not null default 'Mathematics' check (detected_subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  detected_question_type text not null default 'text_mcq',
  detected_difficulty text not null default 'foundation' check (detected_difficulty in ('foundation','developing','stretch')),
  topic_id uuid references public.mr_curriculum_topics(id) on delete set null,
  objective_id uuid references public.mr_learning_objectives(id) on delete set null,
  marks integer not null default 1 check (marks between 1 and 20),
  extraction_confidence numeric(3,2) not null default 0.80 check (extraction_confidence between 0 and 1),
  duplicate_status text not null default 'unique' check (duplicate_status in ('unique','exact_duplicate','similar_question','same_concept_variation')),
  duplicate_of_version_id uuid references public.mr_question_versions(id) on delete set null,
  quality_score integer not null default 0 check (quality_score between 0 and 100),
  quality_issues jsonb not null default '[]'::jsonb,
  review_status text not null default 'pending' check (review_status in ('pending','approved_to_draft','rejected')),
  created_draft_version_id uuid references public.mr_question_versions(id) on delete set null,
  reviewed_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table myrank_private.exam_profiles (
  id uuid primary key default gen_random_uuid(),
  school_id text references myrank_private.schools(id) on delete cascade,
  provider_name text not null,
  subjects_assessed jsonb not null default '[]'::jsonb,
  question_formats jsonb not null default '[]'::jsonb,
  duration_minutes integer,
  paper_structure jsonb not null default '[]'::jsonb,
  marking_approach text not null default '',
  sample_paper_refs jsonb not null default '[]'::jsonb,
  official_source_url text not null default '',
  source_classification text not null default 'unverified' check (source_classification in (
    'officially_published','licensed','editorially_reviewed','third_party','unverified'
  )),
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table myrank_private.exam_sources enable row level security;
alter table myrank_private.exam_documents enable row level security;
alter table myrank_private.extracted_question_candidates enable row level security;
alter table myrank_private.exam_profiles enable row level security;

revoke all on myrank_private.exam_sources,
  myrank_private.exam_documents,
  myrank_private.extracted_question_candidates,
  myrank_private.exam_profiles
from public, anon, authenticated;

-- 7A: Examination Content Inventory
create function public.admin_get_exam_content_inventory()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'questions_total', (select count(*)::int from public.mr_questions),
    'question_versions_published', (select count(*)::int from public.mr_question_versions where status = 'published'),
    'question_versions_draft', (select count(*)::int from public.mr_question_versions where status = 'draft'),
    'passages_total', (select count(*)::int from public.mr_passages),
    'media_assets_total', (select count(*)::int from public.mr_media_assets),
    'papers_published', (select count(*)::int from public.mr_papers where status = 'published'),
    'schools_total', (select count(*)::int from myrank_private.schools),
    'schools_verified', (select count(*)::int from myrank_private.schools where verification_status = 'verified'),
    'documents_ingested', (select count(*)::int from myrank_private.exam_documents),
    'candidates_pending', (select count(*)::int from myrank_private.extracted_question_candidates where review_status = 'pending'),
    'by_subject', coalesce((
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'count', s.cnt))
      from (
        select q.subject, count(*)::int as cnt
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        group by q.subject
      ) s
    ), '[]'::jsonb),
    'by_question_type', coalesce((
      select jsonb_agg(jsonb_build_object('question_type', t.question_type, 'count', t.cnt))
      from (
        select question_type, count(*)::int as cnt
        from public.mr_question_versions
        group by question_type
      ) t
    ), '[]'::jsonb)
  );
end $$;

-- 7B & 7C: Source Registry & Document Ingestion
create function public.admin_register_exam_source(
  p_name text,
  p_publisher text default '',
  p_source_url text default '',
  p_rights_status text default 'public_unassessed',
  p_licence_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row myrank_private.exam_sources;
begin
  perform myrank_private.require_role(array['admin','editor']);
  insert into myrank_private.exam_sources (name, publisher, source_url, rights_status, licence_notes, created_by)
  values (trim(p_name), coalesce(p_publisher, ''), coalesce(p_source_url, ''), p_rights_status, coalesce(p_licence_notes, ''), v_actor)
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

create function public.admin_ingest_exam_document(
  p_title text,
  p_filename text,
  p_mime_type text,
  p_file_size_bytes integer,
  p_sha256 text,
  p_subject text default 'Mathematics',
  p_rights_status text default 'public_unassessed',
  p_source_id uuid default null,
  p_school_id text default null,
  p_exam_year integer default null,
  p_exam_type text default '11+ Practice',
  p_time_allowance_minutes integer default null,
  p_total_marks integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row myrank_private.exam_documents;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_filename ~* '\.(exe|bat|sh|js|html|php)$' then
    raise exception 'Disallowed file extension';
  end if;

  insert into myrank_private.exam_documents (
    source_id, school_id, title, filename, mime_type, file_size_bytes, sha256,
    exam_year, exam_type, subject, time_allowance_minutes, total_marks,
    rights_status, processing_status, uploaded_by
  )
  values (
    p_source_id, p_school_id, trim(p_title), trim(p_filename), p_mime_type, p_file_size_bytes, lower(trim(p_sha256)),
    p_exam_year, coalesce(p_exam_type, '11+ Practice'), p_subject, p_time_allowance_minutes, p_total_marks,
    p_rights_status, 'validated', v_actor
  )
  returning * into v_row;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'exam_document_ingested', v_row.id, jsonb_build_object('rights_status', p_rights_status, 'mime_type', p_mime_type));

  return to_jsonb(v_row);
end $$;

create function public.admin_list_exam_documents()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from myrank_private.exam_documents d), '[]'::jsonb);
end $$;

-- 7D, 7E, 7F: Extraction, Duplicate Detection & Quality Scoring
create function public.admin_extract_exam_candidates(
  p_document_id uuid,
  p_candidates jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc myrank_private.exam_documents;
  v_item jsonb;
  v_stem text;
  v_dup_id uuid;
  v_dup_status text;
  v_quality integer;
  v_issues jsonb;
  v_count integer := 0;
  v_inserted jsonb := '[]'::jsonb;
  v_row myrank_private.extracted_question_candidates;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into strict v_doc from myrank_private.exam_documents where id = p_document_id for update;

  if v_doc.rights_status = 'rejected' then
    raise exception 'Rejected documents cannot be extracted';
  end if;
  if jsonb_typeof(p_candidates) <> 'array' then
    raise exception 'Candidates must be a JSON array';
  end if;

  for v_item in select jsonb_array_elements(p_candidates) loop
    v_stem := trim(coalesce(v_item->>'stem', ''));
    if v_stem = '' then continue; end if;

    -- Exact & near-duplicate check against existing mr_question_versions
    select qv.id into v_dup_id
    from public.mr_question_versions qv
    where lower(regexp_replace(trim(qv.stem), '\s+', ' ', 'g')) = lower(regexp_replace(v_stem, '\s+', ' ', 'g'))
    limit 1;

    if v_dup_id is not null then
      v_dup_status := 'exact_duplicate';
    else
      select qv.id into v_dup_id
      from public.mr_question_versions qv
      where regexp_replace(lower(trim(qv.stem)), '[0-9]+', '#', 'g') = regexp_replace(lower(v_stem), '[0-9]+', '#', 'g')
      limit 1;
      v_dup_status := case when v_dup_id is not null then 'same_concept_variation' else 'unique' end;
    end if;

    v_issues := '[]'::jsonb;
    v_quality := 100;
    if char_length(v_stem) < 12 then
      v_issues := v_issues || '"Short or incomplete stem"'::jsonb;
      v_quality := v_quality - 25;
    end if;
    if v_doc.rights_status in ('public_unassessed','permission_required','restricted') then
      v_issues := v_issues || '"Rights do not permit student distribution"'::jsonb;
      v_quality := v_quality - 30;
    end if;
    if v_dup_status = 'exact_duplicate' then
      v_issues := v_issues || '"Exact duplicate of existing question"'::jsonb;
      v_quality := v_quality - 20;
    end if;

    insert into myrank_private.extracted_question_candidates (
      document_id, page_number, section_name, question_number, stem, options, passage_text,
      has_diagram, has_table, detected_subject, detected_question_type, detected_difficulty,
      marks, extraction_confidence, duplicate_status, duplicate_of_version_id,
      quality_score, quality_issues
    )
    values (
      p_document_id,
      greatest(1, coalesce((v_item->>'page_number')::integer, 1)),
      coalesce(v_item->>'section_name', ''),
      coalesce(v_item->>'question_number', ''),
      v_stem,
      coalesce(v_item->'options', '[]'::jsonb),
      coalesce(v_item->>'passage_text', ''),
      coalesce((v_item->>'has_diagram')::boolean, false),
      coalesce((v_item->>'has_table')::boolean, false),
      coalesce(nullif(v_item->>'subject', ''), case when v_doc.subject = 'Mixed' then 'Mathematics' else v_doc.subject end),
      coalesce(nullif(v_item->>'question_type', ''), 'text_mcq'),
      coalesce(nullif(v_item->>'difficulty', ''), 'foundation'),
      greatest(1, coalesce((v_item->>'marks')::integer, 1)),
      coalesce((v_item->>'confidence')::numeric, 0.85),
      v_dup_status,
      v_dup_id,
      greatest(0, v_quality),
      v_issues
    )
    returning * into v_row;

    v_count := v_count + 1;
    v_inserted := v_inserted || to_jsonb(v_row);
  end loop;

  update myrank_private.exam_documents
  set processing_status = 'extracted',
      extracted_summary = jsonb_build_object('extracted_count', v_count)
  where id = p_document_id;

  return jsonb_build_object('document_id', p_document_id, 'extracted_count', v_count, 'candidates', v_inserted);
end $$;

create function public.admin_list_extracted_candidates(p_document_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'candidate', to_jsonb(c),
      'document_title', d.title,
      'rights_status', d.rights_status
    ) order by c.created_at desc)
    from myrank_private.extracted_question_candidates c
    join myrank_private.exam_documents d on d.id = c.document_id
    where p_document_id is null or c.document_id = p_document_id
  ), '[]'::jsonb);
end $$;

-- 7L & 7C: Promote Extracted Candidate to Draft (strictly enforces rights gate!)
create function public.admin_review_extracted_candidate(
  p_candidate_id uuid,
  p_action text,
  p_explanation text default 'Editorial review pending',
  p_correct_answer text default 'A'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_cand myrank_private.extracted_question_candidates;
  v_doc myrank_private.exam_documents;
  v_draft jsonb;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into strict v_cand from myrank_private.extracted_question_candidates where id = p_candidate_id for update;
  select * into strict v_doc from myrank_private.exam_documents where id = v_cand.document_id;

  if p_action = 'reject' then
    update myrank_private.extracted_question_candidates
    set review_status = 'rejected', reviewed_by = v_actor
    where id = p_candidate_id
    returning * into v_cand;
    return to_jsonb(v_cand);
  end if;

  if p_action <> 'promote_to_draft' then
    raise exception 'Invalid review action';
  end if;

  if v_doc.rights_status not in ('original_myrank','licensed_distribution') then
    raise exception 'Rights status (%) does not permit publishing or student distribution', v_doc.rights_status;
  end if;

  v_draft := public.admin_save_advanced_question(
    p_subject => v_cand.detected_subject,
    p_skill => coalesce(nullif(v_cand.section_name, ''), 'Exam Practice'),
    p_stem => v_cand.stem,
    p_question_type => v_cand.detected_question_type,
    p_difficulty => v_cand.detected_difficulty,
    p_options => v_cand.options,
    p_correct_answer => p_correct_answer,
    p_explanation => p_explanation,
    p_provenance => format('Extracted from %s (page %s, rights: %s)', v_doc.title, v_cand.page_number, v_doc.rights_status),
    p_topic_id => v_cand.topic_id,
    p_objective_id => v_cand.objective_id,
    p_marks => v_cand.marks,
    p_rights_metadata => v_doc.rights_status
  );

  update myrank_private.extracted_question_candidates
  set review_status = 'approved_to_draft',
      created_draft_version_id = (v_draft->'version'->>'id')::uuid,
      reviewed_by = v_actor
  where id = p_candidate_id
  returning * into v_cand;

  return jsonb_build_object('candidate', to_jsonb(v_cand), 'draft', v_draft);
end $$;

-- 7G & 7H: Examination Profiles & Observational Trend Analysis
create function public.admin_save_exam_profile(
  p_school_id text,
  p_provider_name text,
  p_subjects_assessed jsonb default '[]'::jsonb,
  p_question_formats jsonb default '[]'::jsonb,
  p_duration_minutes integer default null,
  p_official_source_url text default '',
  p_source_classification text default 'unverified'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row myrank_private.exam_profiles;
begin
  perform myrank_private.require_role(array['admin','editor']);
  insert into myrank_private.exam_profiles (
    school_id, provider_name, subjects_assessed, question_formats, duration_minutes,
    official_source_url, source_classification,
    last_verified_at
  )
  values (
    p_school_id, trim(p_provider_name), p_subjects_assessed, p_question_formats, p_duration_minutes,
    coalesce(p_official_source_url, ''), p_source_classification,
    case when p_source_classification in ('officially_published','licensed','editorially_reviewed') then now() else null end
  )
  returning * into v_row;
  return to_jsonb(v_row);
end $$;

create function public.get_exam_intelligence_trends()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or myrank_private.role() is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'papers_analysed', (select count(*)::int from myrank_private.exam_documents where processing_status in ('extracted','reviewed')),
    'years_represented', coalesce((
      select jsonb_agg(distinct exam_year order by exam_year)
      from myrank_private.exam_documents where exam_year is not null
    ), '[]'::jsonb),
    'observation_disclaimer', 'Historical topic and format counts are observational summaries of ingested papers only, not predictions of future examination content.',
    'published_question_distribution', coalesce((
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'question_type', s.question_type, 'count', s.cnt))
      from (
        select q.subject, qv.question_type, count(*)::int as cnt
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        where qv.status = 'published'
        group by q.subject, qv.question_type
      ) s
    ), '[]'::jsonb)
  );
end $$;

-- 7I: Intelligent Mock-Paper Generator (uses distinct published questions only)
create function public.admin_generate_mock_paper(
  p_title text,
  p_subject text,
  p_school_id text default null,
  p_difficulty text default null,
  p_question_count integer default 10,
  p_duration_minutes integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_ids uuid[];
  v_total_marks integer;
  v_paper public.mr_papers;
  v_verified_school boolean := false;
  v_label text := 'General 11+ Practice';
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_school_id is not null then
    select exists(
      select 1 from myrank_private.exam_profiles ep
      where ep.school_id = p_school_id and ep.source_classification in ('officially_published','licensed','editorially_reviewed')
    ) into v_verified_school;
    if v_verified_school then
      select name || ' Format Practice' into v_label from myrank_private.schools where id = p_school_id;
    end if;
  end if;

  select array_agg(sub.id), coalesce(sum(sub.marks), 0)::int
  into v_ids, v_total_marks
  from (
    select distinct on (q.id) qv.id, qv.marks
    from public.mr_question_versions qv
    join public.mr_questions q on q.id = qv.question_id
    where qv.status = 'published'
      and (p_subject = 'Mixed' or q.subject = p_subject)
      and (coalesce(p_difficulty, '') = '' or q.difficulty = p_difficulty)
    order by q.id, qv.version desc
    limit least(40, greatest(1, coalesce(p_question_count, 10)))
  ) sub;

  if v_ids is null or array_length(v_ids, 1) = 0 then
    raise exception 'No published questions match the requested mock criteria';
  end if;

  insert into public.mr_papers (title, subject, description, duration_minutes, status, created_by)
  values (trim(p_title), p_subject, v_label, greatest(1, coalesce(p_duration_minutes, 30)), 'published', v_actor)
  returning * into v_paper;

  insert into public.mr_paper_items (paper_id, position, question_version_id)
  select v_paper.id, ord::integer, qid
  from unnest(v_ids) with ordinality as u(qid, ord);

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'mock_paper_generated', v_paper.id, jsonb_build_object('count', array_length(v_ids, 1), 'total_marks', v_total_marks, 'label', v_label));

  return jsonb_build_object('paper', to_jsonb(v_paper), 'question_count', array_length(v_ids, 1), 'total_marks', v_total_marks, 'label', v_label);
end $$;

-- 7K: Curriculum Coverage Intelligence (read-only analysis; never mutates curriculum)
create function public.admin_get_curriculum_coverage()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'objective_id', ob.id,
      'week_number', wk.week_number,
      'subject', tp.subject,
      'topic_title', tp.title,
      'objective_title', ob.title,
      'published_questions', (
        select count(*)::int from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        where qv.status = 'published' and (q.objective_id = ob.id or (q.subject = tp.subject and lower(q.skill) = lower(ob.skill)))
      ),
      'published_lessons', (
        select count(*)::int from public.mr_book_lessons l
        join public.mr_book_chapters c on c.id = l.chapter_id
        join public.mr_books b on b.id = c.book_id
        where l.objective_id = ob.id and l.status = 'published' and b.status = 'published'
      )
    ) order by wk.week_number, ob.position)
    from public.mr_learning_objectives ob
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
  ), '[]'::jsonb);
end $$;

revoke all on function
  public.admin_get_exam_content_inventory(),
  public.admin_register_exam_source(text, text, text, text, text),
  public.admin_ingest_exam_document(text, text, text, integer, text, text, text, uuid, text, integer, text, integer, integer),
  public.admin_list_exam_documents(),
  public.admin_extract_exam_candidates(uuid, jsonb),
  public.admin_list_extracted_candidates(uuid),
  public.admin_review_extracted_candidate(uuid, text, text, text),
  public.admin_save_exam_profile(text, text, jsonb, jsonb, integer, text, text),
  public.get_exam_intelligence_trends(),
  public.admin_generate_mock_paper(text, text, text, text, integer, integer),
  public.admin_get_curriculum_coverage()
from public, anon, authenticated;

grant execute on function
  public.get_exam_intelligence_trends()
to authenticated;

grant execute on function
  public.admin_get_exam_content_inventory(),
  public.admin_register_exam_source(text, text, text, text, text),
  public.admin_ingest_exam_document(text, text, text, integer, text, text, text, uuid, text, integer, text, integer, integer),
  public.admin_list_exam_documents(),
  public.admin_extract_exam_candidates(uuid, jsonb),
  public.admin_list_extracted_candidates(uuid),
  public.admin_review_extracted_candidate(uuid, text, text, text),
  public.admin_save_exam_profile(text, text, jsonb, jsonb, integer, text, text),
  public.admin_generate_mock_paper(text, text, text, text, integer, integer),
  public.admin_get_curriculum_coverage()
to authenticated;
