-- Phase 22: Question Bank Expansion & Assessment Intelligence
-- Adds 16 curated, original UK 11+ draft questions (4 per subject across foundation/developing/stretch),
-- admin_get_question_bank_dashboard() RPC, and select_intelligent_practice_set() RPC.
-- Zero existing published questions or answer keys are modified; all new items stay strictly draft.

do $$
declare
  v_item record;
  v_qid uuid;
  v_qvid uuid;
begin
  for v_item in
    select * from (values
      -- MATHEMATICS (4 curated original items: developing & stretch)
      ('Mathematics', 'Ratio and proportion', 'developing',
        'A jar contains red and blue beads in the ratio 3:5. There are 24 more blue beads than red beads. How many beads are in the jar altogether?',
        '[{"id":"A","text":"64"},{"id":"B","text":"80"},{"id":"C","text":"96"},{"id":"D","text":"120"}]'::jsonb,
        'C',
        'The difference of 5 - 3 = 2 parts equals 24 beads, so 1 part = 12 beads. Total parts = 3 + 5 = 8 parts -> 8 × 12 = 96 beads.'),
      ('Mathematics', 'Algebraic reasoning', 'stretch',
        'Two notebooks and three pens cost £17. Two notebooks and five pens cost £21. What is the cost of one notebook?',
        '[{"id":"A","text":"£2.00"},{"id":"B","text":"£4.50"},{"id":"C","text":"£5.50"},{"id":"D","text":"£6.00"}]'::jsonb,
        'C',
        'Subtracting the first purchase from the second leaves 2 extra pens costing £21 - £17 = £4, so 1 pen = £2. Substituting back: 2 notebooks + £6 = £17 -> 2 notebooks = £11 -> 1 notebook = £5.50.'),
      ('Mathematics', 'Percentages', 'developing',
        'A winter coat costs £64 before a 15% sale discount. What is the sale price of the coat?',
        '[{"id":"A","text":"£54.40"},{"id":"B","text":"£56.00"},{"id":"C","text":"£49.00"},{"id":"D","text":"£9.60"}]'::jsonb,
        'A',
        '10% of £64 is £6.40 and 5% is £3.20, so the 15% discount is £9.60. Subtracting from £64.00 gives the sale price £54.40. (£9.60 is the discount alone.)'),
      ('Mathematics', 'Geometry and area', 'stretch',
        'A rectangular garden measures 12 m by 8 m. A gravel path 1 m wide runs around the outside edge of the garden. What is the area of the path alone?',
        '[{"id":"A","text":"20 m²"},{"id":"B","text":"40 m²"},{"id":"C","text":"44 m²"},{"id":"D","text":"140 m²"}]'::jsonb,
        'C',
        'Adding 1 m to both ends gives an outer rectangle of 14 m × 10 m = 140 m². The inner garden is 12 m × 8 m = 96 m². Path area = 140 - 96 = 44 m².'),

      -- ENGLISH (4 curated original items: developing & stretch)
      ('English', 'Inference', 'developing',
        'Read: "Clara lingered by the iron gate, smoothing her cuffs three times before finally lifting the latch with a quiet sigh." What does this most strongly suggest?',
        '[{"id":"A","text":"The iron gate was jammed shut."},{"id":"B","text":"Clara felt hesitant about entering."},{"id":"C","text":"Clara had forgotten her scarf."},{"id":"D","text":"She was excited to greet her friends."}]'::jsonb,
        'B',
        'The delay verb "lingered", repeated gesture "smoothing her cuffs three times", and "quiet sigh" imply hesitation or nervousness rather than excitement or a broken gate.'),
      ('English', 'Vocabulary in context', 'developing',
        'Read: "The headteacher gave a terse reply and closed the ledger." Which word is closest in meaning to "terse"?',
        '[{"id":"A","text":"Cheerful"},{"id":"B","text":"Lengthy"},{"id":"C","text":"Abrupt"},{"id":"D","text":"Confused"}]'::jsonb,
        'C',
        '"Terse" means brief and sharp/abrupt in manner, matching the clue of abruptly closing the ledger.'),
      ('English', 'Grammar and punctuation', 'stretch',
        'Which sentence uses a semicolon accurately?',
        '[{"id":"A","text":"The bell rang; and everyone hurried inside."},{"id":"B","text":"We packed three items; maps, torches and snacks."},{"id":"C","text":"The train was delayed; we waited calmly on platform four."},{"id":"D","text":"Although it rained; the match continued."}]'::jsonb,
        'C',
        'A semicolon joins two closely related complete main clauses without a coordinating conjunction. Option C has two independent clauses on either side.'),
      ('English', 'Cloze and correlatives', 'stretch',
        'Choose the word that completes the sentence grammatically: "Hardly had the curtain risen ___ the audience erupted into applause."',
        '[{"id":"A","text":"when"},{"id":"B","text":"than"},{"id":"C","text":"after"},{"id":"D","text":"while"}]'::jsonb,
        'A',
        'Standard British English pairs "Hardly ... when" (whereas "No sooner ... than").'),

      -- VERBAL REASONING (4 curated original items: developing & stretch)
      ('Verbal Reasoning', 'Alphabet sequences', 'developing',
        'Which letter pair comes next in the sequence: AZ, CX, EV, GT, ___?',
        '[{"id":"A","text":"HR"},{"id":"B","text":"IR"},{"id":"C","text":"IS"},{"id":"D","text":"JQ"}]'::jsonb,
        'B',
        'Track 1 (first letters) moves +2: A, C, E, G -> I. Track 2 (second letters) moves -2: Z, X, V, T -> R. Next pair: IR.'),
      ('Verbal Reasoning', 'Number brackets', 'stretch',
        'In the rule shown by 8 [22] 3 and 9 [32] 7, what number replaces the question mark in 10 [ ? ] 4?',
        '[{"id":"A","text":"24"},{"id":"B","text":"28"},{"id":"C","text":"32"},{"id":"D","text":"40"}]'::jsonb,
        'B',
        'The rule is (Left + Right) × 2: (8 + 3) × 2 = 22 and (9 + 7) × 2 = 32. Therefore (10 + 4) × 2 = 28.'),
      ('Verbal Reasoning', 'Letter transfer', 'stretch',
        'Which single letter can be removed from CLAP and added to EAT (rearranging letters if needed) to make two real English words?',
        '[{"id":"A","text":"C"},{"id":"B","text":"L"},{"id":"C","text":"A"},{"id":"D","text":"P"}]'::jsonb,
        'B',
        'Removing L from CLAP leaves CAP. Adding L to EAT and rearranging forms LATE. Both CAP and LATE are standard English words.'),
      ('Verbal Reasoning', 'Logical deduction', 'developing',
        'Rule: "All choir members attend Wednesday rehearsal. Maya did not attend Wednesday rehearsal." Which statement must be true?',
        '[{"id":"A","text":"Maya sings in the orchestra."},{"id":"B","text":"Maya is not a choir member."},{"id":"C","text":"Wednesday rehearsal was cancelled."},{"id":"D","text":"Maya was unwell on Wednesday."}]'::jsonb,
        'B',
        'Using the valid contrapositive (If Choir -> Wednesday rehearsal, then Not Wednesday rehearsal -> Not Choir), Maya cannot be a choir member.'),

      -- NON-VERBAL REASONING (4 curated original items: developing & stretch)
      ('Non-Verbal Reasoning', 'Rotations', 'developing',
        'A vertical arrow pointing Up (North) is rotated 90° clockwise three times in a row. Which direction does it point at the end?',
        '[{"id":"A","text":"Up (North)"},{"id":"B","text":"Right (East)"},{"id":"C","text":"Down (South)"},{"id":"D","text":"Left (West)"}]'::jsonb,
        'D',
        'Three 90° clockwise turns give 270° clockwise: Up -> Right -> Down -> Left (West), equivalent to one 90° anticlockwise turn.'),
      ('Non-Verbal Reasoning', 'Reflections', 'developing',
        'An arrow pointing North-East is reflected across a vertical mirror line. Which direction does the reflected arrow point?',
        '[{"id":"A","text":"North-West"},{"id":"B","text":"South-East"},{"id":"C","text":"South-West"},{"id":"D","text":"North-East"}]'::jsonb,
        'A',
        'A vertical mirror swaps left and right while preserving up and down, so North-East reflects to North-West.'),
      ('Non-Verbal Reasoning', 'Cube nets', 'stretch',
        'In a straight strip of four squares on a flat cube net (numbered 1, 2, 3, 4 in order), which face is opposite face 1 when folded into a cube?',
        '[{"id":"A","text":"Face 2"},{"id":"B","text":"Face 3"},{"id":"C","text":"Face 4"},{"id":"D","text":"Adjacent to all three"}]'::jsonb,
        'B',
        'In any straight strip of four squares on a cube net, squares separated by exactly one square fold onto opposite faces: 1 is opposite 3, and 2 is opposite 4.'),
      ('Non-Verbal Reasoning', '3D spatial counting', 'stretch',
        'A 3×3 base of unit cubes has height 2 cubes around all eight outer border squares and height 1 cube in the single centre square. How many unit cubes are in the stack?',
        '[{"id":"A","text":"15"},{"id":"B","text":"16"},{"id":"C","text":"17"},{"id":"D","text":"18"}]'::jsonb,
        'C',
        'Count column heights: 8 outer border columns × 2 = 16 cubes, plus 1 centre cube = 17 unit cubes total.')
    ) as t(subject, skill, difficulty, stem, options, correct_answer, explanation)
  loop
    if not exists (
      select 1 from public.mr_question_versions where lower(trim(stem)) = lower(trim(v_item.stem))
    ) then
      insert into public.mr_questions (subject, skill, difficulty)
      values (v_item.subject, v_item.skill, v_item.difficulty)
      returning id into v_qid;

      insert into public.mr_question_versions (
        question_id, version, stem, options, status, provenance, is_sample
      ) values (
        v_qid, 1, v_item.stem, v_item.options, 'draft',
        'Phase 22 original curated UK 11+ draft item — awaiting human editorial review before publication.',
        false
      ) returning id into v_qvid;

      insert into myrank_private.answer_keys (question_version_id, correct_answer, explanation)
      values (v_qvid, v_item.correct_answer, v_item.explanation);
    end if;
  end loop;
