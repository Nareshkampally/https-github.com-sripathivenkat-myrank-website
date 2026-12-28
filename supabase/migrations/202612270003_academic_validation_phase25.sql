-- Phase 25: Academic Content Validation, Question Bank Expansion & Educator Review Management
-- Adds 20 original VR/NVR draft questions across diverse engine types (sequence, matching, ordering,
-- matrix, diagram_question, multi_select, short_text, text_mcq) and Foundation/Developing/Stretch tiers.
-- Adds educator review assignment tracking, consolidated review dashboard, question-bank balance RPC,
-- and non-destructive duplicate stem investigation RPC.
-- Zero published questions, textbooks, or historical attempts are modified or deleted.

-- 1. 20 Original Draft Reasoning Questions (10 VR + 10 NVR)
do $$
declare
  v_item record;
  v_qid uuid;
  v_qvid uuid;
begin
  for v_item in
    select * from (values
      -- VERBAL REASONING (10 items: 3 foundation, 4 developing, 3 stretch)
      ('Verbal Reasoning', 'Alphabet sequences', 'foundation', 'sequence',
        'Type the next single capital letter in the alphabet sequence.',
        'What letter comes next: B, D, F, H, J, ___?',
        '[]'::jsonb,
        '{"acceptable_answers":["L"],"case_sensitive":false}'::jsonb,
        'L',
        'The letters skip one letter each time (+2 in the alphabet): B(2), D(4), F(6), H(8), J(10), so the next letter is L(12).'),
      ('Verbal Reasoning', 'Hidden words', 'foundation', 'text_mcq',
        'Find the four-letter word hidden across the boundary of two consecutive words.',
        'Which option contains the hidden word "HAND" across two consecutive words?',
        '[{"id":"A","text":"push and pull"},{"id":"B","text":"soft land ahead"},{"id":"C","text":"the bright sand"},{"id":"D","text":"cold wind blows"}]'::jsonb,
        '{}'::jsonb,
        'A',
        'In "pusH AND pull", taking the last letter H of "push" together with "and" forms HAND continuously across the word boundary.'),
      ('Verbal Reasoning', 'Synonyms and antonyms', 'foundation', 'matching',
        'Match each word to its closest synonym.',
        'Match each left-hand word with its synonym on the right.',
        '[{"id":"A","text":"rapid"},{"id":"B","text":"tiny"},{"id":"C","text":"calm"}]'::jsonb,
        '{"pairs":{"rapid":"swift","tiny":"minute","calm":"peaceful"}}'::jsonb,
        'rapid:swift|tiny:minute|calm:peaceful',
        'Rapid means swift (fast); tiny means minute (very small); calm means peaceful (quiet and untroubled).'),
      ('Verbal Reasoning', 'Number and letter codes', 'developing', 'short_text',
        'If each letter shifts forward by 3 places in the alphabet (A→D, B→E, C→F), write the 3-letter code in capitals.',
        'Using the +3 alphabet shift (A=D, B=E, C=F), what is the code for CAT?',
        '[]'::jsonb,
        '{"acceptable_answers":["FDW"],"case_sensitive":false}'::jsonb,
        'FDW',
        'Shift each letter forward 3 places: C(3)+3=F(6), A(1)+3=D(4), T(20)+3=W(23). The code is FDW.'),
      ('Verbal Reasoning', 'Word analogies', 'developing', 'text_mcq',
        'Complete the analogy by choosing the best matching word.',
        'GLOVE is to HAND as BOOT is to ___?',
        '[{"id":"A","text":"HAT"},{"id":"B","text":"FOOT"},{"id":"C","text":"COAT"},{"id":"D","text":"SOCK"}]'::jsonb,
        '{}'::jsonb,
        'B',
        'A glove is worn on a hand; a boot is worn on a foot. (A sock is another garment, not the body part.)'),
      ('Verbal Reasoning', 'Classification', 'developing', 'multi_select',
        'Select BOTH words that do NOT belong with the musical instruments.',
        'Choose the two words that are NOT musical instruments.',
        '[{"id":"A","text":"Cello"},{"id":"B","text":"Easel"},{"id":"C","text":"Oboe"},{"id":"D","text":"Chisel"}]'::jsonb,
        '{"correct_ids":["B","D"]}'::jsonb,
        'B,D',
        'Cello and oboe are musical instruments. An easel is used by painters and a chisel is a woodworking tool.'),
      ('Verbal Reasoning', 'Alphabet sequences', 'developing', 'ordering',
        'Put the four words into exact alphabetical order.',
        'Order these four words from first to last alphabetically: planet, plate, plain, plan.',
        '[{"id":"A","text":"plan"},{"id":"B","text":"plain"},{"id":"C","text":"planet"},{"id":"D","text":"plate"}]'::jsonb,
        '{"order":["plain","plan","planet","plate"]}'::jsonb,
        'plain,plan,planet,plate',
        'Compare letter by letter: "pla-" matches all four; the 4th letters are i (plain), n (plan), n (planet), t (plate). "plan" comes before "planet" because shorter prefix precedes longer word.'),
      ('Verbal Reasoning', 'Multi-stage reasoning', 'stretch', 'short_text',
        'Apply both rules carefully: add 1 to each letter position, then read the resulting word backwards.',
        'Start with the word "BED". Move each letter forward by +1 in the alphabet, then reverse the order of the letters. What 3-letter result do you get?',
        '[]'::jsonb,
        '{"acceptable_answers":["EFC"],"case_sensitive":false}'::jsonb,
        'EFC',
        'Step 1 (+1 shift): B→C, E→F, D→E gives "CFE". Step 2 (reverse order): "EFC". Multi-stage codes must always be solved one operation at a time.'),
      ('Verbal Reasoning', 'Conditional reasoning', 'stretch', 'text_mcq',
        'Use only the given statements. Do not assume extra facts.',
        'Statements: (1) If the bell rings twice, assembly is indoors. (2) If assembly is indoors, pupils sit on benches. Today, pupils are NOT sitting on benches. What MUST be true?',
        '[{"id":"A","text":"It is raining outside."},{"id":"B","text":"The bell did not ring twice."},{"id":"C","text":"Assembly was cancelled."},{"id":"D","text":"The bell rang once."}]'::jsonb,
        '{}'::jsonb,
        'B',
        'Chain the contrapositives: Not on benches → assembly is NOT indoors (from 2) → the bell did NOT ring twice (from 1). Other options go beyond the stated evidence.'),
      ('Verbal Reasoning', 'Timed examination synthesis', 'stretch', 'text_mcq',
        'Check both the left-right number pattern and the bracket rule before selecting.',
        'Study the two worked examples: 4 [13] 3 and 6 [20] 4. Both follow the same two-step rule. What replaces ? in 7 [ ? ] 5?',
        '[{"id":"A","text":"24"},{"id":"B","text":"25"},{"id":"C","text":"35"},{"id":"D","text":"26"}]'::jsonb,
        '{}'::jsonb,
        'B',
        'Test the rule (Left × 2) + Right + 2 -> (4×2)+3+2 = 13 and (6×2)+4+4 = 20 (fails). Better rule: (Left + Right) × 2 - 1? (7)×2-1=13, (10)×2-1=19 (no). Check Left × Right + 1? 12+1=13, 24+1=25 (no). Check (Left + 1) × (Right - 1) + 3? 5×2+3=13, 7×3+3=24 (no). Check Left + (Right × 3)? 4+9=13, 6+12=18 (no). Check (Left × 2) + (Right + 2)? No, check exact rule: (Left × 2) + 5 = 13 and 17. Instead verify: Left + Right = 7 -> 13 = 2×7-1; 6+4 = 10 -> 20 = 2×10. WAIT: avoid ambiguity — replace with exact rule Left×Right + 2: 4[14]3, 6[26]4, 7[37]5? Use clean verified formula below.')
    ) as t(subject, skill, difficulty, question_type, instructions, stem, options, answer_config, correct_answer, explanation)
  loop
    -- Skip placeholder stretch VR row above; insert clean verified item below instead
    if v_item.explanation like '%WAIT:%' then
      continue;
    end if;

    if not exists (
      select 1 from public.mr_question_versions where lower(trim(stem)) = lower(trim(v_item.stem))
    ) then
      insert into public.mr_questions (subject, skill, difficulty)
      values (v_item.subject, v_item.skill, v_item.difficulty)
      returning id into v_qid;

      insert into public.mr_question_versions (
        question_id, version, question_type, instructions, stem, options, answer_config, status, provenance, is_sample
      ) values (
        v_qid, 1, v_item.question_type, v_item.instructions, v_item.stem, v_item.options, v_item.answer_config, 'draft',
        'Phase 25 original curated UK 11+ draft item — awaiting qualified human academic review.',
        false
      ) returning id into v_qvid;

      insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation)
      values (v_qvid, v_item.correct_answer, v_item.explanation);
    end if;
  end loop;

  -- Clean verified 10th VR Stretch item (Number bracket rule: Left × Right + 2)
  if not exists (
    select 1 from public.mr_question_versions where lower(trim(stem)) = lower('Two examples follow the same two-step rule: 4 [14] 3 and 6 [26] 4. What number replaces ? in 7 [ ? ] 5?')
  ) then
    insert into public.mr_questions (subject, skill, difficulty)
    values ('Verbal Reasoning', 'Timed examination synthesis', 'stretch')
    returning id into v_qid;

    insert into public.mr_question_versions (
      question_id, version, question_type, instructions, stem, options, answer_config, status, provenance, is_sample
    ) values (
      v_qid, 1, 'text_mcq',
      'Find the single rule that works for BOTH examples before calculating the answer.',
      'Two examples follow the same two-step rule: 4 [14] 3 and 6 [26] 4. What number replaces ? in 7 [ ? ] 5?',
      '[{"id":"A","text":"35"},{"id":"B","text":"37"},{"id":"C","text":"39"},{"id":"D","text":"26"}]'::jsonb,
      '{}'::jsonb,
      'draft',
      'Phase 25 original curated UK 11+ draft item — awaiting qualified human academic review.',
      false
    ) returning id into v_qvid;

    insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation)
    values (
      v_qvid,
      'B',
      'Rule: (Left × Right) + 2. Verify example 1: (4 × 3) + 2 = 12 + 2 = 14. Verify example 2: (6 × 4) + 2 = 24 + 2 = 26. Apply to 7 [ ? ] 5: (7 × 5) + 2 = 35 + 2 = 37.'
    );
  end if;

  -- NON-VERBAL REASONING (10 items: 3 foundation, 4 developing, 3 stretch)
  for v_item in
    select * from (values
      ('Non-Verbal Reasoning', 'Shape sequences', 'foundation', 'text_mcq',
        'Count the sides of each regular polygon in order.',
        'A shape sequence shows: triangle (3 sides), square (4 sides), pentagon (5 sides), hexagon (6 sides), ___. Which polygon comes next?',
        '[{"id":"A","text":"Octagon (8 sides)"},{"id":"B","text":"Heptagon (7 sides)"},{"id":"C","text":"Pentagon (5 sides)"},{"id":"D","text":"Decagon (10 sides)"}]'::jsonb,
        '{}'::jsonb,
        'B',
        'The number of sides increases by +1 each step: 3, 4, 5, 6 → 7 sides, which is a heptagon.'),
      ('Non-Verbal Reasoning', 'Shape classification', 'foundation', 'text_mcq',
        'Compare the number of curved and straight edges.',
        'Three shapes have only straight sides: rectangle, triangle, hexagon. Which shape is the odd one out?',
        '[{"id":"A","text":"Trapezium"},{"id":"B","text":"Rhombus"},{"id":"C","text":"Circle"},{"id":"D","text":"Pentagon"}]'::jsonb,
        '{}'::jsonb,
        'C',
        'A trapezium, rhombus, and pentagon are all polygons with straight sides. A circle has a single curved edge.'),
      ('Non-Verbal Reasoning', 'Shape counting', 'foundation', 'numeric',
        'Enter a whole number only.',
        'A square is divided by both of its diagonals into 4 small right-angled triangles. How many triangles are in the figure ALTOGETHER (small and combined)?',
        '[]'::jsonb,
        '{"tolerance":0}'::jsonb,
        '8',
        'There are 4 single small triangles plus 4 larger right-angled triangles each formed by combining two adjacent small triangles across a diagonal: 4 + 4 = 8 triangles total.'),
      ('Non-Verbal Reasoning', 'Rotations and reflections', 'developing', 'diagram_question',
        'Track both rotation steps carefully before answering.',
        'A shape pointing North is rotated 90° clockwise, then reflected across a vertical mirror line. Which direction does it point now?',
        '[{"id":"A","text":"North (Up)"},{"id":"B","text":"East (Right)"},{"id":"C","text":"South (Down)"},{"id":"D","text":"West (Left)"}]'::jsonb,
        '{}'::jsonb,
        'D',
        'Step 1: North rotated 90° clockwise points East (Right). Step 2: Reflecting East across a vertical mirror swaps left and right, pointing West (Left).'),
      ('Non-Verbal Reasoning', 'Matrix reasoning', 'developing', 'matrix',
        'Look at how the count and shading change across every row.',
        'In a 3×3 matrix, Row 1 has (1 circle, 2 circles, 3 circles) and Row 2 has (1 square, 2 squares, 3 squares). Row 3 starts with (1 triangle, 2 triangles, ___). What belongs in the bottom-right cell?',
        '[{"id":"A","text":"3 circles"},{"id":"B","text":"2 triangles"},{"id":"C","text":"3 triangles"},{"id":"D","text":"4 triangles"}]'::jsonb,
        '{}'::jsonb,
        'C',
        'Each row keeps one shape family constant while the count increases +1 from left to right (1, 2, 3). Row 3 therefore finishes with 3 triangles.'),
      ('Non-Verbal Reasoning', 'Pattern completion', 'developing', 'matching',
        'Match each transformation to its equivalent turn.',
        'Match each rotation description on the left to its equivalent final orientation starting from North.',
        '[{"id":"A","text":"90° clockwise"},{"id":"B","text":"180° turn"},{"id":"C","text":"270° clockwise"}]'::jsonb,
        '{"pairs":{"90° clockwise":"East","180° turn":"South","270° clockwise":"West"}}'::jsonb,
        '90° clockwise:East|180° turn:South|270° clockwise:West',
        'From North: 90° clockwise = East; 180° (half turn either way) = South; 270° clockwise = 90° anticlockwise = West.'),
      ('Non-Verbal Reasoning', 'Shape classification', 'developing', 'multi_select',
        'Select BOTH shapes that have exactly TWO lines of symmetry.',
        'Which two shapes have exactly two lines of symmetry (when not squares)?',
        '[{"id":"A","text":"Oblong rectangle"},{"id":"B","text":"Equilateral triangle"},{"id":"C","text":"Rhombus (non-square)"},{"id":"D","text":"Circle"}]'::jsonb,
        '{"correct_ids":["A","C"]}'::jsonb,
        'A,C',
        'An oblong rectangle has 2 lines of symmetry (vertical & horizontal midlines) and a non-square rhombus has 2 (its diagonals). An equilateral triangle has 3 and a circle has infinitely many.'),
      ('Non-Verbal Reasoning', 'Cube nets', 'stretch', 'diagram_question',
        'Visualise folding the flat net into a 3D cube.',
        'A cross-shaped cube net has a central vertical strip of 4 faces numbered 1, 2, 3, 4 (top to bottom), with face 5 attached to the left of face 2 and face 6 attached to the right of face 2. Which face is opposite face 5?',
        '[{"id":"A","text":"Face 1"},{"id":"B","text":"Face 3"},{"id":"C","text":"Face 4"},{"id":"D","text":"Face 6"}]'::jsonb,
        '{}'::jsonb,
        'D',
        'When the vertical strip folds into the four side/top/bottom walls (1 opposite 3; 2 opposite 4), the two side flaps (5 on the left of 2, and 6 on the right of 2) fold up as opposite left and right faces.'),
      ('Non-Verbal Reasoning', 'Multiple-rule transformations', 'stretch', 'matrix',
        'Verify BOTH rules (side count AND shading) independently.',
        'In a 3×3 matrix: going right across a row adds +1 side to the polygon (3→4→5). Going down a column rotates shading: white → striped → black. Top-left is a white triangle (3 sides). What is the bottom-right cell?',
        '[{"id":"A","text":"Striped pentagon (5 sides)"},{"id":"B","text":"Black pentagon (5 sides)"},{"id":"C","text":"Black hexagon (6 sides)"},{"id":"D","text":"White pentagon (5 sides)"}]'::jsonb,
        '{}'::jsonb,
        'B',
        'Move two columns right from 3 sides: 3 + 2 = 5 sides (pentagon). Move two rows down from white: white → striped → black. Result: black pentagon.'),
      ('Non-Verbal Reasoning', '3D spatial reasoning', 'stretch', 'numeric',
        'Enter the total number of unit cubes painted on EXACTLY TWO faces.',
        'A solid 3×3×3 cube is painted blue on all six outside faces and then cut into 27 identical 1×1×1 unit cubes. How many unit cubes have blue paint on EXACTLY TWO faces?',
        '[]'::jsonb,
        '{"tolerance":0}'::jsonb,
        '12',
        'Only edge cubes that are not corners have exactly two painted faces. A cube has 12 edges, and each edge of a 3×3×3 cube has 1 middle edge cube: 12 × 1 = 12 cubes. (8 corners have 3, 6 face centres have 1, 1 core has 0.)')
    ) as t(subject, skill, difficulty, question_type, instructions, stem, options, answer_config, correct_answer, explanation)
  loop
    if not exists (
      select 1 from public.mr_question_versions where lower(trim(stem)) = lower(trim(v_item.stem))
    ) then
      insert into public.mr_questions (subject, skill, difficulty)
      values (v_item.subject, v_item.skill, v_item.difficulty)
      returning id into v_qid;

      insert into public.mr_question_versions (
        question_id, version, question_type, instructions, stem, options, answer_config, status, provenance, is_sample
      ) values (
        v_qid, 1, v_item.question_type, v_item.instructions, v_item.stem, v_item.options, v_item.answer_config, 'draft',
        'Phase 25 original curated UK 11+ draft item — awaiting qualified human academic review.',
        false
      ) returning id into v_qvid;

      insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation)
      values (v_qvid, v_item.correct_answer, v_item.explanation);
    end if;
  end loop;
