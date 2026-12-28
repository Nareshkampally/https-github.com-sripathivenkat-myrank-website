-- Phase 18 Batch 2: Book 2 (Core Skills) Full Educational Content Development
-- Authors 16 distinct, progressive UK 11+ (Years 5-6) lessons across all 4 subjects
-- following the mandatory 8-part lesson standard. All 16 books remain in draft.

do $$
declare
  v_lesson record;
  v_title text;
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
    where b.book_number = 2
  loop
    if v_lesson.subject = 'Mathematics' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Core Arithmetic: Four Operations & Mental Strategies';
        v_intro := 'Multiply and divide larger whole numbers fluently using compensation, factors and written column checks.';
        v_objectives := '["Use partitioning and compensation for rapid mental multiplication","Apply short division with remainders as fractions or decimals","Estimate magnitude before selecting an 11+ answer"]'::jsonb;
        v_expl_heading := 'Efficient Mental & Written Calculation';
        v_expl_body := 'Under 11+ time limits, multiplying by 19 is faster as (x 20) minus (x 1), and multiplying by 25 is (x 100) divided by 4. Use estimation (rounding both numbers to 1 significant figure) to reject unreasonable distractors immediately.';
        v_diagram := jsonb_build_object('kind', 'number_line', 'title', 'Mental Compensation: 48 x 19 = (48 x 20) - 48', 'caption', 'Multiply by 20 (960) then step back 48 to reach 912.');
        v_worked := jsonb_build_object('title', 'Worked Example: Division with Remainder', 'text', 'Calculate 2,618 ÷ 14 using factor pairs.', 'steps', jsonb_build_array('Split ÷ 14 into ÷ 2 then ÷ 7.', '2,618 ÷ 2 = 1,309.', '1,309 ÷ 7: 700 ÷ 7 = 100; 560 ÷ 7 = 80; 49 ÷ 7 = 7 -> 187.'));
        v_warning := 'Never divide left-to-right digit by digit without carrying the remainder into the next column.';
        v_practice := 'Guided Practice: Compute 36 x 25 mentally, then calculate 4,368 ÷ 12.';
        v_check := 'Knowledge Check: What is 64 x 19? (64 x 20 - 64 = 1,280 - 64 = 1,216.)';
        v_recap := 'Recap: Factor pairs and compensation turn awkward two-digit calculations into quick mental steps.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Fraction Operations & Comparing Mixed Numbers';
        v_intro := 'Add, subtract and compare fractions with different denominators and mixed numbers.';
        v_objectives := '["Find lowest common denominators cleanly","Convert between improper fractions and mixed numbers","Multiply proper fractions by whole numbers"]'::jsonb;
        v_expl_heading := 'Adding & Subtracting Fractions with Different Denominators';
        v_expl_body := 'Before adding or subtracting unlike fractions, convert both to equivalent fractions sharing the lowest common multiple (LCM) of their denominators. For mixed numbers, either convert to improper fractions or operate on whole parts and fraction parts carefully.';
        v_diagram := jsonb_build_object('kind', 'fraction_bar', 'title', 'Common Denominator Model: 2/3 + 1/4 = 8/12 + 3/12 = 11/12', 'caption', 'Twelfths allow thirds and quarters to align into equal-sized parts.');
        v_worked := jsonb_build_object('title', 'Worked Example: Subtracting Mixed Numbers', 'text', 'Work out 3 1/4 - 1 2/3.', 'steps', jsonb_build_array('Rewrite as improper fractions: 13/4 - 5/3.', 'Common denominator is 12: 39/12 - 20/12 = 19/12.', 'Convert back to a mixed number: 1 7/12.'));
        v_warning := 'Do not subtract denominators (3/4 - 1/2 is NOT 2/2). Always convert to a common denominator first.';
        v_practice := 'Guided Practice: Arrange 5/6, 7/9 and 3/4 in ascending order.';
        v_check := 'Knowledge Check: What is 2 2/5 + 1 3/4? (4 3/20.)';
        v_recap := 'Recap: Convert to improper fractions when borrowing would otherwise be needed in subtraction.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Decimals, Percentages & Reverse Percentage Problems';
        v_intro := 'Convert fluently between fractions, decimals and percentages and solve percentage increase and decrease questions.';
        v_objectives := '["Convert decimals, percentages and fractions fluently","Find 10%, 5% and 1% to build any percentage","Calculate percentage discounts in money contexts"]'::jsonb;
        v_expl_heading := 'Connecting Decimals, Fractions & Percentages';
        v_expl_body := 'Percent means "out of 100". Finding 10% (divide by 10), 5% (half of 10%) and 1% (divide by 100) lets you build 15%, 17.5% or 35% mentally without calculator errors.';
        v_diagram := jsonb_build_object('kind', 'number_line', 'title', 'Decimal-Percentage Equivalence Line (0 to 1)', 'caption', '0.25 = 25% = 1/4 | 0.5 = 50% = 1/2 | 0.75 = 75% = 3/4.');
        v_worked := jsonb_build_object('title', 'Worked Example: Discounted Price', 'text', 'A coat costs £64 and is reduced by 15% in a sale. What is the sale price?', 'steps', jsonb_build_array('Find 10% of £64 = £6.40.', 'Find 5% (half of 10%) = £3.20, so 15% = £6.40 + £3.20 = £9.60.', 'Subtract the discount: £64.00 - £9.60 = £54.40.'));
        v_warning := 'Check whether the question asks for the DISCOUNT (£9.60) or the NEW PRICE (£54.40).';
        v_practice := 'Guided Practice: Express 0.375 as a simplified fraction and as a percentage.';
        v_check := 'Knowledge Check: A book rises from £12 to £15. What is the percentage increase? (3/12 = 1/4 = 25%.)';
        v_recap := 'Recap: 10%, 5% and 1% building blocks solve almost every 11+ percentage problem.';
      else
        v_title := 'Angles, Polygons & Compound Measurement Reasoning';
        v_intro := 'Apply angle rules on straight lines, around points and inside triangles alongside metric unit conversions.';
        v_objectives := '["Calculate missing angles on a straight line (180°) and around a point (360°)","Use interior angle sums of triangles (180°) and quadrilaterals (360°)","Convert km, m, cm, mm, kg, g and litres accurately"]'::jsonb;
        v_expl_heading := 'Angle Relationships & Metric Conversions';
        v_expl_body := 'Angles on a straight line always total 180°, angles around a full turn total 360°, and the three interior angles inside any triangle total 180°. When converting metric units, multiply by 10, 100 or 1,000 when moving to smaller units.';
        v_diagram := jsonb_build_object('kind', 'geometry_angles', 'title', 'Angles on a Straight Line Sum to 180°', 'caption', '128° + ? = 180°, so the missing adjacent angle is 52°.');
        v_worked := jsonb_build_object('title', 'Worked Example: Isosceles Triangle Angles', 'text', 'One base angle of an isosceles triangle is 58°. Find the top (apex) angle.', 'steps', jsonb_build_array('Both base angles in an isosceles triangle are equal: 58° + 58° = 116°.', 'Subtract from 180°: 180° - 116° = 64°.', 'Check total: 58° + 58° + 64° = 180°.'));
        v_warning := 'Read carefully whether the given angle in an isosceles triangle is the apex angle or one of the two equal base angles.';
        v_practice := 'Guided Practice: A jug holds 2.4 litres of juice. How many 150 ml cups can be filled completely?';
        v_check := 'Knowledge Check: Three angles around a point measure 145°, 95° and x°. Find x. (360 - 240 = 120°.)';
        v_recap := 'Recap: Write the angle-sum total (180° or 360°) first before subtracting known angles.';
      end if;

    elsif v_lesson.subject = 'English' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Core Comprehension: Inference, Tone & Textual Evidence';
        v_intro := 'Interpret subtle mood shifts and implicit character motives across classic and modern UK 11+ prose.';
        v_objectives := '["Track shifts in atmosphere across a paragraph","Distinguish what a character says from what they truly feel","Support multi-mark answers with two distinct pieces of evidence"]'::jsonb;
        v_expl_heading := 'Reading Between the Lines';
        v_expl_body := 'Authors often reveal nervousness or relief through physical reactions and sentence length rather than stating "she was scared". Short sentences speed up tension; longer descriptive clauses slow the pace and build atmosphere.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Inference Chain', 'left_label', 'Textual Clue', 'right_label', 'Deduced Motive', 'caption', 'Combine concrete action verbs with punctuation cues (dashes, ellipses).');
        v_worked := jsonb_build_object('title', 'Worked Example: Inferring Reluctance', 'text', 'Passage: "Clara lingered by the iron gate, smoothing her cuffs three times before finally lifting the latch with a sigh." Why did Clara pause?', 'steps', jsonb_build_array('Note delay verbs: "lingered", "before finally lifting".', 'Note self-soothing gesture: "smoothing her cuffs three times" + "with a sigh".', 'Conclude she feels reluctant or apprehensive about entering, not physically stuck.'));
        v_warning := 'Avoid choosing an option just because it repeats a word from the passage—check the overall meaning.';
        v_practice := 'Guided Practice: In the sentence above, identify how the adverb "finally" reinforces Clara''s hesitation.';
        v_check := 'Knowledge Check: What effect do three short two-word sentences in a row usually create? (Urgency or heightened tension.)';
        v_recap := 'Recap: Quote short phrases (2-5 words) and explain what they imply.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Precision Vocabulary: Nuance, Prefixes & Antonyms';
        v_intro := 'Distinguish shades of meaning between near-synonyms and decode unfamiliar formal vocabulary.';
        v_objectives := '["Recognise subtle intensity differences (e.g. annoyed vs incandescent)","Use Latin roots (-ject, -port, -spect) to unlock unfamiliar words","Select exact antonyms matching word class"]'::jsonb;
        v_expl_heading := 'Nuance, Word Roots & Antonym Pairs';
        v_expl_body := 'Two words may share a broad topic yet differ sharply in intensity or tone ("thrifty" is positive; "miserly" is negative). Knowing roots such as "bene-" (good) and "mal-" (bad) helps eliminate wrong options rapidly.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Root Decoding: Benevolent vs Malevolent', 'left_label', 'bene- (good)', 'right_label', 'mal- (bad)', 'caption', 'Benevolent = kind/well-wishing; Malevolent = wishing harm.');
        v_worked := jsonb_build_object('title', 'Worked Example: Nuance in Context', 'text', 'Passage: "The headteacher gave a terse reply and closed the ledger." Closest meaning to "terse"?', 'steps', jsonb_build_array('Context clue: closing the ledger abruptly signals briefness, not warmth.', '"Friendly" and "chatty" are opposite in tone.', '"Curt and abrupt" matches both brevity and sharp tone.'));
        v_warning := 'Make sure a synonym matches the word class: an adjective must be replaced by an adjective.';
        v_practice := 'Guided Practice: Explain the difference in tone between "confident" and "arrogant".';
        v_check := 'Knowledge Check: Which word is the antonym of "scarce": rare, plentiful, fragile, hidden? (Plentiful.)';
        v_recap := 'Recap: Test every candidate inside the original sentence to check both tone and grammar.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Grammar & Punctuation: Clauses, Semicolons & Tense';
        v_intro := 'Analyse complex sentences using subordinating conjunctions, relative pronouns, semicolons and colons.';
        v_objectives := '["Join closely linked main clauses with a semicolon","Distinguish relative clauses from adverbial clauses","Maintain consistent tense across complex sentences"]'::jsonb;
        v_expl_heading := 'Mastering Complex Sentence Punctuation';
        v_expl_body := 'A semicolon (;) joins two complete main clauses that share a closely connected idea, without a coordinating conjunction. A colon (:) introduces an explanation, example or list after a complete main clause.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Semicolon Balance Rule', 'left_label', 'Main Clause 1', 'right_label', 'Main Clause 2', 'caption', 'Example: "The bell rang; everyone hurried inside." Both sides must stand alone.');
        v_worked := jsonb_build_object('title', 'Worked Example: Spotting a Comma Splice', 'text', 'Correct the error: "The train was delayed, we waited on platform four."', 'steps', jsonb_build_array('"The train was delayed" and "we waited on platform four" are both full sentences.', 'Joining two full sentences with only a comma creates a comma splice.', 'Replace the comma with a semicolon (";"), full stop, or ", so ".'));
        v_warning := 'Never use a semicolon before "but" or "and" unless separating long list items that already contain commas.';
        v_practice := 'Guided Practice: Rewrite as one sentence using a relative pronoun ("which" or "who"): "Maya solved the riddle. It had puzzled the class."';
        v_check := 'Knowledge Check: Which sentence uses a colon correctly? ("We packed three items: maps, compasses and torches.")';
        v_recap := 'Recap: Check whether both halves around a semicolon can stand independently as sentences.';
      else
        v_title := 'Cloze Passages & Identifying Author Intent';
        v_intro := 'Select cohesive vocabulary in timed cloze passages and identify why a writer uses figurative language.';
        v_objectives := '["Use grammatical clues (prepositions, tense, agreement) in cloze gaps","Identify metaphors, personification and similes","Explain what effect imagery creates for the reader"]'::jsonb;
        v_expl_heading := 'Cohesion in Cloze & Figurative Effect';
        v_expl_body := 'Authors choose figurative language deliberately: personification gives human actions to nature ("the wind whispered warnings"), while metaphors make direct comparisons. In cloze tasks, read one sentence ahead and one behind the gap before deciding.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Cloze Context Window', 'left_label', 'Prior Clue', 'right_label', 'Following Cue', 'caption', 'Check meaning AND following prepositions (e.g. "insisted ON", "capable OF").');
        v_worked := jsonb_build_object('title', 'Worked Example: Author Intent', 'text', '"The ancient clock tower frowned down upon the bustling market square." Why does the author use "frowned down"?', 'steps', jsonb_build_array('Identify technique: personification (clock tower given human face/expression).', 'Contrast calm/solemn tower against "bustling" market.', 'Explain effect: makes the tower feel watchful, stern and imposing.'));
        v_warning := 'Never write vague statements like "it creates a good image in the reader''s head"—name the exact feeling or picture.';
        v_practice := 'Guided Practice: Fill the gap: "Although the climb was exhausting, the view from the summit was ___." (rewarding / tedious / bleak).';
        v_check := 'Knowledge Check: What technique is "as silent as snowfall"? (Simile, comparing two things using "as".)';
        v_recap := 'Recap: Link every technique to its specific mood or picture in the reader''s mind.';
      end if;

    elsif v_lesson.subject = 'Verbal Reasoning' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Alternating Alphabet Sequences & Pair Relationships';
        v_intro := 'Solve double-letter and alternating alphabetical series cleanly using A-Z position arithmetic.';
        v_objectives := '["Track first and second letters separately in letter-pair sequences","Identify alternating +forward / -backward patterns","Check wrap-around from A to Z and Z to A"]'::jsonb;
        v_expl_heading := 'Two-Track Letter-Pair Sequences';
        v_expl_body := 'In 11+ sequences like AZ, CX, EV, GT, ___, solve the FIRST letters as one sequence (A, C, E, G -> +2 -> I) and the SECOND letters as an independent sequence (Z, X, V, T -> -2 -> R). Never blend the two tracks together.';
        v_diagram := jsonb_build_object('kind', 'vr_cipher', 'title', 'Track 1 (+2) & Track 2 (-2) Separation', 'caption', 'A->C->E->G->I (+2) | Z->X->V->T->R (-2) -> Next pair: IR.');
        v_worked := jsonb_build_object('title', 'Worked Example: Mixed Forward & Backward Pair', 'text', 'Find the next pair: BD, EG, HJ, KM, ___', 'steps', jsonb_build_array('Track 1 (first letters): B -> E (+3), E -> H (+3), H -> K (+3). Next: K + 3 = N.', 'Track 2 (second letters): D -> G (+3), G -> J (+3), J -> M (+3). Next: M + 3 = P.', 'Combine both tracks cleanly: NP.'));
        v_warning := 'Always count steps from the letter AFTER the starting letter (B to E is C, D, E = 3 steps).';
        v_practice := 'Guided Practice: Complete the sequence: ZA, XC, VE, TG, ___.';
        v_check := 'Knowledge Check: What comes next in MN, KP, IR, GT, ___? (Track 1: -2 -> E; Track 2: +2 -> V -> EV.)';
        v_recap := 'Recap: Split letter pairs into Track 1 and Track 2 on rough paper every time.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Number-to-Word Codes & Paired Decoding';
        v_intro := 'Match digits to letters across three coded words to decode new words accurately without guessing.';
        v_objectives := '["Align coded words by shared repeated digits or letter positions","Identify unaligned word orders when codes are scrambled","Verify every decoded letter position"]'::jsonb;
        v_expl_heading := 'Solving 3-Word Digit-to-Letter Codes';
        v_expl_body := 'When three words correspond to three number codes (not necessarily in the same order), count shared letters such as repeated vowels or matching starting/ending letters to link each word to its exact number code.';
        v_diagram := jsonb_build_object('kind', 'vr_cipher', 'title', 'Frequency Matching: Repeated Letter E -> Repeated Digit 4', 'caption', 'TREE = 7244 matches because the last two digits (4, 4) match E, E.');
        v_worked := jsonb_build_object('title', 'Worked Example: Matching Scrambled Codes', 'text', 'Words: LATE, TALE, TEAM | Codes (not in order): 3512, 1523, 5346. Find the code for MEAL.', 'steps', jsonb_build_array('Only TEAM ends with M and has letter M? Notice 5346 contains 4 and 6 once, whereas 3512 and 1523 share digits {1,2,3,5} like LATE & TALE.', 'Compare LATE and TALE: positions 2 and 4 match (A, E -> 5, 2 or 3). In 3512 and 1523, positions 2 and 4 are 5 and 2/3 -> T=1 or 3, L=3 or 1.', 'Since TALE starts with T and LATE starts with L, if E=2, A=5, T=3, L=1 -> LATE=1532? Use exact position alignment: TALE=3512, LATE=1532... Check position by position before decoding MEAL!'));
        v_warning := 'Never assume the first word in the list matches the first code—always prove it by repeated letters.';
        v_practice := 'Guided Practice: If STOP = 4825 and POTS = 5284, what is the code for TOP? (825.)';
        v_check := 'Knowledge Check: Why is counting unique letters the fastest first step in 3-word codes? (It isolates the outlier word immediately.)';
        v_recap := 'Recap: Match repeated patterns and unique letters first, then read off each digit cleanly.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Verbal Analogies & Dual-Meaning Words';
        v_intro := 'Solve two-pair analogies and identify words that share meanings with two distinct synonym pairs.';
        v_objectives := '["Preserve relationship direction (cause->effect vs effect->cause)","Spot homographs that fit two unrelated clue brackets","Test both meanings inside short sentences"]'::jsonb;
        v_expl_heading := 'Analogy Direction & Homograph Bridges';
        v_expl_body := 'In "[word] is to [word] as [word] is to [word]", direction matters: "Acorn : Oak" (seed to tree) matches "Cygnet : Swan" (young to adult), NOT "Sheep : Lamb". For two-bracket word questions, find one word matching both meanings (e.g., "bark" = tree skin AND dog sound).';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Homograph Bridge: (tree skin) [BARK] (dog sound)', 'left_label', 'Tree Outer Layer', 'right_label', 'Dog Sound', 'caption', 'One spelling connects two completely different meanings.');
        v_worked := jsonb_build_object('title', 'Worked Example: Dual-Meaning Word', 'text', 'Choose one word matching BOTH pairs: (vessel, boat) and (send, dispatch).', 'steps', jsonb_build_array('Synonyms for (vessel, boat): craft, barge, ship.', 'Synonyms for (send, dispatch): post, deliver, ship.', '"Ship" works as both a noun (boat) and a verb (send) -> Answer: SHIP.'));
        v_warning := 'Check that your chosen word matches BOTH meanings equally strongly—not just one bracket.';
        v_practice := 'Guided Practice: Complete: Author is to Book as Composer is to ___ (Symphony / Violin / Stage).';
        v_check := 'Knowledge Check: Which word means BOTH "a season" and "to drop down"? (Fall.)';
        v_recap := 'Recap: State the exact relationship sentence before scanning multiple-choice options.';
      else
        v_title := 'Classification, Word Groups & Statement Logic';
        v_intro := 'Identify odd-words-out by category precision and evaluate compound "if / only if" logic statements.';
        v_objectives := '["Find the tightest shared category linking four out of five words","Evaluate deductive statements without assuming unstated facts","Check counterexamples to test whether a conclusion MUST follow"]'::jsonb;
        v_expl_heading := 'Category Precision & Deductive Validity';
        v_expl_body := 'When picking TWO words that do not belong to a group of five, three words will share a specific feature (such as "prime numbers", "brass instruments" or "synonyms of quiet"). In logic deductions, only conclude what is guaranteed by the clues—never assume "some" means "all".';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Venn Logic Check: All Roses Are Flowers -> Some Flowers Are Roses', 'left_label', 'All Roses', 'right_label', 'Subset of Flowers', 'caption', '"All A are B" does NOT prove "All B are A".');
        v_worked := jsonb_build_object('title', 'Worked Example: Tightest Group Match', 'text', 'Select the two odd words out: (Oak, Pine, Daisy, Birch, Rose).', 'steps', jsonb_build_array('Oak, Pine and Birch are all trees.', 'Daisy and Rose are flowering plants (not trees).', 'Odd pair out: Daisy and Rose.'));
        v_warning := 'Do not pick a broad link like "living things" if three items share a much tighter link like "trees".';
        v_practice := 'Guided Practice: Every Monday club meets in Room 4. Today is Tuesday. Can we deduce club is meeting in Room 2? (No—insufficient evidence.)';
        v_check := 'Knowledge Check: Pick the two odd words out: (Violin, Cello, Flute, Viola, Trumpet). (Flute and Trumpet — not string instruments.)';
        v_recap := 'Recap: Look for the tightest, most specific rule linking the core group.';
      end if;

    else -- Non-Verbal Reasoning
      if v_lesson.chapter_number = 1 then
        v_title := 'Combined Rotation & Mirror Reflection Transformations';
        v_intro := 'Distinguish combined rotations (90°, 180°, 270°) from horizontal and vertical mirror reflections.';
        v_objectives := '["Predict asymmetric shape orientation after vertical or horizontal reflection","Combine rotation followed by reflection accurately","Spot flipped corners that cannot be produced by rotation alone"]'::jsonb;
        v_expl_heading := 'Reflection Across Vertical & Horizontal Axes';
        v_expl_body := 'A reflection flips a figure across a mirror line so points close to the mirror stay close to the mirror, while left and right (or top and bottom) swap. Unlike rotation, reflection reverses handedness (clockwise arrow spirals turn anticlockwise).';
        v_diagram := jsonb_build_object('kind', 'nvr_reflection', 'title', 'Vertical Mirror Reflection of Asymmetric L-Shape', 'caption', 'Notice the short foot points TOWARD the dashed mirror line on both left and right.');
        v_worked := jsonb_build_object('title', 'Worked Example: Distinguishing Reflection from Rotation', 'text', 'An asymmetric L-shape with its foot pointing right is reflected across a vertical mirror.', 'steps', jsonb_build_array('Keep top and bottom at the same vertical heights.', 'Flip horizontal direction: the foot pointing right (towards the mirror) now points left (still towards the mirror).', 'Reject any option rotated upside down (180°).'));
        v_warning := 'Draw a quick arrow on one corner of the original figure to track handedness after reflection.';
        v_practice := 'Guided Practice: Reflect a triangle pointing North-East across a horizontal mirror line. Which way does it point? (South-East.)';
        v_check := 'Knowledge Check: If you reflect a shape twice across the same vertical mirror line, what happens? (It returns to the exact starting shape.)';
        v_recap := 'Recap: Points near the mirror stay near the mirror; rotation preserves handedness while reflection reverses it.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Multi-Rule Visual Sequences & Alternating Patterns';
        v_intro := 'Track three simultaneous visual rules (position, count and shading) across four-frame NVR sequences.';
        v_objectives := '["Track corner-to-corner clockwise/anticlockwise dot movement","Decode alternating Frame 1->3 and Frame 2->4 rules","Eliminate distractors systematically"]'::jsonb;
        v_expl_heading := 'Decoding Multi-Rule NVR Sequences';
        v_expl_body := 'Core 11+ NVR sequences often pair a moving primary marker (stepping clockwise around the four corners) with a growing count of secondary shapes. Check one corner per frame, then verify fill colours separately.';
        v_diagram := jsonb_build_object('kind', 'nvr_sequence', 'title', 'Two-Rule Sequence: Blue Dot Moves CW + Grey Dots Increase (+1)', 'caption', 'Frame 1 (TL, 0 grey) -> Frame 2 (TR, 1 grey) -> Frame 3 (BR, 2 grey) -> Frame 4: BL blue dot + 3 grey dots.');
        v_worked := jsonb_build_object('title', 'Worked Example: Solving Frame 4', 'text', 'Look at the 4-frame sequence diagram above and predict Frame 4.', 'steps', jsonb_build_array('Blue dot moves Top-Left -> Top-Right -> Bottom-Right -> so Frame 4 is Bottom-Left.', 'Grey dot count progresses 0 -> 1 -> 2 -> so Frame 4 has 3 grey dots.', 'Verify only options matching BOTH Bottom-Left blue dot AND 3 grey dots remain.'));
        v_warning := 'Check whether an item steps 1 corner (90°) or jumps 2 corners diagonally (180°).';
        v_practice := 'Guided Practice: Frame 1 has 1 black square, Frame 2 has 2 white triangles, Frame 3 has 3 black squares. Predict Frame 4.';
        v_check := 'Knowledge Check: In alternating sequences, which earlier frame predicts Frame 4? (Frame 2.)';
        v_recap := 'Recap: Solve movement first, element count second, and shading third.';
      elsif v_lesson.chapter_number = 3 then
        v_title := '3x3 Matrix Reasoning: Shape, Shading & Rotation Rules';
        v_intro := 'Solve 3x3 NVR matrices using row-and-column distribution, overlay and rotation rules.';
        v_objectives := '["Identify one-of-each distribution across rows and columns","Track progressive rotation across columns 1->2->3","Apply XOR/overlay cancellation rules where lines overlap"]'::jsonb;
        v_expl_heading := 'Dual-Axis Verification in 3x3 Matrices';
        v_expl_body := 'Every valid 3x3 matrix solution must satisfy BOTH Row 3 AND Column 3. In distribution matrices, each row and each column uses every shape {Circle, Square, Triangle} and every shading {White, Light Blue, Dark Blue} once.';
        v_diagram := jsonb_build_object('kind', 'nvr_matrix', 'title', '3x3 Distribution Matrix: Find Missing Bottom-Right Cell (?)', 'caption', 'Row 3 has White Triangle and Light Blue Circle -> Missing cell: Dark Blue Square.');
        v_worked := jsonb_build_object('title', 'Worked Example: Solving the 3x3 Matrix Diagram', 'text', 'Determine the exact shape and fill for the "?" cell in the 3x3 matrix above.', 'steps', jsonb_build_array('Inspect Row 3 shapes: Triangle, Circle -> missing shape is Square.', 'Inspect Row 3 fills: White, Light Blue -> missing fill is Dark Blue.', 'Cross-check Column 3: already has Dark Blue Triangle and Dark Blue Circle -> needs Dark Blue Square. Confirmed!'));
        v_warning := 'Never skip checking Column 3—a distractor often has the right shape from Row 3 with the wrong shading.';
        v_practice := 'Guided Practice: If Cell 1 + Cell 2 combine in Cell 3 with overlapping lines removed, what happens to an identical square in both Cell 1 and Cell 2? (It disappears.)';
        v_check := 'Knowledge Check: In a 3x3 distribution matrix, if Column 3 already has 2 triangles and 0 circles, what shape must "?" be? (Circle, if each column has one of each.)';
        v_recap := 'Recap: Lock down shape, shading and orientation across Row 3, then confirm down Column 3.';
      else
        v_title := 'Visual Classification, Grouping & Shape Counting';
        v_intro := 'Group abstract figures by structural invariants (intersections, side counts, enclosure and symmetry).';
        v_objectives := '["Count enclosed regions, line intersections and polygon sides accurately","Group figures by shared structural invariant rather than overall size","Distinguish concave vs convex polygons"]'::jsonb;
        v_expl_heading := 'Structural Invariants in Visual Classification';
        v_expl_body := 'When asked to match a target figure to Group A or Group B, compare quantitative structural traits: number of sides on the outer frame vs inner shape, number of right angles, or whether inner shapes touch the outer border.';
        v_diagram := jsonb_build_object('kind', 'geometry_rect', 'title', 'Enclosure & Border Contact Check', 'width_label', 'Outer Frame (4 sides)', 'height_label', 'Inner Rule', 'caption', 'Compare side counts, border contact, and shaded vs unshaded regions.');
        v_worked := jsonb_build_object('title', 'Worked Example: Matching Group Rule', 'text', 'Group 1 figures all have an outer polygon with MORE sides than their inner polygon (e.g. Hexagon outside Triangle). Group 2 figures have EQUAL side counts.', 'steps', jsonb_build_array('Target figure shows a Pentagon (5 sides) surrounding a Square (4 sides).', 'Compare: 5 > 4 -> outer has MORE sides than inner.', 'Therefore Target belongs to Group 1.'));
        v_warning := 'Count curved sides carefully: a circle counts as 1 curved boundary, while a semicircle has 2 (1 straight + 1 curved).';
        v_practice := 'Guided Practice: Count the total number of triangles (small + combined) inside a square split by both diagonals. (4 small + 4 half-squares = 8.)';
        v_check := 'Knowledge Check: Which trait stays invariant if a shape is scaled bigger? (Side count and angle sizes stay identical.)';
        v_recap := 'Recap: Check side counts, intersections, symmetry axes and border contact systematically.';
      end if;
    end if;

    v_summary := v_recap;

    update public.mr_book_lessons
    set title = v_title,
        introduction = v_intro,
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