end $$;

-- Question Bank Intelligence Dashboard RPC (staff only)
create or replace function public.admin_get_question_bank_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return jsonb_build_object(
    'total_questions', (select count(*)::int from public.mr_questions),
    'total_versions', (select count(*)::int from public.mr_question_versions),
    'published_versions', (select count(*)::int from public.mr_question_versions where status = 'published'),
    'draft_versions', (select count(*)::int from public.mr_question_versions where status = 'draft'),
    'by_subject', coalesce((
      select jsonb_agg(jsonb_build_object('subject', s.subject, 'published', s.pub, 'draft', s.dft) order by s.subject)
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
      select jsonb_agg(jsonb_build_object('difficulty', d.difficulty, 'published', d.pub, 'draft', d.dft) order by d.difficulty)
      from (
        select q.difficulty,
               count(*) filter (where qv.status = 'published')::int as pub,
               count(*) filter (where qv.status = 'draft')::int as dft
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        group by q.difficulty
      ) d
    ), '[]'::jsonb),
    'distinct_question_duplicates', (
      select count(*)::int from (
        select lower(trim(stem))
        from public.mr_question_versions
        group by lower(trim(stem))
        having count(distinct question_id) > 1
      ) dups
    ),
    'version_history_pairs', (
      select count(*)::int from (
        select lower(trim(stem))
        from public.mr_question_versions
        group by lower(trim(stem))
        having count(*) > 1 and count(distinct question_id) = 1
      ) vers
    ),
    'missing_explanations', (
      select count(*)::int
      from public.mr_question_versions qv
      left join myrank_private.answer_keys k on k.question_version_id = qv.id
      where k.question_version_id is null or coalesce(char_length(trim(k.explanation)), 0) < 10
    )
  );