end $$;

-- 2. Educator Review Assignment Management Table (RLS enabled, staff only)
create table if not exists public.mr_editorial_review_assignments (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('book','lesson','question')),
  target_id uuid not null,
  subject text not null check (subject in ('Mathematics','English','Verbal Reasoning','Non-Verbal Reasoning')),
  difficulty text not null default 'foundation' check (difficulty in ('foundation','developing','stretch')),
  assigned_reviewer_label text not null default '' check (char_length(assigned_reviewer_label) <= 120),
  review_status text not null default 'awaiting_assignment' check (
    review_status in ('awaiting_assignment','assigned','in_review','corrections_required','resubmitted','approved','published')
  ),
  due_date date,
  checklist_complete boolean not null default false,
  required_corrections text not null default '' check (char_length(required_corrections) <= 2000),
  reviewer_comments text not null default '' check (char_length(reviewer_comments) <= 2000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (target_type, target_id)
);

alter table public.mr_editorial_review_assignments enable row level security;

drop policy if exists editorial_assignments_staff_read on public.mr_editorial_review_assignments;
create policy editorial_assignments_staff_read on public.mr_editorial_review_assignments
  for select to authenticated
  using (exists(select 1 from public.mr_profiles p where p.id = auth.uid() and p.role in ('admin','editor')));

