# Phase 30 Report: Controlled Staging Deployment — Pre-Flight Authorisation

> **STATUS:** PRE-FLIGHT AUDIT COMPLETE — **STOPPING FOR EXPLICIT APPROVAL**  
> **ZERO** cloud resources created, **ZERO** deployments performed, **ZERO** hosted migrations applied, **ZERO** production configs or protected files modified.

## 1. Infrastructure Readiness
- **Target Architecture:**
  - Frontend: **Cloudflare Pages** (static `dist/` — `9.4M` including `dist/demo`, `311` verified files).
  - Backend: **Supabase (`eu-west-2`, London)** — PostgreSQL, Auth, Storage, 3 Edge Functions.
  - Cloud / Secrets / Monitoring: **GCP (`europe-west2`, London)** — Secret Manager, Cloud Monitoring uptime checks, billing alerts, least-privilege IAM / Workload Identity Federation.
- **Terraform / IaC status:** No committed `.tf` or `wrangler.toml` files currently exist in the repository root. Phase 8.2 architecture and runbook artifacts exist in the conversation artifact directory (`phase8_2_gcp_staging_architecture.md`, `phase8_2_deployment_runbook.md`, `phase8_2_cost_estimate.md`, `phase8_2_staging_acceptance_plan.md`).
- **Protected files:** `public/method-models.js` and `public/config.js` untouched.

## 2. Migration Readiness (`55` Migrations)
- Verified locally in isolated PostgreSQL: **`55` migrations apply cleanly** (`202610300001_core.sql` → `202612270006_analytics_and_parent_reports_phase28.sql`), **`67` database assertions pass**, **`78 / 78` `public.*` tables RLS-enabled**.
- **`supabase/bootstrap-owner.sql`:** Requires `SET LOCAL myrank.owner_email` on the same transaction, enforces **exactly 1** verified (`email_confirmed_at is not null`) account in `auth.users`, and is idempotent (`on conflict do nothing`).

## 3. Edge Function Authentication Audit
| Function | Auth Method | Gateway JWT Check Recommendation | Finding / Action |
| --- | --- | --- | --- |
| `generate-question` | Adult Bearer JWT (`validBearer(auth)` + `/auth/v1/user` + `admin`/`editor` role check) | **KEEP gateway JWT verification ON** | Returns `401` on invalid JWT, `403` on non-staff, `503 AI_NOT_CONFIGURED` when unset |
| `ai-tutor` | Dual-mode: Adult JWT **or** 64-char `p_child_token` validated server-side via `get_ai_tutor_context` (`resolve_authorised_learner`) | Prefer gateway JWT where adult-only; if child tokens call directly, handler **must** independently reject missing/invalid credentials (no CORS-as-auth) | Verified hardened `resolve_authorised_learner` rejects mismatched `learner_id` + `p_child_token` (`42501`); returns `503 AI_NOT_CONFIGURED` when unset |
| `training-scan` | 64-char `p_child_token` validated server-side via `training_credits` RPC (`400`/`403` on invalid or low balance) | Custom child-token check required (cannot use adult-only gateway JWT) | Rejects malformed tokens (`length !== 64`) and insufficient balance (`403`) |

## 4. Configuration Isolation Audit
- `public/config.staging.example.js`: `environment: "staging"`, `sampleContent: false`, `aiConfigured: false`, placeholders only (no secrets).
- `public/config.production.example.js`: `environment: "production"`, `sampleContent: false`, `aiConfigured: false`, placeholders only (no secrets).
- `public/config.js`: **Untouched**. Never exposes server-side credentials.
- Pre-deploy JS security scan: **Passed across `54` public JS files**.

## 5. Secret Manager & Rotation Plan
- Server-side secrets stored in **GCP Secret Manager** (`europe-west2`) and mirrored to Supabase Edge Function secrets for staging only:
  - `GEMINI_API_KEY` (restricted budget key, staging-only)
  - `GEMINI_MODEL`
  - `ALLOWED_APP_ORIGINS` (strict staging Cloudflare Pages origin only)
  - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
- **Rotation:** Quarterly or immediately on suspected exposure; versioned in Secret Manager with no keys committed to git or printed in logs.

## 6. Backup & Recovery Plan
- **Staging:** Daily Supabase automatic backups (Free/Nano tier). Restore drill **required** on a throwaway branch/project before any real-family pilot.
- **Pilot / Production:** Upgrade to Supabase Pro with Point-in-Time Recovery (PITR) once approved. **RPO/RTO** targets remain unverified until a hosted restore drill succeeds.

