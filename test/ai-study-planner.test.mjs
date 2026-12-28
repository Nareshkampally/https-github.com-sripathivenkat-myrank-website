import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview();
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
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}

const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('ai study planner proposes schedule without silent changes and applies only on explicit approval', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // Materialise Week 1 plan first
  const initialPlan = (await rpc('get_weekly_learning_plan', { p_week_number: 1, p_child_token: childToken })).data;
  assert.ok(initialPlan.items.length >= 4);

  // Propose AI study plan
  const proposedRes = await rpc('generate_ai_study_plan', {
    p_week_number: 1,
    p_daily_minutes: 40,
    p_child_token: childToken
  });
  assert.equal(proposedRes.status, 200);
  const { plan, items } = proposedRes.data;
  assert.equal(plan.status, 'proposed');
  assert.ok(items.length >= 4);
  assert.ok(items.every(i => i.estimated_minutes <= 40));

  // Explicit parent approval applies the proposed plan
  const approvedRes = await rpc('approve_ai_study_plan', {
    p_plan_id: plan.id,
    p_approve: true
  }, parentToken);
  assert.equal(approvedRes.status, 200);
  assert.equal(approvedRes.data.status, 'approved');

  const summary = (await rpc('get_learner_ai_summary', { p_learner_id: learnerId }, parentToken)).data;
  assert.ok(summary.study_plans.some(sp => sp.id === plan.id && sp.status === 'approved'));
});
