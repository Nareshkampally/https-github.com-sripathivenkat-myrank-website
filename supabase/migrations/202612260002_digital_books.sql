-- Phase 2: Digital Book Library & Interactive Reader

create table public.mr_books (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  book_number integer not null check (book_number between 1 and 4),
  title text not null check (char_length(trim(title)) between 1 and 160),
  subtitle text not null default '',
  description text not null default '',
  learning_level text not null check (learning_level in ('Foundation','Core Skills','Advanced','11+ Mastery')),
  cover_path text not null default '',
  thumbnail_path text not null default '',
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  version integer not null default 1 check (version >= 1),
  created_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject, book_number)
);

create table public.mr_book_covers (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.mr_books(id) on delete cascade,
  asset_url text not null,
  thumbnail_url text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.mr_profiles(id) on delete set null,
  review_note text not null default '',
  created_at timestamptz not null default now()
);

create table public.mr_book_versions (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.mr_books(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null,
  published_by uuid references public.mr_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (book_id, version)
);

create table public.mr_book_chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.mr_books(id) on delete cascade,
  parent_chapter_id uuid references public.mr_book_chapters(id) on delete set null,
  topic_id uuid references public.mr_curriculum_topics(id) on delete set null,
  chapter_number integer not null check (chapter_number >= 1),
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '',
  learning_objectives jsonb not null default '[]'::jsonb check (jsonb_typeof(learning_objectives) = 'array'),
  introduction text not null default '',
  revision_summary text not null default '',
  assessment_paper_id uuid references public.mr_papers(id) on delete set null,
  position integer not null default 0
);

create table public.mr_book_lessons (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.mr_book_chapters(id) on delete cascade,
  objective_id uuid references public.mr_learning_objectives(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 180),
  learning_objectives jsonb not null default '[]'::jsonb check (jsonb_typeof(learning_objectives) = 'array'),
  introduction text not null default '',
  summary text not null default '',
  position integer not null default 0,
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived'))
);

create table public.mr_book_content_blocks (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.mr_book_lessons(id) on delete cascade,
  block_type text not null check (block_type in (
    'heading','paragraph','list','image','diagram','formula','table',
    'note','worked_example','step_by_step','tip','warning',
    'practice_question','knowledge_check','revision_summary'
  )),
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  question_version_id uuid references public.mr_question_versions(id) on delete set null,
  position integer not null default 0
);

create table public.mr_book_curriculum_mappings (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.mr_books(id) on delete cascade,
  chapter_id uuid not null references public.mr_book_chapters(id) on delete cascade,
  lesson_id uuid not null references public.mr_book_lessons(id) on delete cascade,
  week_id uuid references public.mr_curriculum_weeks(id) on delete set null,
  topic_id uuid references public.mr_curriculum_topics(id) on delete set null,
  objective_id uuid references public.mr_learning_objectives(id) on delete cascade,
  unique (lesson_id, objective_id)
);

create table public.mr_bookmarks (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  book_id uuid not null references public.mr_books(id) on delete cascade,
  chapter_id uuid references public.mr_book_chapters(id) on delete cascade,
  lesson_id uuid references public.mr_book_lessons(id) on delete cascade,
  label text not null default '' check (char_length(label) <= 160),
  created_at timestamptz not null default now()
);

