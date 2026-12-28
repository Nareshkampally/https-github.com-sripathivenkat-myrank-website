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

test('adaptive learning generates explainable recommendations and supports accept/dismiss', async () => {
  const childToken = (await post('/session', { role: 'child' })).data.child.token;
  const recsRes = await rpc('generate_adaptive_recommendations', { p_child_token: childToken });
  assert.equal(recsRes.status, 200);
  const recs = recsRes.data;
  assert.ok(recs.length >= 1);
  assert.ok(recs[0].reason && recs[0].evidence_refs);
  assert.equal(recs[0].status, 'pending');

  const acceptRes = await rpc('respond_adaptive_recommendation', {
    p_recommendation_id: recs[0].id,
    p_status: 'accepted',
    p_child_token: childToken
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.data.status, 'accepted');
});
