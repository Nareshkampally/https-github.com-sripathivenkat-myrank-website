-- Phase 9: Complete 36-Week 4-Subject Curriculum, 16-Book Lesson Structure & Content Quality Checks

-- 1. Content Quality Checklist table for editorial governance
create table public.mr_content_quality_checks (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('book','lesson','question','week')),
  target_id uuid not null,
  passed boolean not null default false,
  score integer not null default 0 check (score between 0 and 100),
  issues jsonb not null default '[]'::jsonb,
  checked_by uuid references public.mr_profiles(id) on delete set null,
  checked_at timestamptz not null default now(),
  unique (target_kind, target_id)
);

alter table public.mr_content_quality_checks enable row level security;
revoke all on public.mr_content_quality_checks from public, anon, authenticated;

-- 2. Populate all 36 weeks with distinct UK 11+ themes, 144 objectives (4 subjects x 36 weeks),
--    week activities, and rich 16-book chapter/lesson mappings (books remain draft until reviewed)
do $$
declare
  w integer;
  v_week_id uuid;
  v_t_math uuid;
  v_t_eng uuid;
  v_t_vr uuid;
  v_t_nvr uuid;
  v_obj_math uuid;
  v_obj_eng uuid;
  v_obj_vr uuid;
  v_obj_nvr uuid;
  v_prev_math uuid := null;
  v_prev_eng uuid := null;
  v_prev_vr uuid := null;
  v_prev_nvr uuid := null;
  v_book_num integer;
  v_math_themes text[] := array[
    'Place Value & Rounding','Mental Addition & Subtraction','Written Multiplication & Division','Factors, Multiples & Primes',
    'Equivalent Fractions & Simplifying','Adding & Subtracting Fractions','Decimals & Place Value','Percentages of Amounts',
    'Fractions, Decimals & Percentages','Ratio & Direct Proportion','Perimeter & Area of Rectangles','Angles & Triangle Properties',
    'Time, Timetables & Calendars','Money & Multi-Step Shopping','Coordinates & Translations','Data Tables & Bar Charts',
    'Linear Sequences & Rules','Simple Algebraic Equations','Compound Area & Volume','Speed, Distance & Time',
    'Pie Charts & Averages (Mean)','Probability & Combinations','Reverse Percentages & Discounts','Scale Drawings & Bearings',
    'Timed Arithmetic Fluency','Multi-Step Word Problems I','Multi-Step Word Problems II','Geometry & Angle Puzzles',
    'Data Interpretation Under Time','Algebra & Number Puzzles','Mixed Paper Technique I','Mixed Paper Technique II',
    'High-Yield Arithmetic Revision','High-Yield Problem Solving','Calm Exam Pacing & Checking','Final 11+ Maths Readiness'
  ];
  v_eng_themes text[] := array[
    'Literal Retrieval & Evidence','Vocabulary in Context','Word Classes & Parts of Speech','Punctuation: Commas & Apostrophes',
    'Inference & Character Feelings','Synonyms & Precision Vocabulary','Antonyms & Nuance','Complex Sentences & Clauses',
    'Spelling Patterns & Homophones','Speech Marks & Dialogue','Cloze Passages: Meaning Fit','Figurative Language & Similes',
    'Metaphors & Personification','Writer Purpose & Tone','Fact vs Opinion & Summary','Grammar: Tense & Agreement',
    'Paragraph Structure & Cohesion','Poetry Comprehension','Non-Fiction Comprehension','Classic Fiction Comprehension',
    'Sentence Ordering & Flow','Proofreading & Error Spotting','Prefixes, Suffixes & Roots','Persuasive Language Techniques',
    'Timed Fiction Comprehension','Timed Non-Fiction Comprehension','Timed Cloze & Vocabulary','SPaG Precision Drills',
    'Inference Under Time Pressure','Comparing Two Texts','Mixed English Paper I','Mixed English Paper II',
    'High-Yield Comprehension Revision','High-Yield Vocabulary & SPaG','Calm Reading & Checking','Final 11+ English Readiness'
  ];
  v_vr_themes text[] := array[
    'Alphabetical Letter Shifts','Word Connections & Pairs','Missing Letters & Hidden Words','Compound Word Building',
    'Number Sequences: Add & Subtract','Letter Sequences & Patterns','Simple Substitution Ciphers','Synonyms in Verbal Reasoning',
    'Antonyms in Verbal Reasoning','Odd One Out (Words)','Word Analogies','Anagrams & Rearranging Letters',
    'Number Relationships in Brackets','Code Words & Matching','Logical Deduction & Ordering','Multiple-Meaning Words (Homonyms)',
    'Two-Step Number Sequences','Paired Letter Codes','Word Ladders & Transformations','Balanced Equations & Missing Numbers',
    'Complex Logic Puzzles','Statements & True/False Rules','Mixed Codes & Ciphers','Speedy Word-Link Strategies',
    'Timed Letter & Code Drills','Timed Number Sequence Drills','Timed Vocabulary & Logic','Elimination & Distractor Traps',
    'Multi-Rule Sequences','Verbal Reasoning Mixed Set I','Verbal Reasoning Mixed Set II','Verbal Reasoning Mixed Set III',
    'High-Yield Code & Sequence Revision','High-Yield Word & Logic Revision','Pacing & Calm Checking','Final 11+ VR Readiness'
  ];
  v_nvr_themes text[] := array[
    'Counting Elements & Sides','Shading & Fill Patterns','Simple Shape Sequences','Odd One Out (Visual)',
    '90° & 180° Rotations','45° & Multi-Step Rotations','Horizontal & Vertical Reflections','Diagonal Reflections',
    '2x2 Visual Matrices','3x3 Visual Matrices','Shape Analogies (A is to B)','Size & Position Shifts',
    'Layering & Overlapping Shapes','Line Style & Border Rules','Combined Rotation & Shading','Visual Classification Groups',
    '3D Cube Nets & Folding','Paper Folding & Hole Punches','3D Block Counting & Views','Hidden Shapes & Embedded Figures',
    'Multi-Rule 3x3 Matrices','Complex Shape Analogies','Spatial Symmetry & Mirrors','Transformations in Grids',
    'Timed Sequences & Odd-One-Out','Timed Matrices & Analogies','Timed Rotations & Reflections','Timed 3D Nets & Folding',
    'Systematic Elimination Checks','Mixed NVR Section I','Mixed NVR Section II','Mixed NVR Section III',
    'High-Yield Spatial Revision','High-Yield Matrix & Sequence Revision','Visual Checking Habits','Final 11+ NVR Readiness'
  ];
  v_book record;
  v_ch_num integer;
  v_ch_id uuid;
  v_lesson_id uuid;
  v_week_target integer;
  v_obj_target uuid;
