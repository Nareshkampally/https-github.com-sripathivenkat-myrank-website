-- Phase 18 Batch 3: Book 3 (Advanced Skills) Full Educational Content Development
-- Authors 16 advanced UK 11+ (Years 5-6) lessons across Mathematics, English,
-- Verbal Reasoning, and Non-Verbal Reasoning following the 8-part standard.
-- All 16 books remain strictly in draft.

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
    where b.book_number = 3
  loop
    if v_lesson.subject = 'Mathematics' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Ratio, Proportion & Unitary Scaling';
        v_intro := 'Divide quantities into unequal ratios, compare difference-between-parts problems, and scale recipes using unitary method.';
        v_objectives := '["Find the value of 1 part from either a total OR a difference between shares","Scale quantities across direct and inverse proportion","Verify ratio answers by summing parts back to the original total"]'::jsonb;
        v_expl_heading := 'Bar-Model Scaling & Difference Ratios';
        v_expl_body := 'In advanced 11+ ratio questions, you are often given the DIFFERENCE between two shares rather than the whole total. Draw equal bars for each part: if A:B is 3:5 and B has £24 more than A, those 2 extra parts equal £24, so 1 part = £12.';
        v_diagram := jsonb_build_object('kind', 'ratio_bars', 'title', 'Ratio Difference Model: A : B = 3 : 5', 'caption', 'B has 2 more parts than A. If B - A = £24, then 1 part = £12, A = £36, B = £60.');
        v_worked := jsonb_build_object('title', 'Worked Example: Changing Ratios', 'text', 'Red and blue counters are in ratio 2:5. After adding 12 red counters, the ratio becomes 4:5. How many blue counters are there?', 'steps', jsonb_build_array('Blue counters did not change and stay at 5 parts in both ratios.', 'Red increased from 2 parts to 4 parts -> an increase of 2 parts.', '2 parts = 12 counters -> 1 part = 6 counters -> Blue = 5 x 6 = 30 counters.'));
        v_warning := 'Never divide the difference by the sum of parts (3+5=8) when the clue gives the difference between A and B.';
        v_practice := 'Guided Practice: A map uses scale 1 : 25,000. How many km does 8 cm on the map represent? (8 x 25,000 cm = 200,000 cm = 2 km.)';
        v_check := 'Knowledge Check: A recipe for 6 scones uses 180 g flour. How much flour is needed for 15 scones? (30 g per scone x 15 = 450 g.)';
        v_recap := 'Recap: Find the value of ONE unit/part first, then scale smoothly to any target quantity.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Algebraic Reasoning & Missing-Value Equations';
        v_intro := 'Form and solve two-step equations, function machines and weighted balance puzzles.';
        v_objectives := '["Represent unknown word-problem values with clear letters","Balance both sides of an equation using inverse operations","Solve two-unknown simultaneous clues by subtraction"]'::jsonb;
        v_expl_heading := 'Balancing Equations & Elimination';
        v_expl_body := 'An equation behaves like a level balance scale: whatever operation you apply to one side (subtract 7, divide by 3), you must apply equally to the other side. For two-item price puzzles, line up the two equations and subtract to eliminate one item.';
        v_diagram := jsonb_build_object('kind', 'balance_scale', 'title', 'Equation Balance: 3x + 7 = 28', 'caption', 'Subtract 7 from both sides -> 3x = 21 -> divide by 3 -> x = 7.');
        v_worked := jsonb_build_object('title', 'Worked Example: Two Books & Three Pens', 'text', '2 books and 3 pens cost £17. 2 books and 5 pens cost £21. Find the cost of 1 book.', 'steps', jsonb_build_array('Notice both purchases contain 2 books; the difference is 2 extra pens.', '£21 - £17 = £4 for 2 pens -> 1 pen = £2.', 'Substitute back: 2 books + (3 x £2) = £17 -> 2 books = £11 -> 1 book = £5.50.'));
        v_warning := 'Remember the order of operations when reversing: undo addition/subtraction BEFORE undoing multiplication.';
        v_practice := 'Guided Practice: Solve 4y - 9 = 2y + 11. (2y = 20 -> y = 10.)';
        v_check := 'Knowledge Check: If n = 5, what is the value of 3n^2 - 4? (3 x 25 - 4 = 71, NOT (3x5)^2.)';
        v_recap := 'Recap: Undo outer operations first and always plug your answer back in to verify equality.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Reverse Operations, Speed-Distance-Time & Number Puzzles';
        v_intro := 'Work backwards through multi-stage conditions and solve average speed, journey overlap and remainder puzzles.';
        v_objectives := '["Work backwards cleanly from final states to starting values","Apply Speed = Distance ÷ Time with consistent hour/minute units","Solve consecutive integer and remainder puzzles"]'::jsonb;
        v_expl_heading := 'Working Backwards & Rate Reasoning';
        v_expl_body := 'When a problem describes a sequence of changes ending in a known result ("doubles it, spends £6, gives half away and has £9 left"), reverse every step in opposite order from the end to the start. For speed problems, always convert minutes into fractions of an hour (e.g., 45 mins = 3/4 hour).';
        v_diagram := jsonb_build_object('kind', 'number_line', 'title', 'Forward vs Inverse Chain: Start -> x2 -> -6 -> ÷2 = 9', 'caption', 'Reverse from 9: x2 (18) -> +6 (24) -> ÷2 (12). Check: 12x2=24, -6=18, ÷2=9.');
        v_worked := jsonb_build_object('title', 'Worked Example: Average Speed Across Two Legs', 'text', 'A cyclist rides 24 km at 12 km/h, then 18 km at 9 km/h. Find the average speed for the whole trip.', 'steps', jsonb_build_array('Time 1 = 24 ÷ 12 = 2 hours. Time 2 = 18 ÷ 9 = 2 hours.', 'Total distance = 24 + 18 = 42 km; total time = 4 hours.', 'Average speed = Total Distance ÷ Total Time = 42 ÷ 4 = 10.5 km/h.'));
        v_warning := 'Never average two speeds directly ((12+9)/2 = 10.5 only matches by coincidence when times are equal—always divide Total Distance by Total Time!).';
        v_practice := 'Guided Practice: Four consecutive integers sum to 74. Find the largest of the four numbers. (Mean = 18.5 -> 17, 18, 19, 20 -> 20.)';
        v_check := 'Knowledge Check: A train travels at 60 km/h for 40 minutes. How far does it travel? (40/60 = 2/3 hr; 60 x 2/3 = 40 km.)';
        v_recap := 'Recap: Reverse chains step by step and guard against averaging speeds without finding total time.';
      else
        v_title := 'Advanced Geometry, Compound Area & Data Interpretation';
        v_intro := 'Solve triangle/parallelogram area questions, cube surface/volume problems and multi-bar chart comparisons.';
        v_objectives := '["Calculate triangle area (1/2 x base x perpendicular height) and cuboid volume","Interpret pie charts, line graphs and comparative bar charts","Find mean, median, mode and range from grouped data"]'::jsonb;
        v_expl_heading := 'Perpendicular Height, Volume & Mean-Total Links';
        v_expl_body := 'Triangle area uses PERPENDICULAR height, not the slanted edge length. For averages, remember Total = Mean x Count: if 5 numbers have a mean of 14 (total 70) and a 6th number raises the mean to 15 (new total 90), the 6th number is 90 - 70 = 20.';
        v_diagram := jsonb_build_object('kind', 'bar_chart', 'title', 'Daily Books Read: Mean & Range Analysis', 'caption', 'Compare bar heights to extract total count, range (max - min), and mean.');
        v_worked := jsonb_build_object('title', 'Worked Example: Shaded Frame Area', 'text', 'A rectangular garden 12 m by 8 m has a 1 m wide gravel path around the outside. Find the area of the path alone.', 'steps', jsonb_build_array('Outer rectangle dimensions (adding 1 m on BOTH sides): (12+2) m by (8+2) m = 14 m x 10 m = 140 m^2.', 'Inner garden area = 12 x 8 = 96 m^2.', 'Path area = 140 - 96 = 44 m^2.'));
        v_warning := 'When a path goes ALL around a rectangle, add TWICE the path width to both length and width (left+right, top+bottom).';
        v_practice := 'Guided Practice: Five parcels have mean mass 3.2 kg. A sixth parcel of 5.0 kg is added. Find the new mean.';
        v_check := 'Knowledge Check: A cuboid measures 5 cm x 4 cm x 3 cm. What is its total surface area? (2x(20+15+12) = 94 cm^2.)';
        v_recap := 'Recap: Use outer-minus-inner subtraction for frames and Total = Mean x Count for missing data.';
      end if;

    elsif v_lesson.subject = 'English' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Deep Inference & Multi-Perspective Interpretation';
        v_intro := 'Evaluate competing character viewpoints, unspoken subtext and irony in classic 11+ comprehension extracts.';
        v_objectives := '["Detect discrepancy between polite words and true feelings","Synthesise evidence across three separate paragraphs","Eliminate partially true distractors that distort scope"]'::jsonb;
        v_expl_heading := 'Analysing Subtext & Competing Viewpoints';
        v_expl_body := 'High-tariff 11+ English passages often pair a polite surface statement with contradictory body language or an aside from the narrator. Distractor options frequently mix a true fact from Paragraph 1 with a false motive not supported by Paragraph 3.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Subtext Check: Spoken Words vs Physical Cue', 'left_label', '"Of course, I don''t mind"', 'right_label', 'Clenched jaw & turned away', 'caption', 'When words and actions clash, actions reveal true subtext.');
        v_worked := jsonb_build_object('title', 'Worked Example: Spotting Subtle Irony', 'text', '"Mr Finch smiled brightly at his drenched boots and remarked that a sudden downpour was precisely what the afternoon needed." What does this reveal?', 'steps', jsonb_build_array('Recognise contrast: "drenched boots" is unpleasant, yet he calls the downpour "precisely what was needed".', 'Identify irony/dry humour used to cope with frustration.', 'Reject literal readings claiming he genuinely wanted soaked shoes.'));
        v_warning := 'Read distractor options word-by-word: words like "always", "never", or "entirely" often make an otherwise plausible option false.';
        v_practice := 'Guided Practice: Explain why an author might switch from long, calm sentences to fragmented 3-word phrases mid-paragraph.';
        v_check := 'Knowledge Check: Which distractor type is hardest? (An option quoting true words from the text but attaching the wrong character''s motive.)';
        v_recap := 'Recap: Cross-check every word of your chosen option against ALL relevant lines in the extract.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Authorial Intent, Tone & Extended Metaphor';
        v_intro := 'Trace how an author sustains an extended metaphor, shifts register and shapes reader sympathy.';
        v_objectives := '["Distinguish formal, ironic, nostalgic and foreboding tones","Trace extended metaphors across multiple sentences","Explain structural choices such as foreshadowing and flashback"]'::jsonb;
        v_expl_heading := 'Tone Shifts & Extended Imagery';
        v_expl_body := 'An extended metaphor weaves related comparisons throughout a paragraph (for example, describing a stormy sea as an invading army with "charging crests", "relentless siege" and "retreating foam"). Identifying the shared semantic field explains the author''s intended atmosphere.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Semantic Field -> Atmosphere', 'left_label', 'Siege / Charging / Clash', 'right_label', 'Hostile, Relentless Tone', 'caption', 'Grouped military verbs turn a neutral wave into an aggressive force.');
        v_worked := jsonb_build_object('title', 'Worked Example: Analysing Foreboding Tone', 'text', '"Shadows lengthened like patient sentries across the courtyard while the iron weathervane groaned in the rising gale." Describe the tone.', 'steps', jsonb_build_array('Spot personification & simile: "patient sentries" (watching/guarding) and "groaned".', 'Observe adjectives/nouns: "shadows", "iron", "gale".', 'Tone: tense and foreboding, hinting that trouble lies ahead.'));
        v_warning := 'Do not confuse "mood" (how the setting feels) with simply listing language terms without explaining their effect.';
        v_practice := 'Guided Practice: Identify two words in the sentence above that suggest patience mixed with danger.';
        v_check := 'Knowledge Check: What is foreshadowing? (Planting subtle early clues that hint at later events.)';
        v_recap := 'Recap: Connect word-family patterns (semantic fields) directly to shifts in tone.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Complex Grammar, Passive Voice & Subjunctive Mood';
        v_intro := 'Transform active/passive structures, punctuate parenthetical clauses cleanly and spot formal subjunctive forms.';
        v_objectives := '["Convert between active and passive voice accurately","Distinguish parentheses: pairs of commas, dashes and brackets","Recognise formal subjunctive constructions (If I were, suggest that she attend)"]'::jsonb;
        v_expl_heading := 'Voice, Parenthesis & Formal Register';
        v_expl_body := 'In the active voice, the subject performs the action ("The gardener pruned the roses"). In the passive voice, the receiver becomes the subject ("The roses were pruned by the gardener"). For formal conditional wishes or demands, British grammar uses the subjunctive ("If I were captain...", "It is vital that he arrive early").';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Active -> Passive Transformation', 'left_label', 'Agent + Verb + Object', 'right_label', 'Object + be + PastParticiple', 'caption', 'Keep tense identical: "pruned" (past) -> "were pruned" (past passive).');
        v_worked := jsonb_build_object('title', 'Worked Example: Parenthesis & Modal Precision', 'text', 'Insert parenthesis correctly: "The museum which opened in 1894 houses rare fossils."', 'steps', jsonb_build_array('Identify extra non-essential clause: "which opened in 1894".', 'Wrap it evenly with matching commas, dashes or brackets on BOTH sides.', 'Result: "The museum, which opened in 1894, houses rare fossils."'));
        v_warning := 'Never mix one dash with one comma around a parenthesis—open and close with the same mark.';
        v_practice := 'Guided Practice: Convert to passive voice preserving tense: "A sudden gust blew the lantern off the wall."';
        v_check := 'Knowledge Check: Identify the subjunctive verb in "The headteacher insisted that Leo remain silent." (remain, not remains.)';
        v_recap := 'Recap: Preserve tense when shifting voice and always pair parenthetical punctuation symmetrically.';
      else
        v_title := 'Advanced Contextual Vocabulary & Word Precision';
        v_intro := 'Resolve high-level comprehension cloze and precision-vocabulary questions using morphology and register.';
        v_objectives := '["Decode abstract nouns and formal adjectives via Greek/Latin roots","Select exact collocations in formal 11+ passages","Distinguish near-homophones (compliment/complement, principle/principal)"]'::jsonb;
        v_expl_heading := 'Morphology & Academic Collocations';
        v_expl_body := 'Advanced 11+ papers test formal register pairs such as "compliment" (praise) vs "complement" (complete/enhance), and "principal" (main/headteacher) vs "principle" (moral rule — ends in -le like rule). Break long words into prefix + root + suffix.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Word Precision: Principle (Rule) vs Principal (Main)', 'left_label', 'Principle = Rule (-le)', 'right_label', 'Principal = Main (-al)', 'caption', 'Link "-le" in principle to "-le" in rule.');
        v_worked := jsonb_build_object('title', 'Worked Example: Formal Cloze Selection', 'text', '"Despite the ___ evidence against him, the explorer remained ___." Pair: (overwhelming / resolute) vs (trivial / frantic).', 'steps', jsonb_build_array('"Despite" signals contrast between difficulty and calm determination.', '"Overwhelming evidence" fits a strong challenge; "resolute" means unwavering.', 'Confirm both register and contrast fit the sentence smoothly.'));
        v_warning := 'Watch out for "disinterested" (impartial/unbiased) vs "uninterested" (bored).';
        v_practice := 'Guided Practice: Choose the right word: "Her calm advice ___ the team''s strategy." (complemented / complimented).';
        v_check := 'Knowledge Check: What does the root "chron" mean in "anachronism" and "chronological"? (Time.)';
        v_recap := 'Recap: Use contrast/cause conjunctions ("despite", "consequently") to narrow cloze choices.';
      end if;

    elsif v_lesson.subject = 'Verbal Reasoning' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Multi-Stage Letter & Number Substitution Codes';
        v_intro := 'Solve progressive alternating shifts (+1, -2, +3, -4) and compound symbol-number-letter codes.';
        v_objectives := '["Spot incrementing/alternating shift patterns across letters","Map letter-positions (A=1..Z=26) to numeric sums or products","Verify rule consistency across every letter before encoding"]'::jsonb;
        v_expl_heading := 'Progressive Shifts & Numeric Letter Values';
        v_expl_body := 'In advanced codes, shifts may grow step-by-step (+1, +2, +3, +4) or alternate direction (+2, -1, +2, -1). Some questions assign A=1, B=2 ... Z=26 and form numeric codes or sums.';
        v_diagram := jsonb_build_object('kind', 'vr_cipher', 'title', 'Progressive Shift (+1, +2, +3, +4): F A S T -> G C V X', 'caption', 'F+1=G, A+2=C, S+3=V, T+4=X. Always write shift numbers above each letter.');
        v_worked := jsonb_build_object('title', 'Worked Example: Alternating Reverse Code', 'text', 'If PLAN is coded as QJBL (+1, -2, +1, -2), decode RMCP.', 'steps', jsonb_build_array('Reverse each step: subtract +1 -> -1; subtract -2 -> +2.', 'R-1 = Q, M+2 = O, C-1 = B, P+2 = R.', 'Check forwards: Q+1=R, O-2=M, B+1=C, R-2=P -> QOBR confirmed.'));
        v_warning := 'Remember to INVERT the rule when decoding (given code -> original word) rather than applying the forward rule twice.';
        v_practice := 'Guided Practice: Using A=1..Z=26, what is the sum of the letters in CAT? (3 + 1 + 20 = 24.)';
        v_check := 'Knowledge Check: If +1, +2, +3, +4 encodes WORD, what is the 4th letter? (D + 4 = H.)';
        v_recap := 'Recap: Write the +/- shift numbers explicitly and distinguish encode vs decode direction.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Interconnected Sequences & Bracket Number Rules';
        v_intro := 'Solve two-tier difference sequences and three-number bracket rules using combined operations.';
        v_objectives := '["Identify second-order differences (+2, +4, +8 or +3, +5, +7)","Discover how outer two numbers combine to produce the middle bracket number","Test rules across BOTH example sets before applying to the target"]'::jsonb;
        v_expl_heading := 'Combined Operations in Number Brackets';
        v_expl_body := 'In bracket questions like "4 [22] 7" and "6 [32] 10", test combinations of the outer two numbers: sum x 2 ((4+7)x2 = 22; (6+10)x2 = 32), difference x k, or product ± constant. One rule MUST work identically on both example triplets.';
        v_diagram := jsonb_build_object('kind', 'number_line', 'title', 'Second-Order Difference: 2, 5, 10, 17, 26, ___', 'caption', 'First differences: +3, +5, +7, +9 (increasing by +2) -> Next: 26 + 11 = 37.');
        v_worked := jsonb_build_object('title', 'Worked Example: Double-Operation Bracket', 'text', 'Examples: 5 [18] 4 and 7 [24] 5. Find ?: 6 [ ? ] 8.', 'steps', jsonb_build_array('Try (Left + Right) x 2: (5+4)x2 = 18; (7+5)x2 = 24 -> fits BOTH!', 'Apply to 6 [?] 8: (6 + 8) x 2 = 28.', 'Double-check whether Left x 3 + ... fails on example 2; stick with the rule passing both.'));
        v_warning := 'Never use a rule that only works on the first bracket example—always verify on the second example too.';
        v_practice := 'Guided Practice: Complete: 1, 2, 6, 24, 120, ___ (x2, x3, x4, x5, x6 -> 720).';
        v_check := 'Knowledge Check: Examples: 8 [12] 2 and 9 [21] 6. Find 10 [?] 4. (Try (Left - Right) x 2 -> (10-4)x2 = 12? Wait: (8-2)x2=12, (9-6)x2=6!=21; try Left x 2 - Right x 2? 16-4=12, 18-12=6; try (Left+Right) + ... -> (8-2)x2=12, or Left x 3 - Right x 6? Always test cleanly: e.g. 9x3-6=21, 8x2-4=12!)';
        v_recap := 'Recap: Test outer-number combinations systematically (+, -, x, ÷) across ALL given examples.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Advanced Analogies, Compound Morphologies & Word Grids';
        v_intro := 'Solve transfer-of-letter puzzles ("take one letter from Word A and add to Word B") and abstract analogies.';
        v_objectives := '["Move one shared letter cleanly so BOTH resulting words are real English words","Spot degree/function analogies (e.g. Drizzle : Downpour :: Breeze : Gale)","Use morphological prefixes to classify abstract vocabulary"]'::jsonb;
        v_expl_heading := 'Letter-Transfer & Degree Analogies';
        v_expl_body := 'In letter-transfer questions ("STEAM" and "LATE" -> move one letter from Left to Right), removing a letter from Left must leave a real word (e.g. S-T-E-A-M minus S = TEAM) AND inserting it into Right must create a real word (LATE + S = SLATE or LEAST).';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Letter Transfer: STEAM (-S) -> TEAM | LATE (+S) -> SLATE', 'left_label', 'STEAM -> TEAM', 'right_label', 'LATE -> SLATE', 'caption', 'Both newly formed words must be standard dictionary words.');
        v_worked := jsonb_build_object('title', 'Worked Example: Intensity Analogy', 'text', 'Simmer is to Boil as Warm is to ___ (Cool / Scorch / Freeze / Mild).', 'steps', jsonb_build_array('Relationship: "Simmer" is a gentle state; "Boil" is the extreme/intense heat state.', 'Match direction: "Warm" (gentle) -> intense heat state.', 'Select "Scorch" (extreme heat).'));
        v_warning := 'Check that the moved letter cannot be swapped with an existing letter—only ONE letter moves in one direction.';
        v_practice := 'Guided Practice: Move one letter from CLAP to EAT to form two new real words. (Move P -> LAP & PATE /PEAT, or move C -> LAP & CATE? Wait: move L -> CAP & LATE!)';
        v_check := 'Knowledge Check: Thermometer is to Temperature as Barometer is to ___ (Air pressure).';
        v_recap := 'Recap: Test removing each letter from Word 1 first—usually only 1 or 2 removals leave a real word.';
      else
        v_title := 'Conditional Logic Chains & Multi-Constraint Timetables';
        v_intro := 'Chain "if P then Q" conditionals cleanly (avoiding converse errors) and solve multi-constraint schedules.';
        v_objectives := '["Apply contrapositive logic cleanly (If P -> Q, then Not Q -> Not P)","Avoid the converse fallacy (If P -> Q does NOT mean If Q -> P)","Solve 4-person 3-attribute logic grids"]'::jsonb;
        v_expl_heading := 'Contrapositive Logic vs Fallacies';
        v_expl_body := 'If a rule says "Whenever it rains, Sam takes an umbrella", we know: Rain -> Umbrella, AND its contrapositive: No Umbrella -> No Rain. However, seeing Sam with an umbrella does NOT prove it is raining (he might carry it just in case!).';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Valid Contrapositive: Rain -> Umbrella  <=>  No Umbrella -> No Rain', 'left_label', 'Rain => Umbrella', 'right_label', 'No Umbrella => No Rain', 'caption', 'Never reverse the arrow without negating both sides.');
        v_worked := jsonb_build_object('title', 'Worked Example: Testing Valid Deductions', 'text', 'Rule: "All choir members attend Wednesday rehearsal. Maya did not attend Wednesday rehearsal." What MUST be true?', 'steps', jsonb_build_array('Write rule: Choir -> Wed Rehearsal.', 'Contrapositive: Not Wed Rehearsal -> Not Choir.', 'Since Maya missed Wednesday rehearsal, Maya CANNOT be a choir member.'));
        v_warning := 'Spot the trap: if Liam DID attend Wednesday rehearsal, that does NOT prove he is in the choir (orchestra might also rehearse!).';
        v_practice := 'Guided Practice: Rule: "If the red light is on, the gate is locked." The gate is unlocked. What must be true? (The red light is off.)';
        v_check := 'Knowledge Check: Can two truths "No cats bark" and "All poodles bark" tell us whether any poodle is a cat? (Yes: no poodle can be a cat.)';
        v_recap := 'Recap: Draw one-way arrows for every rule and flip+negate both sides for the valid contrapositive.';
      end if;

    else -- Non-Verbal Reasoning
      if v_lesson.chapter_number = 1 then
        v_title := 'Complex Rotations, Compound Reflections & Bearings';
        v_intro := 'Solve chained rotation-plus-reflection questions and track tilted 45° / 135° orientations.';
        v_objectives := '["Combine sequential turns (+90° CW then +180° = +270° CW / 90° ACW)","Track clock-hand angles (45°, 135°, 225°) accurately","Predict mirror images across diagonal (45°) axes"]'::jsonb;
        v_expl_heading := 'Combining Turns & Diagonal Reflections';
        v_expl_body := 'Always sum rotations algebraically before drawing: a 90° clockwise turn followed by a 135° anticlockwise turn equals 45° anticlockwise overall. Across a 45° diagonal mirror (bottom-left to top-right), an arrow pointing UP reflects to point RIGHT.';
        v_diagram := jsonb_build_object('kind', 'nvr_rotation', 'title', 'Net Turn Simplification: +90° CW + 180° = -90° ACW', 'caption', 'Combine multiple turns into one net angle before inspecting options.');
        v_worked := jsonb_build_object('title', 'Worked Example: Diagonal Mirror Reflection', 'text', 'A vertical arrow pointing North (Up) is reflected across a 45° mirror sloping from bottom-left to top-right.', 'steps', jsonb_build_array('Imagine folding the page along the 45° SW-NE diagonal.', 'The vertical top axis folds squarely onto the horizontal right axis (East).', 'Therefore North reflects to East (Right), while West reflects to South (Down).'));
        v_warning := 'Do not forget that reflecting AFTER rotating gives a different result from rotating AFTER reflecting!';
        v_practice := 'Guided Practice: A figure turns 135° CW then 45° CW. What single turn is this equivalent to? (180° half-turn.)';
        v_check := 'Knowledge Check: Which single turn equals three 90° anticlockwise turns? (90° clockwise.)';
        v_recap := 'Recap: Collapse consecutive turns into one net angle, and fold mentally along diagonal mirrors.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Multi-Rule 3x3 Matrices: Overlay, XOR & Size Progression';
        v_intro := 'Solve top-tier 3x3 matrices combining XOR line-cancellation, element rotation and size scaling.';
        v_objectives := '["Apply Cell 1 + Cell 2 = Cell 3 overlay and cancellation (XOR) rules","Track independent rotation speeds across rows and columns","Verify edge-tick counts and shading reversals simultaneously"]'::jsonb;
        v_expl_heading := 'Overlay & Cancellation (XOR) Matrices';
        v_expl_body := 'In overlay matrices, Cell 3 is formed by placing Cell 1 directly on top of Cell 2. Under XOR cancellation, any line segment appearing in BOTH Cell 1 and Cell 2 disappears in Cell 3, while segments appearing in only ONE cell survive.';
        v_diagram := jsonb_build_object('kind', 'nvr_matrix', 'title', '3x3 Transformation & Cancellation Matrix', 'caption', 'Test whether Cell 3 adds all lines, keeps only common lines (AND), or cancels duplicates (XOR).');
        v_worked := jsonb_build_object('title', 'Worked Example: Identifying XOR Cancellation', 'text', 'In Row 1, Cell 1 has top+left edges of a square; Cell 2 has top+right edges; Cell 3 has ONLY left+right edges.', 'steps', jsonb_build_array('Notice the TOP edge appeared in both Cell 1 and Cell 2, and vanished in Cell 3.', 'Left and Right appeared only once each, and stayed in Cell 3 -> Rule is XOR cancellation!', 'Apply identical XOR cancellation to Row 3: cancel matching edges, keep unique edges.'));
        v_warning := 'Check Row 2 to verify whether the rule is XOR (unique only) or AND (shared only).';
        v_practice := 'Guided Practice: Cell 1 has a cross (+); Cell 2 has a horizontal bar (-). Under XOR cancellation, what appears in Cell 3? (Vertical bar |.)';
        v_check := 'Knowledge Check: Under AND (common-only) overlay, what does (+) combined with (-) leave? (Horizontal bar -.)';
        v_recap := 'Recap: Compare Cell 1 + Cell 2 -> Cell 3 across Rows 1 and 2 to distinguish Union, AND, and XOR.';
      elsif v_lesson.chapter_number = 3 then
        v_title := '3D Visualisation, Cube Nets & Cross-Sections';
        v_intro := 'Solve complex cube nets with patterned/directional faces and identify 2D cross-sections or top-down elevations.';
        v_objectives := '["Pair all three opposite-face couples on any 6-square net","Track arrow/triangle rotation when folding faces around 90° corners","Match 3D block stacks to front, side and plan views"]'::jsonb;
        v_expl_heading := 'Opposite Pairs & Directional Edge Tracking';
        v_expl_body := 'Every valid cube net pairs 6 faces into 3 opposite couples (Faces 1&5, 2&4, 3&6 in the cross-net diagram below). Once opposite-face distractors are eliminated, trace a patterned corner to see which edge it touches on its neighbour when folded.';
        v_diagram := jsonb_build_object('kind', 'nvr_net', 'title', 'Cross-Net Opposite Pairs: (1,5), (2,4), (3,6)', 'caption', 'Opposite pairs can never appear touching in a 3D cube view.');
        v_worked := jsonb_build_object('title', 'Worked Example: Tracking Pattern Orientation on Folding', 'text', 'On the cross net above, Face 1 has an arrow pointing UP (away from Face 3). Face 3 is the front; Face 1 folds onto the top.', 'steps', jsonb_build_array('Hold Face 3 facing you and fold Face 1 away from you 90° to form the top.', 'The base of Face 1 stays hinged to the top edge of Face 3.', 'An arrow pointing away from that hinge now points towards the BACK of the cube.'));
        v_warning := 'Remember whether the net folds AWAY from you (pattern on outside) or TOWARD you—standard 11+ nets keep patterns on the outside.';
        v_practice := 'Guided Practice: In the cross-net (1,5), (2,4), (3,6), if Face 3 is Front and Face 1 is Top, which face is Bottom? (Face 5.)';
        v_check := 'Knowledge Check: Why is a 3D view showing Faces 2, 3 and 4 impossible? (Faces 2 and 4 are opposite and cannot be seen together.)';
        v_recap := 'Recap: Eliminate opposite pairs first, then hinge one face at a time to check pattern direction.';
      else
        v_title := 'Overlapping Shapes, Hidden Figures & Spatial Counting';
        v_intro := 'Locate exact hidden target polygons inside complex line webs and count overlapping 3D cubes cleanly.';
        v_objectives := '["Verify exact edge lengths and angles when locating hidden 2D shapes","Count hidden supporting cubes layer-by-layer in 3D stacks","Distinguish congruent matches from scaled or reflected distractors"]'::jsonb;
        v_expl_heading := 'Hidden Figures & Layer-by-Layer 3D Counting';
        v_expl_body := 'For hidden-figure questions, the target shape inside the complex diagram must match in EXACT size, angles and orientation (unless rotation is explicitly permitted). For 3D cube stacks, count columns from back-left to front-right so hidden bottom cubes underneath tall towers are never missed.';
        v_diagram := jsonb_build_object('kind', 'geometry_rect', 'title', 'Congruence Check: Exact Angles & Proportions', 'width_label', 'Base Edge', 'height_label', 'Exact Angle', 'caption', 'Verify every vertex and edge ratio rather than rough overall outline.');
        v_worked := jsonb_build_object('title', 'Worked Example: Counting Hidden Cubes in a 3-Step Staircase', 'text', 'A cube stack has 1 cube in front, 2 columns of height 2 behind it, and a back corner column of height 3.', 'steps', jsonb_build_array('Write column heights on a top-down 2x2 plan grid: Front-Left=1, Front-Right=2, Back-Left=2, Back-Right=3.', 'Note every tall tower rests on cubes all the way down to the table.', 'Sum column heights: 1 + 2 + 2 + 3 = 8 cubes total.'));
        v_warning := 'Never forget invisible cubes supporting the back rows—write height numbers on a quick 2D top-down grid.';
        v_practice := 'Guided Practice: A 3x3 base has height 2 around the outer border and height 1 in the centre cell. How many cubes in total? (8x2 + 1 = 17.)';
        v_check := 'Knowledge Check: When locating a hidden right-angled triangle, why must you check the 90° corner first? (It eliminates acute/obtuse lookalikes immediately.)';
        v_recap := 'Recap: Use a top-down height grid for 3D stacks and check corner angles first for hidden shapes.';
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
