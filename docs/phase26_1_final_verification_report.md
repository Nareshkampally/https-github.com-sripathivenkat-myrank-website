# Phase 26.1 Report: Final Regression and Assessment Scoring Certification

## 1. Regression & Build Certification (Zero Failures)
| Check | Result |
| --- | --- |
| `npm test` | **121 passed, 0 failed** (`23,723.25 ms`) |
| `npm run test:db` | **53 migrations applied in isolated PostgreSQL; 67 database assertions passed** |
| `npm run build` | Built `dist/` and `dist/demo` (**235 screens; 19 sample activities**) |
| `node scripts/check-build.mjs` | **Verified 311 published files and 19 sample activities** |
| `node scripts/predeploy-check.mjs` | **Pre-deploy security check passed across 54 public JS files** |
| Protected files (`public/method-models.js`, `public/config.js`) | **Untouched** |

No new product features, deployments, or live AI configurations were introduced in Phase 26.1.

## 2. Numeric Question Audit & Scoring Certification
### Boundary & Edge-Case Scoring (`myrank_private.score_question_response`)
| Case | Result | Expected | Status |
| --- | ---: | ---: | --- |
| Decimal exact (`0.85` vs `numeric_value: 0.85`) | `1` | `1` | PASS |
| Equivalent fraction (`17/20` vs `numeric_value: 0.85`) | `1` | `1` | PASS |
| Within tolerance (`3.16` vs `3.14 ± 0.02`) | `1` | `1` | PASS |
| Outside tolerance (`3.17` vs `3.14 ± 0.02`) | `0` | `0` | PASS |
| Empty answer (`""`) | `0` | `0` | PASS |
| Invalid text (`"abc"`) | `0` | `0` | PASS |
| Division by zero (`"1/0"`) | `0` | `0` | PASS |
| Negative exact (`"-5"` vs `numeric_value: -5`) | `1` | `1` | PASS |
| Missing `numeric_value` fallback (`{ tolerance: 0 }`) | `0` | `0` | **LIMITATION CONFIRMED** |

### Existing `numeric` Draft Items Requiring `marking_rules.numeric_value` Before Publication
All **4** existing `numeric` versions are currently **`draft`** and have `marking_rules: {}` (no `numeric_value` key populated in `myrank_private.answer_keys.marking_rules`):
1. `2f5c5de9-0d60-4a70-a037-d520492e1108` — Mathematics, `"Calculate 3/5 + 0.25."` (`correct_answer: "0.85"`)
2. `2d1957c9-c4b0-494b-83a8-3174285ff6a3` — Mathematics, `"Find 20% of £145."` (`correct_answer: "29"`)
3. `a318ebe1-b985-462e-9bc2-c0029ba0144d` — NVR, diagonal triangle count (`correct_answer: "8"`)
4. `68fbd88c-e6c1-4cc5-a0cc-613d62e519b6` — NVR, 3×3×3 painted cube (`correct_answer: "12"`)

**Action required before publication:** Populate `marking_rules.numeric_value` (via the authorised editorial workflow) for each draft `numeric` item so exact/fraction/tolerance scoring executes correctly.

## 3. All 15 Registered Question Types — Separated Certification Matrix
| Question Type | Rendering (Phase 26) | Scoring (`ok` / `bad` / `empty`) | Required Marking Key | Academic Approval | Published |
| --- | --- | --- | --- | --- | --- |
| `text_mcq` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | 128 published legacy items | **Yes (128)** |
| `numeric` | PASS | `1 / 0 / 0` PASS | `marking_rules.numeric_value` (+ optional `tolerance`) | Pending human review | No (draft only) |
| `short_text` | PASS | `1 / 0 / 0` PASS | `acceptable_answers` or `correct_answer` | Pending human review | No (draft only) |
| `math_expression` | PASS | `1 / 0 / 0` PASS | `acceptable_answers` or `correct_answer` | Pending human review | No (draft only) |
| `image_question` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No |
| `diagram_question` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No (draft only) |
| `passage_question` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No (draft only) |
| `matching` | PASS | `2 / 0 / 0` PASS | `marking_rules.pairs` | Pending human review | No (draft only) |
| `ordering` | PASS | `1 / 0 / 0` PASS | **`marking_rules.correct_order`** | Pending human review | No (draft only) |
| `sequence` | PASS | `1 / 0 / 0` PASS | `acceptable_answers` or `correct_answer` | Pending human review | No (draft only) |
| `matrix` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No (draft only) |
| `multi_select` | PASS | `1 / 0 / 0` PASS | `marking_rules.correct_choices` | Pending human review | No (draft only) |
| `table_question` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No (draft only) |
| `chart_question` | PASS | `1 / 0 / 0` PASS | `correct_answer` (`A`–`D`) | Pending human review | No (draft only) |
| `multi_step` | PASS | `2 / 0 / 0` PASS | `marking_rules.steps` | Pending human review | No (draft only) |

> **Key schema note:** `ordering` checks `marking_rules.correct_order` (not `order`); `multi_select` checks `marking_rules.correct_choices` (not `correct_ids`). Draft items seeded in Phases 25–26 must have those exact keys verified in `myrank_private.answer_keys.marking_rules` during human editorial approval before publication.

## 4. Draft Examination Blueprints Verification
| Blueprint Slug | Difficulty | Duration | Total Marks | Section Sums (Marks / Min) | Status |
| --- | --- | ---: | ---: | --- | --- |
| `uk-11plus-foundation-blueprint` | `foundation` | 40 min | 32 | `8+8+8+8 = 32` / `10+10+10+10 = 40` | `draft` |
| `uk-11plus-developing-blueprint` | `developing` | 45 min | 36 | `9+9+9+9 = 36` / `12+11+11+11 = 45` | `draft` |
| `uk-11plus-stretch-blueprint` | `stretch` | 50 min | 40 | `10+10+10+10 = 40` / `13+12+12+13 = 50` | `draft` |

All three blueprints match their exact marks, balanced 4-subject coverage, and time limits. **None** were published.

## 5. Remaining Limitations
- All **4** draft `numeric` items require `marking_rules.numeric_value` before publication.
- Draft `ordering` / `multi_select` / `matching` / `multi_step` items require `myrank_private.answer_keys.marking_rules` (`correct_order`, `correct_choices`, `pairs`, `steps`) aligned with `score_question_response` prior to publication.
- All **16** textbooks and all non-`text_mcq` question types remain **`draft`** pending qualified human academic review.
- Feedback rendering inside live browser attempts and live Gemini AI Tutor calls remain unverified against hosted staging services (`GEMINI_API_KEY` unset).