begin
  -- Map topics by subject
  select id into v_t_math from public.mr_curriculum_topics where subject = 'Mathematics' order by position limit 1;
  select id into v_t_eng from public.mr_curriculum_topics where subject = 'English' order by position limit 1;
  select id into v_t_vr from public.mr_curriculum_topics where subject = 'Verbal Reasoning' order by position limit 1;
  select id into v_t_nvr from public.mr_curriculum_topics where subject = 'Non-Verbal Reasoning' order by position limit 1;

  for w in 1..36 loop
    select id into v_week_id from public.mr_curriculum_weeks where week_number = w limit 1;

    update public.mr_curriculum_weeks
    set title = v_math_themes[w] || ' · ' || v_eng_themes[w],
        summary = format('Week %s covers %s (Maths), %s (English), %s (VR) and %s (NVR).',
          w, v_math_themes[w], v_eng_themes[w], v_vr_themes[w], v_nvr_themes[w])
    where id = v_week_id;

    if w > 1 then
      insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
      values (
        v_week_id, v_t_math, v_math_themes[w],
        format('Week %s Maths: Master %s', w, v_math_themes[w]),
        v_math_themes[w],
        case when v_prev_math is not null then jsonb_build_array(v_prev_math) else '[]'::jsonb end,
        1
      )
      returning id into v_obj_math;

      insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
      values (
        v_week_id, v_t_eng, v_eng_themes[w],
        format('Week %s English: Master %s', w, v_eng_themes[w]),
        v_eng_themes[w],
        case when v_prev_eng is not null then jsonb_build_array(v_prev_eng) else '[]'::jsonb end,
        2
      )
      returning id into v_obj_eng;

      insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
      values (
        v_week_id, v_t_vr, v_vr_themes[w],
        format('Week %s Verbal Reasoning: Master %s', w, v_vr_themes[w]),
        v_vr_themes[w],
        case when v_prev_vr is not null then jsonb_build_array(v_prev_vr) else '[]'::jsonb end,
        3
      )
      returning id into v_obj_vr;

      insert into public.mr_learning_objectives (week_id, topic_id, subtopic, title, skill, prerequisites, position)
      values (
        v_week_id, v_t_nvr, v_nvr_themes[w],
        format('Week %s Non-Verbal Reasoning: Master %s', w, v_nvr_themes[w]),
        v_nvr_themes[w],
        case when v_prev_nvr is not null then jsonb_build_array(v_prev_nvr) else '[]'::jsonb end,
        4
      )
      returning id into v_obj_nvr;

      -- Attach structured learning activities for each week's objectives
      insert into public.mr_week_activities (objective_id, step_kind, title, position, status) values
        (v_obj_math, 'lesson', v_math_themes[w] || ' — Textbook Lesson', 1, 'published'),
        (v_obj_math, 'guided_practice', v_math_themes[w] || ' — Guided Practice', 2, 'published'),
        (v_obj_math, 'homework', v_math_themes[w] || ' — Homework', 3, 'published'),
        (v_obj_eng, 'lesson', v_eng_themes[w] || ' — Textbook Lesson', 1, 'published'),
        (v_obj_eng, 'knowledge_check', v_eng_themes[w] || ' — Knowledge Check', 2, 'published'),
        (v_obj_vr, 'lesson', v_vr_themes[w] || ' — Textbook Lesson', 1, 'published'),
        (v_obj_nvr, 'lesson', v_nvr_themes[w] || ' — Textbook Lesson', 1, 'published');
    else
      select ob.id into v_obj_math from public.mr_learning_objectives ob join public.mr_curriculum_topics tp on tp.id = ob.topic_id where ob.week_id = v_week_id and tp.subject = 'Mathematics' limit 1;
      select ob.id into v_obj_eng from public.mr_learning_objectives ob join public.mr_curriculum_topics tp on tp.id = ob.topic_id where ob.week_id = v_week_id and tp.subject = 'English' limit 1;
      select ob.id into v_obj_vr from public.mr_learning_objectives ob join public.mr_curriculum_topics tp on tp.id = ob.topic_id where ob.week_id = v_week_id and tp.subject = 'Verbal Reasoning' limit 1;
      select ob.id into v_obj_nvr from public.mr_learning_objectives ob join public.mr_curriculum_topics tp on tp.id = ob.topic_id where ob.week_id = v_week_id and tp.subject = 'Non-Verbal Reasoning' limit 1;
    end if;

    v_prev_math := v_obj_math;
    v_prev_eng := v_obj_eng;
    v_prev_vr := v_obj_vr;
    v_prev_nvr := v_obj_nvr;
  end loop;

  -- Expand all 16 textbooks to 4 structured chapters each (Chapters 3 & 4 added) with mapped draft lessons
  for v_book in select * from public.mr_books order by subject, book_number loop
    v_week_target := case v_book.book_number when 1 then 2 when 2 then 6 when 3 then 18 else 26 end;

    select ob.id into v_obj_target
    from public.mr_learning_objectives ob
    join public.mr_curriculum_weeks wk on wk.id = ob.week_id
    join public.mr_curriculum_topics tp on tp.id = ob.topic_id
    where wk.week_number = v_week_target and tp.subject = v_book.subject
    limit 1;

    for v_ch_num in 3..4 loop
      insert into public.mr_book_chapters (
        book_id, chapter_number, title, description, learning_objectives, introduction, revision_summary, position
      )
      values (
        v_book.id,
        v_ch_num,
        case when v_ch_num = 3 then 'Exam Technique & Common Traps' else 'Chapter Review & Mastery Check' end,
        format('Structured %s content for %s (Book %s, Chapter %s).', v_book.learning_level, v_book.subject, v_book.book_number, v_ch_num),
        jsonb_build_array('Apply systematic checking', 'Build speed with accuracy'),
        format('Welcome to Chapter %s of %s (%s).', v_ch_num, v_book.subject, v_book.title),
        'Review worked examples, check common mistakes, and attempt the chapter knowledge check.',
        v_ch_num
      )
      returning id into v_ch_id;

      insert into public.mr_book_lessons (
        chapter_id, objective_id, title, learning_objectives, introduction, summary, position, status
      )
      values (
        v_ch_id,
        v_obj_target,
        format('%s Book %s · Chapter %s Lesson', v_book.subject, v_book.book_number, v_ch_num),
        jsonb_build_array('Understand key method', 'Complete practice check'),
        'Study the worked example carefully before trying the practice check.',
        'Well done on completing this lesson.',
        1,
        'draft'
      )
      returning id into v_lesson_id;

      insert into public.mr_book_content_blocks (lesson_id, block_type, content, position) values
        (v_lesson_id, 'heading', jsonb_build_object('text', format('%s: %s Strategies', v_book.subject, v_book.learning_level)), 1),
        (v_lesson_id, 'paragraph', jsonb_build_object('text', v_book.description), 2),
        (v_lesson_id, 'worked_example', jsonb_build_object('title', 'Step-by-Step Worked Example', 'steps', jsonb_build_array('Identify what the question is asking.', 'Apply the core method cleanly.', 'Check units and sense-check your final answer.')), 3),
        (v_lesson_id, 'warning', jsonb_build_object('text', 'Common mistake: rushing the final step without re-reading the question stem.'), 4),
        (v_lesson_id, 'revision_summary', jsonb_build_object('text', 'Summarise the rule in your own words before moving to independent practice.'), 5);

      if v_obj_target is not null then
        insert into public.mr_book_curriculum_mappings (book_id, chapter_id, lesson_id, week_id, objective_id)
        select v_book.id, v_ch_id, v_lesson_id, ob.week_id, ob.id
        from public.mr_learning_objectives ob where ob.id = v_obj_target
        on conflict (lesson_id, objective_id) do nothing;
      end if;
    end loop;
  end loop;
