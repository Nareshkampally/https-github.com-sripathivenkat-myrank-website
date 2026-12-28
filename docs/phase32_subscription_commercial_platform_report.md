# Phase 32 Report: Subscription, Membership & Commercial Platform

## 1. Summary
Built the complete commercial membership, server-side entitlement, and billing provider-abstraction architecture for **Starter (Free)**, **Premium (Individual)**, and **Family (up to 4 learners)** while keeping **live Stripe disabled** and reusing the existing `myrank_private.ai_plan_limits` / `myrank_private.ai_accounts` tables without duplicating AI usage limits.

## 2. Database Schema & Server-Side Entitlements (`202612270007_subscription_commercial_phase32.sql`)
- **`public.mr_subscription_plans`** (RLS enabled, public read of active plans):
  - `starter` (£0.00/mo, `max_learners: 1`, maps to `ai_plan_ref: 'starter'`, practice/homework/AI/reports).
  - `premium` (£14.99/mo, `max_learners: 1`, maps to `ai_plan_ref: 'practice-plus'`, adds digital textbooks, mock exams, parent intelligence).
  - `family` (£24.99/mo, `max_learners: 4`, maps to `ai_plan_ref: 'family'`, full entitlements for up to 4 children).
- **`public.mr_subscriptions`** (RLS enabled, owner parent or admin read only): tracks `plan_id`, `status` (`trialing`, `active`, `past_due`, `cancelled`, `expired`), `provider`, period dates, trial end, and cancellation flags.
- **`public.mr_billing_events`** (RLS enabled, owner parent or admin read only): auditable event log (`plan_changed`, `trial_started`, `renewed`, `payment_succeeded`, `payment_failed`, `cancelled`, `expired`, `refunded`, `webhook_received`). Zero card numbers or payment secrets stored.
- **RPCs (`SECURITY DEFINER`, `set search_path = ''`):**
  - `list_subscription_plans()` — public plan comparison joining existing `ai_plan_limits`.
  - `get_my_subscription()` — owner parent or admin only (`tutors` and `children` strictly denied).
  - `check_learner_entitlement(p_feature, p_learner_id, p_child_token)` — server-side entitlement enforcement for both adult JWT and child tokens; automatically falls back to `starter` entitlements if paid subscription is `past_due` or `expired`.
  - `manage_my_subscription(p_action, p_plan_id)` — supports `upgrade`, `downgrade`, `cancel`, `simulate_payment_failure`, and `expire`, keeping `myrank_private.ai_accounts.plan` synchronised.
  - `admin_get_commercial_dashboard()` — admin-only synthetic metrics dashboard.

## 3. Billing Provider Abstraction & UI Modules
- **`public/billing-provider.js`**: Provider-independent Stripe interfaces (`createCheckoutSession`, `cancelProviderSubscription`, `issueProviderRefund`, `verifyWebhookSignature`) returning `BILLING_NOT_CONFIGURED` cleanly (`isLiveBillingEnabled() === false`).
- **`public/membership-ui.js`**: Reusable light-mode UI renderers (`renderPlanComparison`, `renderParentSubscriptionCard`, `renderAdminCommercialPanel`) honestly labelling `Live payments disabled` and `Stripe not connected`.

## 4. Security & Privacy Verification
- All 3 new tables have **RLS enabled** and all 5 new `SECURITY DEFINER` functions enforce `set search_path = ''`.
- Verified `tutor` and `child` tokens are strictly denied `get_my_subscription`, `manage_my_subscription`, and `admin_get_commercial_dashboard`.
- Verified `parent` accounts are strictly denied `admin_get_commercial_dashboard`.
- Zero live Stripe credentials, zero real payments, zero card storage.
- Protected files (`public/method-models.js`, `public/config.js`) confirmed untouched.

## 5. Verification Results
- `npm test`: **127 passed, 0 failed** (`25,638.25 ms`) — includes `test/subscription-commercial-phase32.test.mjs`.
- `npm run test:db`: **56 migrations applied in isolated PostgreSQL; 67 database assertions passed.**
- `npm run build && node scripts/check-build.mjs`: **Verified 315 published files and 19 sample activities** (`235` screens).
- `node scripts/predeploy-check.mjs`: **Pre-deploy security check passed across 56 public JS files.**

## 6. Files Changed
- Added: `supabase/migrations/202612270007_subscription_commercial_phase32.sql` (**56 migrations total**).
- Added: `public/billing-provider.js`
- Added: `public/membership-ui.js`
- Added: `test/subscription-commercial-phase32.test.mjs` (**127 tests total**).
- Added: `docs/phase32_subscription_commercial_platform_report.md`.

## 7. Future Stripe Integration Requirements
- Configure Stripe secret key & webhook signing secret exclusively inside server-side Edge Functions / GCP Secret Manager.
- Implement cryptographic HMAC-SHA256 webhook verification in a dedicated `stripe-webhook` Edge Function synced to `mr_subscriptions` and `mr_billing_events`.
- Complete legal review of subscription terms, VAT handling, cancellation/cooling-off rights, and refund SLA prior to enabling live checkout.
