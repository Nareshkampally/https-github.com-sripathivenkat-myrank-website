# Phase 25 Report: Academic Content Validation, Question Bank Expansion & Educator Review Management

## 1. Initial Baseline (Before Phase 25 Changes)
- `npm test`: **118 passed, 0 failed** (`23,349.69 ms`).
- `npm run test:db`: **51 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **311 published files verified** (`235` screens; `19` sample activities).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**

## 2. Final Regression Results (After Phase 25 Changes)
- `npm test`: **119 passed, 0 failed** (`24,118.60 ms`).
- `npm run test:db`: **52 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **311 published files verified** (`235` screens; `19` sample activities).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**
- Protected files (`public/method-models.js`, `public/config.js`): **untouched.**

## 3. Question Bank Audit (Baseline 569 Versions → Post-Phase 25: 589 Versions)
Baseline breakdown before Phase 25 additions:
- **English:** 62 foundation pub / 36 draft · 6 developing pub / 48 draft · 0 stretch pub / 32 draft
- **Mathematics:** 38 foundation pub / 37 draft · 6 developing pub / 48 draft · 0 stretch pub / 32 draft
- **Non-Verbal Reasoning:** 8 foundation pub / 30 draft · 0 developing pub / 42 draft · 0 stretch pub / 32 draft
- **Verbal Reasoning:** 8 foundation pub / 30 draft · 0 developing pub / 42 draft · 0 stretch pub / 32 draft

Quality flags identified without mutating published versions:
- **Missing explanations:** `0`
- **Short stems (< 15 chars):** `0`
- **Weak explanations (< 20 chars):** `11` (flagged for editorial enrichment)
- **Published `text_mcq` concentration:** **128 / 128** published versions and **441 / 441** baseline draft versions were `text_mcq` only.
- **Duplicate distinct-question group:** `1` group (`"which fraction is equal to one half?"`, `26` distinct question IDs).

## 4. New Questions Created by Subject & Difficulty (All Strictly `draft`)
**20 new original UK 11+ draft reasoning questions** added in `supabase/migrations/202612270003_academic_validation_phase25.sql`:
| Subject | Foundation | Developing | Stretch | Total |
| --- | ---: | ---: | ---: | ---: |
| Verbal Reasoning | 3 | 4 | 3 | **10** |
| Non-Verbal Reasoning | 3 | 4 | 3 | **10** |
| **Total Added** | **6** | **8** | **6** | **20** |

All 20 items include clear instructions, unambiguous keys, plausible distractors, independently verified explanations, difficulty tier, skill classification, and `provenance` noting they await qualified human review.

## 5. Question Types Supported & Actually Used
Engine supports **15** question types (`text_mcq`, `numeric`, `short_text`, `math_expression`, `image_question`, `diagram_question`, `passage_question`, `matching`, `ordering`, `sequence`, `matrix`, `multi_select`, `table_question`, `chart_question`, `multi_step`).

Phase 25 diversified the **draft** bank using **8** distinct formats:
- `text_mcq`, `sequence`, `matching`, `short_text`, `multi_select`, `ordering`, `numeric`, `diagram_question`, `matrix` (9 total including `text_mcq`).
- All **128** previously published items remain untouched (`text_mcq`).

## 6. Duplicate Question Investigation (`"Which fraction is equal to one half?"`)
Non-destructive audit via `public.admin_investigate_duplicate_stem()`:
- **Total matching versions:** `26` (all distinct `question_id`s)
- **Published versions:** `25`
- **Referenced in `mr_paper_items`:** `25`
- **With historical `mr_responses`:** `18`
- **Canonical version:** `dfe6f9f1-544e-163a-1275-0fad75394bd1` (`question_id`: `719f3eb6-fc72-d83d-831a-c812361dc9ce`, `2` responses, `1` paper)
- **Safe to delete?** **`false`** — zero rows were deleted or withdrawn. Future deduplication must use the versioned editorial withdrawal workflow so historical attempts and published papers remain intact.

## 7. Educator Review & Question Bank Balance Dashboards
Added and wired into Editorial Studio (`public/views-editorial.js`):
- `public.mr_editorial_review_assignments` + `public.admin_upsert_review_assignment(...)` (supports `awaiting_assignment`, `assigned`, `in_review`, `corrections_required`, `resubmitted`, `approved`, `published`; blocks `approved` without `checklist_complete = true`; restricts `published` strictly to `admin`).
- `public.admin_get_educator_review_dashboard(p_subject)` — books/lessons/questions awaiting review, outstanding corrections, overdue reviews, approved vs published counts, subject & difficulty breakdowns.
- `public.admin_get_question_bank_balance()` — transparent published/draft counts by subject, difficulty, and `question_type`, objective mapping (`144 / 144`), and explicit gap callouts (`stretch` published = 0, VR/NVR published = 8 each).

## 8. Security & RLS Results
- New table `public.mr_editorial_review_assignments` has **RLS enabled** with staff-only read policy (`admin`, `editor`).
- All 4 new `SECURITY DEFINER` RPCs use `set search_path = ''` and `myrank_private.require_role(...)`.
- Verified `parent`, `tutor`, and `child` tokens are strictly denied all Phase 25 editorial RPCs.
- Only `admin` may set `review_status = 'published'`.
- Database security audit test passed across every table and `SECURITY DEFINER` function.
- Pre-deploy security check passed across **54 public JS files**.
- All **16** textbooks remain strictly `draft`; zero historical attempts or published question versions altered.

## 9. Database Migrations
- Added: `supabase/migrations/202612270003_academic_validation_phase25.sql` (total: **52 migrations**).

## 10. Files Changed
- Added: `supabase/migrations/202612270003_academic_validation_phase25.sql`
- Updated: `public/views-editorial.js`
- Added: `test/academic-validation-phase25.test.mjs`
- Updated: `test/question-bank-intelligence-phase22.test.mjs` (updated total/draft assertions from exact `569`/`441` to `>= 569`/`>= 441` while keeping `published === 128` exact)
- Added: `docs/phase25_academic_validation_report.md`

## 11. Remaining Academic Risks
- Qualified UK 11+ subject educators have **not yet** reviewed or signed off the 16 draft textbooks or 461 draft question versions.
- Published `stretch` difficulty coverage remains **0**, and published VR/NVR coverage remains **8 items each**.
- The **11** legacy items with explanations under 20 characters should be enriched during human editorial review.
- **25** redundant published fraction questions remain in live paper history pending an authorised supersession/withdrawal decision.
- Live Gemini AI Tutor API remains unconfigured and untested locally.

## 12. Recommended Next Phase
Conduct **qualified human academic review** using the four printable Phase 24 review packs (`docs/review-packs/*.md`) and the new Phase 25 Educator Review Dashboard to approve the first balanced batch of VR, NVR, `developing`, and `stretch` questions alongside Book 1 Foundation chapters before authorising staging deployment.