end $$;

-- 3. Editorial Content Completion Dashboard & Automated Quality Check RPCs
create function public.admin_get_content_completion_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'curriculum', jsonb_build_object(
      'total_weeks', (select count(*)::int from public.mr_curriculum_weeks),
      'weeks_with_all_4_subjects', (
        select count(*)::int from (
          select ob.week_id
          from public.mr_learning_objectives ob
          join public.mr_curriculum_topics tp on tp.id = ob.topic_id
          group by ob.week_id
          having count(distinct tp.subject) = 4
        ) t
      ),
      'total_objectives', (select count(*)::int from public.mr_learning_objectives),
      'objectives_with_lessons', (
        select count(distinct objective_id)::int from public.mr_book_lessons where objective_id is not null
      )
    ),
    'books', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'subject', b.subject,
        'book_number', b.book_number,
        'title', b.title,
        'status', b.status,
        'chapters', (select count(*)::int from public.mr_book_chapters c where c.book_id = b.id),
        'lessons', (select count(*)::int from public.mr_book_lessons l join public.mr_book_chapters c on c.id = l.chapter_id where c.book_id = b.id),
        'blocks', (select count(*)::int from public.mr_book_content_blocks blk join public.mr_book_lessons l on l.id = blk.lesson_id join public.mr_book_chapters c on c.id = l.chapter_id where c.book_id = b.id),
        'mapped_objectives', (select count(distinct m.objective_id)::int from public.mr_book_curriculum_mappings m where m.book_id = b.id),
        'quality_check', (select to_jsonb(qc) from public.mr_content_quality_checks qc where qc.target_kind = 'book' and qc.target_id = b.id)
      ) order by b.subject, b.book_number)
      from public.mr_books b
    ), '[]'::jsonb)
  );
