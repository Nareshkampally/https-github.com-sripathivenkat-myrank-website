# Phase 28.1 Report: Parent Progress Report UI and Export Completion

## 1. Summary
Completed the parent-facing progress report UI and client-side export experience directly on top of the existing `public.generate_parent_progress_report` RPC (no new analytics backend, no external PDF service, no database migrations).

## 2. Features Delivered
- **Parent Portal Trigger (`public/parent-overview.js` & `public/views-adult.js`):** Added `"Download Progress Report"` button (`data-action="download-report"`) wired to `openParentReportModal(ctx, learnerId)`.
- **Reporting Period Selector:** Supports **Last 7 days**, **Last 30 days**, and **Last 90 days**, scoped strictly to the selected linked learner.
- **Structured Report Preview (`renderParentReportMarkup`):** Displays authorised learner name & year group (HTML-escaped via `esc()`), reporting period, lessons completed, homework completed/total, four-subject performance (`"Not enough data yet"` when insufficient), examination history (`Mock exam` vs `Practice`), strengths, topics needing attention, recommended next activities, privacy note, and honest non-prediction admission disclaimer.
- **Client-Side Export:**
  - **Print / Save as PDF** via `window.print()` with clean light-mode `@media print` stylesheet in `public/learning.css` (hides navigation, buttons, and modal controls; clean bordered tables on white paper).
  - **Download JSON** via client-side `Blob` download for authorised data portability — zero report data placed in public URLs.

## 3. Security & Privacy Verification
- Uses existing `generate_parent_progress_report` RPC (adult authorised only; linked learner scope via `myrank_private.can_read`).
- Private AI Tutor conversations, private textbook notes, answer keys, and other learners' information are excluded.
- Protected files (`public/method-models.js`, `public/config.js`) confirmed untouched.
- Zero draft content published; no cloud deployment; no live AI configured.

## 4. Verification Results
- `npm test`: **124 passed, 0 failed** (`24,585.27 ms`) — includes new `test/parent-report-ui-phase28_1.test.mjs`.
- `npm run test:db`: **55 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **Verified 311 published files and 19 sample activities** (`235` screens).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**

## 5. Files Changed
- Updated: `public/parent-overview.js`
- Updated: `public/views-adult.js`
- Updated: `public/learning.css`
- Added: `test/parent-report-ui-phase28_1.test.mjs`
- Added: `docs/phase28_1_parent_report_export_report.md`
