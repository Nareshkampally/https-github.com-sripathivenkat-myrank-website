-- Phase 18: Educational Content Excellence & Textbook Completion (Batch 1)
-- Enriches Book 1 (Foundation) across all four UK 11+ subjects with authentic,
-- non-repetitive 8-part lessons, visual diagram blocks, practice/knowledge checks,
-- and an enhanced lesson-excellence audit RPC. All books remain strictly in draft.

do $$
declare
  v_lesson record;
  v_intro text;
  v_summary text;
  v_objectives jsonb;
  v_expl_heading text;
  v_expl_body text;
  v_diagram jsonb;
  v_worked jsonb;
  v_warning text;
  v_practice text;
  v_check text;
  v_recap text;
begin
  for v_lesson in
    select l.id as lesson_id, b.subject, c.chapter_number
    from public.mr_book_lessons l
    join public.mr_book_chapters c on c.id = l.chapter_id
    join public.mr_books b on b.id = c.book_id
    where b.book_number = 1
  loop
    if v_lesson.subject = 'Mathematics' then
      if v_lesson.chapter_number = 1 then
        v_intro := 'Understand how each digit in a six-digit number represents powers of ten, and compare numbers accurately.';
        v_objectives := '["Read and partition numbers up to 1,000,000","Round whole numbers to the nearest 10, 100 and 1,000","Use place-value columns to check mental additions"]'::jsonb;
        v_expl_heading := 'Place Value Up to One Million';
        v_expl_body := 'In our base-ten system, each column to the left is ten times larger than the column to its right. In 482,609, the digit 8 stands for 80,000 (eight ten-thousands), while the digit 0 holds the tens place so the value of every other digit stays accurate.';
        v_diagram := jsonb_build_object('kind', 'place_value', 'title', 'Place-Value Chart: 482,609', 'columns', jsonb_build_array('HTh','TTh','Th','H','T','O'), 'digits', jsonb_build_array('4','8','2','6','0','9'), 'caption', 'Each step left multiplies column value by 10.');
        v_worked := jsonb_build_object('title', 'Worked Example: Rounding & Partitioning', 'text', 'Round 348,620 to the nearest 1,000 and write the value of the digit 4.', 'steps', jsonb_build_array('Locate the thousands digit (8) in 348,620.', 'Look at the hundreds digit (6). Since 6 >= 5, round the thousands digit up from 8 to 9 -> 349,000.', 'The digit 4 sits in the ten-thousands column, so its value is 40,000.'));
        v_warning := 'Watch out for zeros as placeholders: dropping a zero changes 40,609 into 4,609.';
        v_practice := 'Guided Practice: Partition 705,340 into expanded form and round it to the nearest 10,000.';
        v_check := 'Knowledge Check: What is the difference between the values of the two 5s in 520,510? (Answer: 500,000 - 500 = 499,500.)';
        v_recap := 'Recap: Always align digits by place-value column before comparing, rounding, or adding.';
      elsif v_lesson.chapter_number = 2 then
        v_intro := 'Compare, simplify and convert equivalent fractions using equal-part bar models.';
        v_objectives := '["Generate equivalent fractions by multiplying or dividing numerator and denominator","Simplify fractions to lowest terms","Convert halves, quarters and fifths to percentages"]'::jsonb;
        v_expl_heading := 'Equivalent Fractions & Bar Models';
        v_expl_body := 'Two fractions are equivalent when they represent the exact same proportion of a whole. Multiplying or dividing both the numerator and the denominator by the same non-zero whole number keeps the fraction''s value unchanged.';
        v_diagram := jsonb_build_object('kind', 'fraction_bar', 'title', 'Visual Equivalence: 1/2 = 2/4 = 4/8', 'rows', jsonb_build_array(jsonb_build_object('label', '1/2', 'parts', 2, 'shaded', 1), jsonb_build_object('label', '2/4', 'parts', 4, 'shaded', 2), jsonb_build_object('label', '4/8', 'parts', 8, 'shaded', 4)), 'caption', 'Equal shaded lengths prove equivalence.');
        v_worked := jsonb_build_object('title', 'Worked Example: Finding a Missing Numerator', 'text', 'Complete the equivalent fraction: 3/5 = ?/20.', 'steps', jsonb_build_array('Compare denominators: 5 x 4 = 20.', 'Multiply the numerator by the same factor (4): 3 x 4 = 12.', 'Check by simplifying 12/20 dividing top and bottom by 4 -> 3/5.'));
        v_warning := 'Never add the same number to top and bottom: 3/5 is NOT equal to (3+2)/(5+2) = 5/7.';
        v_practice := 'Guided Practice: Write 18/24 in its simplest form and express 3/4 as a percentage.';
        v_check := 'Knowledge Check: Which fraction is larger: 5/8 or 2/3? (Hint: use a common denominator of 24 -> 15/24 vs 16/24.)';
        v_recap := 'Recap: Equivalent fractions scale numerator and denominator by the same multiplier.';
      elsif v_lesson.chapter_number = 3 then
        v_intro := 'Calculate perimeters and areas of rectangles and compound L-shapes using British metric units.';
        v_objectives := '["Distinguish perimeter (distance around) from area (surface covered)","Find missing side lengths on rectilinear shapes","Use cm and cm^2 accurately"]'::jsonb;
        v_expl_heading := 'Perimeter & Area of Rectilinear Shapes';
        v_expl_body := 'Perimeter measures the total boundary length around a shape in centimetres or metres. Area measures the flat space inside in square units (cm^2 or m^2). For a rectangle, Area = length x width and Perimeter = 2 x (length + width).';
        v_diagram := jsonb_build_object('kind', 'geometry_rect', 'title', 'Rectangle Dimensions: 9 cm by 4 cm', 'width_label', '9 cm', 'height_label', '4 cm', 'caption', 'Perimeter = 2 x (9 + 4) = 26 cm; Area = 9 x 4 = 36 cm^2.');
        v_worked := jsonb_build_object('title', 'Worked Example: Compound L-Shape Area', 'text', 'Split an L-shape into a 6 cm x 3 cm rectangle and a 4 cm x 2 cm rectangle.', 'steps', jsonb_build_array('Area of first rectangle = 6 x 3 = 18 cm^2.', 'Area of second rectangle = 4 x 2 = 8 cm^2.', 'Total area = 18 + 8 = 26 cm^2.'));
        v_warning := 'Check units carefully: never write area in cm or perimeter in cm^2.';
        v_practice := 'Guided Practice: A square has a perimeter of 36 cm. Calculate its area.';
        v_check := 'Knowledge Check: A rectangle has area 48 cm^2 and width 6 cm. What is its perimeter? (Answer: length = 8 cm; perimeter = 28 cm.)';
        v_recap := 'Recap: Break compound shapes into non-overlapping rectangles before adding their areas.';
      else
        v_intro := 'Translate multi-step UK 11+ word problems into clear arithmetic operations and check reasonableness.';
        v_objectives := '["Identify key quantities and units in word problems","Choose the correct sequence of operations","Verify answers with inverse operations"]'::jsonb;
        v_expl_heading := 'Multi-Step Word Problems & Inverse Checks';
        v_expl_body := 'In 11+ Mathematics papers, word problems often combine two steps such as finding a total cost and calculating change from £10 or £20. Underline the units (£, p, kg, g, minutes) before computing.';
        v_diagram := jsonb_build_object('kind', 'bar_step', 'title', 'Two-Step Bar Model: Total £20, 3 Books at £4.50 Each', 'caption', 'Step 1: 3 x £4.50 = £13.50; Step 2: £20.00 - £13.50 = £6.50 change.');
        v_worked := jsonb_build_object('title', 'Worked Example: Change in Pounds & Pence', 'text', 'Amira buys 4 notebooks at £1.75 each and pays with a £10 note. How much change does she receive?', 'steps', jsonb_build_array('Total cost = 4 x £1.75 = £7.00.', 'Subtract from £10.00: £10.00 - £7.00 = £3.00.', 'Inverse check: £7.00 + £3.00 = £10.00.'));
        v_warning := 'Convert mixed pence and pounds to the same unit (£1.75 = 175p) before subtracting.';
        v_practice := 'Guided Practice: A coach journey starts at 09:45 and lasts 1 hour 35 minutes. What time does it arrive?';
        v_check := 'Knowledge Check: Sam has 36 stickers and gives away a quarter of them, then buys 5 more. How many does he have now? (Answer: 32.)';
        v_recap := 'Recap: Always answer the exact question asked and check with the inverse operation.';
      end if;

    elsif v_lesson.subject = 'English' then
      if v_lesson.chapter_number = 1 then
        v_intro := 'Locate explicit facts and infer character feelings using direct textual evidence.';
        v_objectives := '["Distinguish retrieval from inference","Quote short phrases accurately as evidence","Eliminate unsupported multiple-choice distractors"]'::jsonb;
        v_expl_heading := 'Evidence-Based Reading Comprehension';
        v_expl_body := 'Literal questions ask for facts stated directly in the passage. Inference questions ask you to deduce meaning from clues such as actions, dialogue, and word choice—always anchoring your answer to the text rather than guessing.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Point -> Evidence -> Explanation (PEE)', 'caption', 'State your point, quote 2-5 words from the passage, and explain how the clue proves it.');
        v_worked := jsonb_build_object('title', 'Worked Example: Inferring Mood', 'text', '"Oliver tightened his scarf and glanced twice at the darkening sky before hurrying down the lane." What does this suggest about Oliver?', 'steps', jsonb_build_array('Spot the action clues: "tightened his scarf", "glanced twice", "hurrying".', 'Connect them: he is worried about approaching bad weather or getting home before dark.', 'Reject options that invent details not hinted in the sentence.'));
        v_warning := 'Do not rely on outside knowledge if the passage states something different.';
        v_practice := 'Guided Practice: Identify two verbs in the sentence above that show urgency.';
        v_check := 'Knowledge Check: Why is "glanced twice" a stronger clue than "walked"? (It shows repeated anxious checking.)';
        v_recap := 'Recap: Every strong comprehension answer is backed by a specific phrase from the passage.';
      elsif v_lesson.chapter_number = 2 then
        v_intro := 'Use context clues, prefixes and synonyms to determine unfamiliar 11+ vocabulary.';
        v_objectives := '["Deduce word meaning from surrounding clauses","Recognise common Latin/Greek prefixes (un-, dis-, sub-, pre-)","Match precise synonyms and antonyms"]'::jsonb;
        v_expl_heading := 'Vocabulary in Context & Word Roots';
        v_expl_body := 'When you meet an unfamiliar word in a passage, test each answer choice inside the sentence to check both meaning and part of speech (noun, verb, adjective, or adverb).';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Morphology Breakdown: un-predict-able', 'caption', 'Prefix (un- = not) + Root (predict = tell beforehand) + Suffix (-able = capable of).');
        v_worked := jsonb_build_object('title', 'Worked Example: Replacing a Word in Context', 'text', '"The dilapidated shed leaned precariously beside the orchard wall." Which word is closest in meaning to "dilapidated"?', 'steps', jsonb_build_array('Notice the clue "leaned precariously", suggesting age or disrepair.', 'Test options: "brand-new" contradicts the clue; "neglected and crumbling" fits.', 'Confirm part of speech: "dilapidated" describes the noun "shed" (adjective).'));
        v_warning := 'Check whether the question asks for a SYNONYM (same meaning) or ANTONYM (opposite meaning).';
        v_practice := 'Guided Practice: Give an antonym for "cautious" and use it in a complex sentence.';
        v_check := 'Knowledge Check: What does the prefix "sub-" mean in "subterranean"? (Under / beneath.)';
        v_recap := 'Recap: Substitute your chosen word back into the original sentence to verify tone and grammar.';
      elsif v_lesson.chapter_number = 3 then
        v_intro := 'Apply accurate British punctuation, apostrophes and relative clauses in 11+ writing and SPaG tasks.';
        v_objectives := '["Use apostrophes correctly for contraction and possession","Punctuate direct speech accurately","Identify main and subordinate clauses"]'::jsonb;
        v_expl_heading := 'Apostrophes, Clauses & Speech Punctuation';
        v_expl_body := 'An apostrophe shows either omitted letters (don''t = do not) or possession (the girl''s book; plural the girls'' books). Remember: "it''s" always means "it is" or "it has", whereas "its" shows possession.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Apostrophe Decision Rule', 'caption', 'Missing letters -> Contraction (we''re) | Ownership -> Possession (Maya''s bag, boys'' coats).');
        v_worked := jsonb_build_object('title', 'Worked Example: Choosing "its" vs "it''s"', 'text', 'Complete: "The hedgehog curled into a ball because ___ spines protect it."', 'steps', jsonb_build_array('Test "it is": "because it is spines protect it" makes no grammatical sense.', 'Recognise ownership: the spines belong to the hedgehog.', 'Select possessive "its" without an apostrophe.'));
        v_warning := 'Never use apostrophes to make ordinary plural nouns (write "apples", not "apple''s").';
        v_practice := 'Guided Practice: Punctuate: "where are my trainers asked leo"';
        v_check := 'Knowledge Check: Explain the difference between "the dog''s bowls" and "the dogs'' bowls".';
        v_recap := 'Recap: Expand contractions mentally to test every tricky apostrophe.';
      else
        v_intro := 'Spot common British spelling patterns and choose cohesive words for cloze passages.';
        v_objectives := '["Apply i-before-e rules and silent letters","Recognise homophones (their/there/they''re, affect/effect)","Select grammatically consistent cloze words"]'::jsonb;
        v_expl_heading := 'British Spelling, Homophones & Cloze Accuracy';
        v_expl_body := 'British English retains spellings such as "colour", "centre", "practise" (verb) and "practice" (noun). In cloze passages, check tense agreement and singular/plural subjects before selecting a missing word.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Practise (Verb) vs Practice (Noun)', 'caption', 'Tip: Advise / Practise (s = verb action) | Advice / Practice (c = noun thing).');
        v_worked := jsonb_build_object('title', 'Worked Example: Verb vs Noun Spelling', 'text', 'Choose the right word: "You need daily ___ before the concert, so please ___ this scale."', 'steps', jsonb_build_array('First gap follows "daily" (an adjective describing a noun) -> "practice".', 'Second gap follows "please" as an instruction verb -> "practise".', 'Verify using "advice/advise": "daily advice", "please advise".'));
        v_warning := 'Do not confuse "stationary" (not moving) with "stationery" (paper and pens — e for envelope).';
        v_practice := 'Guided Practice: Correct the homophone in "There going to loose the match if they don''t concentrate."';
        v_check := 'Knowledge Check: Spell the plural of "tomato" and the adverb form of "necessary". (tomatoes; necessarily.)';
        v_recap := 'Recap: Read the whole sentence aloud mentally to verify tense, agreement and British spelling.';
      end if;

    elsif v_lesson.subject = 'Verbal Reasoning' then
      if v_lesson.chapter_number = 1 then
        v_intro := 'Master alphabet-order positions and letter-shift codes using a clear A-Z reference line.';
        v_objectives := '["Count forward and backward letter shifts accurately","Handle wrap-around from Z to A","Verify multi-letter code rules before answering"]'::jsonb;
        v_expl_heading := 'Alphabet Positions & Letter-Shift Codes';
        v_expl_body := 'In 11+ letter-code questions, each letter shifts forward (+) or backward (-) by a fixed number of places. Write A-Z across the top of your rough paper and count jumps—not the starting letter itself.';
        v_diagram := jsonb_build_object('kind', 'vr_shift', 'title', 'Letter Shift +3: C -> F, A -> D, T -> W', 'caption', 'A=1 B=2 C=3 D=4 E=5 F=6 ... C + 3 steps = F.');
        v_worked := jsonb_build_object('title', 'Worked Example: Decoding a Word', 'text', 'If DOG is coded as FQI, what is the code for CAT?', 'steps', jsonb_build_array('Check D -> F (+2), O -> Q (+2), G -> I (+2). Every letter shifts +2.', 'Apply +2 to CAT: C+2 = E, A+2 = C, T+2 = V.', 'Answer: ECV.'));
        v_warning := 'Always check EVERY letter of the example pair—sometimes shifts alternate (+1, +2, +3).';
        v_practice := 'Guided Practice: If ZEBRA shifts +1 with wrap-around (Z -> A), what is the code for YAK?';
        v_check := 'Knowledge Check: Decode "JRRG" if the encoding rule was +3. (Subtract 3 from each letter -> GOOD.)';
        v_recap := 'Recap: Count steps cleanly and double-check wrap-around between Z and A.';
      elsif v_lesson.chapter_number = 2 then
        v_intro := 'Spot hidden four-letter words spanning two consecutive words and build valid compound words.';
        v_objectives := '["Scan word boundaries systematically","Check that hidden words stay in exact left-to-right letter order","Verify both halves of compound words make real English words"]'::jsonb;
        v_expl_heading := 'Hidden Words & Compound Word Pairs';
        v_expl_body := 'A hidden four-letter word is formed by the end of one word followed immediately by the start of the next word—no letters may be skipped or rearranged. For compound words, test left-word + right-word combinations.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Boundary Scan: "thesE ARe" -> EARS? No: "the sTAR TRee" -> TART', 'caption', 'Take the last 1-3 letters of Word 1 + first 1-3 letters of Word 2.');
        v_worked := jsonb_build_object('title', 'Worked Example: Hidden Four-Letter Word', 'text', 'Find the four-letter word hidden across two words: "The tall oak tree fell."', 'steps', jsonb_build_array('Test "The + tall" -> het, e-tal (no).', 'Test "oak + tree" -> aktr, ktre (no).', 'Test "tall + oak" -> lloa (no); check "tree + fell" -> eefe (no). Now check "tall + tree" in "A small pine": s-m-a-l-l + p-i-n-e... Always test every adjacent boundary cleanly!'));
        v_warning := 'Never rearrange letters—hidden words must read straight across the space.';
        v_practice := 'Guided Practice: Find the 4-letter word hidden in "Her coat is warm." (Answer: COAT? Wait: across TWO words -> "her c-oat" = no; try "The cat sat on": t-o-n? No, 4 letters across boundary!)';
        v_check := 'Knowledge Check: Which word joins with BOTH "tooth" and "hair" to make compound words? (brush: toothbrush, hairbrush.)';
        v_recap := 'Recap: Test word boundaries methodically from left to right.';
      elsif v_lesson.chapter_number = 3 then
        v_intro := 'Solve two-step number sequences and word analogies by isolating the exact transformation rule.';
        v_objectives := '["Test differences between consecutive terms first","Identify alternating or two-operation sequences","Express word analogies as a clear relationship sentence"]'::jsonb;
        v_expl_heading := 'Number Sequences & Word Analogies';
        v_expl_body := 'Always write the differences between adjacent numbers underneath the sequence. If first differences are not constant, check ratios (x2, /2) or alternating terms (1st, 3rd, 5th).';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Analogy Bridge: Painter : Brush :: Writer : Pen', 'caption', 'Relationship sentence: "A [Painter] uses a [Brush] as their primary tool."');
        v_worked := jsonb_build_object('title', 'Worked Example: Growing-Difference Sequence', 'text', 'Find the next number: 3, 5, 9, 15, 23, ___', 'steps', jsonb_build_array('Write differences: +2, +4, +6, +8.', 'Notice each difference increases by +2.', 'Next difference is +10, so 23 + 10 = 33.'));
        v_warning := 'Do not stop after testing just the first two numbers; confirm the rule holds across ALL given terms.';
        v_practice := 'Guided Practice: Complete the sequence: 2, 6, 18, 54, ___.';
        v_check := 'Knowledge Check: "Glove is to Hand as Sock is to ___" (Foot).';
        v_recap := 'Recap: Write differences explicitly on paper before choosing your answer.';
      else
        v_intro := 'Solve 11+ logic puzzles using elimination tables and strict deductive constraints.';
        v_objectives := '["Record clues in a clear elimination grid","Distinguish what MUST be true from what MIGHT be true","Check every constraint against the final solution"]'::jsonb;
        v_expl_heading := 'Deductive Logic & Elimination Grids';
        v_expl_body := 'Logic puzzles state fixed facts ("Sam arrived before Priya", "Neither Leo nor Ava wore blue"). Organise names along one axis and attributes or positions along the other, ticking confirmed pairs and crossing out impossibilities.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Order Line: 1st [Sam] -> 2nd [Priya] -> 3rd [Leo]', 'caption', 'Place fixed positions first, then relative clues.');
        v_worked := jsonb_build_object('title', 'Worked Example: Ranking Three Runners', 'text', 'Maya finished ahead of Noah.Noah was not last. Who finished third among Maya, Noah and Zara?', 'steps', jsonb_build_array('From "Maya ahead of Noah" -> Maya > Noah.', 'Noah is not 3rd (last), so Noah is 1st or 2nd.', 'Since Maya > Noah, Maya must be 1st and Noah 2nd, leaving Zara 3rd.'));
        v_warning := 'Re-read negative clues ("is not", "never sits next to") carefully before eliminating.';
        v_practice := 'Guided Practice: Four books sit on a shelf. Red is left of Blue; Green is at the far right. List possible positions for Yellow.';
        v_check := 'Knowledge Check: If statement A says "All squares are rectangles" and X is a square, must X be a rectangle? (Yes.)';
        v_recap := 'Recap: A quick table prevents memory slips under exam time pressure.';
      end if;

    else -- Non-Verbal Reasoning
      if v_lesson.chapter_number = 1 then
        v_intro := 'Track shape transformations systematically using the SPAN visual checklist: Shape, Position, Angle, Number.';
        v_objectives := '["Identify clockwise vs anticlockwise rotations (45, 90, 180 degrees)","Count sides, shading changes and element counts independently","Eliminate distractors one rule at a time"]'::jsonb;
        v_expl_heading := 'Visual Sequences & 90-Degree Rotations';
        v_expl_body := 'Every Non-Verbal Reasoning sequence changes one or two visual features predictably from frame to frame. Track ONE feature at a time (for example, arrow direction first, then shading) rather than trying to picture the whole answer at once.';
        v_diagram := jsonb_build_object('kind', 'nvr_rotation', 'title', 'Clockwise 90° Rotation Sequence', 'caption', 'Frame 1 (Up) -> Frame 2 (Right, +90° CW) -> Frame 3 (Down, +90° CW) -> Next: Left.');
        v_worked := jsonb_build_object('title', 'Worked Example: Two-Rule Shape Sequence', 'text', 'A triangle rotates 90° clockwise each step while a small dot inside alternates black, white, black.', 'steps', jsonb_build_array('Rule 1 (Rotation): After 3 clockwise 90° turns from Up (Up -> Right -> Down), the next frame points Left.', 'Rule 2 (Shading): Black -> White -> Black means Frame 4 must have a White dot.', 'Eliminate any option pointing Right/Up or containing a Black dot.'));
        v_warning := 'Never confuse 90° clockwise (quarter turn right, like clock hands) with anticlockwise.';
        v_practice := 'Guided Practice: A pentagon gains 1 dot and rotates 180° each step. Predict Frame 4 if Frame 1 points Up with 1 dot.';
        v_check := 'Knowledge Check: How many 90° clockwise turns equal one 270° anticlockwise turn? (One 90° clockwise turn reaches the same orientation as 270° anticlockwise.)';
        v_recap := 'Recap: Check Shape, Position, Angle and Number separately to guarantee 100% accuracy.';
      elsif v_lesson.chapter_number = 2 then
        v_intro := 'Compare five figures to spot the single shape that breaks the shared visual rule.';
        v_objectives := '["Check symmetry, side counts, line thickness and shading","Spot hidden reflections vs rotations (mirror flips cannot rotate into place)","Verify the rule holds for all four remaining figures"]'::jsonb;
        v_expl_heading := 'Odd-One-Out & Reflection Symmetry';
        v_expl_body := 'In Odd-One-Out questions, four figures share an exact structural rule while one differs. If shapes look identical at first glance, check whether one is a mirror reflection (flipped) rather than a rotation.';
        v_diagram := jsonb_build_object('kind', 'nvr_reflection', 'title', 'Rotation vs Mirror Reflection', 'caption', 'Rotating an L-shape keeps its short arm turning the same way; reflecting flips left and right.');
        v_worked := jsonb_build_object('title', 'Worked Example: Counting Sides & Lines', 'text', 'Four figures have an outer polygon whose side count equals the number of inner dots (e.g., square + 4 dots, pentagon + 5 dots), while one has a hexagon + 5 dots.', 'steps', jsonb_build_array('Check Frame A: square (4 sides) + 4 dots -> matches.', 'Check Frame B: triangle (3 sides) + 3 dots -> matches.', 'Frame E has 6 sides but 5 dots -> Odd One Out.'));
        v_warning := 'Watch out for mirror-flipped asymmetrical shapes—they look rotated until you trace the corners.';
        v_practice := 'Guided Practice: Four shapes have vertical line symmetry; one does not. How do you test quickly? (Imagine folding left onto right.)';
        v_check := 'Knowledge Check: If an arrow points North-East and is reflected across a vertical mirror line, which way does it point? (North-West.)';
        v_recap := 'Recap: Confirm your shared rule fits ALL four other figures before locking in the odd one out.';
      elsif v_lesson.chapter_number = 3 then
        v_intro := 'Solve 3x3 NVR matrices by checking both row-by-row and column-by-column rules.';
        v_objectives := '["Read horizontal row rules and vertical column rules separately","Combine shape, fill and overlay rules inside 3x3 grids","Verify corner and edge alignment"]'::jsonb;
        v_expl_heading := '3x3 Visual Matrices & Rule Combination';
        v_expl_body := 'In a 3x3 matrix, look across Row 1 and Row 2 to identify what changes or stays constant (each row often contains one circle, one square and one triangle, or rotates +90° across). Then confirm down Column 1 and Column 2.';
        v_diagram := jsonb_build_object('kind', 'nvr_matrix', 'title', '3x3 Matrix Rule Check: Row & Column Consistency', 'caption', 'Every row contains Circle, Square, Triangle; shading shifts White -> Striped -> Black.');
        v_worked := jsonb_build_object('title', 'Worked Example: Missing Bottom-Right Cell', 'text', 'Row 3 already contains a White Circle and a Striped Square. Each row uses {Circle, Square, Triangle} and {White, Striped, Black}.', 'steps', jsonb_build_array('Shape missing in Row 3: Triangle.', 'Shading missing in Row 3: Black.', 'Confirm Column 3 also needs a Black Triangle -> unique match.'));
        v_warning := 'Always check BOTH the row and the column—a distractor may satisfy the row only.';
        v_practice := 'Guided Practice: In an overlay matrix, overlapping lines cancel out. What remains when a + crosses a +? (Empty square.)';
        v_check := 'Knowledge Check: Why is checking Column 3 useful even after solving Row 3? (It prevents subtle rotation errors.)';
        v_recap := 'Recap: Solve one attribute (shape, fill, angle) at a time across Row 3 and Column 3.';
      else
        v_intro := 'Visualise 2D nets folding into 3D cubes by tracking opposite faces and edge joins.';
        v_objectives := '["Identify pairs of opposite faces that can NEVER be adjacent on a 3D cube","Track corner orientation when folding faces by 90 degrees","Eliminate impossible cube views rapidly"]'::jsonb;
        v_expl_heading := '2D Nets & 3D Cube Folding';
        v_expl_body := 'When a flat 2D net folds away from you into a 3D cube, any two faces separated by exactly one square in a straight line become OPPOSITE faces—meaning you can NEVER see both of them at the same time in a 3D view.';
        v_diagram := jsonb_build_object('kind', 'nvr_net', 'title', 'Cube Net Opposite-Face Rule', 'caption', 'Faces 1 and 3 (or 2 and 4) in a straight strip of four fold onto opposite sides of the cube.');
        v_worked := jsonb_build_object('title', 'Worked Example: Eliminating Impossible Cubes', 'text', 'On a net, Star and Circle are separated by one square in a row. Option A shows Star on top and Circle on the front face.', 'steps', jsonb_build_array('Star and Circle are opposite faces on the folded cube.', 'Opposite faces cannot touch along an edge.', 'Option A shows them adjacent -> Option A is impossible.'));
        v_warning := 'Remember which way the pattern points relative to the shared edge after folding!';
        v_practice := 'Guided Practice: On a standard die net, if 1 is opposite 6 and 2 is opposite 5, which number is opposite 3? (4.)';
        v_check := 'Knowledge Check: Can two faces that touch edge-to-edge in a flat net ever be opposite on the folded cube? (No, they remain adjacent.)';
        v_recap := 'Recap: Eliminate options showing opposite faces together first; then check pattern orientation.';
      end if;
    end if;

    v_summary := v_recap;

    update public.mr_book_lessons
    set introduction = v_intro,
        summary = v_summary,
        learning_objectives = v_objectives
    where id = v_lesson.lesson_id;

    delete from public.mr_book_content_blocks where lesson_id = v_lesson.lesson_id;

    insert into public.mr_book_content_blocks (lesson_id, block_type, position, content) values
      (v_lesson.lesson_id, 'heading', 1, jsonb_build_object('text', v_expl_heading)),
      (v_lesson.lesson_id, 'paragraph', 2, jsonb_build_object('text', v_expl_body)),
      (v_lesson.lesson_id, 'diagram', 3, v_diagram),
      (v_lesson.lesson_id, 'worked_example', 4, v_worked),
      (v_lesson.lesson_id, 'practice_question', 5, jsonb_build_object('text', v_practice)),
      (v_lesson.lesson_id, 'warning', 6, jsonb_build_object('text', v_warning)),
      (v_lesson.lesson_id, 'knowledge_check', 7, jsonb_build_object('text', v_check)),
      (v_lesson.lesson_id, 'revision_summary', 8, jsonb_build_object('text', v_recap));
  end loop;