end $$;

create function public.admin_run_content_quality_check(
  p_target_kind text,
  p_target_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_issues jsonb := '[]'::jsonb;
  v_score integer := 100;
  v_chapters integer;
  v_lessons integer;
  v_blocks integer;
  v_mapped integer;
  v_row public.mr_content_quality_checks;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_target_kind = 'book' then
    select count(*)::int into v_chapters from public.mr_book_chapters where book_id = p_target_id;
    select count(*)::int into v_lessons from public.mr_book_lessons l join public.mr_book_chapters c on c.id = l.chapter_id where c.book_id = p_target_id;
    select count(*)::int into v_blocks from public.mr_book_content_blocks blk join public.mr_book_lessons l on l.id = blk.lesson_id join public.mr_book_chapters c on c.id = l.chapter_id where c.book_id = p_target_id;
    select count(distinct objective_id)::int into v_mapped from public.mr_book_curriculum_mappings where book_id = p_target_id;

    if v_chapters < 4 then v_issues := v_issues || '"Fewer than 4 chapters"'::jsonb; v_score := v_score - 25; end if;
    if v_lessons < 4 then v_issues := v_issues || '"Fewer than 4 lessons"'::jsonb; v_score := v_score - 25; end if;
    if v_blocks < 10 then v_issues := v_issues || '"Insufficient instructional blocks"'::jsonb; v_score := v_score - 20; end if;
    if v_mapped < 1 then v_issues := v_issues || '"Not mapped to curriculum objectives"'::jsonb; v_score := v_score - 20; end if;
  else
    raise exception 'Unsupported quality check target kind';
  end if;

  insert into public.mr_content_quality_checks (target_kind, target_id, passed, score, issues, checked_by, checked_at)
  values (p_target_kind, p_target_id, jsonb_array_length(v_issues) = 0, greatest(0, v_score), v_issues, v_actor, now())
  on conflict (target_kind, target_id) do update
  set passed = excluded.passed,
      score = excluded.score,
      issues = excluded.issues,
      checked_by = v_actor,
      checked_at = now()
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

revoke all on function
  public.admin_get_content_completion_dashboard(),
  public.admin_run_content_quality_check(text, uuid)
from public, anon, authenticated;

grant execute on function
  public.admin_get_content_completion_dashboard(),
  public.admin_run_content_quality_check(text, uuid)
to authenticated;
