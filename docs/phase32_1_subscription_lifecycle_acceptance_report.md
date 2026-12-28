# Phase 32.1 Report: Subscription Lifecycle Hardening & Commercial Acceptance

## 1. Executive Summary
Completed a full lifecycle hardening and acceptance pass on top of Phase 32 (`202612270007` + `202612270008`). **Fixed premature access loss on end-of-period cancellation**, added **configurable server-side grace periods & payment recovery**, added **webhook idempotency / replay / monotonic ordering guards**, and verified **25 commercial lifecycle scenarios** end-to-end.

**Live Stripe remains disabled.** This report certifies local architecture & security controls — **NOT** live production payment readiness.

## 2. Migration & Schema Hardening (`202612280001_subscription_lifecycle_hardening_phase32_1.sql`)
- **`myrank_private.billing_config`** (RLS enabled, no direct client access): configurable `grace_period_days` (default `7`), `max_payment_retries` (default `3`), `webhook_replay_window_seconds` (default `300`).
- **`public.mr_subscriptions` extensions:** `grace_period_end`, `payment_retry_count`, `last_provider_event_at`.
- **`myrank_private.provider_webhook_events`** (RLS enabled, server-only): primary key on `provider_event_ref` for strict idempotency.
- **Zero duplicate RPC overloads:** Single 3-arg `manage_my_subscription(text, text, text)`.

## 3. Lifecycle State Transition Matrix
| State / Action | Entitlement Behaviour | Who May Trigger |
| --- | --- | --- |
| `trialing` (`trial_end >= now()`) | Starter 7-day trial access (1 child) | Parent (`start_trial`) / Admin |
| `trialing` (`trial_end < now()`) | Auto-restricted to `expired` / Starter fallback | Automatic on entitlement check |
| `active` (`current_period_end >= now()`) | Full plan entitlements (`premium` 1 child / `family` 4 children) | Admin / verified webhook |
| `active` (`current_period_end < now()`) | Auto-restricted to `expired` (prevents indefinite access) | Automatic on entitlement check |
| `cancel` (end-of-period) | `cancel_at_period_end = true`; **retains paid access until `current_period_end`** | Parent / Admin |
| `cancel_immediate` | Immediate downgrade to `starter`, `ai_accounts.plan = 'starter'` | Admin only |
| `past_due` | Payment failure recorded (`payment_retry_count + 1`); restricted | Admin / verified webhook |
| `grace_period` (`grace_period_end >= now()`) | Retains paid access for configurable `grace_period_days` | Admin / verified webhook |
| `grace_period` (`grace_period_end < now()`) | Auto-restricted to `expired` | Automatic on entitlement check |
| `payment_recovered` | Restores `active`, clears `grace_period_end`, resets retry count | Admin / verified webhook |
| `refunded` / `suspended` | Immediately restricted to Starter fallback | Admin / verified webhook |

## 4. Family Access & Webhook Security
- **`check_family_can_add_learner(p_parent_id)`:** Enforces `max_learners` (`1` Starter/Premium, `4` Family); strictly rejects `tutor`, `child`, and cross-family callers (`42501`).
- **`admin_process_webhook_event(...)`:** Admin-only boundary enforcing:
  1. Mandatory signature validation (`p_signature_valid = false` → `42501`).
  2. Replay window rejection (`stale_replay_rejected` when older than `webhook_replay_window_seconds`).
  3. Idempotency (`duplicate: true` on repeated `provider_event_ref`).
  4. Monotonic event ordering (`out_of_order_event_ignored` when older than `last_provider_event_at`).
  5. Strict plan (`starter`/`premium`/`family`) & billing interval (`none`/`monthly`/`annual`) validation.

## 5. Parent Membership UI (`public/membership-ui.js`)
Updated `renderParentSubscriptionCard` to communicate:
- Trial expiry date.
- Paid-through date & cancellation effective date (`"access retained until paid-through date"`).
- Failed payment status (`past_due`).
- Grace-period deadline (`"Grace period ends …"`).
- Clear notice: `"Live payments are currently disabled. Billing changes run safely without charging any card."`

## 6. Test & Regression Results
- `test/subscription-lifecycle-phase32_1.test.mjs`: **25 scenarios passed** (trial creation/access/expiry, Premium/Family monthly & annual, parent self-upgrade blocked, end-of-period cancel retention, immediate cancel, payment failure, grace period + expiry, recovery, refund, suspension, family limit, cross-family denial, invalid signature, replay, duplicate, invalid interval, entitlement audit log, admin boundaries, UI copy).
- `npm test`: **128 passed, 0 failed** (`26,974.41 ms`).
- `npm run test:db`: **58 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **Verified 315 published files and 19 sample activities** (`235` screens).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 56 public JS files.**
- Protected files (`public/method-models.js`, `public/config.js`): **Untouched.**

## 7. Commercial Readiness Scorecard
| Area | Status | Notes |
| --- | --- | --- |
| Plan Catalogue & Pricing | **READY (Local)** | Exact Starter 7-day trial, Premium £19.99/£179.99, Family £29.99/£269.99 |
| Lifecycle & Cancellation | **READY (Local)** | End-of-period retention + auto-expiry verified |
| Grace Period & Recovery | **READY (Local)** | Configurable days, auto-expiry, retry counter |
| Entitlement Audit Logging | **READY (Local)** | Logged in RLS-protected `myrank_private.entitlement_decisions` |
| Webhook Security Boundary | **CONDITIONALLY READY** | DB contract verified; live HMAC Edge Function pending Stripe setup |
| Live Stripe Checkout / Billing | **NOT IMPLEMENTED** | Intentionally disabled until explicit commercial approval |
| Legal Terms / Refunds / VAT | **NOT READY** | Requires formal legal & accounting review |

## 8. Files Changed
- Added: `supabase/migrations/202612280001_subscription_lifecycle_hardening_phase32_1.sql` (**58 migrations total**).
- Updated: `public/membership-ui.js`.
- Added: `test/subscription-lifecycle-phase32_1.test.mjs` (**128 tests total**).
- Added: `docs/phase32_1_subscription_lifecycle_acceptance_report.md`.
