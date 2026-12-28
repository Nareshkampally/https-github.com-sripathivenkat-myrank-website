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

test('school readiness: evidence-based indicators with no admission probabilities or invented pass marks', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const learnerId = (await rpc('app_bootstrap', {}, parentToken)).data.learners[0].id;
  const dir = (await rpc('search_schools_directory', { p_limit: 1 }, parentToken)).data;
  const schoolId = dir.schools[0].id;

  const readiness = (await rpc('get_evidence_based_readiness', { p_learner_id: learnerId, p_school_id: schoolId }, parentToken)).data;
  assert.equal(readiness.admission_probability, null);
  assert.equal(readiness.dimensions.length, 4);
  const validIndicators = new Set(['Strong preparation evidence', 'Developing preparation', 'Further practice recommended', 'Insufficient evidence']);
  assert.ok(readiness.dimensions.every(d => validIndicators.has(d.indicator)));
  assert.match(readiness.disclaimer, /does not predict admission probability|no admission probability/i);
});