create table public.mr_student_book_notes (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  lesson_id uuid not null references public.mr_book_lessons(id) on delete cascade,
  block_id uuid references public.mr_book_content_blocks(id) on delete set null,
  note_text text not null check (char_length(trim(note_text)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mr_student_reading_progress (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  book_id uuid not null references public.mr_books(id) on delete cascade,
  chapter_id uuid not null references public.mr_book_chapters(id) on delete cascade,
  lesson_id uuid not null references public.mr_book_lessons(id) on delete cascade,
  last_block_index integer not null default 0 check (last_block_index >= 0),
  scroll_percent integer not null default 0 check (scroll_percent between 0 and 100),
  completed_at timestamptz,
  last_read_at timestamptz not null default now(),
  unique (learner_id, lesson_id)
);

create table public.mr_assigned_reading (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.mr_learners(id) on delete cascade,
  book_id uuid not null references public.mr_books(id) on delete cascade,
  chapter_id uuid references public.mr_book_chapters(id) on delete cascade,
  lesson_id uuid references public.mr_book_lessons(id) on delete cascade,
  assigned_by uuid not null references public.mr_profiles(id) on delete restrict,
  due_at timestamptz,
  status text not null default 'assigned' check (status in ('assigned','completed')),
  created_at timestamptz not null default now()
);

create index mr_book_chapters_book_idx on public.mr_book_chapters(book_id, position);
create index mr_book_lessons_chapter_idx on public.mr_book_lessons(chapter_id, position);
create index mr_book_blocks_lesson_idx on public.mr_book_content_blocks(lesson_id, position);
create index mr_reading_progress_learner_idx on public.mr_student_reading_progress(learner_id, last_read_at desc);
create index mr_bookmarks_learner_idx on public.mr_bookmarks(learner_id, created_at desc);
create index mr_book_notes_learner_idx on public.mr_student_book_notes(learner_id, lesson_id);

alter table public.mr_books enable row level security;
alter table public.mr_book_covers enable row level security;
alter table public.mr_book_versions enable row level security;
alter table public.mr_book_chapters enable row level security;
alter table public.mr_book_lessons enable row level security;
alter table public.mr_book_content_blocks enable row level security;
alter table public.mr_book_curriculum_mappings enable row level security;
alter table public.mr_bookmarks enable row level security;
alter table public.mr_student_book_notes enable row level security;
alter table public.mr_student_reading_progress enable row level security;
alter table public.mr_assigned_reading enable row level security;

revoke all on public.mr_books,
  public.mr_book_covers,
  public.mr_book_versions,
  public.mr_book_chapters,
  public.mr_book_lessons,
  public.mr_book_content_blocks,
  public.mr_book_curriculum_mappings,
  public.mr_bookmarks,
  public.mr_student_book_notes,
  public.mr_student_reading_progress,
  public.mr_assigned_reading
from public, anon, authenticated;

-- Seed all 16 branded MyRank textbooks (draft status; editorial review required before publishing)
do $$
declare
  v_spec record;
  v_book_id uuid;
  v_ch1 uuid;
  v_ch2 uuid;
  v_l1 uuid;
  v_l2 uuid;
  v_topic_id uuid;
  v_week1_id uuid;
  v_obj_id uuid;
begin
  select id into v_week1_id from public.mr_curriculum_weeks where week_number = 1 limit 1;

  for v_spec in
    select * from (values
      ('Mathematics', 1, 'Foundation', 'Core number sense, place value and arithmetic foundations', 'Build secure arithmetic fluency, place value understanding and mental calculation strategies.', 'Foundation', 'math-1'),
      ('Mathematics', 2, 'Core Skills', 'Fractions, decimals, percentages, ratio and measurement', 'Master core 11+ topics with step-by-step worked methods and structured practice.', 'Core Skills', 'math-2'),
      ('Mathematics', 3, 'Advanced Problem Solving', 'Multi-step word problems, algebra and geometry reasoning', 'Tackle multi-step reasoning challenges and unfamiliar problem structures with confidence.', 'Advanced', 'math-3'),
      ('Mathematics', 4, '11+ Examination Mastery', 'Timed paper strategy, accuracy checks and stretch questions', 'Consolidate speed, precision and exam-day composure across full 11+ mathematics.', '11+ Mastery', 'math-4'),
      ('English', 1, 'Foundation', 'Reading fluency, literal retrieval and sentence building', 'Develop careful reading habits, clear grammar and foundational vocabulary.', 'Foundation', 'english-1'),
      ('English', 2, 'Core Skills', 'Comprehension, inference, punctuation and spelling rules', 'Strengthen inference, vocabulary in context and accurate SPaG under clear guidance.', 'Core Skills', 'english-2'),
      ('English', 3, 'Advanced English', 'Literary analysis, nuanced vocabulary and cloze mastery', 'Analyse writer intent, figurative language and challenging comprehension passages.', 'Advanced', 'english-3'),
      ('English', 4, '11+ Examination Mastery', 'Timed comprehension, editing and high-precision vocabulary', 'Refine pacing and accuracy for grammar and independent school English papers.', '11+ Mastery', 'english-4'),
      ('Verbal Reasoning', 1, 'Foundation', 'Alphabet patterns, word building and simple codes', 'Learn how letter shifts, compound words and basic verbal rules work.', 'Foundation', 'vr-1'),
      ('Verbal Reasoning', 2, 'Core Skills', 'Synonyms, antonyms, number sequences and word connections', 'Build reliable strategies for all core verbal reasoning question families.', 'Core Skills', 'vr-2'),
      ('Verbal Reasoning', 3, 'Advanced Reasoning', 'Complex ciphers, hidden words and multi-rule logic', 'Solve multi-step verbal puzzles and spot subtle distractor traps.', 'Advanced', 'vr-3'),
      ('Verbal Reasoning', 4, '11+ Examination Mastery', 'Rapid pattern recognition and timed verbal reasoning drills', 'Achieve calm, consistent speed across mixed 11+ verbal reasoning papers.', '11+ Mastery', 'vr-4'),
      ('Non-Verbal Reasoning', 1, 'Foundation', 'Counting, shading, shape properties and simple sequences', 'Notice visual attributes systematically using clear step-by-step checks.', 'Foundation', 'nvr-1'),
      ('Non-Verbal Reasoning', 2, 'Core Skills', 'Matrices, odd-one-out, rotations and reflections', 'Apply rotation, reflection and transformation rules accurately.', 'Core Skills', 'nvr-2'),
      ('Non-Verbal Reasoning', 3, 'Advanced Reasoning', 'Layered rules, 3D nets, folding and spatial analogies', 'Track simultaneous visual changes and visualise 3D cube nets and folds.', 'Advanced', 'nvr-3'),
      ('Non-Verbal Reasoning', 4, '11+ Examination Mastery', 'High-speed spatial reasoning and examination accuracy', 'Master timed non-verbal reasoning sections with systematic elimination.', '11+ Mastery', 'nvr-4')
    ) as t(subject, book_number, title, subtitle, description, learning_level, slug)
  loop
    select id into v_topic_id
    from public.mr_curriculum_topics
    where subject = v_spec.subject
    order by position
    limit 1;

    insert into public.mr_books (subject, book_number, title, subtitle, description, learning_level, cover_path, thumbnail_path, status)
    values (
      v_spec.subject,
      v_spec.book_number,
      v_spec.title,
      v_spec.subtitle,
      v_spec.description,
      v_spec.learning_level,
      '/art/books/' || v_spec.slug || '.svg',
      '/art/books/' || v_spec.slug || '-thumb.svg',
      'draft'
    )
    returning id into v_book_id;

    insert into public.mr_book_covers (book_id, asset_url, thumbnail_url, status)
    values (v_book_id, '/art/books/' || v_spec.slug || '.svg', '/art/books/' || v_spec.slug || '-thumb.svg', 'approved');

    insert into public.mr_book_chapters (book_id, topic_id, chapter_number, title, description, learning_objectives, introduction, revision_summary, position)
    values (
      v_book_id,
      v_topic_id,
      1,
      'Core Foundations in ' || v_spec.subject,
      'Introductory chapter establishing key concepts and worked methods.',
      jsonb_build_array('Understand core terminology', 'Apply step-by-step checking'),
      'Welcome to Chapter 1 of ' || v_spec.subject || ' (' || v_spec.title || ').',
      'Review key rules and check common traps before moving on.',
      1
    )
    returning id into v_ch1;

    insert into public.mr_book_chapters (book_id, topic_id, chapter_number, title, description, learning_objectives, introduction, revision_summary, position)
    values (
      v_book_id,
      v_topic_id,
      2,
      'Guided Application & Practice',
      'Structured practice building fluency and accuracy.',
      jsonb_build_array('Solve multi-step examples', 'Avoid common distractors'),
      'Apply the strategies from Chapter 1 to exam-style problems.',
      'Summarise your accuracy targets for this unit.',
      2
    )
    returning id into v_ch2;

    if v_spec.book_number = 1 and v_week1_id is not null then
      select ob.id into v_obj_id
      from public.mr_learning_objectives ob
      join public.mr_curriculum_topics tp on tp.id = ob.topic_id
      where ob.week_id = v_week1_id and tp.subject = v_spec.subject
      order by ob.position
      limit 1;
    else
      v_obj_id := null;
    end if;

    insert into public.mr_book_lessons (chapter_id, objective_id, title, learning_objectives, introduction, summary, position, status)
    values (
      v_ch1,
      v_obj_id,
      v_spec.subject || ': Key Method & Worked Examples',
      jsonb_build_array('Identify the underlying rule', 'Follow a clear 3-step method'),
      'Read the explanation carefully and study the worked example.',
      'You can now apply this foundational method independently.',
      1,
      'draft'
    )
    returning id into v_l1;

    insert into public.mr_book_lessons (chapter_id, objective_id, title, learning_objectives, introduction, summary, position, status)
    values (
      v_ch2,
      null,
      v_spec.subject || ': Guided Check & Common Mistakes',
      jsonb_build_array('Spot common traps', 'Check answers systematically'),
      'Practise spotting distractors before choosing your answer.',
      'Great work completing Chapter 2.',
      1,
      'draft'
    )
    returning id into v_l2;

    insert into public.mr_book_content_blocks (lesson_id, block_type, content, position) values
      (v_l1, 'heading', jsonb_build_object('text', 'Understanding the Core Idea'), 1),
      (v_l1, 'paragraph', jsonb_build_object('text', v_spec.description), 2),
      (v_l1, 'worked_example', jsonb_build_object('title', 'Worked Example', 'steps', jsonb_build_array('Read the question stem carefully.', 'Identify the key rule or relationship.', 'Verify your answer against the stem.')), 3),
      (v_l1, 'tip', jsonb_build_object('text', 'Always check units, wording and constraints before locking in your answer.'), 4),
      (v_l1, 'revision_summary', jsonb_build_object('text', 'Key takeaway: break complex 11+ problems into small, verifiable steps.'), 5),
      (v_l2, 'heading', jsonb_build_object('text', 'Common Mistakes to Avoid'), 1),
      (v_l2, 'warning', jsonb_build_object('text', 'Rushing the first option without checking the remaining choices leads to avoidable slips.'), 2);

    if v_obj_id is not null and v_week1_id is not null then
      insert into public.mr_book_curriculum_mappings (book_id, chapter_id, lesson_id, week_id, topic_id, objective_id)
      values (v_book_id, v_ch1, v_l1, v_week1_id, v_topic_id, v_obj_id);
    end if;
  end loop;
end $$;

-- RPC: List books for library (lightweight; never loads lesson content blocks)
create function public.list_books_library(
  p_child_token text default null,
  p_learner_id uuid default null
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
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if auth.uid() is null then raise exception 'Sign in required'; end if;
    v_role := myrank_private.role();
    if v_role is null then raise exception 'Active account required'; end if;
    v_is_staff := v_role in ('admin', 'editor');
    if p_learner_id is not null then
      if not myrank_private.can_read(p_learner_id) and not v_is_staff then
        raise exception 'Not authorised for this learner';
      end if;
      v_learner := p_learner_id;
    end if;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', b.id,
      'subject', b.subject,
      'book_number', b.book_number,
      'title', b.title,
      'subtitle', b.subtitle,
      'description', b.description,
      'learning_level', b.learning_level,
      'cover_path', b.cover_path,
      'thumbnail_path', b.thumbnail_path,
      'status', b.status,
      'version', b.version,
      'chapter_count', (select count(*)::int from public.mr_book_chapters c where c.book_id = b.id),
      'lesson_count', (
        select count(*)::int
        from public.mr_book_lessons l
        join public.mr_book_chapters c on c.id = l.chapter_id
        where c.book_id = b.id and (v_is_staff or l.status = 'published')
      ),
      'completed_lessons', case when v_learner is null then 0 else (
        select count(*)::int
        from public.mr_student_reading_progress rp
        where rp.learner_id = v_learner and rp.book_id = b.id and rp.completed_at is not null
      ) end,
      'last_lesson_id', case when v_learner is null then null else (
        select rp.lesson_id
        from public.mr_student_reading_progress rp
        where rp.learner_id = v_learner and rp.book_id = b.id
        order by rp.last_read_at desc
        limit 1
      ) end,
      'last_read_at', case when v_learner is null then null else (
        select max(rp.last_read_at)
        from public.mr_student_reading_progress rp
        where rp.learner_id = v_learner and rp.book_id = b.id
      ) end,
      'assigned', case when v_learner is null then false else exists(
        select 1 from public.mr_assigned_reading ar
        where ar.learner_id = v_learner and ar.book_id = b.id and ar.status = 'assigned'
      ) end,
      'cover_status', coalesce((
        select cov.status from public.mr_book_covers cov
        where cov.book_id = b.id
        order by cov.created_at desc
        limit 1
      ), 'pending')
    ) order by b.subject, b.book_number)
    from public.mr_books b
    where v_is_staff or b.status = 'published'
  ), '[]'::jsonb);
