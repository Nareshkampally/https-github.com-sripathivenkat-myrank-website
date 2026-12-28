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

test('exam intelligence: inventory, exam profiles & observational trend disclaimer', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;

  const inv = (await rpc('admin_get_exam_content_inventory', {}, adminToken)).data;
  assert.ok(inv.question_versions_published > 0 && inv.schools_total >= 200);

  const schoolId = (await rpc('search_schools_directory', { p_limit: 1 }, parentToken)).data.schools[0].id;
  const prof = await rpc('admin_save_exam_profile', {
    p_school_id: schoolId,
    p_provider_name: 'CSSE',
    p_subjects_assessed: ['Mathematics', 'English'],
    p_duration_minutes: 60,
    p_source_classification: 'officially_published'
  }, adminToken);
  assert.equal(prof.status, 200);

  const trends = (await rpc('get_exam_intelligence_trends', {}, parentToken)).data;
  assert.match(trends.observation_disclaimer, /not predictions/i);
  assert.ok(Array.isArray(trends.published_question_distribution));
});
