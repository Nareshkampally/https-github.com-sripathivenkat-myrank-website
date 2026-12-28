-- Phase 26: Examination Question Diversity, Academic Validation & Realistic UK 11+ Mock Assessments
-- Adds 16 original diverse draft questions (6 Maths, 6 English, 2 VR, 2 NVR) using non-MCQ formats
-- (numeric, table_question, chart_question, math_expression, multi_step, passage_question, short_text,
-- ordering, multi_select, sequence, diagram_question, matrix).
-- Adds 3 draft mock assessment blueprints (Foundation, Developing, Stretch).
-- Zero published questions, papers, textbooks, or historical attempts are modified.

do $$
declare
  v_item record;
  v_qid uuid;
  v_qvid uuid;
begin
  for v_item in
    select * from (values
      -- MATHEMATICS (6 diverse draft items)
      ('Mathematics', 'Fractions and decimals', 'developing', 'numeric',
        'Give your answer as a decimal.',
        'Calculate 3/5 + 0.25.',
        '[]'::jsonb,
        '{"tolerance":0}'::jsonb,
        '[]'::jsonb,
        '0.85',
        'Convert 3/5 to a decimal: 3 ÷ 5 = 0.60. Add 0.25: 0.60 + 0.25 = 0.85.'),
      ('Mathematics', 'Percentages', 'foundation', 'numeric',
        'Give your answer as a whole number in pounds (£ not required).',
        'Find 20% of £145.',
        '[]'::jsonb,
        '{"tolerance":0,"unit":"£"}'::jsonb,
        '[]'::jsonb,
        '29',
        '10% of £145 is £14.50, so 20% is double that: £14.50 × 2 = £29.'),
      ('Mathematics', 'Data interpretation', 'developing', 'table_question',
        'Read the timetable table carefully before choosing.',
        'Using the bus timetable below, how many minutes does the 08:25 bus take to travel from Oakfield to Central Station?',
        '[{"id":"A","text":"28 minutes"},{"id":"B","text":"33 minutes"},{"id":"C","text":"38 minutes"},{"id":"D","text":"43 minutes"}]'::jsonb,
        '{}'::jsonb,
        '[{"type":"table","rows":[["Stop","Bus A","Bus B"],["Oakfield","08:05","08:25"],["High Street","08:19","08:41"],["Central Station","08:38","09:03"]]}]'::jsonb,
        'C',
        'Bus B leaves Oakfield at 08:25 and arrives at Central Station at 09:03. From 08:25 to 09:00 is 35 minutes, plus 3 minutes = 38 minutes.'),
      ('Mathematics', 'Data interpretation', 'developing', 'chart_question',
        'Compare the totals shown in the book-club reading chart.',
        'Year 5 read 18 books in September, 24 in October, and 30 in November. What was their mean number of books per month?',
        '[{"id":"A","text":"22"},{"id":"B","text":"24"},{"id":"C","text":"26"},{"id":"D","text":"72"}]'::jsonb,
        '{}'::jsonb,
        '[{"type":"table","rows":[["Month","Books Read"],["September","18"],["October","24"],["November","30"]]}]'::jsonb,
        'B',
        'Total = 18 + 24 + 30 = 72 books across 3 months. Mean = 72 ÷ 3 = 24 books per month.'),
      ('Mathematics', 'Algebraic reasoning', 'stretch', 'math_expression',
        'Write the value of x as a whole number.',
        'Solve for x: 4x - 7 = 29.',
        '[]'::jsonb,
        '{"acceptable_answers":["9","x=9","x = 9"],"case_sensitive":false}'::jsonb,
        '[]'::jsonb,
        '9',
        'Add 7 to both sides: 4x = 36. Divide both sides by 4: x = 9. Check: (4 × 9) - 7 = 36 - 7 = 29.'),
      ('Mathematics', 'Ratio and geometry', 'stretch', 'multi_step',
        'Complete both parts carefully.',
        'A rectangle has perimeter 48 cm. Its length and width are in the ratio 5:3. Find (1) the length and (2) the area.',
        '[]'::jsonb,
        '{"prompts":["Length (cm)","Area (cm²)"],"steps":{"Length (cm)":"15","Area (cm²)":"135"}}'::jsonb,
        '[]'::jsonb,
        'Length (cm):15|Area (cm²):135',
        'Half the perimeter is length + width = 24 cm. Ratio parts = 5 + 3 = 8, so 1 part = 3 cm. Length = 5 × 3 = 15 cm, width = 3 × 3 = 9 cm. Area = 15 × 9 = 135 cm².'),

      -- ENGLISH (6 diverse draft items)
      ('English', 'Reading comprehension', 'developing', 'passage_question',
        'Read the short extract carefully and base your answer only on the text.',
        'Extract: "The lighthouse lamp hesitated for a heartbeat before sweeping a steady golden ribbon across the churning bay." What does the verb "hesitated" suggest about the moment?',
        '[{"id":"A","text":"The lamp had broken permanently."},{"id":"B","text":"There was a brief, dramatic pause before the light moved on."},{"id":"C","text":"The bay was completely calm."},{"id":"D","text":"It was midday."}]'::jsonb,
        '{}'::jsonb,
        '[{"text":"Original short passage written for Phase 26 UK 11+ comprehension practice."}]'::jsonb,
        'B',
        '"Hesitated for a heartbeat" personifies the lamp to create a brief, tense pause before its steady sweep resumes.'),
      ('English', 'Vocabulary in context', 'developing', 'short_text',
        'Write ONE word from the sentence that means "determined".',
        'Find the word in this sentence that means "determined": "Despite the howling gale, Sam remained resolute and kept climbing the ridge."',
        '[]'::jsonb,
        '{"acceptable_answers":["resolute"],"case_sensitive":false}'::jsonb,
        '[]'::jsonb,
        'resolute',
        '"Resolute" means admirably purposeful, determined, and unwavering—matching the clue "kept climbing" despite the gale.'),
      ('English', 'Grammar and punctuation', 'foundation', 'text_mcq',
        'Choose the sentence with accurate apostrophe use.',
        'Which sentence uses the apostrophe correctly?',
        '[{"id":"A","text":"The dog wagged it''s tail happily."},{"id":"B","text":"The childrens'' coats were on the pegs."},{"id":"C","text":"Maya''s bicycle is parked by the shed."},{"id":"D","text":"Two boy''s ran across the field."}]'::jsonb,
        '{}'::jsonb,
        '[]'::jsonb,
        'C',
        '"Maya''s bicycle" correctly shows singular possession. "it''s" means "it is", plural of boy is "boys", and irregular plural possessive is "children''s".'),
      ('English', 'Sentence ordering', 'developing', 'ordering',
        'Order the three sentences into a clear chronological paragraph.',
        'Place these three sentences in the most logical order from first (1) to last (3).',
        '["First, we checked the map at the gate.","Finally, we reached the summit just before noon.","Next, we climbed the steep stone path through the woods."]'::jsonb,
        '{"items":["First, we checked the map at the gate.","Next, we climbed the steep stone path through the woods.","Finally, we reached the summit just before noon."],"order":["First, we checked the map at the gate.","Next, we climbed the steep stone path through the woods.","Finally, we reached the summit just before noon."]}'::jsonb,
        '[]'::jsonb,
        'First, we checked the map at the gate.,Next, we climbed the steep stone path through the woods.,Finally, we reached the summit just before noon.',
        'Time connectives guide the sequence clearly: First → Next → Finally.'),
      ('English', 'Cloze and precision', 'stretch', 'short_text',
        'Type the single best missing word in lowercase.',
        'Complete the sentence grammatically: "Neither the teacher ___ the pupils knew that the trip had been postponed."',
        '[]'::jsonb,
        '{"acceptable_answers":["nor"],"case_sensitive":false}'::jsonb,
        '[]'::jsonb,
        'nor',
        'In standard British English, the correlative conjunction "neither" pairs with "nor".'),
      ('English', 'Figurative language', 'stretch', 'multi_select',
        'Select BOTH sentences that contain a simile.',
        'Which two sentences use a simile?',
        '[{"id":"A","text":"The runner moved like a startled hare."},{"id":"B","text":"The classroom was a buzzing hive of ideas."},{"id":"C","text":"Her scarf was as bright as a marigold."},{"id":"D","text":"The old door groaned loudly."}]'::jsonb,
        '{"correct_ids":["A","C"]}'::jsonb,
        '[]'::jsonb,
        'A,C',
        'Similes compare two things using "like" or "as" (A and C). B is a metaphor and D is personification/onomatopoeia.'),

      -- VERBAL REASONING (2 diverse draft items)
      ('Verbal Reasoning', 'Number sequences', 'developing', 'sequence',
        'Enter the next number only.',
        'What number comes next in the sequence: 3, 6, 12, 24, 48, ___?',
        '[]'::jsonb,
        '{"acceptable_answers":["96"],"case_sensitive":false}'::jsonb,
        '[]'::jsonb,
        '96',
        'Each term is multiplied by 2 (doubled): 48 × 2 = 96.'),
      ('Verbal Reasoning', 'Multi-stage codes', 'stretch', 'multi_step',
        'Complete both decoding steps in order.',
        'A code adds 2 to each letter position (A→C). Decode the word "EGF" step by step: (1) shift back by 2, (2) reverse the letters.',
        '[]'::jsonb,
        '{"prompts":["Step 1: Shift back 2","Step 2: Reverse"],"steps":{"Step 1: Shift back 2":"CED","Step 2: Reverse":"DEC"}}'::jsonb,
        '[]'::jsonb,
        'Step 1: Shift back 2:CED|Step 2: Reverse:DEC',
        'Shifting E(5), G(7), F(6) back by 2 gives C(3), E(5), D(4) = CED. Reversing CED produces DEC.'),

      -- NON-VERBAL REASONING (2 diverse draft items)
      ('Non-Verbal Reasoning', 'Reflections and rotations', 'developing', 'diagram_question',
        'Track the mirror reflection and quarter turn carefully.',
        'An L-shape sits upright facing right. First reflect it across a vertical mirror line, then rotate it 180°. Which way does the foot of the L point?',
        '[{"id":"A","text":"Up and right"},{"id":"B","text":"Down and left"},{"id":"C","text":"Up and left"},{"id":"D","text":"Down and right"}]'::jsonb,
        '{}'::jsonb,
        '[{"type":"diagram","kind":"nvr_reflection","caption":"Vertical mirror reflection followed by a 180° half-turn"}]'::jsonb,
        'A',
        'Reflecting an upright right-facing L across a vertical mirror makes it upright left-facing. Rotating 180° turns upright→upside-down (top foot points up) and left→right: up and right.'),
      ('Non-Verbal Reasoning', 'Matrix reasoning', 'stretch', 'matrix',
        'Apply both the horizontal rotation rule and the vertical shading rule.',
        'In a 3×3 matrix, moving right rotates an arrow +90° clockwise (North→East→South). Moving down increases dots inside the box by +1 (1→2→3). Top-left is North with 1 dot. What is the bottom-right cell?',
        '[{"id":"A","text":"South with 3 dots"},{"id":"B","text":"West with 3 dots"},{"id":"C","text":"South with 2 dots"},{"id":"D","text":"East with 3 dots"}]'::jsonb,
        '{}'::jsonb,
        '[{"type":"diagram","kind":"nvr_matrix","caption":"3x3 dual-rule rotation and dot-count matrix"}]'::jsonb,
        'A',
        'Two columns right: North → East → South. Two rows down: 1 → 2 → 3 dots. Bottom-right cell is South with 3 dots.')
    ) as t(subject, skill, difficulty, question_type, instructions, stem, options, answer_config, prompt_blocks, correct_answer, explanation)
  loop
    if not exists (
      select 1 from public.mr_question_versions where lower(trim(stem)) = lower(trim(v_item.stem))
    ) then
      insert into public.mr_questions (subject, skill, difficulty)
      values (v_item.subject, v_item.skill, v_item.difficulty)
      returning id into v_qid;

      insert into public.mr_question_versions (
        question_id, version, question_type, instructions, stem, options, answer_config, prompt_blocks, status, provenance, is_sample
      ) values (
        v_qid, 1, v_item.question_type, v_item.instructions, v_item.stem, v_item.options, v_item.answer_config, v_item.prompt_blocks, 'draft',
        'Phase 26 original diverse UK 11+ draft item — awaiting qualified human academic review.',
        false
      ) returning id into v_qvid;

      insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation)
      values (v_qvid, v_item.correct_answer, v_item.explanation);
    end if;
  end loop;