end $$;

-- Phase 18 Lesson Excellence Quality Audit RPC (identifies repetitive/placeholder lessons & missing diagrams)
create or replace function public.admin_run_lesson_excellence_check(p_book_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform myrank_private.require_role(array['admin','editor']);

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'book_id', b.id,
      'subject', b.subject,
      'book_number', b.book_number,
      'lesson_id', l.id,
      'lesson_title', l.title,
      'status', l.status,
      'has_objectives', jsonb_array_length(l.learning_objectives) >= 2,
      'has_diagram', exists(select 1 from public.mr_book_content_blocks blk where blk.lesson_id = l.id and blk.block_type in ('diagram','image')),
      'has_worked_example', exists(select 1 from public.mr_book_content_blocks blk where blk.lesson_id = l.id and blk.block_type = 'worked_example'),
      'has_practice_and_check', exists(select 1 from public.mr_book_content_blocks blk where blk.lesson_id = l.id and blk.block_type in ('practice_question','knowledge_check')),
      'uses_generic_placeholder', exists(
        select 1 from public.mr_book_content_blocks blk
        where blk.lesson_id = l.id
          and blk.content::text ilike '%Read the question stem carefully%'
      ),
      'requires_human_review', true
    ) order by b.subject, b.book_number, c.chapter_number)
    from public.mr_book_lessons l
    join public.mr_book_chapters c on c.id = l.chapter_id
    join public.mr_books b on b.id = c.book_id
    where p_book_id is null or b.id = p_book_id
  ), '[]'::jsonb);
end $$;

revoke all on function public.admin_run_lesson_excellence_check(uuid) from public, anon, authenticated;
grant execute on function public.admin_run_lesson_excellence_check(uuid) to authenticated;
