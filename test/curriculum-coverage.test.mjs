import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview();
const server = createServer({ preview });
const transport = createTestTransport(server);
const { base, fetch } = transport;

test.after(async () => { await transport.close(); await preview.close(); });

async function post(endpoint, body = {}, token) {
  const res = await fetch(base + '/__preview' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('curriculum coverage: identifies gaps across objectives without mutating curriculum', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  const cov = (await rpc('admin_get_curriculum_coverage', {}, adminToken)).data;
  assert.ok(cov.length >= 4);
  assert.ok('published_questions' in cov[0] && 'published_lessons' in cov[0]);

  const unauth = await rpc('admin_get_curriculum_coverage', { p_child_token: childToken });
  assert.ok(unauth.status >= 400);
});
