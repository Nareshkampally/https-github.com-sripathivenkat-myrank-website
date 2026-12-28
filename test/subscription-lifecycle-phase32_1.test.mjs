import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';
import { renderParentSubscriptionCard } from '../public/membership-ui.js';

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

test('Phase 32.1 comprehensive subscription lifecycle acceptance (25 scenarios)', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentId = preview.people.parent.id;
  const adminId = preview.people.admin.id;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const avaId = childSess.learner.id;

  // 1-3. Starter trial creation, access before expiry, and expiry restriction
  const trial = await rpc('manage_my_subscription', { p_action: 'start_trial' }, parentToken);
  assert.equal(trial.status, 200);
  assert.equal(trial.data.subscription.status, 'trialing');
  assert.equal((await rpc('check_learner_entitlement', { p_feature: 'practice_questions', p_child_token: childToken }, childToken)).data.allowed, true);
  assert.equal((await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken)).data.allowed, false);

  // Force trial_end into the past -> auto-expires on entitlement check
  await preview.inspection.query(`update public.mr_subscriptions set trial_end = now() - interval '1 day' where parent_id = $1`, [parentId]);
  const expiredTrialEnt = await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken);
  assert.equal(expiredTrialEnt.data.subscription_status, 'expired');
  assert.equal(expiredTrialEnt.data.allowed, false);

  // 4-7. Premium monthly/annual & Family monthly/annual (admin-authorised only)
  for (const [planId, interval, maxLearners] of [
    ['premium', 'monthly', 1],
    ['premium', 'annual', 1],
    ['family', 'monthly', 4],
    ['family', 'annual', 4]
  ]) {
    const up = await rpc('manage_my_subscription', { p_action: 'upgrade', p_plan_id: planId, p_billing_interval: interval }, adminToken);
    assert.equal(up.status, 200, JSON.stringify(up.data));
    assert.equal(up.data.subscription.plan_id, planId);
    assert.equal(up.data.subscription.billing_interval, interval);
    // Attach parent subscription state for entitlement check on Ava
    await preview.inspection.query(
      `insert into public.mr_subscriptions (parent_id, plan_id, status, provider, billing_interval, current_period_end)
       values ($1, $2, 'active', 'synthetic', $3, now() + interval '30 days')
       on conflict (parent_id) do update set plan_id = $2, status = 'active', billing_interval = $3, current_period_end = now() + interval '30 days', cancel_at_period_end = false, grace_period_end = null`,
      [parentId, planId, interval]
    );
    const ent = await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken);
    assert.equal(ent.data.allowed, true);
    assert.equal(ent.data.max_learners, maxLearners);
  }

  // 8. Parent self-upgrade strictly denied
  assert.ok((await rpc('manage_my_subscription', { p_action: 'upgrade', p_plan_id: 'family', p_billing_interval: 'annual' }, parentToken)).status >= 400);

  // 9-10. Parent cancellation request retains access until paid-through date
  const cancelReq = await rpc('manage_my_subscription', { p_action: 'cancel' }, parentToken);
  assert.equal(cancelReq.status, 200);
  assert.equal(cancelReq.data.subscription.cancel_at_period_end, true);
  assert.equal(cancelReq.data.subscription.status, 'active', 'Paid access must remain active until paid-through date');
  const entRetained = await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken);
  assert.equal(entRetained.data.allowed, true);
  assert.equal(entRetained.data.cancel_at_period_end, true);

  // 11. Immediate authorised cancellation (admin only)
  assert.ok((await rpc('manage_my_subscription', { p_action: 'cancel_immediate' }, parentToken)).status >= 400);
  const immCancel = await rpc('manage_my_subscription', { p_action: 'cancel_immediate' }, adminToken);
  assert.equal(immCancel.status, 200);
  assert.equal(immCancel.data.subscription.status, 'cancelled');

  // 12-15. Failed payment -> grace period (retains access) -> recovery -> grace expiry
  await preview.inspection.query(`update public.mr_subscriptions set plan_id = 'premium', status = 'active', current_period_end = now() + interval '30 days' where parent_id = $1`, [adminId]);
  const pf = await rpc('manage_my_subscription', { p_action: 'simulate_payment_failure' }, adminToken);
  assert.equal(pf.data.subscription.status, 'past_due');
  assert.ok(pf.data.subscription.payment_retry_count >= 1);

  const gp = await rpc('manage_my_subscription', { p_action: 'grace_period' }, adminToken);
  assert.equal(gp.data.subscription.status, 'grace_period');
  assert.ok(gp.data.subscription.grace_period_end);

  const rec = await rpc('manage_my_subscription', { p_action: 'payment_recovered' }, adminToken);
  assert.equal(rec.data.subscription.status, 'active');
  assert.equal(rec.data.subscription.payment_retry_count, 0);

  // Grace period expiry check on parent's child Ava
  await preview.inspection.query(`update public.mr_subscriptions set plan_id = 'premium', status = 'grace_period', grace_period_end = now() - interval '1 hour' where parent_id = $1`, [parentId]);
  const entGpExp = await rpc('check_learner_entitlement', { p_feature: 'mock_exams', p_child_token: childToken }, childToken);
  assert.equal(entGpExp.data.subscription_status, 'expired');
  assert.equal(entGpExp.data.allowed, false);

  // 16-17. Refund & Suspension
  const ref = await rpc('manage_my_subscription', { p_action: 'refund' }, adminToken);
  assert.equal(ref.data.subscription.status, 'refunded');
  const sus = await rpc('manage_my_subscription', { p_action: 'suspend' }, adminToken);
  assert.equal(sus.data.subscription.status, 'suspended');

  // 18. Family child limit check (max 4 on Family)
  await preview.inspection.query(`update public.mr_subscriptions set plan_id = 'family', status = 'active' where parent_id = $1`, [parentId]);
  const famLimit = await rpc('check_family_can_add_learner', { p_parent_id: parentId }, parentToken);
  assert.equal(famLimit.status, 200);
  assert.equal(famLimit.data.max_learners, 4);
  assert.equal(famLimit.data.can_add, famLimit.data.current_children < 4);

  // 19. Cross-family learner denial (tutor/child cannot call family child limit for another parent)
  assert.ok((await rpc('check_family_can_add_learner', { p_parent_id: parentId }, tutorToken)).status >= 400);
  assert.ok((await rpc('check_family_can_add_learner', { p_parent_id: parentId }, childToken)).status >= 400);

  // 20-23. Webhook security: invalid sig, replay, duplicate, invalid billing interval
  const nowIso = new Date().toISOString();
  const staleIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  assert.ok((await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_bad_sig', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'premium', p_billing_interval: 'monthly', p_event_created_at: nowIso, p_signature_valid: false
  }, adminToken)).status >= 400);

  assert.equal((await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_stale', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'premium', p_billing_interval: 'monthly', p_event_created_at: staleIso, p_signature_valid: true
  }, adminToken)).data.reason, 'stale_replay_rejected');

  assert.ok((await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_bad_int', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'premium', p_billing_interval: 'weekly', p_event_created_at: nowIso, p_signature_valid: true
  }, adminToken)).status >= 400);

  const wh1 = await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_ok_1', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'premium', p_billing_interval: 'annual', p_event_created_at: nowIso, p_signature_valid: true
  }, adminToken);
  assert.equal(wh1.data.accepted, true);

  const whDup = await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_ok_1', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'premium', p_billing_interval: 'annual', p_event_created_at: nowIso, p_signature_valid: true
  }, adminToken);
  assert.equal(whDup.data.duplicate, true);
  assert.equal(whDup.data.accepted, false);

  // 24-25. Entitlement audit log & admin permission boundary
  const auditCount = (await preview.inspection.query(`select count(*)::int as c from myrank_private.entitlement_decisions`)).rows[0].c;
  assert.ok(auditCount >= 4);
  assert.ok((await rpc('admin_process_webhook_event', {
    p_event_ref: 'evt_parent', p_event_type: 'payment_succeeded', p_parent_id: parentId,
    p_plan_id: 'family', p_billing_interval: 'annual', p_event_created_at: nowIso, p_signature_valid: true
  }, parentToken)).status >= 400);

  // UI accurately shows cancellation effective date, grace period & live payments disabled
  const ui = renderParentSubscriptionCard({
    subscription: { status: 'grace_period', cancel_at_period_end: true, current_period_end: '2027-01-15T00:00:00Z', grace_period_end: '2027-01-22T00:00:00Z' },
    plan: { display_name: 'Family' },
    linked_learners: 2,
    max_learners: 4,
    ai_limits: { daily_requests: 120 }
  });
  assert.ok(ui.includes('access retained until paid-through date'));
  assert.ok(ui.includes('Grace period ends'));
  assert.ok(ui.includes('Live payments are currently disabled'));
  assert.ok(avaId);
});
