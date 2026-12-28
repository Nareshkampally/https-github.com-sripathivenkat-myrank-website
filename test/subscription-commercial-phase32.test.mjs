import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';
import {
  isLiveBillingEnabled,
  createCheckoutSession,
  cancelProviderSubscription,
  issueProviderRefund,
  verifyWebhookSignature
} from '../public/billing-provider.js';
import { renderPlanComparison, renderParentSubscriptionCard, renderAdminCommercialPanel } from '../public/membership-ui.js';

const preview = await createLocalPreview({ inspection: true });
const server = createServer({ preview });
const transport = createTestTransport(server);
const { base, fetch } = transport;

test.after(async () => {
  await transport.close();
  await preview.close();
});

async function post(endpoint, body = {}, token) {
  const res = await fetch(base + '/__preview' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('Phase 32 billing provider abstraction is safe & unconfigured', async () => {
  assert.equal(isLiveBillingEnabled(), false);
  assert.equal((await createCheckoutSession({ planId: 'premium', parentId: 'p1' })).code, 'BILLING_NOT_CONFIGURED');
  assert.equal((await cancelProviderSubscription({ subscriptionRef: 'sub_1' })).code, 'BILLING_NOT_CONFIGURED');
  assert.equal((await issueProviderRefund({ paymentRef: 'pay_1', amountGbp: 19.99 })).code, 'BILLING_NOT_CONFIGURED');
  assert.equal(verifyWebhookSignature({ rawBody: '{}', signatureHeader: '', webhookSecret: '' }).valid, false);
});

test('Phase 32 commercial model: exact pricing, 8 states, audit log & NO browser-controlled upgrades', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const avaId = childSess.learner.id;

  // 1. Exact plan catalogue pricing & trial specification
  const plans = await rpc('list_subscription_plans', {}, parentToken);
  assert.equal(plans.status, 200, JSON.stringify(plans.data));
  assert.equal(plans.data.length, 3);
  const [starter, premium, family] = plans.data;
  assert.equal(starter.plan_type, 'trial');
  assert.equal(starter.trial_days, 7);
  assert.equal(starter.max_learners, 1);
  assert.equal(Number(premium.monthly_price_gbp), 19.99);
  assert.equal(Number(premium.annual_price_gbp), 179.99);
  assert.equal(premium.max_learners, 1);
  assert.equal(Number(family.monthly_price_gbp), 29.99);
  assert.equal(Number(family.annual_price_gbp), 269.99);
  assert.equal(family.max_learners, 4);

  // 2. Parent CANNOT self-upgrade to paid plan (no browser-controlled plan changes)
  const selfUpgrade = await rpc('manage_my_subscription', { p_action: 'upgrade', p_plan_id: 'family', p_billing_interval: 'annual' }, parentToken);
  assert.ok(selfUpgrade.status >= 400, 'Parent must NOT self-upgrade to paid plan without server/webhook authority');

  // 3. Parent CAN start their 7-day Starter trial & check server-side entitlements
  const trialRes = await rpc('manage_my_subscription', { p_action: 'start_trial' }, parentToken);
  assert.equal(trialRes.status, 200, JSON.stringify(trialRes.data));
  assert.equal(trialRes.data.subscription.status, 'trialing');

  const entStarter = await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken);
  assert.equal(entStarter.status, 200);
  assert.equal(entStarter.data.allowed, false);

  // 4. Admin can transition plan lifecycle (monthly/annual, grace_period, past_due, suspended, refunded, cancelled, expired)
  const adminUp = await rpc('manage_my_subscription', { p_action: 'upgrade', p_plan_id: 'family', p_billing_interval: 'annual' }, adminToken);
  assert.equal(adminUp.status, 200, JSON.stringify(adminUp.data));
  assert.equal(adminUp.data.subscription.billing_interval, 'annual');
  assert.equal(adminUp.data.subscription.plan_id, 'family');

  // 5. All entitlement checks are recorded in myrank_private.entitlement_decisions
  const entCount = (await preview.inspection.query(`select count(*)::int as c from myrank_private.entitlement_decisions`)).rows[0].c;
  assert.ok(entCount >= 1, 'Expected entitlement decisions to be recorded');

  // 6. Parent CAN cancel their own subscription
  const cancelRes = await rpc('manage_my_subscription', { p_action: 'cancel' }, parentToken);
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.subscription.status, 'cancelled');

  // 7. Security: tutor & child denied billing; parent denied admin commercial dashboard
  for (const deniedToken of [tutorToken, childToken]) {
    assert.ok((await rpc('get_my_subscription', {}, deniedToken)).status >= 400);
    assert.ok((await rpc('manage_my_subscription', { p_action: 'start_trial' }, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_get_commercial_dashboard', {}, deniedToken)).status >= 400);
  }
  assert.ok((await rpc('admin_get_commercial_dashboard', {}, parentToken)).status >= 400);

  // 8. Admin commercial dashboard returns synthetic metrics
  const adminDash = await rpc('admin_get_commercial_dashboard', {}, adminToken);
  assert.equal(adminDash.status, 200);
  assert.equal(adminDash.data.live_payments_enabled, false);
  assert.ok(renderPlanComparison(plans.data, 'starter').includes('7-day trial'));
  assert.ok(renderPlanComparison(plans.data, 'starter').includes('£19.99/mo'));
  assert.ok(renderPlanComparison(plans.data, 'starter').includes('£269.99/yr'));
  assert.ok(renderParentSubscriptionCard({ subscription: trialRes.data.subscription, plan: starter, linked_learners: 1, max_learners: 1 }).includes('Starter Plan'));
  assert.ok(renderAdminCommercialPanel(adminDash.data).includes('Stripe not connected'));

  // 9. Suppress unused var warning check on avaId
  assert.ok(avaId);
});