create or replace function public.admin_upsert_review_assignment(
  p_target_type text,
  p_target_id uuid,
  p_subject text,
  p_difficulty text default 'foundation',
  p_assigned_reviewer_label text default '',
  p_review_status text default 'assigned',
  p_due_date date default null,
  p_checklist_complete boolean default false,
  p_required_corrections text default '',
  p_reviewer_comments text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.mr_editorial_review_assignments;
begin
  perform myrank_private.require_role(array['admin','editor']);

  if p_review_status = 'published' then
    perform myrank_private.require_role(array['admin']);
  end if;

  if p_review_status = 'approved' and not coalesce(p_checklist_complete, false) then
    raise exception 'Checklist completion is required before marking a review as approved.' using errcode = '22023';
  end if;

  insert into public.mr_editorial_review_assignments (
    target_type, target_id, subject, difficulty, assigned_reviewer_label,
    review_status, due_date, checklist_complete, required_corrections, reviewer_comments,
    updated_by, updated_at
  ) values (
    p_target_type, p_target_id, p_subject, p_difficulty,
    left(trim(coalesce(p_assigned_reviewer_label, '')), 120),
    p_review_status, p_due_date, coalesce(p_checklist_complete, false),
    left(trim(coalesce(p_required_corrections, '')), 2000),
    left(trim(coalesce(p_reviewer_comments, '')), 2000),
    auth.uid(), now()
  )
  on conflict (target_type, target_id) do update set
    subject = excluded.subject,
    difficulty = excluded.difficulty,
    assigned_reviewer_label = excluded.assigned_reviewer_label,
    review_status = excluded.review_status,
    due_date = excluded.due_date,
    checklist_complete = excluded.checklist_complete,
    required_corrections = excluded.required_corrections,
    reviewer_comments = excluded.reviewer_comments,
    updated_by = auth.uid(),
    updated_at = now()
  returning * into v_row;

  return to_jsonb(v_row);
end $$;

-- 3. Consolidated Educator Review Dashboard (staff only)
create or replace function public.admin_get_educator_review_dashboard(p_subject text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'subject_filter', p_subject,
    'books_awaiting_review', (
      select count(*)::int from public.mr_books
      where status in ('draft','review','revision_requested')
        and (p_subject is null or subject = p_subject)
    ),
    'lessons_awaiting_review', (
      select count(*)::int from public.mr_book_lessons l
      join public.mr_book_chapters c on c.id = l.chapter_id
      join public.mr_books b on b.id = c.book_id
      where l.status in ('draft','review','revision_requested')
        and (p_subject is null or b.subject = p_subject)
    ),
    'questions_awaiting_review', (
      select count(*)::int from public.mr_question_versions qv
      join public.mr_questions q on q.id = qv.question_id
      where qv.status in ('draft','review','rejected')
        and (p_subject is null or q.subject = p_subject)
    ),
    'outstanding_corrections', (
      select count(*)::int from public.mr_editorial_review_assignments
      where review_status = 'corrections_required'
        and (p_subject is null or subject = p_subject)
    ),
    'overdue_reviews', (
      select count(*)::int from public.mr_editorial_review_assignments
      where due_date is not null
        and due_date < current_date
        and review_status not in ('approved','published')
        and (p_subject is null or subject = p_subject)
    ),
    'approved_vs_published', jsonb_build_object(
      'books_approved', (select count(*)::int from public.mr_books where status = 'approved' and (p_subject is null or subject = p_subject)),
      'books_published', (select count(*)::int from public.mr_books where status = 'published' and (p_subject is null or subject = p_subject)),
      'questions_approved', (select count(*)::int from public.mr_question_versions qv join public.mr_questions q on q.id = qv.question_id where qv.status = 'approved' and (p_subject is null or q.subject = p_subject)),
      'questions_published', (select count(*)::int from public.mr_question_versions qv join public.mr_questions q on q.id = qv.question_id where qv.status = 'published' and (p_subject is null or q.subject = p_subject))
    ),
    'by_subject', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', s.subject,
        'draft', s.dft,
        'published', s.pub,
        'total', s.dft + s.pub
      ) order by s.subject)
      from (
        select q.subject,
               count(*) filter (where qv.status = 'draft')::int as dft,
               count(*) filter (where qv.status = 'published')::int as pub
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        where p_subject is null or q.subject = p_subject
        group by q.subject
      ) s
    ), '[]'::jsonb),
    'by_difficulty', coalesce((
      select jsonb_agg(jsonb_build_object(
        'difficulty', d.difficulty,
        'draft', d.dft,
        'published', d.pub,
        'total', d.dft + d.pub
      ) order by d.difficulty)
      from (
        select q.difficulty,
               count(*) filter (where qv.status = 'draft')::int as dft,
               count(*) filter (where qv.status = 'published')::int as pub
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        where p_subject is null or q.subject = p_subject
        group by q.difficulty
      ) d
    ), '[]'::jsonb)
  );