end $$;

-- RPC: Get single book overview (chapters + lesson summaries, no content blocks)
create function public.get_book_overview(
  p_book_id uuid,
  p_child_token text default null,
  p_learner_id uuid default null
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
  v_book public.mr_books;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if auth.uid() is null then raise exception 'Sign in required'; end if;
    v_role := myrank_private.role();
    if v_role is null then raise exception 'Active account required'; end if;
    v_is_staff := v_role in ('admin', 'editor');
    if p_learner_id is not null and myrank_private.can_read(p_learner_id) then
      v_learner := p_learner_id;
    end if;
  end if;

  select * into v_book
  from public.mr_books
  where id = p_book_id and (v_is_staff or status = 'published');

  if not found then
    raise exception 'Book not found or not published';
  end if;

  return jsonb_build_object(
    'book', to_jsonb(v_book),
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'chapter_number', c.chapter_number,
        'title', c.title,
        'description', c.description,
        'learning_objectives', c.learning_objectives,
        'introduction', c.introduction,
        'revision_summary', c.revision_summary,
        'topic_id', c.topic_id,
        'topic_title', tp.title,
        'assessment_paper_id', c.assessment_paper_id,
        'position', c.position,
        'lessons', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', l.id,
            'title', l.title,
            'objective_id', l.objective_id,
            'learning_objectives', l.learning_objectives,
            'introduction', l.introduction,
            'summary', l.summary,
            'position', l.position,
            'status', l.status,
            'completed_at', case when v_learner is null then null else (
              select rp.completed_at from public.mr_student_reading_progress rp
              where rp.learner_id = v_learner and rp.lesson_id = l.id
            ) end,
            'last_block_index', case when v_learner is null then 0 else coalesce((
              select rp.last_block_index from public.mr_student_reading_progress rp
              where rp.learner_id = v_learner and rp.lesson_id = l.id
            ), 0) end
          ) order by l.position, l.title)
          from public.mr_book_lessons l
          where l.chapter_id = c.id and (v_is_staff or l.status = 'published')
        ), '[]'::jsonb)
      ) order by c.position, c.chapter_number)
      from public.mr_book_chapters c
      left join public.mr_curriculum_topics tp on tp.id = c.topic_id
      where c.book_id = v_book.id
    ), '[]'::jsonb),
    'bookmarks', case when v_learner is null then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(bm) order by bm.created_at desc)
      from public.mr_bookmarks bm
      where bm.learner_id = v_learner and bm.book_id = v_book.id
    ), '[]'::jsonb) end
  );