end $$;

-- Draft Mock Examination Blueprints Table (staff-only RLS; never published automatically)
create table if not exists public.mr_exam_blueprints (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  difficulty text not null check (difficulty in ('foundation','developing','stretch')),
  duration_minutes integer not null check (duration_minutes > 0),
  total_marks integer not null check (total_marks > 0),
  sections jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  created_at timestamptz not null default now()
);

alter table public.mr_exam_blueprints enable row level security;

drop policy if exists exam_blueprints_staff_read on public.mr_exam_blueprints;
create policy exam_blueprints_staff_read on public.mr_exam_blueprints
  for select to authenticated
  using (exists(select 1 from public.mr_profiles p where p.id = auth.uid() and p.role in ('admin','editor')));

insert into public.mr_exam_blueprints (slug, title, difficulty, duration_minutes, total_marks, sections, status)
values
  ('uk-11plus-foundation-blueprint', 'UK 11+ Mixed Foundation Assessment (Draft Blueprint)', 'foundation', 40, 32,
   '[{"subject":"Mathematics","marks":8,"minutes":10,"types":["text_mcq","numeric"]},{"subject":"English","marks":8,"minutes":10,"types":["text_mcq","short_text"]},{"subject":"Verbal Reasoning","marks":8,"minutes":10,"types":["text_mcq","sequence","matching"]},{"subject":"Non-Verbal Reasoning","marks":8,"minutes":10,"types":["text_mcq","numeric"]}]'::jsonb,
   'draft'),
  ('uk-11plus-developing-blueprint', 'UK 11+ Mixed Developing Assessment (Draft Blueprint)', 'developing', 45, 36,
   '[{"subject":"Mathematics","marks":9,"minutes":12,"types":["numeric","table_question","chart_question"]},{"subject":"English","marks":9,"minutes":11,"types":["passage_question","short_text","ordering"]},{"subject":"Verbal Reasoning","marks":9,"minutes":11,"types":["sequence","multi_select","ordering","short_text"]},{"subject":"Non-Verbal Reasoning","marks":9,"minutes":11,"types":["diagram_question","matrix","matching","multi_select"]}]'::jsonb,
   'draft'),
  ('uk-11plus-stretch-blueprint', 'UK 11+ Advanced / Stretch Assessment (Draft Blueprint)', 'stretch', 50, 40,
   '[{"subject":"Mathematics","marks":10,"minutes":13,"types":["math_expression","multi_step","numeric"]},{"subject":"English","marks":10,"minutes":12,"types":["short_text","multi_select","passage_question"]},{"subject":"Verbal Reasoning","marks":10,"minutes":12,"types":["multi_step","short_text","text_mcq"]},{"subject":"Non-Verbal Reasoning","marks":10,"minutes":13,"types":["matrix","diagram_question","numeric"]}]'::jsonb,
   'draft')
