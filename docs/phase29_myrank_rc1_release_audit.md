# Phase 29 Report: Release Candidate 1 — Consolidated Product Audit & Staging Readiness Assessment

## 1. Executive Summary
Following Phases 0–28.1, MyRank RC1 is **functionally complete and locally verified** (`124/124` automated tests passed, `55` migrations applied in isolated PostgreSQL, `67` DB assertions passed, `78/78` `public.*` tables RLS-enabled, `311` built files verified, `54` JS files security-checked).

**Overall RC1 Recommendation:** **CONDITIONALLY READY for controlled staging deployment** — **NOT READY** for public family pilot or commercial launch until:
1. Qualified human UK 11+ academic review approves and publishes initial textbooks & non-MCQ/`stretch`/VR/NVR questions.
2. Live hosted Supabase (Auth, RLS, Storage, Edge Functions, PITR restore test) and live Gemini API (`GEMINI_API_KEY`) are provisioned and tested in staging.
3. Legal/privacy review (UK GDPR DPIA, children's privacy notice, parent terms, safeguarding policy, Stripe billing terms) is formally signed off.

## 2. Full Product Feature Inventory
| Feature / Module | Classification | Key Evidence |
| --- | --- | --- |
| Student Portal (`#child/*`) | **1. Implemented and locally verified** | Phases 3, 10, 16, 21, 28 |
| Parent Portal (`#adult/*`) | **1. Implemented and locally verified** | Phases 6, 13, 28, 28.1 |
| Tutor Portal & Interventions | **1. Implemented and locally verified** | Phase 13 (`mr_tutor_interventions`) |
| Admin Portal & Operations | **1. Implemented and locally verified** | Phases 8, 15, 24–27 |
| Editorial Studio 2.0 | **1. Implemented and locally verified** | Phases 15, 24, 25, 27 (`mr_editorial_audit_log`) |
| 36-Week Curriculum Engine | **1. Implemented and locally verified** | Phases 1, 9, 20 (`144/144` objectives mapped) |
| Digital Textbook Library (16 books) | **6. Requires human academic approval** | `16` books / `64` lessons / `512` blocks — all `draft` |
| Interactive Textbook Reader (17 SVGs) | **1. Implemented and locally verified** | Phases 2, 20, 21 (`public/books-reader.js`) |
| Student Learning Journey & Homework | **1. Implemented and locally verified** | Phases 3, 10, 21 |
| Advanced Question Engine (15 types) | **1. Implemented and locally verified** | Phases 4, 22, 26, 26.1, 27 (render & score 15/15) |
| Examination Engine & History | **1. Implemented and locally verified** | Phases 11, 28 (`19` published papers, `3` draft blueprints) |
| Question Bank (`605` versions) | **6. Requires human academic approval** | `128` published `text_mcq` / `477` draft across `13` types |
| AI Tutor 3.0 & Mistake Intelligence | **5. Requires hosted validation** | Phases 5, 12, 23 (`GEMINI_API_KEY` unset locally) |
| Adaptive Practice & Revision Planner | **1. Implemented and locally verified** | Phases 22, 23 (`select_intelligent_practice_set`) |
| School Intelligence 2.0 | **6. Requires human verification** | Phase 14 (official school dates/fees need periodic verification) |
| Parent Progress Report & Print/JSON Export | **1. Implemented and locally verified** | Phases 28, 28.1 (`generate_parent_progress_report`, `@media print`) |
| PWA & Offline Shell | **2. Implemented, requires hosted validation** | `public/sw.js`, `manifest.webmanifest` |
| CI/CD & Cloud Deployment | **5. Requires hosted validation** | Deferred in local product development mode |
| Stripe / Commercial Billing | **4. Not implemented / deferred** | Intentionally deferred until commercial launch |

## 3. Educational Content Inventory (Live Verified)
- **Textbooks:** `16` total (`16` draft, `0` published)
- **Lessons:** `64` total (`64` draft, `0` published)
- **Content blocks:** `512` (`64` each of 8 structured block types)
- **Curriculum objectives:** `144 / 144` mapped (`0` unmapped)
- **Question versions:** `605` total (`128` published `text_mcq`, `477` draft across `13` types; `0` missing answer keys; `0` invalid marking rules)
- **Legacy weak explanations (< 20 chars):** `11` (flagged for editorial enrichment)
- **Distinct-question duplicate group:** `1` (`"which fraction is equal to one half?"`, `26` question IDs — preserved non-destructively)
- **Published examination papers:** `19` (`9` English, `8` Maths, `1` NVR, `1` VR)
- **Draft mock blueprints:** `3` (`foundation` 40m/32m, `developing` 45m/36m, `stretch` 50m/40m)

## 4. Security, Privacy & Asset Snapshot
- **RLS coverage:** **`78 / 78` `public.*` tables** have Row Level Security enabled.
- **`SECURITY DEFINER` audit:** Passing (`set search_path = ''` enforced across all functions).
- **Pre-deploy JS security scan:** Passed across **`54` public JS files**.
- **Protected files:** `public/method-models.js` and `public/config.js` untouched.
- **Asset footprint:** `public/` = **`3.3M`**, `dist/` (includes `dist/demo` review build) = **`9.4M`**.
- **Local load test:** `100` concurrent authenticated read requests with `0` failures (`p50 ~1.5s`, `p95 ~1.5s` in local single-threaded PGlite — **NOT** indicative of hosted PostgreSQL production latency).

## 5. Release Candidate 1 Scorecard
| Dimension | Rating | Rationale |
| --- | --- | --- |
| Product functionality | **READY** | All Phases 0–28.1 local workflows verified (`124/124` tests) |
| Academic readiness | **NOT READY** | All 16 books & 477 draft questions await qualified human sign-off |
| Security (local code/DB) | **READY** | `78/78` RLS tables, `search_path = ''`, child-token & role isolation |
| Privacy (technical controls) | **CONDITIONALLY READY** | Technical isolation verified; legal DPIA & notices pending sign-off |
| Accessibility | **CONDITIONALLY READY** | Semantic HTML, ARIA, light-mode contrast & print CSS; screen-reader QA still needed |
| Performance (hosted) | **NOT VERIFIED** | Local PGlite cannot extrapolate hosted Postgres concurrency |
| Reliability & DR | **NOT VERIFIED** | Hosted PITR backup/restore drill pending staging |
| AI readiness | **NOT VERIFIED** | Provider adapter/safety hardened; live Gemini untested (`GEMINI_API_KEY` unset) |
| Mobile readiness | **CONDITIONALLY READY** | Responsive layouts & scrollable bottom nav; real iOS/Android testing pending |
| Commercial readiness | **NOT READY** | Stripe billing, refunds, legal terms & support desk deferred |
| Hosted deployment readiness | **NOT VERIFIED** | Cloud provisioning deferred until explicitly authorised |

## 6. Prioritised Remediation Plan
- **P0 (Before Staging Deployment):**
  1. Provision dedicated London staging environment (GCP `europe-west2`, Supabase `eu-west-2`, Cloudflare Pages) with strict Edge Function JWT/child-token auth. *Acceptance:* Hosted smoke tests pass without `--no-verify-jwt` bypasses.
  2. Configure staging `GEMINI_API_KEY` + `GEMINI_MODEL` in Secret Manager and test all 9 AI Tutor modes live. *Acceptance:* Live requests return grounded, safe British English replies within budget caps.
- **P1 (Before Real-Family Pilot):**
  1. Complete qualified human UK 11+ academic review of the 4 printed review packs (`docs/review-packs/*.md`) and approve initial textbooks & balanced VR/NVR/`stretch` non-MCQ question sets. *Acceptance:* Formal sign-offs recorded in `mr_editorial_audit_log`.
  2. Resolve the 11 weak legacy explanations and decide supersession/withdrawal for the 25 redundant published fraction copies (without deleting historical attempts). *Acceptance:* `weak_explanations = 0` for published items.
  3. Execute hosted PITR restore drill, load test (100/500/1000 concurrent users), manual screen-reader/mobile QA, and legal sign-off on UK GDPR DPIA / Children's Privacy / Safeguarding. *Acceptance:* Signed staging acceptance report.
- **P2 (Before Commercial Launch):**
  1. Integrate Stripe subscriptions, checkout, cancellation, and refund workflows.
  2. Establish ongoing school admissions verification cadence and parent customer support SLA.
- **P3 (Future Enhancements):**
  1. Native mobile app wrappers (if validated post-pilot).
  2. Expanded multi-year 11+ paper archives and richer interactive SVG question editors.

## 7. Final RC1 Regression Results
- `npm test`: **124 passed, 0 failed** (`25,624.03 ms`).
- `npm run test:db`: **55 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **Verified 311 published files and 19 sample activities** (`235` screens).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 54 public JS files.**
