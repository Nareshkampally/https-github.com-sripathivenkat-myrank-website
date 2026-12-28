-- Phase 18 Batch 4: Book 4 (11+ Examination Mastery) Final Textbook Completion
-- Authors the final 16 examination-readiness UK 11+ lessons across all 4 subjects
-- following the 8-part MyRank standard. All 16 books remain strictly in draft.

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
    where b.book_number = 4
  loop
    if v_lesson.subject = 'Mathematics' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Advanced Mixed-Topic Examination Problems';
        v_intro := 'Combine fractions, percentages, ratio and unitary arithmetic cleanly under 11+ timed exam pressure.';
        v_objectives := '["Link fractions, decimals, percentages and ratios inside a single multi-step problem","Choose the shortest valid solution path (scaling vs unitary method)","Eliminate classic percentage-base distractors"]'::jsonb;
        v_expl_heading := 'Synthesising Fractions, Percentages & Ratio';
        v_expl_body := 'High-tariff 11+ Mathematics questions blend topics: for example, "40% of pupils walk, 1/4 cycle, and the remaining 21 take the bus." Convert every share to a common percentage or denominator (40% + 25% = 65%, leaving 35% = 21 pupils) before finding 1% or 100%.';
        v_diagram := jsonb_build_object('kind', 'ratio_bars', 'title', 'Mixed-Share Alignment: 40% + 25% + Remaining 35% = 100%', 'caption', 'Convert fractions to percentages (1/4 = 25%) so all shares sit on one common scale.');
        v_worked := jsonb_build_object('title', 'Worked Example: Mixed Fraction, Ratio & Percentage', 'text', 'In a library, 30% of books are non-fiction. The remaining books are fiction split 3:4 between mystery and adventure. If there are 28 adventure books, how many books are in the library altogether?', 'steps', jsonb_build_array('4 parts of fiction = 28 adventure books -> 1 part = 7 books -> total fiction = 7 x 7 = 49 books.', 'Non-fiction is 30%, so fiction (49 books) represents 100% - 30% = 70% of the library.', 'Divide 49 by 7 -> 10% = 7 books -> 100% = 70 books total.'));
        v_warning := 'Common distractor: dividing 28 by 30% or forgetting that the 3:4 ratio applies ONLY to the remaining 70%, not the whole 100%.';
        v_practice := 'Timed Exam Practice (2 mins): After a 20% discount, a coat costs £48. What was its original price before the discount? (80% = £48 -> £60.)';
        v_check := 'Knowledge Check: A tank is 1/5 full. Adding 18 litres makes it 1/2 full. What is the tank''s full capacity? (1/2 - 1/5 = 3/10 = 18 L -> 60 L.)';
        v_recap := 'Checklist: Align units/percentages first, track what the whole (100%) refers to at each step, and verify by working forwards.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Advanced Number Patterns & Algebraic Reasoning';
        v_intro := 'Solve multi-operation sequences, weighted symbol puzzles and missing-value algebraic problems rapidly.';
        v_objectives := '["Decode Fibonacci-like, square/cube-adjusted and alternating sequences","Translate word constraints into balanced algebraic equations","Check candidate integer solutions against boundary conditions"]'::jsonb;
        v_expl_heading := 'Non-Linear Sequences & Symbol Equations';
        v_expl_body := 'Exam sequences often combine operations such as "x2 + 1", square numbers minus 1 (0, 3, 8, 15, 24...), or alternating odd/even rules. For algebraic missing-value grids, isolate the row or column containing three of the same symbol first to unlock one exact value immediately.';
        v_diagram := jsonb_build_object('kind', 'balance_scale', 'title', 'Algebraic Elimination: 3x + 7 = 28 -> x = 7', 'caption', 'Keep both sides balanced; isolate repeated symbols first in puzzle grids.');
        v_worked := jsonb_build_object('title', 'Worked Example: Double-Rule Sequence & Equation', 'text', 'Find the 6th term of the sequence: 2, 5, 11, 23, 47, ___ and solve for n if 5n - 12 = 2n + 15.', 'steps', jsonb_build_array('Inspect ratios: 2x2+1=5, 5x2+1=11, 11x2+1=23, 23x2+1=47.', 'Term 6 = 47 x 2 + 1 = 95.', 'For 5n - 12 = 2n + 15: subtract 2n -> 3n - 12 = 15 -> add 12 -> 3n = 27 -> n = 9.'));
        v_warning := 'Distractor check: 47 + 24 = 71 assumes +3, +6, +12, +24 only—verify whether differences double (+3, +6, +12, +24 -> 47+48 = 95, identical here; always test 4 terms!).';
        v_practice := 'Timed Exam Practice (2 mins): The sum of two numbers is 41 and their difference is 13. Find both numbers. ((41+13)/2 = 27 and 14.)';
        v_check := 'Knowledge Check: Which number in 1, 4, 9, 16, 25, 35, 49 breaks the square-number rule? (35, should be 36.)';
        v_recap := 'Checklist: Test n^2 ± k and x2 ± k on at least three transitions before committing.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Examination Geometry & Measurement';
        v_intro := 'Solve multi-shape area/perimeter puzzles, polygon interior angles and compound metric conversions.';
        v_objectives := '["Compute missing angles using parallel lines, triangles and polygon sums","Find composite shaded areas via bounding-box subtraction","Convert speed, mass and capacity rates accurately"]'::jsonb;
        v_expl_heading := 'Bounding-Box Subtraction & Polygon Angles';
        v_expl_body := 'For awkward tilted or cut-out shaded polygons on a grid, enclose the whole figure inside a simple outer rectangle, find the rectangle''s area, and subtract the unshaded right-angled triangles around the edges. For regular n-sided polygons, exterior angle = 360° ÷ n, and interior angle = 180° - exterior.';
        v_diagram := jsonb_build_object('kind', 'geometry_angles', 'title', 'Supplementary & Polygon Angle Check (180° / 360°)', 'caption', 'Exterior angles of any convex polygon sum to 360°; straight-line pairs sum to 180°.');
        v_worked := jsonb_build_object('title', 'Worked Example: Regular Hexagon Interior Angle & Frame', 'text', 'Find the interior angle of a regular hexagon and the area of a square of perimeter 48 cm.', 'steps', jsonb_build_array('Exterior angle of regular hexagon = 360° ÷ 6 = 60°.', 'Interior angle = 180° - 60° = 120°.', 'Square side = 48 ÷ 4 = 12 cm -> Area = 12 x 12 = 144 cm^2.'));
        v_warning := 'Do not confuse perimeter (48 cm) with area (144 cm^2), or interior with exterior polygon angles.';
        v_practice := 'Timed Exam Practice (2 mins): A 10 cm x 8 cm rectangle has a 3 cm x 4 cm right-angled triangle cut from one corner. Find the remaining area. (80 - 6 = 74 cm^2.)';
        v_check := 'Knowledge Check: How many millilitres are in 3.05 litres? (3,050 ml, not 350 ml.)';
        v_recap := 'Checklist: Use 360° ÷ n for regular polygon exterior angles and bounding-box subtraction for shaded regions.';
      else
        v_title := 'Timed Mathematics Examination Strategies';
        v_intro := 'Master pacing, rapid estimation, last-digit checks and data-interpretation accuracy in timed 11+ papers.';
        v_objectives := '["Allocate time per mark (~1 minute per question block) and flag slow questions","Use estimation and last-digit parity checks to catch arithmetic slips","Extract multi-series totals accurately from exam charts"]'::jsonb;
        v_expl_heading := 'Three-Pass Pacing & Estimation Verification';
        v_expl_body := 'Never spend 4 minutes stuck on Question 12 while easy marks wait at Question 35. Complete quick questions first, flag multi-step calculations for Pass 2, and apply two fast sanity checks: (1) Magnitude check (is 39 x 41 near 1,600?), and (2) Units-digit check (9 x 1 ends in 9 -> 1,599).';
        v_diagram := jsonb_build_object('kind', 'bar_chart', 'title', 'Timed Data Check: Four-Day Sales Comparison', 'caption', 'Read axis intervals carefully (check if each gridline = 2, 5 or 10 units) before summing.');
        v_worked := jsonb_build_object('title', 'Worked Example: Rapid Distractor Elimination', 'text', 'Without full long multiplication, identify the exact value of 68 x 43 from: A) 2,814  B) 2,924  C) 2,926  D) 3,414.', 'steps', jsonb_build_array('Estimate magnitude: 70 x 40 = 2,800 (close to 2,900; D=3,414 is too large).', 'Check last digit: 8 x 3 = 24 -> answer MUST end in 4 (eliminates C=2,926).', 'Compare A and B: 68 x 43 = 68x40 + 68x3 = 2,720 + 204 = 2,924 -> B is verified.'));
        v_warning := 'Always re-read the final question line before bubbling: "How much MORE?" or "What fraction is NOT shaded?" catches rushed readers.';
        v_practice := 'Timed Exam Practice (90 secs): Check whether 1,944 could equal 54 x 36 using magnitude (~50x40=2000) and units-digit (4x6=24 -> ends in 4).';
        v_check := 'Knowledge Check: If a 45-minute test has 45 questions and you reach Q20 at 20 minutes, should you speed up or maintain pace? (Maintain 1 min/question pace cleanly.)';
        v_recap := 'Final Checklist: Flag & move on after 60s if stuck; use magnitude + last-digit checks on every arithmetic answer.';
      end if;

    elsif v_lesson.subject = 'English' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Advanced Comprehension Examination Practice';
        v_intro := 'Synthesise implicit motives, character contrasts and multi-paragraph evidence under exam timing.';
        v_objectives := '["Synthesise clues spanning opening and closing paragraphs","Reject distractors that exaggerate scope or swap character motives","Select concise textual quotations for multi-mark responses"]'::jsonb;
        v_expl_heading := 'Evidence Synthesis & Distractor Elimination';
        v_expl_body := 'Exam comprehension distractors usually fall into three traps: (1) Too Extreme ("completely hated", when text says "mildly irritated"), (2) Wrong Scope (true in Paragraph 1, disproved in Paragraph 4), and (3) Plausible Outside Assumption not written in the passage.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Distractor Trap Filter', 'left_label', 'Extreme / Unwritten Claim', 'right_label', 'Anchored Passage Evidence', 'caption', 'Only select interpretations bounded strictly by the extract''s exact wording.');
        v_worked := jsonb_build_object('title', 'Worked Example: Evaluating Multiple Motives', 'text', '"Though Edmund applauded politely at the prize-giving, his fingers stayed curled tightly around his torn speech notes." Why does Edmund behave this way?', 'steps', jsonb_build_array('"Applauded politely" shows outward courtesy/sportsmanship.', '"Fingers curled tightly around torn speech notes" reveals suppressed disappointment or tension.', 'Combine both: he conceals private disappointment behind polite public manners.'));
        v_warning := 'Distractor trap: choosing "Edmund wanted to ruin the ceremony"—politeness disproves hostility.';
        v_practice := 'Timed Exam Practice (3 mins): Quote the single adjective and single verb in the sentence above that best contrast outward poise with inner tension.';
        v_check := 'Knowledge Check: Why must you verify line numbers referenced in a question? (Reading one line too high or low misses the true subject of a pronoun.)';
        v_recap := 'Checklist: Test every option against the three distractor traps (Extreme, Out-of-Scope, Unstated Assumption).';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Vocabulary, Language & Authorial Technique';
        v_intro := 'Identify figurative effects, subtle shifts in register and high-level contextual synonyms accurately.';
        v_objectives := '["Pinpoint how sibilance, metaphor, juxtaposition and pathetic fallacy create mood","Select exact synonyms matching both register and nuance","Explain authorial purpose rather than merely naming devices"]'::jsonb;
        v_expl_heading := 'Authorial Craft & Figurative Precision';
        v_expl_body := 'Naming a metaphor or pathetic fallacy earns little credit unless you explain WHY the writer chose it here. Juxtaposition places contrasting images side by side ("velvet silence shattered by iron boots") to sharpen shock or tension.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Device -> Effect Link', 'left_label', 'Technique + Quotation', 'right_label', 'Reader Response / Mood', 'caption', 'Always explain the specific emotion, pace or contrast created.');
        v_worked := jsonb_build_object('title', 'Worked Example: Context Synonym & Pathetic Fallacy', 'text', '"A sullen mist crept over the moor, swallowing every familiar landmark." Explain "sullen" and the weather''s effect.', 'steps', jsonb_build_array('"Sullen" literally means gloomy/resentful—here meaning heavy, brooding and oppressive.', 'Attributing mood ("sullen", "crept", "swallowing") to mist is pathetic fallacy / personification.', 'Effect: makes the moor feel secretive, isolating and slightly threatening.'));
        v_warning := 'Do not pick a synonym that fits a DIFFERENT dictionary meaning of the word (e.g. "patient" meaning medical client vs calm endurance).';
        v_practice := 'Timed Exam Practice (2 mins): Distinguish "eager" from "reckless" in tone when describing a climber.';
        v_check := 'Knowledge Check: What is juxtaposition? (Placing two contrasting ideas or images side by side for emphasis.)';
        v_recap := 'Checklist: Match figurative quotes to mood, and substitute contextual synonyms back into the passage.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Advanced Grammar & Sentence Accuracy';
        v_intro := 'Spot subtle subject-verb agreement errors, dangling modifiers, semicolon misuse and relative pronoun precision.';
        v_objectives := '["Verify subject-verb agreement across long prepositional phrases","Use whom/who, fewer/less and active/passive cleanly","Spot ambiguous pronouns and misplaced modifiers"]'::jsonb;
        v_expl_heading := 'Precision Editing & Ambiguity Removal';
        v_expl_body := 'In "The box of antique marbles WAS heavy", the core subject is singular "box" (not plural "marbles"), so it takes singular "was". Use "fewer" for countable nouns ("fewer mistakes") and "less" for uncountable quantities ("less time").';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Subject-Verb Core Filter', 'left_label', 'The box [of marbles]', 'right_label', 'Singular Verb: WAS', 'caption', 'Cross out prepositional phrases ("of marbles") to hear the true subject-verb link.');
        v_worked := jsonb_build_object('title', 'Worked Example: Removing a Misplaced Modifier', 'text', 'Fix the ambiguity: "Walking through the archway, the clocktower towered above us."', 'steps', jsonb_build_array('The opening phrase "Walking through the archway" implies the subject right after the comma was doing the walking.', 'Currently "the clocktower" sits after the comma—a clocktower cannot walk!', 'Rewrite cleanly: "Walking through the archway, we saw the clocktower towering above us."'));
        v_warning := 'Common error: using "less" with plural countable items ("less pupils" should be "fewer pupils").';
        v_practice := 'Timed Exam Practice (2 mins): Choose correctly: "Neither the coach nor the players (was / were) late." (Matches nearer plural subject "players" -> were.)';
        v_check := 'Knowledge Check: Explain why "between you and I" is ungrammatical after a preposition. (Object pronoun "me" is required: "between you and me".)';
        v_recap := 'Checklist: Strip middle phrases to test verb agreement, and verify opening participial phrases match the subject.';
      else
        v_title := 'Timed English Examination Strategies';
        v_intro := 'Manage reading time, cloze elimination and multi-question comprehension accuracy under 11+ exam conditions.';
        v_objectives := '["Skim-read structure first, then scan accurately for line-specific detail","Resolve difficult cloze gaps using grammar + tone together","Protect final 5 minutes for checking SPaG and bubbling alignment"]'::jsonb;
        v_expl_heading := 'Two-Pass Passage & Cloze Triage';
        v_expl_body := 'Read the whole passage attentively once (about 3-4 minutes) noting paragraph topics in the margin. Answer retrieval and vocabulary questions immediately; flag broad inference questions if you need a second look at the ending. In cloze, eliminate options of the wrong part of speech before comparing meanings.';
        v_diagram := jsonb_build_object('kind', 'number_line', 'title', '45-Min English Pacing: 4m Read | 35m Questions | 6m Check', 'caption', 'Reserve the final 5-6 minutes to verify proofread/SPaG items and bubble numbers.');
        v_worked := jsonb_build_object('title', 'Worked Example: Grammar-First Cloze Triage', 'text', '"Hardly had the curtain risen ___ the audience erupted into applause." Options: A) when  B) than  C) after  D) while.', 'steps', jsonb_build_array('Recognise standard correlative pairing: "Hardly ... when" / "Scarcely ... when" (whereas "No sooner ... than").', 'Test reading flow: "Hardly had ... when the audience erupted."', 'Select A ("when") cleanly in under 15 seconds.'));
        v_warning := 'Never skip the passage and hunt randomly for keywords—you will fall for out-of-context distractors.';
        v_practice := 'Timed Exam Practice (2 mins): Identify the missing correlative in "No sooner had Priya arrived ___ the bell rang." (than.)';
        v_check := 'Knowledge Check: What should you check if a cloze sentence starts with "Although"? (Check that the second clause introduces a contrasting idea.)';
        v_recap := 'Final Checklist: Read for whole-text arc first, pair correlatives cleanly, and verify line numbers.';
      end if;

    elsif v_lesson.subject = 'Verbal Reasoning' then
      if v_lesson.chapter_number = 1 then
        v_title := 'Advanced Alphabet & Number Codes';
        v_intro := 'Decode mixed mirror-alphabet (A<->Z, B<->Y), alternating multi-shift and cipher-key 11+ problems.';
        v_objectives := '["Apply mirror-alphabet pairing (Atbash: A=Z, B=Y, C=X)","Invert progressive shifts accurately without sign errors","Isolate shared-position digits rapidly in scrambled code tables"]'::jsonb;
        v_expl_heading := 'Mirror Alphabets & Multi-Stage Inversion';
        v_expl_body := 'In an Atbash/mirror code, position sums equal 27 (A=1 <-> Z=26, B=2 <-> Y=25, M=13 <-> N=14). Write A-M on the top row and N-Z backwards directly underneath (Z under A, Y under B) to solve any mirror question in seconds without counting.';
        v_diagram := jsonb_build_object('kind', 'vr_cipher', 'title', 'Mirror & Progressive Shift Decoding Grid', 'caption', 'Sum of mirror-pair positions = 27 (e.g. C=3 <-> X=24; 3+24=27).');
        v_worked := jsonb_build_object('title', 'Worked Example: Combined Mirror & Shift Check', 'text', 'If COLD maps to XLIW in a mirror code? Check C(3)->X(24), O(15)->L(12), L(12)->O(15), D(4)->W(23). Encode WARM.', 'steps', jsonb_build_array('Check position sum 27: W(23)->D(4), A(1)->Z(26), R(18)->I(9), M(13)->N(14).', 'Verify M+N = 13+14 = 27 and R+I = 18+9 = 27.', 'Answer: DZIN.'));
        v_warning := 'When given CODE -> WORD vs WORD -> CODE, check the arrow direction before counting shifts.';
        v_practice := 'Timed Exam Practice (90 secs): Using mirror positions (sum=27), decode VZHG. (E-A-S-T -> EAST.)';
        v_check := 'Knowledge Check: Which single letter sits at position 13 and mirrors to position 14? (M mirrors to N.)';
        v_recap := 'Checklist: Write A-M above Z-N when mirror patterns appear, and verify sums equal 27.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Advanced Sequences & Word Relationships';
        v_intro := 'Master compound letter-number hybrids, twin word-pair rules and multi-constraint analogies.';
        v_objectives := '["Solve hybrid terms combining letter position and arithmetic (e.g. B4, D8, F16)","Match exact two-word transformation patterns across brackets","Distinguish synonym pairs from antonym or part-whole pairs"]'::jsonb;
        v_expl_heading := 'Hybrid Sequences & Compound Word Formation';
        v_expl_body := 'In hybrid series (e.g., A2, C6, F12, J20, ___), track the letter gap (+2, +3, +4, +5 -> O) independently from the number pattern (+4, +6, +8, +10 -> 30). In word-formation puzzles where the middle word is built from letters of the outer words (e.g. PENCIL [NICE] RULER), note the exact 1-based letter indices used.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Index Mapping: P(1) E(2) N(3) C(4) I(5) L(6) -> [NICE] = (3,5,4,2)', 'left_label', 'Source Letter Positions', 'right_label', 'Target Word Indices', 'caption', 'Apply the exact same letter-position indices to the second pair.');
        v_worked := jsonb_build_object('title', 'Worked Example: Hybrid Series & Word Mapping', 'text', 'Complete the series: Z1, X4, U9, Q16, ___', 'steps', jsonb_build_array('Letter track: Z(-2)->X(-3)->U(-4)->Q(-5)->L.', 'Number track: 1^2=1, 2^2=4, 3^2=9, 4^2=16 -> 5^2=25.', 'Combine both tracks cleanly: L25.'));
        v_warning := 'Always verify that your word-index rule works cleanly when repeated letters occur (check exact positions).';
        v_practice := 'Timed Exam Practice (90 secs): Next in A1, D8, G27, J64, ___ (Letters +3 -> M; Cubes 1,8,27,64 -> 5^3=125 -> M125.)';
        v_check := 'Knowledge Check: In "CLOCK [LOCK] BLOCK", which letter positions from CLOCK are used? (2, 3, 4, 5.)';
        v_recap := 'Checklist: Split letter and number tracks completely before combining.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Complex Logical & Deductive Reasoning';
        v_intro := 'Solve five-variable timetable puzzles, truth-teller/liar clues and nested deductive chains.';
        v_objectives := '["Build clean 2D matrices for multi-constraint scheduling puzzles","Test assumptions systematically by contradiction when needed","Separate necessary conclusions from merely possible ones"]'::jsonb;
        v_expl_heading := 'Contradiction Testing & Multi-Grid Deduction';
        v_expl_body := 'When clues give relative order ("A is two places left of B; C is not at either end; D sits next to E"), anchor the most restrictive clue first (such as "two places left" or "neither end"). If two cases remain, test Case 1 briefly to see if it violates another clue.';
        v_diagram := jsonb_build_object('kind', 'concept_map', 'title', 'Constraint Anchoring: Fixed Position -> Relative Spacing -> Negations', 'left_label', 'Most Restrictive Clue', 'right_label', 'Eliminate Impossible Slots', 'caption', 'Place edge/spacing constraints before negative exclusions.');
        v_worked := jsonb_build_object('title', 'Worked Example: Five-Seat Ordering Puzzle', 'text', 'Seats 1-5: Leo sits in Seat 3. Ava sits immediately left of Maya. Zara is NOT in Seat 1 or 5. Noah sits in Seat 5. Where does Ava sit?', 'steps', jsonb_build_array('Lock fixed clues: Seat 3 = Leo, Seat 5 = Noah.', 'Zara cannot sit in Seat 1 or 5; Seats 3 and 5 are taken -> Zara can only sit in Seat 2 or Seat 4.', '"Ava immediately left of Maya" needs two adjacent empty seats -> Seats 1 & 2! So Ava = 1, Maya = 2, leaving Zara = 4.'));
        v_warning := 'Re-read every single clue against your finished arrangement before answering to catch subtle swaps.';
        v_practice := 'Timed Exam Practice (2 mins): If all X are Y, and no Y are Z, must it follow that no X are Z? (Yes.)';
        v_check := 'Knowledge Check: Why anchor "adjacent pairs" before single-person negative clues? (Adjacent pairs only fit in contiguous gaps.)';
        v_recap := 'Checklist: Anchor fixed slots first, adjacent blocks second, and verify every clue at the end.';
      else
        v_title := 'Timed Verbal Reasoning Examination Strategies';
        v_intro := 'Optimise speed-accuracy trade-offs across mixed VR question types in 11+ assessments.';
        v_objectives := '["Identify fast-win question types (odd-one-out, compound words) vs slower logic grids","Use quick A-Z strip markings cleanly without clutter","Manage 30-45 second per-question exam pacing"]'::jsonb;
        v_expl_heading := 'Mixed VR Pacing & Elimination Discipline';
        v_expl_body := 'In mixed VR papers, vocabulary/synonym and simple code questions take 20-30 seconds, banking spare time for 5-clue logic puzzles (which take 60-90 seconds). Write ONE clean A-Z alphabet strip at the top of your working sheet and reuse it rather than rewriting the alphabet ten times.';
        v_diagram := jsonb_build_object('kind', 'vr_cipher', 'title', 'Single Reusable A-Z Strip With Indices (1-26)', 'caption', 'Mark A=1, E=5, J=10, O=15, T=20, Y=25 (EJOTY) as instant anchor landmarks.');
        v_worked := jsonb_build_object('title', 'Worked Example: Using EJOTY Alphabet Landmarks', 'text', 'Quickly find the 17th letter and the letter +4 steps after O.', 'steps', jsonb_build_array('Use landmark O = 15: two steps right (P=16, Q=17) -> 17th letter is Q.', 'O(15) + 4 = 19 -> one step before T(20) is S(19).', 'Result: Q and S found in 5 seconds without counting from A.'));
        v_warning := 'Do not rush word-meaning questions by picking the first familiar word—scan all 4-5 options to ensure the tightest match.';
        v_practice := 'Timed Exam Practice (60 secs): Using EJOTY (5,10,15,20,25), name positions 11, 14 and 24. (K, N, X.)';
        v_check := 'Knowledge Check: Which letters form the EJOTY 5-step landmarks? (E=5, J=10, O=15, T=20, Y=25.)';
        v_recap := 'Final Checklist: Memorise EJOTY landmarks, bank time on fast questions, and double-check decode direction.';
      end if;

    else -- Non-Verbal Reasoning
      if v_lesson.chapter_number = 1 then
        v_title := 'Advanced Rotations, Reflections & Transformations';
        v_intro := 'Master compound 2D transformations combining scaling, reflection, rotation and element swapping.';
        v_objectives := '["Track shape-pair swaps alongside independent inner/outer rotations","Verify chirality (clockwise vs anticlockwise curl) after reflection","Solve A-to-B as C-to-? visual analogy pairs"]'::jsonb;
        v_expl_heading := 'Compound Transformation Analogies';
        v_expl_body := 'In visual analogies ("Figure A -> Figure B :: Figure C -> ?"), list every single change from A to B: (1) Outer and inner shapes swap places, (2) Shading inverts (black <-> white), and (3) Whole figure reflects vertically. Apply ALL three rules cleanly to Figure C.';
        v_diagram := jsonb_build_object('kind', 'nvr_reflection', 'title', 'Analogy Transformation: Swap + Invert Fill + Vertical Mirror', 'caption', 'Verify handedness carefully so rotated distractors do not fool you after a mirror flip.');
        v_worked := jsonb_build_object('title', 'Worked Example: Three-Rule Visual Analogy', 'text', 'A -> B turns a Large White Square containing a Small Black Triangle into a Large Black Triangle containing a Small White Square, rotated 90° CW.', 'steps', jsonb_build_array('Rule 1: Outer and inner shapes swap sizes/positions.', 'Rule 2: Fills invert (White <-> Black).', 'Rule 3: Whole resulting figure rotates 90° clockwise -> Apply all 3 to Figure C.'));
        v_warning := 'Distractor trap: options that apply Rules 1 and 2 perfectly but rotate 90° anticlockwise instead of clockwise.';
        v_practice := 'Timed Exam Practice (90 secs): If A -> B reflects horizontally and doubles the inner dot count, predict ? from C (1 dot on left -> 2 dots on right).';
        v_check := 'Knowledge Check: Which transformation changes an asymmetric letter "R" into a backwards mirror image? (Reflection.)';
        v_recap := 'Checklist: Break every A -> B transformation into Size/Swap, Fill Inversion, and Net Angle/Mirror.';
      elsif v_lesson.chapter_number = 2 then
        v_title := 'Advanced Matrix & Pattern Completion';
        v_intro := 'Solve top-difficulty 3x3 matrices combining XOR cancellation, progressive rotation and count arithmetic.';
        v_objectives := '["Solve multi-attribute 3x3 matrices cleanly in under 45 seconds","Combine arithmetic progression (sides/dots) with XOR overlay","Eliminate distractors row-by-row and column-by-column"]'::jsonb;
        v_expl_heading := 'High-Speed 3x3 Matrix Triage';
        v_expl_body := 'Under exam timing, pick the EASIEST changing attribute in the 3x3 matrix first (often outer shape or background shading) to eliminate 2 or 3 options immediately, then check the hardest attribute (such as inner tick angle or XOR overlap) between only the final 2 candidates.';
        v_diagram := jsonb_build_object('kind', 'nvr_matrix', 'title', 'Exam Matrix Triage: Eliminate by Easiest Attribute First', 'caption', 'Eliminate 3 options via Row 3 shape/fill, then check Column 3 rotation between the remaining 2.');
        v_worked := jsonb_build_object('title', 'Worked Example: Arithmetic + Shading Matrix', 'text', 'In each row, Dot Count(Cell 3) = Dot Count(Cell 1) + Dot Count(Cell 2), and Background toggles White -> Grey -> Black.', 'steps', jsonb_build_array('Check Row 3 shading: White, Grey -> Cell 3 must be Black (eliminates White/Grey options).', 'Check Row 3 dots: 2 dots + 3 dots -> Cell 3 needs 5 dots.', 'Confirm Column 3 also fits Black + 5 dots -> exact match.'));
        v_warning := 'Do not test all 5 options against every complex rule—eliminate early using the clearest rule.';
        v_practice := 'Timed Exam Practice (60 secs): If Cell 1 has 6 sides and Cell 2 has 4 sides, and Cell 3 subtracts side counts (6 - 4 = 2), apply to Row 3 (8 sides, 5 sides -> triangle with 3 sides).';
        v_check := 'Knowledge Check: Why check Column 3 only on your final 1-2 options? (It saves half your time while catching single-axis traps.)';
        v_recap := 'Checklist: Easiest attribute first -> eliminate -> verify hardest attribute across Row 3 & Column 3.';
      elsif v_lesson.chapter_number = 3 then
        v_title := 'Advanced 3D Spatial Reasoning';
        v_intro := 'Solve rotated 3D nets, plan/front/side elevations and sliced cube cross-section problems.';
        v_objectives := '["Track two adjacent patterned faces simultaneously when folding a net","Identify 2D elevation views from 3D irregular cube stacks","Visualise diagonal and horizontal cross-sections of 3D solids"]'::jsonb;
        v_expl_heading := 'Dual-Face Hinge & 3D Elevation Matching';
        v_expl_body := 'When a cube option shows THREE faces meeting at a corner, pick two of those faces on the 2D net, check they are NOT opposite, and verify which corner of Face A touches which corner of Face B when hinged 90°. For elevations, flatten all depth into one silhouette from Front, Right-Side, and Plan (Top).';
        v_diagram := jsonb_build_object('kind', 'nvr_net', 'title', '3D Net Corner-Meet Verification', 'caption', 'Check both opposite pairs AND the exact corner/edge where two adjacent faces hinge.');
        v_worked := jsonb_build_object('title', 'Worked Example: Cube Folding Corner Check', 'text', 'On the cross net above, Face 2 (left of 3) has a black dot in its TOP-RIGHT corner (touching Face 3''s top-left corner). Face 1 sits above Face 3.', 'steps', jsonb_build_array('Notice Face 1''s bottom-left corner, Face 2''s top-right corner, and Face 3''s top-left corner ALL meet at one single 3D vertex!', 'When folded into a cube, that black dot on Face 2 MUST sit right at the corner meeting Face 1 and Face 3.', 'Any 3D cube option showing the dot on the far outside corner away from Face 1/3 is impossible.'));
        v_warning := 'Never assume a 2D net folds by sliding—faces only hinge along shared edges (and opposite edges wrap around to meet!).';
        v_practice := 'Timed Exam Practice (90 secs): If a 3D stack has max height 3 on the back row and height 1 in front, how high is the Front Elevation silhouette? (3 units high.)';
        v_check := 'Knowledge Check: What shape is formed by slicing a cube horizontally parallel to its base? (A square.)';
        v_recap := 'Checklist: Eliminate opposite faces -> verify the shared 3-face corner vertex -> confirm elevation silhouettes.';
      else
        v_title := 'Timed Non-Verbal Reasoning Examination Strategies';
        v_intro := 'Combine SPAN scanning, rapid option elimination and composure across timed NVR sections.';
        v_objectives := '["Apply the SPAN checklist (Shape, Position, Angle, Number) under 30-second timing","Use pairwise option comparison to spot subtle line differences rapidly","Maintain calm focus across back-to-back NVR sections"]'::jsonb;
        v_expl_heading := 'Rapid SPAN Triage & Pairwise Option Diffing';
        v_expl_body := 'Non-Verbal Reasoning sections often allow only 30 seconds per question. Do NOT examine all 5 options from scratch for every detail. Determine one key rule (e.g., "Needs 4 inner lines pointing Left"), strike out every option breaking that rule, and compare ONLY the surviving 2 options directly to spot where they differ.';
        v_diagram := jsonb_build_object('kind', 'nvr_sequence', 'title', 'Timed NVR Section Strategy: Identify Rule -> Strike Distractors -> Diff Final Two', 'caption', 'Comparing the final two surviving options reveals tiny shading or angle differences instantly.');
        v_worked := jsonb_build_object('title', 'Worked Example: 20-Second Option Elimination', 'text', 'You deduce the answer needs a Striped Pentagon rotated 90° CW with 3 dots. Options B & C both have Striped Pentagons with 3 dots; how do you decide fast?', 'steps', jsonb_build_array('Ignore Options A, D, E immediately (wrong shape/fill/count).', 'Look ONLY at B vs C side-by-side to spot the single difference (e.g. dot alignment or corner angle).', 'Check which of B or C matches the 90° CW rotation rule -> select cleanly.'));
        v_warning := 'Distractor trap: spending 20 seconds verifying an option you ALREADY proved wrong on Rule 1—cross it out once and never look back.';
        v_practice := 'Timed Exam Practice (60 secs): List the four letters of the SPAN visual checklist from memory. (Shape, Position, Angle, Number.)';
        v_check := 'Knowledge Check: Why is comparing the final 2 surviving options faster than inspecting all 5 separately? (Your eyes jump straight to their single difference.)';
        v_recap := 'Final Checklist: Use SPAN, eliminate early, diff the final 2 options, and pace ~30s per NVR item.';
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