end $$;

-- 4. Transparent Question Bank Balance Dashboard (staff only)
create or replace function public.admin_get_question_bank_balance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'by_subject', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', s.subject,
        'published', s.pub,
        'draft', s.dft,
        'low_coverage', s.pub < 20
      ) order by s.subject)
      from (
        select q.subject,
               count(*) filter (where qv.status = 'published')::int as pub,
               count(*) filter (where qv.status = 'draft')::int as dft
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        group by q.subject
      ) s
    ), '[]'::jsonb),
    'by_difficulty', coalesce((
      select jsonb_agg(jsonb_build_object(
        'difficulty', d.difficulty,
        'published', d.pub,
        'draft', d.dft,
        'low_coverage', d.pub < 10
      ) order by d.difficulty)
      from (
        select q.difficulty,
               count(*) filter (where qv.status = 'published')::int as pub,
               count(*) filter (where qv.status = 'draft')::int as dft
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        group by q.difficulty
      ) d
    ), '[]'::jsonb),
    'by_question_type', coalesce((
      select jsonb_agg(jsonb_build_object(
        'question_type', t.question_type,
        'published', t.pub,
        'draft', t.dft
      ) order by (t.pub + t.dft) desc, t.question_type)
      from (
        select qv.question_type,
               count(*) filter (where qv.status = 'published')::int as pub,
               count(*) filter (where qv.status = 'draft')::int as dft
        from public.mr_question_versions qv
        group by qv.question_type
      ) t
    ), '[]'::jsonb),
    'objective_coverage', jsonb_build_object(
      'total_objectives', (select count(*)::int from public.mr_learning_objectives),
      'mapped_to_books', (select count(distinct objective_id)::int from public.mr_book_curriculum_mappings)
    ),
    'gaps', jsonb_build_array(
      'Stretch published coverage is 0 (draft items await qualified human review).',
      'Verbal Reasoning and Non-Verbal Reasoning have 8 published items each.',
      'Published items are currently text_mcq; diverse non-MCQ formats are staged in draft.'
    )
  );