end $$;

-- RPC: Lazy-load single lesson with ordered content blocks, bookmarks & private student notes
create function public.get_book_lesson(
  p_lesson_id uuid,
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
  v_lesson public.mr_book_lessons;
  v_chapter public.mr_book_chapters;
  v_book public.mr_books;
begin
  if p_child_token is not null then
    v_learner := myrank_private.child_learner(p_child_token);
  else
    if auth.uid() is null then raise exception 'Sign in required'; end if;
    v_role := myrank_private.role();
    if v_role is null then raise exception 'Active account required'; end if;
    v_is_staff := v_role in ('admin', 'editor');
  end if;

  select * into v_lesson
  from public.mr_book_lessons
  where id = p_lesson_id and (v_is_staff or status = 'published');
  if not found then raise exception 'Lesson not found or not published'; end if;

  select * into strict v_chapter from public.mr_book_chapters where id = v_lesson.chapter_id;
  select * into strict v_book from public.mr_books where id = v_chapter.book_id and (v_is_staff or status = 'published');

  return jsonb_build_object(
    'book', jsonb_build_object('id', v_book.id, 'title', v_book.title, 'subject', v_book.subject, 'book_number', v_book.book_number),
    'chapter', jsonb_build_object('id', v_chapter.id, 'chapter_number', v_chapter.chapter_number, 'title', v_chapter.title),
    'lesson', to_jsonb(v_lesson),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'block_type', b.block_type,
        'content', b.content,
        'question_version_id', b.question_version_id,
        'question', case when qv.id is null then null else jsonb_build_object(
          'id', qv.id,
          'stem', qv.stem,
          'options', qv.options
        ) end,
        'position', b.position
      ) order by b.position)
      from public.mr_book_content_blocks b
      left join public.mr_question_versions qv on qv.id = b.question_version_id and qv.status = 'published'
      where b.lesson_id = v_lesson.id
    ), '[]'::jsonb),
    'progress', case when v_learner is null then null else (
      select to_jsonb(rp) from public.mr_student_reading_progress rp
      where rp.learner_id = v_learner and rp.lesson_id = v_lesson.id
    ) end,
    'bookmarks', case when v_learner is null then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(bm) order by bm.created_at desc)
      from public.mr_bookmarks bm
      where bm.learner_id = v_learner and bm.lesson_id = v_lesson.id
    ), '[]'::jsonb) end,
    'notes', case when v_learner is null then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(n) order by n.created_at desc)
      from public.mr_student_book_notes n
      where n.learner_id = v_learner and n.lesson_id = v_lesson.id
    ), '[]'::jsonb) end
  );