on conflict (slug) do nothing;

-- Phase 26 Question Quality Dashboard RPC (distinguishes presence, published vs draft, blueprints & gaps)
create or replace function public.admin_get_phase26_quality_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'published_versions', (select count(*)::int from public.mr_question_versions where status = 'published'),
    'draft_versions', (select count(*)::int from public.mr_question_versions where status = 'draft'),
    'published_types', coalesce((
      select jsonb_agg(jsonb_build_object('question_type', t.question_type, 'count', t.cnt) order by t.cnt desc, t.question_type)
      from (select question_type, count(*)::int as cnt from public.mr_question_versions where status = 'published' group by question_type) t
    ), '[]'::jsonb),
    'draft_types', coalesce((
      select jsonb_agg(jsonb_build_object('question_type', t.question_type, 'count', t.cnt) order by t.cnt desc, t.question_type)
      from (select question_type, count(*)::int as cnt from public.mr_question_versions where status = 'draft' group by question_type) t
    ), '[]'::jsonb),
    'weak_explanations_count', (
      select count(*)::int
      from public.mr_question_versions qv
      left join myrank_private.answer_keys k on k.question_version_id = qv.id
      where k.question_version_id is null or coalesce(char_length(trim(k.explanation)), 0) < 20
    ),
    'papers_published_count', (select count(*)::int from public.mr_papers where status = 'published'),
    'blueprints', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', b.slug, 'title', b.title, 'difficulty', b.difficulty,
        'duration_minutes', b.duration_minutes, 'total_marks', b.total_marks,
        'status', b.status, 'sections', b.sections
      ) order by b.duration_minutes)
      from public.mr_exam_blueprints b
    ), '[]'::jsonb),
    'lifecycle_layers', jsonb_build_object(
      'database_presence', '589 baseline + 16 Phase 26 draft versions = 605 total',
      'academic_approval', 'Awaiting qualified human UK 11+ educator review',
      'publication_policy', 'Admin-only explicit publication; zero automatic publishing'
    )
  );
end $$;

revoke all on function public.admin_get_phase26_quality_dashboard() from public, anon, authenticated;
grant execute on function public.admin_get_phase26_quality_dashboard() to authenticated;
