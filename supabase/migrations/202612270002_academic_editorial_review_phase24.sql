-- Phase 24: Academic Editorial Review & Content Approval
-- Extends the existing Phase 15 editorial audit log and workflow without creating duplicate approval systems.
-- Keeps all 16 textbooks in draft; never auto-approves or auto-publishes; never deletes historical versions.

alter table public.mr_editorial_audit_log
  add column if not exists checklist jsonb not null default '{}'::jsonb,
  add column if not exists required_corrections text not null default '' check (char_length(required_corrections) <= 2000),
  add column if not exists version_number integer;

-- Subject-specific qualified academic review checklists
create or replace function public.admin_get_subject_review_checklist(p_subject text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items jsonb;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_subject = 'Mathematics' then
    v_items := jsonb_build_array(
      jsonb_build_object('key', 'answer_recalculation', 'label', 'Independent answer recalculation completed for all worked examples and practice questions.'),
      jsonb_build_object('key', 'correct_methods', 'label', 'Mathematical methods shown are valid, clear, and efficient for UK 11+.'),
      jsonb_build_object('key', 'mathematical_notation', 'label', 'Mathematical notation, fractions, signs, and symbols are accurate.'),
      jsonb_build_object('key', 'units_and_rounding', 'label', 'Units, currency (£/p), and rounding instructions are consistent and correct.'),
      jsonb_build_object('key', 'difficulty_progression', 'label', 'Progression from Foundation to Examination Mastery is age-appropriate.')
    );
  elsif p_subject = 'English' then
    v_items := jsonb_build_array(
      jsonb_build_object('key', 'grammar_and_punctuation', 'label', 'Grammar, syntax, and punctuation are accurate throughout.'),
      jsonb_build_object('key', 'british_english', 'label', 'Consistent British English spelling and terminology are used.'),
      jsonb_build_object('key', 'comprehension_accuracy', 'label', 'Comprehension answers are directly supported by the source passage.'),
      jsonb_build_object('key', 'vocabulary_suitability', 'label', 'Vocabulary level and contextual definitions suit Years 4–6 (ages 9–11).'),
      jsonb_build_object('key', 'passage_quality', 'label', 'Original passages are engaging, coherent, and free of ambiguity.')
    );
  elsif p_subject = 'Verbal Reasoning' then
    v_items := jsonb_build_array(
      jsonb_build_object('key', 'codes_and_sequences', 'label', 'All letter codes, shifts, number brackets, and sequences independently verified.'),
      jsonb_build_object('key', 'logical_consistency', 'label', 'Logical deductions, analogies, and conditional statements are strictly valid.'),
      jsonb_build_object('key', 'clear_explanations', 'label', 'Step-by-step reasoning explanations teach the method clearly.'),
      jsonb_build_object('key', 'unambiguous_answers', 'label', 'Each question has exactly one defensible correct answer.')
    );
  elsif p_subject = 'Non-Verbal Reasoning' then
    v_items := jsonb_build_array(
      jsonb_build_object('key', 'visual_transformations', 'label', 'Rotations, reflections, and orientation changes are geometrically accurate.'),
      jsonb_build_object('key', 'matrix_rules', 'label', '2×2 and 3×3 matrix rules hold consistently across rows and columns.'),
      jsonb_build_object('key', 'spatial_reasoning', 'label', 'Cube nets, 3D folding, and spatial counts are independently verified.'),
      jsonb_build_object('key', 'diagram_answer_consistency', 'label', 'SVG diagram elements match the written explanation and answer key.')
    );
  else
    raise exception 'Unsupported subject: %', p_subject;
  end if;

  return jsonb_build_object(
    'subject', p_subject,
    'items', v_items,
    'human_sign_off_required', true,
    'ai_approval_permitted', false
  );
end $$;

-- Structured review transition reusing mr_books, mr_book_lessons, and mr_editorial_audit_log
-- Editors may review/approve/request revisions; ONLY admins may publish.
create or replace function public.admin_submit_structured_review(
  p_target_type text,
  p_target_id uuid,
  p_decision text,
  p_checklist jsonb default '{}'::jsonb,
  p_comment text default '',
  p_required_corrections text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_from text := '';
  v_version integer := null;
  v_book public.mr_books;
  v_lesson public.mr_book_lessons;
  v_key text;
  v_val jsonb;
  v_checked_count integer := 0;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_decision not in ('draft','review','revision_requested','approved','published','archived') then
    raise exception 'Invalid editorial decision: %', p_decision;
  end if;

  if p_decision = 'published' then
    perform myrank_private.require_role(array['admin']);
  end if;

  if p_decision = 'approved' then
    if p_checklist is null or jsonb_typeof(p_checklist) <> 'object' then
      raise exception 'A completed subject review checklist is required before approval.' using errcode = '22023';
    end if;
    for v_key, v_val in select * from jsonb_each(p_checklist) loop
      if jsonb_typeof(v_val) <> 'boolean' or not (v_val::text = 'true') then
        raise exception 'Checklist item "%" must be verified (true) before approval.', v_key using errcode = '22023';
      end if;
      v_checked_count := v_checked_count + 1;
    end loop;
    if v_checked_count = 0 then
      raise exception 'At least one checklist item must be verified before approval.' using errcode = '22023';
    end if;
  end if;

  if p_target_type = 'book' then
    select * into strict v_book from public.mr_books where id = p_target_id for update;
    v_from := v_book.status;
    v_version := v_book.version;
    update public.mr_books
    set status = p_decision,
        version = case when p_decision = 'published' and v_book.status <> 'published' then v_book.version + 1 else v_book.version end,
        updated_at = now()
    where id = p_target_id
    returning * into v_book;
    v_version := v_book.version;
  elsif p_target_type = 'lesson' then
    select * into strict v_lesson from public.mr_book_lessons where id = p_target_id for update;
    v_from := v_lesson.status;
    update public.mr_book_lessons
    set status = p_decision
    where id = p_target_id;
  else
    raise exception 'Unsupported editorial target type: %', p_target_type;
  end if;

  insert into public.mr_editorial_audit_log (
    target_type, target_id, from_status, to_status, reviewer_id, comment, checklist, required_corrections, version_number
  ) values (
    p_target_type,
    p_target_id,
    v_from,
    p_decision,
    v_actor,
    left(trim(coalesce(p_comment, '')), 1000),
    coalesce(p_checklist, '{}'::jsonb),
    left(trim(coalesce(p_required_corrections, '')), 2000),
    v_version
  );

  return jsonb_build_object(
    'target_type', p_target_type,
    'target_id', p_target_id,
    'from_status', v_from,
    'to_status', p_decision,
    'reviewer_id', v_actor,
    'version_number', v_version,
    'checklist', coalesce(p_checklist, '{}'::jsonb),
    'required_corrections', coalesce(p_required_corrections, ''),
    'comment', coalesce(p_comment, '')
  );
end $$;

-- Live comprehensive editorial inventory (staff only)
create or replace function public.admin_get_editorial_review_inventory()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'books_total', (select count(*)::int from public.mr_books),
    'books_draft', (select count(*)::int from public.mr_books where status = 'draft'),
    'books_published', (select count(*)::int from public.mr_books where status = 'published'),
    'chapters_total', (select count(*)::int from public.mr_book_chapters),
    'lessons_total', (select count(*)::int from public.mr_book_lessons),
    'lessons_draft', (select count(*)::int from public.mr_book_lessons where status = 'draft'),
    'content_blocks_total', (select count(*)::int from public.mr_book_content_blocks),
    'objectives_total', (select count(*)::int from public.mr_learning_objectives),
    'objectives_mapped', (select count(distinct objective_id)::int from public.mr_book_curriculum_mappings),
    'papers_published', (select count(*)::int from public.mr_papers where status = 'published'),
    'question_versions_published', (select count(*)::int from public.mr_question_versions where status = 'published'),
    'question_versions_draft', (select count(*)::int from public.mr_question_versions where status = 'draft'),
    'missing_explanations', (
      select count(*)::int
      from public.mr_question_versions qv
      left join myrank_private.answer_keys k on k.question_version_id = qv.id
      where k.question_version_id is null or coalesce(char_length(trim(k.explanation)), 0) < 10
    ),
    'duplicate_stem_groups', coalesce((
      select jsonb_agg(jsonb_build_object('stem', d.stem, 'question_ids', d.qids, 'versions', d.vers) order by d.qids desc)
      from (
        select lower(trim(stem)) as stem, count(distinct question_id)::int as qids, count(*)::int as vers
        from public.mr_question_versions
        group by lower(trim(stem))
        having count(distinct question_id) > 1
      ) d
    ), '[]'::jsonb),
    'diagrams_by_kind', coalesce((
      select jsonb_agg(jsonb_build_object('kind', d.kind, 'count', d.cnt) order by d.cnt desc, d.kind)
      from (
        select coalesce(content->>'kind', 'unknown') as kind, count(*)::int as cnt
        from public.mr_book_content_blocks
        where block_type = 'diagram'
        group by coalesce(content->>'kind', 'unknown')
      ) d
    ), '[]'::jsonb),
    'recent_audit_entries', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.created_at desc)
      from (
        select id, target_type, target_id, from_status, to_status, reviewer_id, comment, required_corrections, checklist, version_number, created_at
        from public.mr_editorial_audit_log
        order by created_at desc
        limit 20
      ) a
    ), '[]'::jsonb)
  );