end $$;

create function public.save_reading_progress(
  p_lesson_id uuid,
  p_last_block_index integer default 0,
  p_scroll_percent integer default 0,
  p_completed boolean default false,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_chapter_id uuid;
  v_book_id uuid;
  v_row public.mr_student_reading_progress;
begin
  select c.id, c.book_id into strict v_chapter_id, v_book_id
  from public.mr_book_lessons l
  join public.mr_book_chapters c on c.id = l.chapter_id
  join public.mr_books b on b.id = c.book_id
  where l.id = p_lesson_id and l.status = 'published' and b.status = 'published';

  insert into public.mr_student_reading_progress (learner_id, book_id, chapter_id, lesson_id, last_block_index, scroll_percent, completed_at, last_read_at)
  values (
    v_learner,
    v_book_id,
    v_chapter_id,
    p_lesson_id,
    greatest(0, coalesce(p_last_block_index, 0)),
    least(100, greatest(0, coalesce(p_scroll_percent, 0))),
    case when p_completed then now() else null end,
    now()
  )
  on conflict (learner_id, lesson_id) do update
  set last_block_index = greatest(0, coalesce(p_last_block_index, 0)),
      scroll_percent = least(100, greatest(0, coalesce(p_scroll_percent, 0))),
      completed_at = coalesce(public.mr_student_reading_progress.completed_at, case when p_completed then now() else null end),
      last_read_at = now()
  returning * into v_row;

  if p_completed then
    update public.mr_assigned_reading
    set status = 'completed'
    where learner_id = v_learner and book_id = v_book_id and (lesson_id = p_lesson_id or lesson_id is null);
  end if;

  return to_jsonb(v_row);
end $$;

create function public.toggle_book_bookmark(
  p_book_id uuid,
  p_chapter_id uuid default null,
  p_lesson_id uuid default null,
  p_label text default '',
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_existing uuid;
  v_row public.mr_bookmarks;
begin
  select id into v_existing
  from public.mr_bookmarks
  where learner_id = v_learner
    and book_id = p_book_id
    and coalesce(lesson_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(p_lesson_id, '00000000-0000-0000-0000-000000000000'::uuid)
  limit 1;

  if v_existing is not null then
    delete from public.mr_bookmarks where id = v_existing;
    return jsonb_build_object('bookmarked', false, 'id', v_existing);
  end if;

  insert into public.mr_bookmarks (learner_id, book_id, chapter_id, lesson_id, label)
  values (v_learner, p_book_id, p_chapter_id, p_lesson_id, left(trim(coalesce(p_label, '')), 160))
  returning * into v_row;

  return jsonb_build_object('bookmarked', true, 'bookmark', to_jsonb(v_row));
end $$;

create function public.save_student_book_note(
  p_lesson_id uuid,
  p_note_text text,
  p_block_id uuid default null,
  p_note_id uuid default null,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
  v_row public.mr_student_book_notes;
begin
  if p_note_id is not null then
    update public.mr_student_book_notes
    set note_text = trim(p_note_text), updated_at = now()
    where id = p_note_id and learner_id = v_learner
    returning * into strict v_row;
  else
    insert into public.mr_student_book_notes (learner_id, lesson_id, block_id, note_text)
    values (v_learner, p_lesson_id, p_block_id, trim(p_note_text))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.delete_student_book_note(
  p_note_id uuid,
  p_child_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner uuid := myrank_private.child_learner(p_child_token);
begin
  delete from public.mr_student_book_notes where id = p_note_id and learner_id = v_learner;
  return jsonb_build_object('deleted', true, 'id', p_note_id);
end $$;

-- Admin / Editorial RPCs
create function public.admin_save_book(
  p_id uuid default null,
  p_subject text default 'Mathematics',
  p_book_number integer default 1,
  p_title text default '',
  p_subtitle text default '',
  p_description text default '',
  p_learning_level text default 'Foundation'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_books;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_id is not null then
    update public.mr_books
    set title = trim(p_title),
        subtitle = coalesce(p_subtitle, ''),
        description = coalesce(p_description, ''),
        learning_level = p_learning_level,
        updated_at = now()
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_books (subject, book_number, title, subtitle, description, learning_level, created_by)
    values (p_subject, p_book_number, trim(p_title), coalesce(p_subtitle, ''), coalesce(p_description, ''), p_learning_level, v_actor)
    returning * into v_row;
  end if;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'book_saved', v_row.id, jsonb_build_object('subject', v_row.subject, 'book_number', v_row.book_number));

  return to_jsonb(v_row);
end $$;

create function public.admin_transition_book_status(
  p_book_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_book public.mr_books;
  v_new_version integer;
  v_snapshot jsonb;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select * into strict v_book from public.mr_books where id = p_book_id for update;

  if not (
    (v_book.status = 'draft' and p_status in ('review','archived')) or
    (v_book.status = 'review' and p_status in ('draft','approved','archived')) or
    (v_book.status = 'approved' and p_status in ('published','review','archived')) or
    (v_book.status = 'published' and p_status in ('archived','review')) or
    (v_book.status = 'archived' and p_status = 'draft')
  ) then
    raise exception 'Invalid book status transition from % to %', v_book.status, p_status;
  end if;

  if p_status = 'published' then
    v_new_version := v_book.version + case when exists(select 1 from public.mr_book_versions where book_id = v_book.id) then 1 else 0 end;
    update public.mr_book_lessons l
    set status = 'published'
    from public.mr_book_chapters c
    where c.id = l.chapter_id and c.book_id = v_book.id and l.status in ('draft','review','approved');

    select jsonb_build_object('title', v_book.title, 'chapters', (
      select count(*)::int from public.mr_book_chapters where book_id = v_book.id
    )) into v_snapshot;

    insert into public.mr_book_versions (book_id, version, snapshot, published_by)
    values (v_book.id, v_new_version, v_snapshot, v_actor)
    on conflict (book_id, version) do nothing;
  else
    v_new_version := v_book.version;
  end if;

  update public.mr_books
  set status = p_status, version = v_new_version, updated_at = now()
  where id = v_book.id
  returning * into v_book;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'book_status_changed', v_book.id, jsonb_build_object('status', p_status, 'version', v_new_version));

  return to_jsonb(v_book);
end $$;

create function public.admin_review_book_cover(
  p_book_id uuid,
  p_status text,
  p_asset_url text default null,
  p_thumbnail_url text default null,
  p_review_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_book public.mr_books;
  v_cover public.mr_book_covers;
begin
  perform myrank_private.require_role(array['admin','editor']);
  if p_status not in ('approved','rejected','pending') then
    raise exception 'Invalid cover status';
  end if;

  select * into strict v_book from public.mr_books where id = p_book_id;

  insert into public.mr_book_covers (book_id, asset_url, thumbnail_url, status, reviewed_by, review_note)
  values (
    p_book_id,
    coalesce(nullif(trim(p_asset_url), ''), v_book.cover_path),
    coalesce(nullif(trim(p_thumbnail_url), ''), coalesce(nullif(trim(p_asset_url), ''), v_book.thumbnail_path)),
    p_status,
    v_actor,
    coalesce(p_review_note, '')
  )
  returning * into v_cover;

  if nullif(trim(p_asset_url), '') is not null then
    update public.mr_books
    set cover_path = trim(p_asset_url),
        thumbnail_path = coalesce(nullif(trim(p_thumbnail_url), ''), trim(p_asset_url)),
        updated_at = now()
    where id = p_book_id;
  end if;

  insert into myrank_private.audit_events (actor_id, action, target_id, detail)
  values (v_actor, 'book_cover_reviewed', p_book_id, jsonb_build_object('status', p_status));

  return to_jsonb(v_cover);
end $$;

create function public.admin_save_book_chapter(
  p_id uuid default null,
  p_book_id uuid default null,
  p_topic_id uuid default null,
  p_chapter_number integer default 1,
  p_title text default '',
  p_description text default '',
  p_introduction text default '',
  p_revision_summary text default '',
  p_position integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_book_chapters;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_id is not null then
    update public.mr_book_chapters
    set topic_id = p_topic_id,
        chapter_number = p_chapter_number,
        title = trim(p_title),
        description = coalesce(p_description, ''),
        introduction = coalesce(p_introduction, ''),
        revision_summary = coalesce(p_revision_summary, ''),
        position = coalesce(p_position, 0)
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_book_chapters (book_id, topic_id, chapter_number, title, description, introduction, revision_summary, position)
    values (p_book_id, p_topic_id, p_chapter_number, trim(p_title), coalesce(p_description, ''), coalesce(p_introduction, ''), coalesce(p_revision_summary, ''), coalesce(p_position, 0))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.admin_save_book_lesson(
  p_id uuid default null,
  p_chapter_id uuid default null,
  p_objective_id uuid default null,
  p_title text default '',
  p_introduction text default '',
  p_summary text default '',
  p_position integer default 0,
  p_status text default 'draft'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_book_lessons;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_id is not null then
    update public.mr_book_lessons
    set objective_id = p_objective_id,
        title = trim(p_title),
        introduction = coalesce(p_introduction, ''),
        summary = coalesce(p_summary, ''),
        position = coalesce(p_position, 0),
        status = coalesce(p_status, status)
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_book_lessons (chapter_id, objective_id, title, introduction, summary, position, status)
    values (p_chapter_id, p_objective_id, trim(p_title), coalesce(p_introduction, ''), coalesce(p_summary, ''), coalesce(p_position, 0), coalesce(p_status, 'draft'))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.admin_save_content_block(
  p_id uuid default null,
  p_lesson_id uuid default null,
  p_block_type text default 'paragraph',
  p_content jsonb default '{}'::jsonb,
  p_question_version_id uuid default null,
  p_position integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_book_content_blocks;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_id is not null then
    update public.mr_book_content_blocks
    set block_type = p_block_type,
        content = coalesce(p_content, '{}'::jsonb),
        question_version_id = p_question_version_id,
        position = coalesce(p_position, 0)
    where id = p_id
    returning * into strict v_row;
  else
    insert into public.mr_book_content_blocks (lesson_id, block_type, content, question_version_id, position)
    values (p_lesson_id, p_block_type, coalesce(p_content, '{}'::jsonb), p_question_version_id, coalesce(p_position, 0))
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end $$;

create function public.admin_map_lesson_curriculum(
  p_lesson_id uuid,
  p_week_id uuid default null,
  p_topic_id uuid default null,
  p_objective_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chapter_id uuid;
  v_book_id uuid;
  v_row public.mr_book_curriculum_mappings;
begin
  perform myrank_private.require_role(array['admin','editor']);
  select c.id, c.book_id into strict v_chapter_id, v_book_id
  from public.mr_book_lessons l
  join public.mr_book_chapters c on c.id = l.chapter_id
  where l.id = p_lesson_id;

  update public.mr_book_lessons set objective_id = p_objective_id where id = p_lesson_id;

  insert into public.mr_book_curriculum_mappings (book_id, chapter_id, lesson_id, week_id, topic_id, objective_id)
  values (v_book_id, v_chapter_id, p_lesson_id, p_week_id, p_topic_id, p_objective_id)
  on conflict (lesson_id, objective_id) do update
  set week_id = excluded.week_id, topic_id = excluded.topic_id
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

-- Parent & Tutor Reading Progress (never exposes mr_student_book_notes)
create function public.get_learner_book_progress(p_learner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not myrank_private.can_read(p_learner_id) then
    raise exception 'Not authorised to view reading progress for this learner';
  end if;

  return jsonb_build_object(
    'books', public.list_books_library(null, p_learner_id),
    'assigned_reading', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ar.id,
        'book_id', ar.book_id,
        'book_title', b.title,
        'subject', b.subject,
        'chapter_id', ar.chapter_id,
        'lesson_id', ar.lesson_id,
        'due_at', ar.due_at,
        'status', ar.status
      ) order by ar.due_at nulls last, ar.created_at desc)
      from public.mr_assigned_reading ar
      join public.mr_books b on b.id = ar.book_id
      where ar.learner_id = p_learner_id
    ), '[]'::jsonb),
    'completed_lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'lesson_id', rp.lesson_id,
        'lesson_title', l.title,
        'chapter_title', c.title,
        'book_title', b.title,
        'subject', b.subject,
        'completed_at', rp.completed_at
      ) order by rp.completed_at desc)
      from public.mr_student_reading_progress rp
      join public.mr_book_lessons l on l.id = rp.lesson_id
      join public.mr_book_chapters c on c.id = rp.chapter_id
      join public.mr_books b on b.id = rp.book_id
      where rp.learner_id = p_learner_id and rp.completed_at is not null
    ), '[]'::jsonb)
  );
end $$;

create function public.assign_book_reading(
  p_learner_id uuid,
  p_book_id uuid,
  p_chapter_id uuid default null,
  p_lesson_id uuid default null,
  p_due_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row public.mr_assigned_reading;
begin
  if not myrank_private.can_assign(p_learner_id) then
    raise exception 'Not authorised to assign reading for this learner';
  end if;

  insert into public.mr_assigned_reading (learner_id, book_id, chapter_id, lesson_id, assigned_by, due_at)
  values (p_learner_id, p_book_id, p_chapter_id, p_lesson_id, v_actor, p_due_at)
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

revoke all on function
  public.list_books_library(text, uuid),
  public.get_book_overview(uuid, text, uuid),
  public.get_book_lesson(uuid, text),
  public.save_reading_progress(uuid, integer, integer, boolean, text),
  public.toggle_book_bookmark(uuid, uuid, uuid, text, text),
  public.save_student_book_note(uuid, text, uuid, uuid, text),
  public.delete_student_book_note(uuid, text),
  public.admin_save_book(uuid, text, integer, text, text, text, text),
  public.admin_transition_book_status(uuid, text),
  public.admin_review_book_cover(uuid, text, text, text, text),
  public.admin_save_book_chapter(uuid, uuid, uuid, integer, text, text, text, text, integer),
  public.admin_save_book_lesson(uuid, uuid, uuid, text, text, text, integer, text),
  public.admin_save_content_block(uuid, uuid, text, jsonb, uuid, integer),
  public.admin_map_lesson_curriculum(uuid, uuid, uuid, uuid),
  public.get_learner_book_progress(uuid),
  public.assign_book_reading(uuid, uuid, uuid, uuid, timestamptz)
from public, anon, authenticated;

grant execute on function
  public.list_books_library(text, uuid),
  public.get_book_overview(uuid, text, uuid),
  public.get_book_lesson(uuid, text),
  public.save_reading_progress(uuid, integer, integer, boolean, text),
  public.toggle_book_bookmark(uuid, uuid, uuid, text, text),
  public.save_student_book_note(uuid, text, uuid, uuid, text),
  public.delete_student_book_note(uuid, text)
to anon, authenticated;

grant execute on function
  public.admin_save_book(uuid, text, integer, text, text, text, text),
  public.admin_transition_book_status(uuid, text),
  public.admin_review_book_cover(uuid, text, text, text, text),
  public.admin_save_book_chapter(uuid, uuid, uuid, integer, text, text, text, text, integer),
  public.admin_save_book_lesson(uuid, uuid, uuid, text, text, text, integer, text),
  public.admin_save_content_block(uuid, uuid, text, jsonb, uuid, integer),
  public.admin_map_lesson_curriculum(uuid, uuid, uuid, uuid),
  public.get_learner_book_progress(uuid),
  public.assign_book_reading(uuid, uuid, uuid, uuid, timestamptz)
to authenticated;
