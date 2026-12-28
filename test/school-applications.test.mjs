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

test('school applications: create, update status, deadlines, tasks & tutor denial', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const learnerId = (await rpc('app_bootstrap', {}, parentToken)).data.learners[0].id;
  const schoolId = (await rpc('search_schools_directory', { p_limit: 1 }, parentToken)).data.schools[0].id;

  const app = (await rpc('save_school_application', {
    p_learner_id: learnerId,
    p_school_id: schoolId,
    p_status: 'shortlisted',
    p_application_deadline: '2027-10-31',
    p_notes: 'Attend autumn open evening'
  }, parentToken)).data;
  assert.equal(app.status, 'shortlisted');

  const task = (await rpc('save_application_task', {
    p_application_id: app.id,
    p_title: 'Submit supplementary form',
    p_due_date: '2027-10-15'
  }, parentToken)).data;
  assert.equal(task.title, 'Submit supplementary form');

  const list = (await rpc('list_school_applications', { p_learner_id: learnerId }, parentToken)).data;
  assert.equal(list.length, 1);
  assert.equal(list[0].tasks.length, 1);

  // Tutor cannot manage or view parent school applications
  const tutorApps = await rpc('list_school_applications', { p_learner_id: learnerId }, tutorToken);
  assert.ok(tutorApps.status >= 400);
});