end $$;

-- Intelligent Practice Selector (distinct stems, unseen-first, zero answer-key exposure)
create or replace function public.select_intelligent_practice_set(
  p_subject text,
  p_difficulty text default null,
  p_limit integer default 5,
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
  v_lim integer := greatest(1, least(coalesce(p_limit, 5), 20));
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'version_id', chosen.id,
      'question_id', chosen.question_id,
      'subject', chosen.subject,
      'skill', chosen.skill,
      'difficulty', chosen.difficulty,
      'question_type', chosen.question_type,
      'stem', chosen.stem,
      'options', chosen.options,
      'seen_before', chosen.seen_before
    ))
    from (
      select * from (
        select distinct on (lower(trim(qv.stem)))
               qv.id, qv.question_id, q.subject, q.skill, q.difficulty, qv.question_type, qv.stem, qv.options,
               exists(
                 select 1 from public.mr_responses r
                 join public.mr_attempts a on a.id = r.attempt_id and a.learner_id = v_learner
                 where r.question_version_id = qv.id
               ) as seen_before
        from public.mr_question_versions qv
        join public.mr_questions q on q.id = qv.question_id
        where qv.status = 'published'
          and q.subject = p_subject
          and (p_difficulty is null or q.difficulty = p_difficulty)
        order by lower(trim(qv.stem)), qv.version desc
      ) dedup
      order by dedup.seen_before asc, random()
      limit v_lim
    ) chosen
  ), '[]'::jsonb);
end $$;

revoke all on function
  public.admin_get_question_bank_dashboard(),
  public.select_intelligent_practice_set(text, text, integer, uuid, text)
from public, anon, authenticated;

grant execute on function
  public.admin_get_question_bank_dashboard()
to authenticated;

grant execute on function
  public.select_intelligent_practice_set(text, text, integer, uuid, text)
to anon, authenticated;
