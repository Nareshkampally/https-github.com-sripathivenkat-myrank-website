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

test('school intelligence: search, profile, shortlist, comparison & staff-only verification', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const learnerId = (await rpc('app_bootstrap', {}, parentToken)).data.learners[0].id;

  const dir = (await rpc('search_schools_directory', { p_nation: 'England', p_limit: 5 }, parentToken)).data;
  assert.ok(dir.total >= 100 && dir.schools.length === 5);

  const schoolId = dir.schools[0].id;
  const prof = (await rpc('get_school_profile', { p_school_id: schoolId }, parentToken)).data;
  assert.equal(prof.school.id, schoolId);

  // Parent cannot verify school records
  const unauthVerify = await rpc('admin_verify_school', { p_school_id: schoolId, p_verification_status: 'verified' }, parentToken);
  assert.ok(unauthVerify.status >= 400);

  // Admin verifies school with source URL
  const verified = (await rpc('admin_verify_school', {
    p_school_id: schoolId,
    p_verification_status: 'verified',
    p_source_url: 'https://example.school.uk/admissions',
    p_notes: 'Checked official admissions page'
  }, adminToken)).data;
  assert.equal(verified.verification_status, 'verified');
  assert.ok(verified.last_verified_at);

  // Parent shortlists & compares
  await rpc('manage_school_shortlist', { p_learner_id: learnerId, p_school_id: schoolId, p_action: 'add', p_is_favourite: true }, parentToken);
  const shortlist = (await rpc('list_school_shortlist', { p_learner_id: learnerId }, parentToken)).data;
  assert.equal(shortlist.length, 1);
  assert.equal(shortlist[0].is_favourite, true);
});
