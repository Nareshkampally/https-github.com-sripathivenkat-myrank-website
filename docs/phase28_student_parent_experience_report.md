# Phase 28 Report: Student Examination Experience, Performance Analytics & Parent Progress Intelligence

## 1. Features Improved
- **Four-Subject Performance Model (`public.get_four_subject_performance`):** Consistent across Mathematics, English, Verbal Reasoning, and Non-Verbal Reasoning using **submitted attempts only**. Displays `"Not enough data yet"` when a subject has zero submitted responses — never manufactures trends or mastery scores.
- **Chronological Performance History (`public.get_chronological_performance_history`):** Immutable chronological list of submitted attempts clearly distinguishing `mock_exam` vs `practice` with zero answer-key exposure.
- **Parent Downloadable Progress Report (`public.generate_parent_progress_report`):** Adult-authorised report returning reporting period, lessons completed, homework status, 4-subject performance, examination history, strengths, areas needing attention, recommended next activities, explicit `privacy_note`, and honest non-prediction `admission_disclaimer`.
- **Student Examination Hub (`public/exams-hub.js`):** Upgraded to display the live **Four-Subject Performance** card alongside Mock Examinations, Topic & Subject Assessments, and clearly typed Examination History (`Mock exam` vs `Practice`), explicitly excluding unsubmitted attempts from final results.

## 2. Privacy & Security Verification
- All 3 new `SECURITY DEFINER` RPCs use `set search_path = ''` and `myrank_private.resolve_authorised_learner` / `myrank_private.can_read`.
- Verified `parent` and `tutor` tokens receive `generate_parent_progress_report` without private AI chat transcripts (`mr_ai_tutor_messages`) or private textbook notes (`mr_book_notes`).
- Verified `child` tokens are strictly **denied** `generate_parent_progress_report`.
- Verified cross-learner analytics access is **denied** (`42501`).
- Zero answer keys exposed across analytics and history RPCs.
- All **16** textbooks and all draft questions/blueprints remain strictly `draft`.

## 3. Accessibility & Design System
- Maintained existing light-mode-only design system (`--mr-*` tokens, `grid4`, `.stat`, semantic `<section aria-labelledby>`, `<table>` with `<thead>`).
- Preserved keyboard navigation, focus states, screen-reader labels, and mobile responsiveness across `1280x800` desktop and `390x844` mobile layouts.

## 4. Regression & Build Results
- `npm test`: **123 passed, 0 failed** (`25,273.89 ms`).
- `npm run test:db`: **55 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **Verified 311 published files and 19 sample activities** (`235` screens).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**
- Protected files (`public/method-models.js`, `public/config.js`): **Untouched.**

## 5. Files & Migrations Changed
- Added: `supabase/migrations/202612270006_analytics_and_parent_reports_phase28.sql` (**55 migrations total**).
- Updated: `public/exams-hub.js`.
- Added: `test/student-parent-experience-phase28.test.mjs` (**123 tests total**).
- Added: `docs/phase28_student_parent_experience_report.md`.

## 6. Outstanding Limitations
- Live hosted Supabase Auth/RPC verification and live Gemini AI Tutor feedback remain deferred until staging deployment is authorised (`GEMINI_API_KEY` unset).
- All 16 textbooks and 477 draft question versions remain strictly `draft` pending qualified human UK 11+ academic review.
- Parent Portal download button wiring can optionally trigger a client-side JSON/print export directly from `public/parent-overview.js` when desired during staging QA; the server-side `generate_parent_progress_report` RPC is live and verified.