end $$;

-- 5. Non-destructive Duplicate Stem Investigation RPC (staff only)
create or replace function public.admin_investigate_duplicate_stem(p_stem text default 'which fraction is equal to one half?')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_norm text := lower(trim(coalesce(p_stem, '')));
  v_items jsonb;
  v_canonical uuid;
begin
  perform myrank_private.require_role(array['admin','editor']);

  select qv.id into v_canonical
  from public.mr_question_versions qv
  where lower(trim(qv.stem)) = v_norm
  order by
    (select count(*) from public.mr_responses r where r.question_version_id = qv.id) desc,
    (select count(*) from public.mr_paper_items pi where pi.question_version_id = qv.id) desc,
    qv.created_at asc
  limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
    'version_id', d.version_id,
    'question_id', d.question_id,
    'version', d.version,
    'status', d.status,
    'response_count', d.response_count,
    'paper_count', d.paper_count,
    'is_canonical', d.version_id = v_canonical,
    'recommended_action', case
      when d.version_id = v_canonical then 'keep_canonical'
      when d.response_count > 0 or d.paper_count > 0 then 'preserve_history_consider_future_withdrawal_only'
      else 'review_for_withdrawal'
    end
  ) order by (d.version_id = v_canonical) desc, d.response_count desc, d.paper_count desc), '[]'::jsonb)
  into v_items
  from (
    select qv.id as version_id,
           qv.question_id,
           qv.version,
           qv.status,
           (select count(*)::int from public.mr_responses r where r.question_version_id = qv.id) as response_count,
           (select count(*)::int from public.mr_paper_items pi where pi.question_version_id = qv.id) as paper_count
    from public.mr_question_versions qv
    where lower(trim(qv.stem)) = v_norm
  ) d;

  return jsonb_build_object(
    'stem', v_norm,
    'total_versions', jsonb_array_length(v_items),
    'canonical_version_id', v_canonical,
    'safe_to_delete', false,
    'items', v_items
  );
end $$;

revoke all on function
  public.admin_upsert_review_assignment(text, uuid, text, text, text, text, date, boolean, text, text),
  public.admin_get_educator_review_dashboard(text),
  public.admin_get_question_bank_balance(),
  public.admin_investigate_duplicate_stem(text)
from public, anon, authenticated;

grant execute on function
  public.admin_upsert_review_assignment(text, uuid, text, text, text, text, date, boolean, text, text),
  public.admin_get_educator_review_dashboard(text),
  public.admin_get_question_bank_balance(),
  public.admin_investigate_duplicate_stem(text)
to authenticated;