## 7. Synthetic Data Confirmation
- Staging will use **100% synthetic test accounts** (no real children's names, emails, or personal data).
- All **16 textbooks** and **477 draft question versions** remain strictly `draft` on staging until qualified human academic review.

## 8. Monthly Recurring & One-Off Cost Estimate (GBP)
| Item | Staging Target / Month | Status |
| --- | ---: | --- |
| Cloudflare Pages (Static hosting + HTTPS) | **£0.00** | Free tier |
| Supabase (`eu-west-2`, Free tier for staging) | **£0.00** | Free tier (pauses if idle 7 days; Pro ~£20/mo later for pilot) |
| GCP Secret Manager (`< 6` active secret versions, `< 10k` ops) | **£0.00–£0.50** | Free tier covers initial staging volume |
| GCP Cloud Monitoring (uptime check + billing alert) | **£0.00–£0.50** | Free tier allotment |
| Gemini API (staging synthetic tests with strict daily cap) | **£0.50–£2.50** | Capped usage estimate (unconfirmed until live key enabled) |
| **Total Recurring Staging Estimate** | **£0.50–£3.50 / month** | **Within £5/month cap** |
| **One-off Costs** | **£0.00** (or ~£8–£12/yr only if registering a dedicated custom domain) | Optional |

## 9. Deployment Commands (DO NOT RUN UNTIL APPROVED)
```bash
# 1. Link dedicated staging Supabase project (eu-west-2)
npx -y supabase link --project-ref <STAGING_PROJECT_REF>

# 2. Push all 55 migrations (staging only)
npx -y supabase db push --linked

# 3. Bootstrap single verified staging owner account
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 \
  -c "BEGIN; SET LOCAL myrank.owner_email = '<VERIFIED_OWNER_EMAIL>'; \i supabase/bootstrap-owner.sql; COMMIT;"

# 4. Set staging Edge Function secrets (never commit or log values)
npx -y supabase secrets set ALLOWED_APP_ORIGINS="https://<STAGING_PAGES_URL>" --project-ref <STAGING_PROJECT_REF>

# 5. Deploy Edge Functions (keep JWT verification enabled on generate-question)
npx -y supabase functions deploy generate-question --project-ref <STAGING_PROJECT_REF>
npx -y supabase functions deploy ai-tutor --project-ref <STAGING_PROJECT_REF> --no-verify-jwt
npx -y supabase functions deploy training-scan --project-ref <STAGING_PROJECT_REF> --no-verify-jwt

# 6. Build and deploy static frontend to Cloudflare Pages (with staging config.js only in CI/build)
npm run build && node scripts/check-build.mjs && node scripts/predeploy-check.mjs
npx -y wrangler pages deploy dist --project-name myrank-staging
```

## 10. Rollback Plan
1. **Frontend:** Roll back Cloudflare Pages deployment to previous immutable snapshot in 1 click.
2. **Edge Functions:** Redeploy previous git commit SHA for the affected function (`supabase functions deploy <fn>`).
3. **Database Migrations:** All migrations are additive/versioned; restore staging snapshot or apply explicit compensating down-migration (never delete historical attempt rows).

## 11. Security Blockers Before Provisioning
- Confirm `ALLOWED_APP_ORIGINS` is set to the exact staging Cloudflare Pages HTTPS origin (no `*` wildcard).
- Verify unauthenticated access denial (`401`/`403`) on all 3 hosted Edge Functions immediately after deploy.
- Confirm billing alert threshold (£5/month) is active **before** enabling `GEMINI_API_KEY`.
- Commit reviewed Terraform / Wrangler templates only if Infrastructure-as-Code provisioning is preferred over CLI.

## 12. Explicit Approvals Required to Proceed
1. **GCP project & billing account:** Confirm staging project ID (`europe-west2`) and £5/month billing alert cap.
2. **Supabase staging project:** Confirm `eu-west-2` region, Free tier (staging) vs Pro tier (pilot), and verified owner email for `bootstrap-owner.sql`.
3. **Cloudflare Pages:** Confirm project name (`myrank-staging`) and optional custom domain.
4. **Edge Function auth flags:** Confirm explicit sign-off on `--no-verify-jwt` **only** for dual-mode `ai-tutor` and child-token `training-scan` (both independently validated server-side).
5. **Gemini API activation:** Confirm whether to leave `GEMINI_API_KEY` unset initially (recommended for smoke test 1) or attach a capped staging key.

**Stopping here per Phase 30 instructions. No infrastructure has been created.**
