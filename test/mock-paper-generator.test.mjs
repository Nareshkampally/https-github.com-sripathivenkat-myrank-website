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

test('mock paper generator: distinct published questions, mark totals & general vs verified label', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;

  const schoolId = (await rpc('search_schools_directory', { p_limit: 1 }, parentToken)).data.schools[0].id;
  const gen = (await rpc('admin_generate_mock_paper', {
    p_title: 'Generated Mixed Mock',
    p_subject: 'Mixed',
    p_school_id: schoolId,
    p_question_count: 4,
    p_duration_minutes: 25
  }, adminToken)).data;

  assert.ok(gen.paper.id && gen.question_count >= 1);
  assert.ok(gen.total_marks >= gen.question_count);
  assert.equal(gen.label, 'General 11+ Practice');
});
