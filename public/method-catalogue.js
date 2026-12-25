// Worked examples only. Challenge keys remain in private seed data. Academic review pending.
export const methods = [
  {
    "id": "math-rev-pct",
    "title": "Work back from a sale",
    "original_title": "Reverse Percentages (Sale Price to Original)",
    "subject": "Mathematics",
    "rule": "The Sale Price is NEVER 100%! If it was reduced by 20%, the sale price represents 80%. Divide by 8 to find 10%, then multiply by 10 to find 100%.",
    "trap": "DO NOT just find 20% of £96 and add it on! £96 is the reduced amount, not the original base!",
    "question": "A winter jacket is reduced by 20% in a sale. The sale price is £96. What was the original full price before the discount?",
    "steps": [
      {
        "title": "Step 1: Identify the Sale Percentage",
        "detail": "The original price is always 100%. A 20% reduction means the jacket now costs: 100% - 20% = 80%."
      },
      {
        "title": "Step 2: Find the Value of 1 Unit (10%)",
        "detail": "80% = £96. Divide both sides by 8 to find 10%: 10% = £96 ÷ 8 = £12."
      },
      {
        "title": "Step 3: Scale Up to 100% (The Original Price)",
        "detail": "Original price = 100% = £12 × 10 = £120. (Check: 20% of £120 is £24; £120 - £24 = £96 ✅)."
      }
    ],
    "paper_id": "ca51a923-d1a2-d532-d3cf-52bb1ba69da8",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "86cd646200c638a9cf31f7155d2ab8014e9c14575bffd9e38db7d206ca61b7ce"
  },
  {
    "id": "math-ratio-units",
    "title": "Share in a ratio",
    "original_title": "Ratio & Sharing with Unequal Blocks",
    "subject": "Mathematics",
    "rule": "In ratio word problems, ALWAYS find the value of \"1 Unit\" first by dividing the known total or difference by the number of unit parts.",
    "trap": "Kids often divide the total by only one side of the ratio instead of the sum of the ratio parts!",
    "question": "Liam and Maya share 72 stickers in the ratio 3 : 5. How many more stickers does Maya have than Liam?",
    "steps": [
      {
        "title": "Step 1: Count Total Ratio Units",
        "detail": "Liam has 3 unit blocks; Maya has 5 unit blocks. Total units = 3 + 5 = 8 units."
      },
      {
        "title": "Step 2: Find the Value of 1 Unit Block",
        "detail": "Total stickers = 72. 1 unit block = 72 ÷ 8 = 9 stickers per block."
      },
      {
        "title": "Step 3: Calculate the Difference Directly",
        "detail": "Maya has 5 - 3 = 2 more units than Liam. Difference = 2 units × 9 = 18 stickers."
      }
    ],
    "paper_id": "3e9a35f5-7906-63a3-03b7-8db0594552c7",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "1c683892851cabda3186492528b85d5babb7e1241b84e0a8639759c7899562c8"
  },
  {
    "id": "math-balance-scale",
    "title": "Balance an equation",
    "original_title": "Algebra: Balance Scale Method for Unknowns",
    "subject": "Mathematics",
    "rule": "An equation is a balanced pair of scales. Whatever weight you remove or add to one pan, you MUST do exactly the same to the other pan.",
    "trap": "Moving terms across the equals sign without flipping their sign (e.g. turning +6 into +6 instead of -6)!",
    "question": "Solve for x: 3x + 14 = 5x - 6",
    "steps": [
      {
        "title": "Step 1: Eliminate the Smaller Variable Pan",
        "detail": "Subtract 3x from both pans so variables are on one side only: 3x + 14 - 3x = 5x - 6 - 3x ➔ 14 = 2x - 6."
      },
      {
        "title": "Step 2: Isolate the Variable Term",
        "detail": "Add 6 to both pans to cancel the -6: 14 + 6 = 2x ➔ 20 = 2x."
      },
      {
        "title": "Step 3: Divide by Coefficient to Find 1 Unit",
        "detail": "Divide both pans by 2: x = 20 ÷ 2 ➔ x = 10."
      }
    ],
    "paper_id": "f0e5a732-fb02-d8b6-de59-e00cd88e7295",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "600849a4c707ea0cb37608b7f8dff587ff7699b7bc03816f9138b7a154f40acb"
  },
  {
    "id": "math-speed-triangle",
    "title": "Link speed and time",
    "original_title": "Speed, Distance & Time (The Minutes Trap)",
    "subject": "Mathematics",
    "rule": "Always convert minutes to fractions of an hour before calculating! 15 mins = 1/4 hr, 20 mins = 1/3 hr, 40 mins = 2/3 hr, 45 mins = 3/4 hr.",
    "trap": "DO NOT multiply 60 mph by 0.40 for 40 minutes! 40 minutes is 40/60 = 2/3 of an hour!",
    "question": "An express train travels at an average speed of 72 km/h for 45 minutes. How far does the train travel?",
    "steps": [
      {
        "title": "Step 1: Check the DST Pyramid Formula",
        "detail": "To find Distance (top of triangle): Distance = Speed × Time."
      },
      {
        "title": "Step 2: Convert Minutes to Hours",
        "detail": "Time is 45 minutes. 45 ÷ 60 = 3/4 hour (or 0.75 hr). Never multiply by 45 directly!"
      },
      {
        "title": "Step 3: Compute Distance",
        "detail": "Distance = 72 km/h × (3/4) h = (72 ÷ 4) × 3 = 18 × 3 = 54 km."
      }
    ],
    "paper_id": "d3e321d9-8768-dff9-749f-337f222f1dd1",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "3d33a33b33527822289066f4d37b4dfb301c2367534717794f494b4dd0091052"
  },
  {
    "id": "math-compound-perimeter",
    "title": "Measure an L-shape",
    "original_title": "Compound Shapes: Missing Lengths & Perimeter (Push-Out Method)",
    "subject": "Mathematics",
    "rule": "For any rectilinear L-shape, the perimeter is identical to the enclosing bounding rectangle! Perimeter = 2 × (Overall Width + Overall Height).",
    "trap": "Children waste time finding missing internal sides when asking for perimeter, or subtract the cutout perimeter!",
    "question": "An L-shaped lawn has overall width 10m and overall height 8m. What is the total perimeter of the lawn?",
    "steps": [
      {
        "title": "Step 1: Visualise the Bounding Rectangle",
        "detail": "Imagine pushing the inner horizontal edge up and the inner vertical edge right."
      },
      {
        "title": "Step 2: Apply the Push-Out Principle",
        "detail": "The inner edges match the missing parts of the outer rectangle perfectly!"
      },
      {
        "title": "Step 3: Calculate Bounding Perimeter",
        "detail": "Perimeter = 2 × (Width + Height) = 2 × (10 + 8) = 2 × 18 = 36 metres."
      }
    ],
    "paper_id": "fdf727a8-a0f6-5e89-1dd4-9066e2cc1e3f",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "f7b1afe01d644cb2e62f40ef0042bd1849f07731bec2f8988e224eebf7f94524"
  },
  {
    "id": "math-fraction-wall",
    "title": "Compare fractions",
    "original_title": "Fraction Wall: Equivalence & Comparing Denominators",
    "subject": "Mathematics",
    "rule": "To compare or add fractions, find the Lowest Common Multiple (LCM) of the denominators to create equivalent \"fraction bricks\".",
    "trap": "Adding numerators and denominators together (e.g. thinking 1/2 + 1/3 = 2/5)! Fractions must share the same denominator denominator size!",
    "question": "Which fraction is larger: 5/8 or 7/12?",
    "steps": [
      {
        "title": "Step 1: Find the Lowest Common Denominator",
        "detail": "Multiples of 8: 8, 16, 24. Multiples of 12: 12, 24. LCM = 24."
      },
      {
        "title": "Step 2: Convert to Equivalent Fractions",
        "detail": "5/8 = (5 × 3) / (8 × 3) = 15/24. 7/12 = (7 × 2) / (12 × 2) = 14/24."
      },
      {
        "title": "Step 3: Compare Numerators",
        "detail": "15/24 > 14/24. Therefore, 5/8 is larger by 1/24."
      }
    ],
    "paper_id": "d0b66646-0444-39b3-8217-0ca999649475",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "1ca9dd5c9c54c3153ed40bd558b4de02e8e4587070c3e18190dbff5f717ccc13"
  },
  {
    "id": "math-venn-diagrams",
    "title": "Sort overlapping groups",
    "original_title": "Venn Diagrams & Set Logic (Overlapping Groups & \"Neither\" Count)",
    "subject": "Mathematics",
    "rule": "Total = (Group A) + (Group B) - (Both A & B) + (Neither). Always subtract the intersection so you do not double count learners in both sets!",
    "trap": "DO NOT add Group A and Group B directly without subtracting \"Both\"! learners who do both are counted twice.",
    "question": "In a class of 32 learners, 20 study French, 15 study German, and 6 study neither. How many learners study BOTH languages?",
    "steps": [
      {
        "title": "Step 1: Calculate learners who study at least one language",
        "detail": "Total in class = 32. learners studying neither = 6. So learners studying languages = 32 - 6 = 26."
      },
      {
        "title": "Step 2: Add single subject sets together",
        "detail": "French (20) + German (15) = 35 entries."
      },
      {
        "title": "Step 3: Subtract language total to find overlap (both)",
        "detail": "Both = 35 - 26 = 9 learners study both French and German."
      }
    ],
    "paper_id": "1b09c4e4-383f-738e-d459-0161bea87ed1",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "4bebbf289806fb4197ec59f87b7229e44e160d084fb1586f553ff9e0f925b6eb"
  },
  {
    "id": "math-probability-tree",
    "title": "Follow a probability tree",
    "original_title": "Probability & Independent Events (Without Replacement Traps)",
    "subject": "Mathematics",
    "rule": "When picking without replacement, the DENOMINATOR decreases by 1 on the second pick! If pick 1 takes a red bead, both red count and total count drop by 1.",
    "trap": "DO NOT keep the denominator the same when items are not put back! 4/10 followed by 3/9, NOT 3/10.",
    "question": "A bag contains 6 blue marbles and 4 green marbles. Maya removes a marble without replacing it, then takes a second marble. What is the probability that BOTH marbles are blue?",
    "steps": [
      {
        "title": "Step 1: First marble probability",
        "detail": "Total = 6 + 4 = 10 marbles. Probability of Blue 1st = 6/10."
      },
      {
        "title": "Step 2: Second marble probability (without replacement)",
        "detail": "Now 5 blue marbles remain out of 9 total marbles: 5/9."
      },
      {
        "title": "Step 3: Multiply branch probabilities",
        "detail": "(6/10) × (5/9) = 30/90 = 1/3."
      }
    ],
    "paper_id": "c402858d-03e1-e284-6155-981f9bc063f4",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "fe45bde7baf0a8da80d51188248fdb380dd294a58c21a003ccb9e7c202e82d74"
  },
  {
    "id": "math-sequences-nth",
    "title": "Find a sequence rule",
    "original_title": "Number Sequences & Position-to-Term (Nth Term Difference Method)",
    "subject": "Mathematics",
    "rule": "The constant difference gives the coefficient of n! If the sequence goes up by 4 each step, the formula starts with 4n. Then compare 4(1) = 4 with the 1st term to find the adjustment.",
    "trap": "DO NOT confuse the common difference with the first term! In 7, 11, 15, the difference is 4 (so 4n), then 4 + 3 = 7, so formula is 4n + 3, NOT 7n!",
    "question": "Find the nth term formula for the linear sequence: 5, 9, 13, 17, 21...",
    "steps": [
      {
        "title": "Step 1: Find the common first difference",
        "detail": "9 - 5 = 4; 13 - 9 = 4; 17 - 13 = 4. The step difference is +4, so start with 4n."
      },
      {
        "title": "Step 2: Test n = 1 in 4n",
        "detail": "When n = 1: 4 × 1 = 4. But our first term is 5."
      },
      {
        "title": "Step 3: Adjust the constant term",
        "detail": "To get from 4 to 5, we must add 1: 4 + 1 = 5. Therefore, nth term = 4n + 1."
      }
    ],
    "paper_id": "38cd1dd1-c546-7320-ffc7-e3978ebabae7",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "f37b53658f1155436e01d6eb3d0d58044a3b8687f4ae98de36fb2fc2ff07bb96"
  },
  {
    "id": "math-work-rate",
    "title": "Combine work rates",
    "original_title": "Combined Work Rates & Pipe Filling (The 1-Hour Unit Method)",
    "subject": "Mathematics",
    "rule": "Always calculate what fraction of the job is completed in 1 HOUR (or 1 minute)! Rate = 1 / Time. Add individual rates to find the combined speed per hour.",
    "trap": "DO NOT average the two times! If Pipe A takes 3 hours and Pipe B takes 6 hours, working together takes LESS than 3 hours (2 hours), NOT (3+6)/2 = 4.5 hours!",
    "question": "Pipe A can fill a water tank in 4 hours. Pipe B can fill the same tank in 6 hours. If both pipes are turned on together, how long will it take to fill the tank?",
    "steps": [
      {
        "title": "Step 1: Calculate 1-hour unit rates",
        "detail": "Pipe A fills 1/4 of the tank per hour. Pipe B fills 1/6 of the tank per hour."
      },
      {
        "title": "Step 2: Add rates with a common denominator",
        "detail": "Combined 1-hour rate = 1/4 + 1/6 = 3/12 + 2/12 = 5/12 of the tank per hour."
      },
      {
        "title": "Step 3: Invert rate to find total time",
        "detail": "Total time = 12 / 5 hours = 2 hours and 24 minutes (2.4 hours)."
      }
    ],
    "paper_id": "730eae16-2e89-3518-4d25-15652f85401c",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "d00f3eb30f1b4305cfcb539eeea30510a5bb761fd344ce8105030f2db3296e5d"
  },
  {
    "id": "nvr-cube-nets",
    "title": "Fold a cube net",
    "original_title": "3D Cube Nets: The Rule of Opposites",
    "subject": "Non-Verbal Reasoning",
    "rule": "Use the actual labelled net to follow how faces fold. Opposite faces share no edge on the folded cube.",
    "trap": "A shortcut that works on one net may not apply to every arrangement. Check the complete net.",
    "question": "In a standard Latin-cross net, which face is directly OPPOSITE face A?",
    "steps": [
      {
        "title": "Step 1: Jump Exactly One Square in a Straight Line",
        "detail": "In the vertical column [A] ➔ [B] ➔ [C] ➔ [D], skip one square: Face A is opposite Face C; Face B is opposite Face D."
      },
      {
        "title": "Step 2: Pair the Remaining Outer Wings",
        "detail": "The two leftover side flaps on opposite wings fold together to form the third opposite pair: Face E is opposite Face F."
      },
      {
        "title": "Step 3: Apply the Elimination Rule to 3D Options",
        "detail": "Look at the 3D cube options. If you see Face A and Face C together on the same cube, eliminate that option immediately!"
      }
    ],
    "paper_id": "e06cdc29-0c29-3981-f61e-2e85b3def183",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "05b008d360d215006f774610c7037ae513ec03e548c77ce41706138da69fbb1b"
  },
  {
    "id": "nvr-paper-fold",
    "title": "Unfold a paper pattern",
    "original_title": "Paper Folding & Hole Punching: The Mirror Rule",
    "subject": "Non-Verbal Reasoning",
    "rule": "Every fold is an axis of reflection! When unfolding, reflect every punched hole across the fold line like a mirror. 1 fold = 2 layers; 2 folds = 4 layers; 3 folds = 8 layers.",
    "trap": "Kids often assume holes stay in the same corner without reflecting across the fold axis!",
    "question": "A square sheet is folded horizontally in half, then vertically in half (4 layers). A circle hole is punched in the center of the folded square. How many holes appear when unfolded?",
    "steps": [
      {
        "title": "Step 1: Count the Paper Layers",
        "detail": "Fold 1 creates 2 layers. Fold 2 creates 4 layers. Each punch penetrates all 4 layers."
      },
      {
        "title": "Step 2: Unfold Step-by-Step Backwards",
        "detail": "Unfold fold 2 across the vertical fold line: 1 hole becomes 2 symmetrically spaced holes."
      },
      {
        "title": "Step 3: Complete Final Unfold Across Horizontal Axis",
        "detail": "Unfold fold 1 across horizontal fold line: the 2 holes reflect across the center line to create 4 holes in a symmetrical diamond pattern."
      }
    ],
    "paper_id": "be3c0498-e686-aaf1-10ef-f6cda55973d2",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "4f4b46dc81c34c01d5f7d53b5cd30e9eb5fa2a3b511bd9ec9cd8e4c44848e6fb"
  },
  {
    "id": "nvr-matrix-code",
    "title": "Decode shape features",
    "original_title": "NVR Code Matrices: Feature Checklist",
    "subject": "Non-Verbal Reasoning",
    "rule": "In code questions, separate the features! Match one letter to Shape, one letter to Shading/Fill, and one letter to Size or Line Style.",
    "trap": "Trying to guess the whole code word at once instead of isolating one visual feature at a time!",
    "question": "Figure 1 is coded as \"AB\" (Circle, Shaded). Figure 2 is coded as \"AC\" (Circle, Striped). Figure 3 is coded as \"BB\" (Square, Shaded). What is the code for a Striped Square?",
    "steps": [
      {
        "title": "Step 1: Isolate the First Letter Feature",
        "detail": "Compare Fig 1 (AB) and Fig 2 (AC): both have \"A\" and both are Circles. Therefore: A = Circle and B = Square."
      },
      {
        "title": "Step 2: Isolate the Second Letter Feature",
        "detail": "Compare Fig 1 (AB - Shaded) and Fig 2 (AC - Striped). Therefore: B = Shaded and C = Striped."
      },
      {
        "title": "Step 3: Combine to Form the Target Code",
        "detail": "For a Striped Square: Square = B; Striped = C. Target code = BC."
      }
    ],
    "paper_id": "9c4488fc-10ce-64c3-df33-f0da12f6cd4b",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "a5b59a532fc42666017379231d9638b02741ffb955a7d0ecdde2ee1c7176d975"
  },
  {
    "id": "nvr-compass-dial",
    "title": "Turn a compass arrow",
    "original_title": "Rotations vs Reflections: Compass Angle Dial",
    "subject": "Non-Verbal Reasoning",
    "rule": "An 8-point compass divides 360° into 45° steps (N, NE, E, SE, S, SW, W, NW). Rotating clockwise 90° = 2 steps; 135° = 3 steps; 180° = 4 steps. In a reflection, chirality (handedness) flips!",
    "trap": "Confusing a 180° rotation with a reflection! A reflection reverses left/right asymmetry, whereas a rotation preserves clockwise handedness!",
    "question": "An arrow pointing North is rotated 135° clockwise. Which compass point does it now point towards?",
    "steps": [
      {
        "title": "Step 1: Convert Degrees to Compass Steps",
        "detail": "Each 45° turn is 1 compass step. 135° ÷ 45° = 3 steps clockwise."
      },
      {
        "title": "Step 2: Step Around the Dial from North",
        "detail": "Step 1: North-East (45°); Step 2: East (90°); Step 3: South-East (135°)."
      },
      {
        "title": "Step 3: Check Reflection Handedness",
        "detail": "If the question specifies a reflection, flip the image across the mirror line. If it specifies rotation, keep all internal details in the same relative order."
      }
    ],
    "paper_id": "07ad3fe9-9b33-a175-d71d-f53d13bd30da",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "213fb2232e12610be5f6ac7eb606a97db75c330614705e26549dc2181a319bf3"
  },
  {
    "id": "nvr-shape-analogies",
    "title": "Transform a shape pair",
    "original_title": "Shape Analogies (Figure A is to B as C is to ?)",
    "subject": "Non-Verbal Reasoning",
    "rule": "Break analogies into the 3-Step Swap: 1. Shape change (sides ±1, swap inner/outer), 2. Shading change (invert, alternate), 3. Position change (rotate, reflect).",
    "trap": "Kids look at only one element (like the outer shape) and miss that the inner symbol flipped or changed count!",
    "question": "A triangle inside a circle becomes a shaded circle inside a triangle. Apply the same swap-and-shade rule to a square inside a star.",
    "steps": [
      {
        "title": "Step 1: Identify the Position Inversion",
        "detail": "In A ➔ B, the inner shape and outer shape swapped places: outer circle became inner circle."
      },
      {
        "title": "Step 2: Identify the Shading Transformation",
        "detail": "The new outer shape (the former inner shape) becomes shaded dark."
      },
      {
        "title": "Step 3: Apply Both Rules to Figure C",
        "detail": "Star becomes inner; Square becomes outer and shaded dark ➔ Star inside a Shaded Square."
      }
    ],
    "paper_id": "160aab79-79f8-4a4f-79dc-1a0216a26543",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "2f7a011d424646428fc5ed392b6caa75c92496cb5427773c9887400dd54b84d3"
  },
  {
    "id": "nvr-top-down-views",
    "title": "Look at a cube building",
    "original_title": "3D Spatial Elevations: Top-Down Plan vs Front/Side Elevation",
    "subject": "Non-Verbal Reasoning",
    "rule": "Look directly from above! A top-down plan view flattens all heights into a 2D floor grid. Count how many columns and rows are occupied.",
    "trap": "DO NOT include vertical stair step heights in the top-down plan! A step and a flat ground look identical from directly above.",
    "question": "A 3D building consists of a 2x2 cube base with a single tall tower on the top-left corner. What does the TOP-DOWN plan view look like?",
    "steps": [
      {
        "title": "Step 1: Look perpendicularly from above",
        "detail": "Ignore all differences in heights. Project every cube downward onto the floor plane."
      },
      {
        "title": "Step 2: Determine footprint dimensions",
        "detail": "The base occupies 2 rows and 2 columns: a 2x2 square grid."
      },
      {
        "title": "Step 3: Confirm tower position",
        "detail": "The tower sits directly inside the top-left cell, so the entire 2x2 footprint remains a solid 2x2 square."
      }
    ],
    "paper_id": "ebf546ab-e627-ff3e-6f31-032ad8b1b661",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "03007ccac5fd5bb930cc5fe77b4e0e4cbbe78bdfced142819bcd6750965fe9c0"
  },
  {
    "id": "nvr-hidden-shapes",
    "title": "Find a hidden shape",
    "original_title": "Embedded & Hidden Figures (Dissecting Overlapping Contours)",
    "subject": "Non-Verbal Reasoning",
    "rule": "Keep target size and orientation FIXED unless explicitly told rotations are permitted! Trace specific vertices, angles, and line segments.",
    "trap": "DO NOT pick shapes where an internal line is missing or where extra intersecting lines break the target polygon boundary!",
    "question": "A target equilateral triangle with an internal horizontal median is hidden inside a complex geometric pattern. How do you isolate it?",
    "steps": [
      {
        "title": "Step 1: Check side lengths and angles",
        "detail": "Look for an exact 60° equilateral triangle base."
      },
      {
        "title": "Step 2: Verify the internal bisector",
        "detail": "Ensure the horizontal bar connects midpoints of both inclined sides."
      },
      {
        "title": "Step 3: Eliminate false distractors",
        "detail": "Discard any shape where lines cross through the apex or where angles are acute 45°."
      }
    ],
    "paper_id": "71b766ba-eaa0-fa0d-d921-2859b4592096",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "289730396983c531d79c50689933d25cfab0e2dd3edd979ccf5d144181b50d76"
  },
  {
    "id": "nvr-series-progression",
    "title": "Continue a shape sequence",
    "original_title": "Sequence Progression & Step Rules (Layer Shifting & Feature Count)",
    "subject": "Non-Verbal Reasoning",
    "rule": "Track the side count and dot position separately. The side count increases by one and the dot turns 90 degrees clockwise.",
    "trap": "DO NOT pick an option that satisfies only ONE rule while violating another! Both rotation and shading must match simultaneously.",
    "question": "A triangle has 3 sides, a square has 4 and a pentagon has 5. The dot also moves one quarter-turn clockwise each step. What comes next?",
    "steps": [
      {
        "title": "Count the sides",
        "detail": "The shapes have 3, 4 and 5 sides. The next shape has 6 sides: a hexagon."
      },
      {
        "title": "Track the dot",
        "detail": "The dot moves one quarter-turn clockwise for each step."
      },
      {
        "title": "Combine the two rules",
        "detail": "Choose the hexagon with the dot another quarter-turn clockwise from the previous figure."
      }
    ],
    "paper_id": "291f7dbf-bc6b-21b8-1100-4ee4a401592e",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "d13a6d707868c2aa536e083ef665b5c1bdae3b8757867c95c4575801230c617d"
  },
  {
    "id": "nvr-reflection-symmetry",
    "title": "Reflect across a mirror",
    "original_title": "Dual-Axis Symmetry & Diagonal Mirror Planes",
    "subject": "Non-Verbal Reasoning",
    "rule": "A diagonal mirror line swaps the horizontal (X) and vertical (Y) coordinates! Points at (x, y) reflect to (y, x). A vertical line reflects to a horizontal line.",
    "trap": "DO NOT reflect diagonally as if it were a horizontal or vertical mirror! A horizontal arrow reflects across a 45° mirror to become a VERTICAL arrow!",
    "question": "A horizontal arrow pointing RIGHT is reflected across a 45° diagonal mirror running from bottom-left to top-right. Which way does the reflected arrow point?",
    "steps": [
      {
        "title": "Step 1: Identify mirror orientation",
        "detail": "The mirror line is y = x (inclined at +45°)."
      },
      {
        "title": "Step 2: Apply the coordinate exchange rule",
        "detail": "An arrow along the positive X-axis (+1, 0) maps to the positive Y-axis (0, +1)."
      },
      {
        "title": "Step 3: Read final orientation",
        "detail": "An arrow along the positive Y-axis points straight UP."
      }
    ],
    "paper_id": "6bfbe374-a61d-db1e-2f3f-0bece60a6efb",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "3b999071426e8b83782320e689696f83cf1bc03d337444ea1375a63a199fc0d5"
  },
  {
    "id": "nvr-3d-block-counting",
    "title": "Count stacked cubes",
    "original_title": "Isometric 3D Block Counting & Hidden Volume Stacks",
    "subject": "Non-Verbal Reasoning",
    "rule": "Never just count the visible blocks! Every elevated block MUST be supported by hidden blocks beneath it down to the table.",
    "trap": "DO NOT forget the hidden foundation cubes! A cube at height 3 requires 2 cubes underneath it that cannot be seen.",
    "question": "An isometric drawing shows 3 columns: column A has height 3, column B has height 2, column C has height 1. How many total cubes are in the stack?",
    "steps": [
      {
        "title": "Step 1: Record heights for each vertical column",
        "detail": "Column A = 3 cubes. Column B = 2 cubes. Column C = 1 cube."
      },
      {
        "title": "Step 2: Add all column heights together",
        "detail": "Total cubes = 3 + 2 + 1 = 6 cubes."
      },
      {
        "title": "Step 3: Verify no floating cubes",
        "detail": "All 6 cubes are physically supported from the floor."
      }
    ],
    "paper_id": "8501b983-a4b3-819f-b5d7-9bd314da814b",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "f9f248f1b7c057f87ab1eb822d18ffdd2c9632bcf7c9f19129293ada8bbf6a31"
  },
  {
    "id": "vr-hidden-words",
    "title": "Find a hidden word",
    "original_title": "Hidden Words Spanning Two Words",
    "subject": "Verbal Reasoning",
    "rule": "Read letters continuously across a word boundary, using part of each neighbouring word.",
    "trap": "Kids find a word inside a single word (e.g. \"TEN\" inside \"KITTEN\") and pick it, which is disqualified by 11+ rules!",
    "question": "Find the four-letter word crossing the space in: The car ate up the miles.",
    "steps": [
      {
        "title": "Find the boundary",
        "detail": "Look at the words car ate."
      },
      {
        "title": "Take letters from both words",
        "detail": "Use the final R of car followed by ATE."
      },
      {
        "title": "Read the hidden word",
        "detail": "R + ATE makes RATE. The four letters cross the word boundary."
      }
    ],
    "paper_id": "e937d83e-0f28-1a6e-41b5-443af7f954f1",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "06556a679671e3868b731da41fcfe0da500c58ea7a3f0540da42995d8febef82"
  },
  {
    "id": "vr-cipher-jump",
    "title": "Follow letter jumps",
    "original_title": "Letter Sequences & Alphabet Jump Ciphers",
    "subject": "Verbal Reasoning",
    "rule": "Write the alphabet with position numbers (A=1, B=2 ... Z=26). Calculate the numerical jump between consecutive letters (+2, +3, alternating, or wrapping past Z to A).",
    "trap": "Kids forget that the alphabet wraps around: Z (+2) goes to B! (26 + 2 = 28 -> 28 - 26 = 2 = B).",
    "question": "What is the next letter in the sequence: B, E, H, K, ?",
    "steps": [
      {
        "title": "Step 1: Convert Letters to Numerical Positions",
        "detail": "B = 2, E = 5, H = 8, K = 11."
      },
      {
        "title": "Step 2: Determine the Common Difference (Jump)",
        "detail": "5 - 2 = +3; 8 - 5 = +3; 11 - 8 = +3. The constant jump is +3."
      },
      {
        "title": "Step 3: Calculate the Next Letter",
        "detail": "11 + 3 = 14. The 14th letter of the alphabet is N."
      }
    ],
    "paper_id": "77b890f7-eed5-eb51-fdb4-cc0a316f8da0",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "9bcae0e69cfa8254d8b526ff5d6d5dbdecef56909e1c184561f33a031270362b"
  },
  {
    "id": "vr-opposite-pairs",
    "title": "Connect opposite meanings",
    "original_title": "Opposite Pairs: Sentiment Polarity Mapping",
    "subject": "Verbal Reasoning",
    "rule": "To find opposites, determine the exact semantic dimension (Temperature, Emotion, Activity, Certainty) and map polar opposites along a scale (-5 to +5).",
    "trap": "Picking words that are merely different rather than direct opposite antonyms (e.g. thinking \"sad\" is the opposite of \"excited\" rather than \"depressed\" vs \"ecstatic\")!",
    "question": "Which word is the most direct antonym (opposite) of AFFLUENT?",
    "steps": [
      {
        "title": "Step 1: Define the Root Meaning",
        "detail": "AFFLUENT means possessing great material wealth, riches, or financial abundance (+5 on Wealth Scale)."
      },
      {
        "title": "Step 2: Search for the Polar Extreme (-5)",
        "detail": "Look for the word meaning having zero money or extreme poverty: DESTITUTE."
      },
      {
        "title": "Step 3: Reject Distractors",
        "detail": "Modest and Frugal relate to spending habits, not total absence of wealth."
      }
    ],
    "paper_id": "84f25ae7-0380-ec2c-a693-3eb19cc2817c",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "fff63ae1eefc9d24184b90e327629211eacae7b9dc4202472fb7378b885a5211"
  },
  {
    "id": "vr-word-bridges",
    "title": "Build a word bridge",
    "original_title": "Compound Word Bridges (Word 1 + Word 2)",
    "subject": "Verbal Reasoning",
    "rule": "The bridge word must attach to the end of Word 1 to make a valid compound word AND attach to the beginning of Word 2 to make another valid compound word.",
    "trap": "Picking a word that only works with one of the words, or creates a phrase rather than a recognized compound word!",
    "question": "Find the single word that fits between POST [ ? ] BOARD to make two real words.",
    "steps": [
      {
        "title": "Step 1: Test Candidate Suffixes for Word 1 (POST)",
        "detail": "Words that follow POST: Postman, Postbox, Postcard, Postmark."
      },
      {
        "title": "Step 2: Test if Suffix Works as Prefix for Word 2 (BOARD)",
        "detail": "Test each with BOARD: Manboard (No), Boxboard (Rare), Cardboard (Yes!)."
      },
      {
        "title": "Step 3: Confirm the Compound Bridge",
        "detail": "The bridge word is CARD (Postcard & Cardboard)."
      }
    ],
    "paper_id": "28e96ad4-38a1-16c3-e0f9-d49a03578f63",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "3c3b2e00cec7a26ad4726c93c5a8d31d89675dfdfa18f44853e0fd34c1fca209"
  },
  {
    "id": "vr-shuffled-sentences",
    "title": "Put a sentence in order",
    "original_title": "Shuffled Sentences: Verb-Subject Anchor",
    "subject": "Verbal Reasoning",
    "rule": "In shuffled sentences, anchor the main finite VERB first, then identify the SUBJECT. Form a coherent sentence and identify the single rogue word that cannot be used.",
    "trap": "Kids try reading left-to-right without identifying the grammatical spine (Subject + Verb + Object)!",
    "question": "Reorder the words to make a sentence and find the extra unused word: \"barked loudly dog the brown over\"",
    "steps": [
      {
        "title": "Step 1: Anchor the Main Action Verb",
        "detail": "The finite verb in the list is barked."
      },
      {
        "title": "Step 2: Find Who or What Did the Action (Subject)",
        "detail": "Who barked? \"the brown dog\". Add adverb: \"barked loudly\"."
      },
      {
        "title": "Step 3: Identify the Rogue Extra Word",
        "detail": "Sentence formed: \"The brown dog barked loudly.\" Unused extra word = over."
      }
    ],
    "paper_id": "711f939e-9298-fc0f-87e7-5783df4e1188",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "dfd1704fa775807fabe6cf2d355ab8f1f8d6a440a58505ae70c3ec474ea873ad"
  },
  {
    "id": "vr-anagram-solver",
    "title": "Unjumble a word",
    "original_title": "Word Anagrams & Scrambled Synonyms (Prefix/Suffix Isolator)",
    "subject": "Verbal Reasoning",
    "rule": "Count vowels and consonants first! Identify common prefixes (UN-, RE-, DIS-) or suffixes (-ING, -TION, -ED) to narrow down the scrambled root word.",
    "trap": "DO NOT guess random letter combinations! Separate vowels (A, E, I, O, U) into a separate row to identify syllable structure.",
    "question": "Unscramble the letters to find a word meaning \"VALUABLE OR EXPENSIVE\": C O P E S U I R",
    "steps": [
      {
        "title": "Step 1: Inventory vowels and consonants",
        "detail": "Vowels: O, E, U, I (4). Consonants: C, P, S, R (4)."
      },
      {
        "title": "Step 2: Recognize common English suffix",
        "detail": "The suffix -IOUS accounts for I, O, U, S."
      },
      {
        "title": "Step 3: Form the root from remaining letters",
        "detail": "P, R, E, C + IOUS = PRECIOUS."
      }
    ],
    "paper_id": "957de236-bcb3-4e35-d5ac-3c1d3db2cfd2",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "dec43b87f05f74f57216e055281c131a3d61cee7cfe4ce0196b8a42619e1f5dc"
  },
  {
    "id": "vr-number-brackets",
    "title": "Find a number-code rule",
    "original_title": "Number Codes & Complete the Third Bracket (Pattern Formula)",
    "subject": "Verbal Reasoning",
    "rule": "The middle number inside the brackets is ALWAYS formed by applying an identical arithmetic formula to the two outside numbers: Middle = f(Left, Right).",
    "trap": "DO NOT settle on a formula until you have tested it on BOTH the 1st AND 2nd example! A rule that works for Bracket 1 must also work for Bracket 2.",
    "question": "Find the missing number in the third bracket: 4 [24] 6 | 7 [35] 5 | 8 [ ? ] 9",
    "steps": [
      {
        "title": "Step 1: Test operations on Bracket 1",
        "detail": "4 and 6 produce 24: 4 × 6 = 24."
      },
      {
        "title": "Step 2: Confirm formula on Bracket 2",
        "detail": "7 × 5 = 35. The formula is confirmed: Left × Right."
      },
      {
        "title": "Step 3: Apply rule to Bracket 3",
        "detail": "8 × 9 = 72."
      }
    ],
    "paper_id": "d4b649a1-b666-91b7-d3cd-2aff6d1c59fe",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "a6d71a7a1083e06f887381d20c921b064ad40b0b4e3e7c380784801fdb664624"
  },
  {
    "id": "vr-letter-analogies",
    "title": "Transform letter pairs",
    "original_title": "Letter-Code Analogies (Pair Transformation Matrix)",
    "subject": "Verbal Reasoning",
    "rule": "Treat each letter position independently! Calculate the forward (+) or backward (-) jump from Letter 1 to Letter 2 in the alphabet.",
    "trap": "DO NOT forget that the alphabet wraps around! Z + 1 = A, and A - 1 = Z.",
    "question": "AB is to CD as EF is to ?",
    "steps": [
      {
        "title": "Step 1: Calculate shifts for letter 1",
        "detail": "A (1) ➔ C (3) is +2."
      },
      {
        "title": "Step 2: Calculate shifts for letter 2",
        "detail": "B (2) ➔ D (4) is +2."
      },
      {
        "title": "Step 3: Apply to target pair EF",
        "detail": "E (5) + 2 = G (7); F (6) + 2 = H (8) ➔ GH."
      }
    ],
    "paper_id": "7000d9c2-adf3-97b4-4c87-f945a119e416",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "dd73205280852ebc9c8f26c937255e8b5b6123977a20d1c36d21f72c73ad0c59"
  },
  {
    "id": "vr-odd-words-out",
    "title": "Spot the odd word",
    "original_title": "Semantic Categorisation & Odd Word Out (Nuanced Sub-Categories)",
    "subject": "Verbal Reasoning",
    "rule": "Look beyond the superficial category! Four items may all be \"animals\", but three are herbivores while one is a carnivore, or three are mammals while one is an amphibian.",
    "trap": "DO NOT pick the word you find unfamiliar! Check the precise semantic attribute shared by the other four.",
    "question": "Using the ability to fly as your grouping rule, find the odd bird: Sparrow, Eagle, Penguin, Hawk, Falcon.",
    "steps": [
      {
        "title": "Step 1: Check general category",
        "detail": "All 5 words are birds."
      },
      {
        "title": "Step 2: Check sub-category (diet/flight)",
        "detail": "Eagle, Hawk, Falcon are birds of prey. Sparrow and Penguin are not."
      },
      {
        "title": "Step 3: Check locomotion/habitat",
        "detail": "Sparrow, Eagle, Hawk, and Falcon can all fly. Penguin is a flightless bird."
      }
    ],
    "paper_id": "7be5cc8c-5929-4e7c-69c2-3e5f51a7a16a",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "505a0cb2a7e408c8647d0e0623e4c7de2109aaabf99a7ef389de53081f136f86"
  },
  {
    "id": "vr-compound-formation",
    "title": "Join two word pairs",
    "original_title": "Compound Word Formation (Dual-Joiner Roots)",
    "subject": "Verbal Reasoning",
    "rule": "Find a single word that completes the FIRST word and STARTS the SECOND word: [Word 1 + ?] and [? + Word 2]. Both must form valid everyday compound words.",
    "trap": "DO NOT pick words that only work with one side! Check both combinations in a dictionary.",
    "question": "Find the single word that completes both everyday compounds: FOOT [ ? ] ROOM",
    "steps": [
      {
        "title": "Test the first join",
        "detail": "FOOT + BALL makes FOOTBALL."
      },
      {
        "title": "Test the second join",
        "detail": "BALL + ROOM makes BALLROOM."
      },
      {
        "title": "Check the same word works twice",
        "detail": "BALL completes both words. A candidate that works on only one side is insufficient."
      }
    ],
    "paper_id": "a9b86044-9fe1-7636-5a26-83c1742528ab",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "8cfa91b92a3f91fedd5c7a045dddd4e125960e10c81b19f4a0bfce62f7974c1e"
  },
  {
    "id": "eng-victorian-vocab",
    "title": "Decode an unfamiliar word",
    "original_title": "19th-Century Victorian Vocabulary Decoding",
    "subject": "English",
    "rule": "In 19th-century literature (Dickens, Brontë, Conan Doyle), deduce archaic vocabulary by examining the surrounding narrative sentiment (+ or -) and Latin/Greek roots.",
    "trap": "Kids guess based on modern slang rather than analyzing formal 19th-century context clues!",
    "question": "In Oliver Twist, the beadle speaks in an \"imperious\" tone. What does IMPERIOUS mean in this context?",
    "steps": [
      {
        "title": "Step 1: Identify Latin Root and Tone",
        "detail": "Root: imperium (power, command, emperor). Tone is authoritative and commanding."
      },
      {
        "title": "Step 2: Cross-Reference Character Action",
        "detail": "Mr. Bumble expects immediate obedience and bosses everyone around."
      },
      {
        "title": "Step 3: Select the Exact Definition",
        "detail": "Imperious means arrogant, domineering, and expecting unquestioned obedience."
      }
    ],
    "paper_id": "f3ca6362-9655-e59f-603f-42e1f8cffa06",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "1dd2f8f08c3ada8f687e99cb558a93aefc58a01af67534af0ac4d0c6d0441092"
  },
  {
    "id": "eng-inference-clues",
    "title": "Find evidence for an inference",
    "original_title": "Inference vs Stated Fact: The Evidence Rule",
    "subject": "English",
    "rule": "A stated fact is explicitly written on the page (The Camera). An INFERENCE is what you logically deduce between the lines using subtle textual evidence (The Detective).",
    "trap": "Quoting a literal sentence from the text when asked for an inference, or making a wild guess unsupported by text clues!",
    "question": "\"Arthur shivered and pulled his thin, threadbare coat tighter around his shoulders.\" What can we INFER about Arthur's circumstances?",
    "steps": [
      {
        "title": "Step 1: Spot the Literal Camera Evidence",
        "detail": "Facts: Arthur is shivering; coat is \"thin\" and \"threadbare\" (worn out to the threads)."
      },
      {
        "title": "Step 2: Ask: \"Why would his coat be threadbare?\"",
        "detail": "He cannot afford a warm, new winter coat."
      },
      {
        "title": "Step 3: State the Legitimate Deduction",
        "detail": "Inference: Arthur is cold and living in severe poverty."
      }
    ],
    "paper_id": "38742487-c515-8b93-f8f6-ed98cf0d71e1",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "6473553660dc8ecb48bfa0b6e7e0a3188b25b8aa407d2a8e8541c4f8b808bd97"
  },
  {
    "id": "eng-semicolon-test",
    "title": "Join complete sentences",
    "original_title": "The Semicolon Test: Two Complete Sentence Wagons",
    "subject": "English",
    "rule": "A semicolon (;) connects two complete, independent sentences (clauses) that are closely linked in meaning. BOTH sides must be capable of standing alone as a full sentence with their own Subject and Verb!",
    "trap": "Using a semicolon when one side is an incomplete fragment or dependent clause (e.g. \"Because it was raining; we stayed inside\" is WRONG)!",
    "question": "Which of the following sentences uses the semicolon (;) CORRECTLY?",
    "steps": [
      {
        "title": "Step 1: Check Wagon 1 (Left of Semicolon)",
        "detail": "\"The heavy oak door swung shut\" ➔ Subject (door) + Verb (swung). Complete standalone sentence ✅."
      },
      {
        "title": "Step 2: Check Wagon 2 (Right of Semicolon)",
        "detail": "\"the castle fell into darkness\" ➔ Subject (castle) + Verb (fell). Complete standalone sentence ✅."
      },
      {
        "title": "Step 3: Confirm Close Thematic Relationship",
        "detail": "The two clauses describe immediate sequential consequences. A semicolon is the perfect coupling link."
      }
    ],
    "paper_id": "aefa219a-437e-c5ef-8f35-8ce7b7088a57",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "a91afd3c1e5ac52f41fcc6c70ca80213cee0a64ed80c552586ece76b45f9f686"
  },
  {
    "id": "eng-figurative-lang",
    "title": "Recognise figurative language",
    "original_title": "Figurative Language: Metaphor vs Simile vs Personification",
    "subject": "English",
    "rule": "SIMILE compares using \"like\" or \"as\". METAPHOR states one thing IS another. PERSONIFICATION gives human actions, thoughts, or emotions to non-human objects.",
    "trap": "Confusing a literal comparison (\"He looks like his brother\") with a figurative simile (\"He fought like a lion\")!",
    "question": "Identify the figurative technique used in: \"The grandfather clock ticked nervously in the silent hallway.\"",
    "steps": [
      {
        "title": "Step 1: Inspect the Non-Human Object",
        "detail": "The object is a grandfather clock."
      },
      {
        "title": "Step 2: Inspect the Attributed Behavior",
        "detail": "The clock is described as ticking \"nervously\" — an emotional human state."
      },
      {
        "title": "Step 3: Classify the Device",
        "detail": "Giving human anxiety/nervousness to an inanimate clock is PERSONIFICATION."
      }
    ],
    "paper_id": "1841b17f-77b6-a3f6-7d62-50818c542d33",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "7906e2d162dec5dcacdcfa25531f5dd01abc426563a3fd6d9634be306c38d3b5"
  },
  {
    "id": "eng-apostrophe-rules",
    "title": "Place an apostrophe",
    "original_title": "The Apostrophe Test: Possession vs Contraction & Plural Trap",
    "subject": "English",
    "rule": "Apostrophes are NEVER used for ordinary plurals! Use for: (1) Omission/Contraction (do not ➔ don't), (2) Singular possession ('s: the dog's tail), (3) Plural possession (s': the dogs' tails).",
    "trap": "DO NOT write \"apple's for sale\" or \"it's claws\"! \"It's\" ONLY means \"it is\" or \"it has\". The possessive form has NO apostrophe: \"its claws\".",
    "question": "Which sentence correctly punctuates the apostrophe?",
    "steps": [
      {
        "title": "Step 1: Test \"it's\" substitution rule",
        "detail": "Replace with \"it is\". If \"it is\" sounds wrong, there must be NO apostrophe."
      },
      {
        "title": "Step 2: Check plural possession location",
        "detail": "If the owners are plural ending in s (learners), place apostrophe AFTER the s: learners' desks."
      },
      {
        "title": "Step 3: Eliminate grocer's plurals",
        "detail": "Ban apostrophes in simple plural nouns (apples, cars, books)."
      }
    ],
    "paper_id": "6eeedf97-9f2f-bbf0-c29e-9769effc7b47",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "529b045e5de04b13251d31b8f26227a39a799ef9ecf20efa01ab6a5a7883f09e"
  },
  {
    "id": "eng-shuffled-cloze",
    "title": "Choose a word in context",
    "original_title": "Cloze Passage Technique: Tone & Collocation Fillers",
    "subject": "English",
    "rule": "Read the ENTIRE paragraph before filling a single blank! Words must fit both the grammatical syntax (part of speech) and the tonal register of the text.",
    "trap": "DO NOT pick words based solely on the immediate sentence! A word that makes sense locally may contradict the narrative tone established in the paragraph.",
    "question": "Select the most appropriate word to complete: \"The storm raged with unyielding _______, tearing branches from the ancient oaks.\"",
    "steps": [
      {
        "title": "Step 1: Identify required part of speech",
        "detail": "\"unyielding\" is an adjective, so the blank requires a noun."
      },
      {
        "title": "Step 2: Match semantic intensity and tone",
        "detail": "The storm is tearing branches from oaks; the noun must convey extreme violent power: ferocity."
      },
      {
        "title": "Step 3: Eliminate conflicting registers",
        "detail": "Gentleness, mildness, and calmness contradict \"unyielding\"."
      }
    ],
    "paper_id": "07edf7f1-029f-5d2e-092a-96bd137d7e54",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "7e8656829728547b2a1e12be54bf02be224371369f98c9a677937613c4581b52"
  },
  {
    "id": "eng-colon-dash",
    "title": "Introduce an explanation",
    "original_title": "Colons & Dashes: Explanatory Statements vs Dramatic Pauses",
    "subject": "English",
    "rule": "A COLON introduces: (1) An explanation of the preceding clause, (2) A list, (3) A quotation. The clause BEFORE the colon must be a complete independent sentence!",
    "trap": "DO NOT place a colon after a preposition or verb! WRONG: \"The ingredients are: flour, eggs.\" RIGHT: \"You need three ingredients: flour, eggs, and milk.\"",
    "question": "Which sentence correctly uses a COLON?",
    "steps": [
      {
        "title": "Step 1: Check the clause BEFORE the colon",
        "detail": "Read the words before the colon. It MUST form a complete standalone sentence."
      },
      {
        "title": "Step 2: Check the clause AFTER the colon",
        "detail": "The clause after the colon should explain, clarify, or list the idea introduced."
      },
      {
        "title": "Step 3: Eliminate pre-verb colons",
        "detail": "Never put a colon immediately after \"such as\", \"including\", or \"are\"."
      }
    ],
    "paper_id": "88e2a3e2-7ad8-6456-401f-d8a649a8ff64",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "c38b4ab5a9387141f411caacb8fb74560eda5835644eeadfb5975cd7e84c3fba"
  },
  {
    "id": "eng-prefix-etymology",
    "title": "Explore a word root",
    "original_title": "Greek & Latin Etymology Roots (Prefix/Suffix Decoders)",
    "subject": "English",
    "rule": "Break unfamiliar words into ROOT + PREFIX + SUFFIX! Latin: BENE (good), MAL (bad), CIRCUM (around), CHRON (time), BIO (life), DICT (speak).",
    "trap": "DO NOT guess based on rhyming words! \"Beneficial\" and \"benevolent\" share BENE- (good), not the ending.",
    "question": "What does the Greek root \"CHRON\" mean in words like CHRONOLOGICAL, CHRONOMETER, and SYNCHRONISE?",
    "steps": [
      {
        "title": "Step 1: Compare the words in the family",
        "detail": "Chronological (in order of time), Chronometer (clock), Synchronise (occur at the same time)."
      },
      {
        "title": "Step 2: Isolate the shared semantic core",
        "detail": "All three words deal directly with the passage of TIME."
      },
      {
        "title": "Step 3: Conclude root meaning",
        "detail": "The Greek root CHRON means TIME."
      }
    ],
    "paper_id": "1c78db48-dee9-0563-1d73-50423abcbeb5",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "485f10ab7bf8eb489cd5149d551f9fc17d4f093efe4cec1f9aa129aec1223b84"
  },
  {
    "id": "eng-tone-mood",
    "title": "Explore a passage’s mood",
    "original_title": "Literary Tone vs Atmosphere: Identifying Character Perspective",
    "subject": "English",
    "rule": "TONE is the author's attitude toward the subject; MOOD is the atmosphere felt by the reader! Identify sensory verbs, evocative adjectives, and rhythm.",
    "trap": "DO NOT confuse the narrator's subjective opinion with objective facts in the passage.",
    "question": "Read the sentence: \"The gloomy castle stood menacingly on the crag, casting elongated shadows like gaunt fingers over the valley.\" What MOOD does this evoke?",
    "steps": [
      {
        "title": "Step 1: Highlight evocative adjectives",
        "detail": "\"gloomy\", \"menacingly\", \"elongated\", \"gaunt fingers\"."
      },
      {
        "title": "Step 2: Connect imagery to emotion",
        "detail": "Gaunt fingers and menacing castles evoke danger, dread, and eerie suspense."
      },
      {
        "title": "Step 3: Select matching literary term",
        "detail": "The mood is ominous and suspenseful."
      }
    ],
    "paper_id": "84b8c235-cdb1-dffc-0ff4-cd2013235cda",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "1c637633c81b1f1b0842cc62e25eacba80f8ffac936f8301f3e7c40bba3c6c2f"
  },
  {
    "id": "eng-homophone-pairs",
    "title": "Choose a commonly confused word",
    "original_title": "Homophones & Commonly Confused Words (Complement vs Compliment)",
    "subject": "English",
    "rule": "Words that SOUND identical but have different SPELLINGS and MEANINGS! ComplIment (with 'I') = praise (\"I like your shoes\"). ComplEment (with 'E') = completes (\"The wine complements the meal\").",
    "trap": "DO NOT confuse Principal (Headteacher / Main) with Principle (Moral rule)! \"The PrincipAL is your PAL.\" \"A principLE is a ruLE.\"",
    "question": "Which sentence correctly uses \"COMPLIMENT\"?",
    "steps": [
      {
        "title": "Step 1: Check the letter clue",
        "detail": "Compliment with an 'i' is praise (I like you)."
      },
      {
        "title": "Step 2: Check context",
        "detail": "\"The teacher paid Maya a lovely compliment on her essay.\""
      },
      {
        "title": "Step 3: Contrast with complement",
        "detail": "Complement (with 'e') means to complete or match well."
      }
    ],
    "paper_id": "e71e33cc-8f8f-2b38-05a6-3c50e287fdec",
    "challenge_count": 10,
    "academic_review_pending": true,
    "review_version": "9402c8ed03d6f48513acf99d8093273d26faaa95e7611c721f81ec7519940a0a"
  }
];
