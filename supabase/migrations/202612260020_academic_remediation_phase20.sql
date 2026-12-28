-- Phase 20: Academic Remediation and Curriculum Alignment
-- Fixes Phase 19 Defects D1, D2, D3, D5, D6, D8 while keeping all 16 books strictly in draft.

-- 1. Fix D1: VR Book 1 Chapter 2 (verified hidden-word examples, zero drafting notes)
do $$
declare
  v_l uuid;
begin
  select l.id into v_l
  from public.mr_book_lessons l
  join public.mr_book_chapters c on c.id = l.chapter_id
  join public.mr_books b on b.id = c.book_id
  where b.subject = 'Verbal Reasoning' and b.book_number = 1 and c.chapter_number = 2;

  update public.mr_book_content_blocks
  set content = jsonb_build_object(
    'kind', 'concept_map',
    'title', 'Word-Boundary Scan: "stoP EARly" -> P-E-A-R',
    'left_label', 'End of Word 1 (P)',
    'right_label', 'Start of Word 2 (EAR)',
    'caption', 'Combine consecutive boundary letters without skipping or rearranging.'
  )
  where lesson_id = v_l and block_type = 'diagram';

  update public.mr_book_content_blocks
  set content = jsonb_build_object(
    'title', 'Worked Example: Hidden Four-Letter Word Across Two Words',
    'text', 'Find the four-letter word hidden across two consecutive words in: "Please stoP EARly today."',
    'steps', jsonb_build_array(
      'Scan the boundary between "Please" and "stop": e-s, se-s, ase-s (no real 4-letter word).',
      'Scan the boundary between "stop" and "early": take the final "p" of "stop" and the first three letters "ear" of "early".',
      'Joined in order: P-E-A-R forms the real English word PEAR.'
    )
  )
  where lesson_id = v_l and block_type = 'worked_example';

  update public.mr_book_content_blocks
  set content = jsonb_build_object(
    'text', 'Guided Practice: Find the four-letter word hidden across two consecutive words in "We can noW ESTimate the total distance." (Answer: WEST, formed from final "w" of "now" + "est" of "estimate".)'
  )
  where lesson_id = v_l and block_type = 'practice_question';
end $$;

-- 2. Fix D8: VR Book 1 Chapter 4 ("Noah.Noah" -> "Noah. Noah")
update public.mr_book_content_blocks blk
set content = replace(blk.content::text, 'Noah.Noah', 'Noah. Noah')::jsonb
from public.mr_book_lessons l
join public.mr_book_chapters c on c.id = l.chapter_id
join public.mr_books b on b.id = c.book_id
where blk.lesson_id = l.id
  and b.subject = 'Verbal Reasoning'
  and b.book_number = 1
  and c.chapter_number = 4
  and blk.content::text like '%Noah.Noah%';

-- 3. Fix D2: VR Book 3 Chapter 2 bracket knowledge check ((Left + Right) x 2)
update public.mr_book_content_blocks blk
set content = jsonb_build_object(
  'text', 'Knowledge Check: Examples: 8 [22] 3 and 9 [32] 7. Find 10 [ ? ] 4. (Rule: (Left + Right) x 2 -> (8+3)x2=22, (9+7)x2=32, so (10+4)x2 = 28.)'
)
from public.mr_book_lessons l
join public.mr_book_chapters c on c.id = l.chapter_id
join public.mr_books b on b.id = c.book_id
where blk.lesson_id = l.id
  and b.subject = 'Verbal Reasoning'
  and b.book_number = 3
  and c.chapter_number = 2
  and blk.block_type = 'knowledge_check';

-- 4. Fix D3: VR Book 3 Chapter 3 clean CLAP -> CAP & EAT -> LATE practice
update public.mr_book_content_blocks blk
set content = jsonb_build_object(
  'text', 'Guided Practice: Move one letter from CLAP to EAT so both leave real English words. (Move L from CLAP to leave CAP, then add L to EAT and rearrange to form LATE.)'
)
from public.mr_book_lessons l
join public.mr_book_chapters c on c.id = l.chapter_id
join public.mr_books b on b.id = c.book_id
where blk.lesson_id = l.id
  and b.subject = 'Verbal Reasoning'
  and b.book_number = 3
  and c.chapter_number = 3
  and blk.block_type = 'practice_question';

