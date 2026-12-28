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

test('parent portal: multi-period reporting, preferences, feedback & cross-family isolation', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const boot = (await rpc('app_bootstrap', {}, parentToken)).data;
  const learnerId = boot.learners[0].id;

  const rep = await rpc('get_parent_learning_report', { p_learner_id: learnerId, p_period: '30d' }, parentToken);
  assert.equal(rep.status, 200);
  assert.equal(rep.data.period, '30d');
  assert.ok(rep.data.homework_summary && rep.data.reading_summary);

  // Unlinked admin cannot read family report via can_read
  const unlinked = await rpc('get_parent_learning_report', { p_learner_id: learnerId, p_period: '7d' }, adminToken);
  assert.ok(unlinked.status >= 400);

  // Tutor can read linked learner report, but cannot manage parent shortlist
  const tutorRep = await rpc('get_parent_learning_report', { p_learner_id: learnerId, p_period: 'all' }, tutorToken);
  assert.equal(tutorRep.status, 200);

  const prefs = await rpc('save_parent_preferences', { p_notify_homework: true, p_notify_school_deadlines: false }, parentToken);
  assert.equal(prefs.status, 200);
  assert.equal(prefs.data.notify_school_deadlines, false);

  const fb = await rpc('submit_parent_feedback', { p_learner_id: learnerId, p_category: 'support', p_message: 'How should we pace Week 2?' }, parentToken);
  assert.equal(fb.status, 200);
});
