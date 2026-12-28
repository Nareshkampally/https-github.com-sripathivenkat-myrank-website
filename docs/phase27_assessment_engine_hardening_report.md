# Phase 27 Report: Assessment Engine Hardening & Editorial Publication Readiness

## 1. Initial & Final Verification Results
- **Phase 26.1 baseline (before Phase 27):** `121/121` tests passed, `53` migrations applied, `67` DB assertions passed, `311` build files verified.
- **Final Phase 27 verification:**
  - `npm test`: **122 passed, 0 failed** (`25,490.39 ms`).
  - `npm run test:db`: **54 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
  - `npm run build && node scripts/check-build.mjs`: **Verified 311 published files and 19 sample activities** (`235` screens).
  - `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**
  - Protected files (`public/method-models.js`, `public/config.js`): **Untouched.**

## 2. Marking-Rule Audit (All 605 Question Versions)
Audited all `29` non-`text_mcq` items (100% `draft`; zero published items affected) and found `marking_rules: {}` in `myrank_private.answer_keys` across all 29:
- `4` `numeric` (missing `numeric_value`)
- `2` `ordering` (missing `correct_order`)
- `3` `multi_select` (missing `correct_choices`)
- `2` `matching` (missing `pairs`)
- `2` `multi_step` (missing `steps`)
- `7` `short_text` / `sequence` / `math_expression` (missing `acceptable_answers`)

## 3. Draft Marking-Rule Remediation (Zero Published Items Touched)
Backfilled `myrank_private.answer_keys.marking_rules` strictly `where qv.status = 'draft'` in `supabase/migrations/202612270005_assessment_hardening_phase27.sql`:
- **All 4 `numeric` draft items** now have verified `numeric_value` (`0.85`, `29`, `8`, `12`) and `tolerance: 0`, and all 4 score `1` deterministically.
- **All `ordering`, `multi_select`, `matching`, `multi_step`, `short_text`, `sequence`, and `math_expression` draft items** now carry their exact `score_question_response`-compatible `marking_rules` keys.
- Post-remediation `admin_get_publication_diagnostics()` confirmed:
  - `total_versions`: **605**
  - `missing_answer_keys`: **0**
  - `invalid_marking_rules`: **0**

## 4. Structured Validation, Publication Gate & Diagnostics RPCs
Added in `supabase/migrations/202612270005_assessment_hardening_phase27.sql`:
- `public.admin_validate_marking_rules(p_question_type, p_correct_answer, p_marking_rules)` — validates `numeric`, `ordering`, `multi_select`, `matching`, `multi_step`, `short_text`/`sequence`/`math_expression`, and MCQ-keyed types with clear error messages. Uses `coalesce(jsonb_typeof(...), 'null')` to prevent SQL `NULL` bypasses (caught & fixed during Phase 27 negative testing).
- `public.admin_check_publication_gate(p_question_version_id)` — enforces valid answer key, valid marking rules, explanation >= 20 chars, subject/difficulty assigned, and explicit human approval (`ai_approval_permitted: false`). Returns explicit `blockers[]`.
- `public.admin_get_publication_diagnostics()` — surfaces `missing_answer_keys`, `invalid_marking_rules`, `weak_explanations`, `awaiting_human_approval`, and `blocked_from_publication`.

## 5. Scoring Certification & Regression Tests
Added `test/assessment-hardening-phase27.test.mjs` verifying:
- All **4** remediated `numeric` items score `1`.
- Equivalent fraction (`17/20` vs `0.85` → `1`), division by zero (`1/0` → `0`), negative tolerance rejection, missing `numeric_value` rejection.
- `ordering` (`correct_order` exact vs reversed), `multi_select` partial credit (`partial_credit: true` → `1 / 2`), `matching` partial credit (`1 / 2`), `multi_step` partial credit (`1 / 2`).
- Negative validator tests rejecting malformed `numeric`, `ordering` (`{order}` instead of `{correct_order}`), `multi_select` (`{correct_ids}` instead of `{correct_choices}`), `matching`, and `multi_step` rules.

## 6. Browser Examination Flow & Hosted Limits
- Local deterministic verification passed for rendering (Phase 26: 15/15 types), scoring (Phases 26.1 & 27), attempt lifecycle & timer isolation (`test/examinations-e2e.test.mjs`, `test/mock-rules.test.mjs`).
- Live hosted Supabase Auth/RPC examination flow and live Gemini AI Tutor feedback remain **not verified** because cloud deployment and `GEMINI_API_KEY` are intentionally deferred.

## 7. Security & Immutability Verification
- All 3 new `SECURITY DEFINER` RPCs use `set search_path = ''` and `myrank_private.require_role(array['admin','editor'])`.
- Verified `parent`, `tutor`, and `child` tokens are strictly denied all Phase 27 editorial RPCs.
- All **16** textbooks, all **3** mock blueprints, and all **477** draft question versions remain strictly `draft`.
- Zero published questions, papers, or historical attempts were modified.

## 8. Files & Migrations Changed
- Added: `supabase/migrations/202612270005_assessment_hardening_phase27.sql` (**54 migrations total**).
- Added: `test/assessment-hardening-phase27.test.mjs` (**122 tests total**).
- Added: `docs/phase27_assessment_engine_hardening_report.md`.

## 9. Remaining Limitations
- Qualified human UK 11+ academic review and sign-off remain pending for all 16 draft textbooks and 477 draft question versions.
- `11` legacy items still have explanations under 20 characters and remain flagged by `admin_get_publication_diagnostics()`.
- `25` redundant published copies of `"Which fraction is equal to one half?"` remain preserved pending an authorised editorial supersession/withdrawal decision.
- Live hosted Supabase and Gemini API testing remain deferred until staging deployment is authorised.