-- 5. Fix D5: Replace generic Book 1 titles with domain-specific Foundation titles
update public.mr_book_lessons l
set title = case
  when b.subject = 'Mathematics' and c.chapter_number = 1 then 'Place Value, Rounding & Six-Digit Numbers'
  when b.subject = 'Mathematics' and c.chapter_number = 2 then 'Equivalent Fractions, Simplifying & Bar Models'
  when b.subject = 'Mathematics' and c.chapter_number = 3 then 'Perimeter & Area of Rectilinear Shapes'
  when b.subject = 'Mathematics' and c.chapter_number = 4 then 'Foundation Word Problems & Inverse Checks'
  when b.subject = 'English' and c.chapter_number = 1 then 'Foundation Comprehension: Retrieval & Inference'
  when b.subject = 'English' and c.chapter_number = 2 then 'Foundation Vocabulary, Prefixes & Context'
  when b.subject = 'English' and c.chapter_number = 3 then 'Apostrophes, Speech & Simple Sentences'
  when b.subject = 'English' and c.chapter_number = 4 then 'British Spelling Rules & Homophones'
  when b.subject = 'Verbal Reasoning' and c.chapter_number = 1 then 'Alphabet Positions & Simple Letter Shifts'
  when b.subject = 'Verbal Reasoning' and c.chapter_number = 2 then 'Hidden Four-Letter Words & Compound Words'
  when b.subject = 'Verbal Reasoning' and c.chapter_number = 3 then 'Number Sequences & Word Analogies'
  when b.subject = 'Verbal Reasoning' and c.chapter_number = 4 then 'Deductive Logic & Ordering Grids'
  when b.subject = 'Non-Verbal Reasoning' and c.chapter_number = 1 then 'Visual Sequences & 90-Degree Rotations'
  when b.subject = 'Non-Verbal Reasoning' and c.chapter_number = 2 then 'Odd-One-Out & Reflection Symmetry'
  when b.subject = 'Non-Verbal Reasoning' and c.chapter_number = 3 then '3x3 Visual Matrices & Rule Matching'
  when b.subject = 'Non-Verbal Reasoning' and c.chapter_number = 4 then '2D Cube Nets & Opposite-Face Logic'
  else l.title
end
from public.mr_book_chapters c
join public.mr_books b on b.id = c.book_id
where l.chapter_id = c.id and b.book_number = 1;

-- 6. Fix D6: Map ALL 144 learning objectives across 36 weeks to their matching textbook lesson
insert into public.mr_book_curriculum_mappings (book_id, chapter_id, lesson_id, week_id, topic_id, objective_id)
select
  b.id as book_id,
  c.id as chapter_id,
  l.id as lesson_id,
  w.id as week_id,
  o.topic_id,
  o.id as objective_id
from public.mr_learning_objectives o
join public.mr_curriculum_weeks w on w.id = o.week_id
join public.mr_curriculum_topics t on t.id = o.topic_id
join public.mr_books b on b.subject = t.subject
  and b.book_number = case
    when w.week_number <= 8 then 1
    when w.week_number <= 18 then 2
    when w.week_number <= 28 then 3
    else 4
  end
join public.mr_book_chapters c on c.book_id = b.id
  and c.chapter_number = case
    when w.week_number <= 8 then ((w.week_number - 1) / 2) + 1
    when w.week_number <= 18 then least(4, ((w.week_number - 9) / 3) + 1)
    when w.week_number <= 28 then least(4, ((w.week_number - 19) / 3) + 1)
    else least(4, ((w.week_number - 29) / 2) + 1)
  end
join public.mr_book_lessons l on l.chapter_id = c.id
on conflict (lesson_id, objective_id) do nothing;