end $$;

-- Export structured printable educator review pack per subject (no fabricated sign-offs)
create or replace function public.admin_export_subject_review_pack(p_subject text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_checklist jsonb;
  v_books jsonb;
begin
  perform myrank_private.require_role(array['admin','editor']);
  v_checklist := public.admin_get_subject_review_checklist(p_subject);

  select coalesce(jsonb_agg(jsonb_build_object(
    'book_id', b.id,
    'book_number', b.book_number,
    'title', b.title,
    'learning_level', b.learning_level,
    'status', b.status,
    'version', b.version,
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'chapter_id', c.id,
        'chapter_number', c.chapter_number,
        'title', c.title,
        'lessons', coalesce((
          select jsonb_agg(jsonb_build_object(
            'lesson_id', l.id,
            'lesson_number', l.position + 1,
            'title', l.title,
            'status', l.status,
            'summary', l.summary,
            'mapped_objectives', coalesce((
              select jsonb_agg(jsonb_build_object('objective_id', ob.id, 'title', ob.title, 'skill', ob.skill) order by ob.title)
              from public.mr_book_curriculum_mappings m
              join public.mr_learning_objectives ob on ob.id = m.objective_id
              where m.lesson_id = l.id
            ), '[]'::jsonb),
            'blocks', coalesce((
              select jsonb_agg(jsonb_build_object('position', blk.position, 'block_type', blk.block_type, 'content', blk.content) order by blk.position)
              from public.mr_book_content_blocks blk
              where blk.lesson_id = l.id
            ), '[]'::jsonb)
          ) order by l.position, l.title)
          from public.mr_book_lessons l
          where l.chapter_id = c.id
        ), '[]'::jsonb)
      ) order by c.chapter_number)
      from public.mr_book_chapters c
      where c.book_id = b.id
    ), '[]'::jsonb)
  ) order by b.book_number), '[]'::jsonb)
  into v_books
  from public.mr_books b
  where b.subject = p_subject;

  return jsonb_build_object(
    'subject', p_subject,
    'review_status', 'awaiting_qualified_human_review',
    'reviewer_name', null,
    'reviewed_at', null,
    'approval_decision', null,
    'checklist', v_checklist->'items',
    'books', v_books
  );
end $$;

revoke all on function
  public.admin_get_subject_review_checklist(text),
  public.admin_submit_structured_review(text, uuid, text, jsonb, text, text),
  public.admin_get_editorial_review_inventory(),
  public.admin_export_subject_review_pack(text)
from public, anon, authenticated;

grant execute on function
  public.admin_get_subject_review_checklist(text),
  public.admin_submit_structured_review(text, uuid, text, jsonb, text, text),
  public.admin_get_editorial_review_inventory(),
  public.admin_export_subject_review_pack(text)
to authenticated;
