import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview({ inspection: true });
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

test('Phase 14 School Intelligence 2.0 & UK 11+ Admissions Preparation E2E (scenarios 1-16)', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const avaId = preview.learners.ava.id;

  // 1 & 2. Parent searches schools & filters by school type
  const allSchools = await rpc('search_schools_directory', { p_query: '', p_limit: 10 }, parentToken);
  assert.equal(allSchools.status, 200);
  assert.ok(allSchools.data.schools.length >= 2);

  const filtered = await rpc('search_schools_directory', { p_school_type: 'Grammar', p_limit: 10 }, parentToken);
  assert.equal(filtered.status, 200);
  assert.ok(filtered.data.schools.every(s => /grammar/i.test(s.school_type)));

  const s1 = allSchools.data.schools[0];
  const s2 = allSchools.data.schools[1];

  // 3. Parent opens a school profile
  const prof = await rpc('get_school_profile', { p_school_id: s1.id }, parentToken);
  assert.equal(prof.status, 200);
  assert.equal(prof.data.school.id, s1.id);

  // 4, 5, 6, 7. Shortlist add, compare, reorder & private parent notes
  await rpc('manage_school_shortlist', { p_learner_id: avaId, p_school_id: s1.id, p_action: 'add' }, parentToken);
  await rpc('manage_school_shortlist', { p_learner_id: avaId, p_school_id: s2.id, p_action: 'add' }, parentToken);

  const reordered = await rpc('reorder_school_shortlist', {
    p_learner_id: avaId,
    p_school_ids: [s2.id, s1.id]
  }, parentToken);
  assert.equal(reordered.status, 200);
  assert.equal(reordered.data[0].school_id, s2.id);

  const noted = await rpc('manage_school_shortlist', {
    p_learner_id: avaId,
    p_school_id: s2.id,
    p_action: 'notes',
    p_notes: 'First choice for Year 7 entry'
  }, parentToken);
  assert.equal(noted.status, 200);

  const shortlist = await rpc('list_school_shortlist', { p_learner_id: avaId }, parentToken);
  assert.equal(shortlist.status, 200);
  assert.equal(shortlist.data[0].school_id, s2.id);
  assert.equal(shortlist.data[0].notes, 'First choice for Year 7 entry');

  // 8, 9, 10, 11. Application, tasks, status update & admissions calendar
  const app = await rpc('save_school_application', {
    p_learner_id: avaId,
    p_school_id: s1.id,
    p_status: 'applied',
    p_application_deadline: '2026-10-31',
    p_exam_date: '2026-11-14',
    p_notes: 'Registration confirmed'
  }, parentToken);
  assert.equal(app.status, 200);
  const appId = app.data.id;

  const task = await rpc('save_application_task', {
    p_application_id: appId,
    p_title: 'Download candidate admission card',
    p_due_date: '2026-11-05'
  }, parentToken);
  assert.equal(task.status, 200);

  const updatedApp = await rpc('save_school_application', {
    p_learner_id: avaId,
    p_school_id: s1.id,
    p_status: 'exam_scheduled',
    p_application_deadline: '2026-10-31',
    p_exam_date: '2026-11-14'
  }, parentToken);
  assert.equal(updatedApp.status, 200);
  assert.equal(updatedApp.data.status, 'exam_scheduled');

  const cal = await rpc('get_admissions_calendar', { p_learner_id: avaId }, parentToken);
  assert.equal(cal.status, 200);
  assert.ok(cal.data.some(ev => ev.milestone === 'Entrance Examination'));
  assert.ok(cal.data.some(ev => ev.milestone === 'Download candidate admission card'));

  // 12. Parent sees learning preparation suggestions without admission probabilities
  const align = await rpc('get_school_preparation_alignment', {
    p_learner_id: avaId,
    p_school_id: s1.id
  }, parentToken);
  assert.equal(align.status, 200);
  assert.equal(align.data.admission_guarantee, false);
  assert.equal(align.data.subject_suggestions.length, 4);

  // 13 & 14. Admin updates school verification status; unverified statuses remain clearly labelled
  const unverified = await rpc('admin_verify_school', {
    p_school_id: s1.id,
    p_verification_status: 'needs_review',
    p_notes: 'Checking updated 2026 admissions policy'
  }, adminToken);
  assert.equal(unverified.status, 200);
  assert.equal(unverified.data.verification_status, 'needs_review');

  // 15. Unlinked learner shortlist/calendar isolation
  const unlinkedId = crypto.randomUUID();
  await preview.inspection.query(
    `insert into public.mr_learners(id, display_name, year_group, created_by) values ($1, 'Other Family Child', 5, $2)`,
    [unlinkedId, preview.people.admin.id]
  );
  const crossSl = await rpc('list_school_shortlist', { p_learner_id: unlinkedId }, parentToken);
  assert.ok(crossSl.status >= 400);
  const crossCal = await rpc('get_admissions_calendar', { p_learner_id: unlinkedId }, parentToken);
  assert.ok(crossCal.status >= 400);

  // 16. Tutor cannot access parent-only school information
  for (const [fn, body] of [
    ['list_school_shortlist', { p_learner_id: avaId }],
    ['reorder_school_shortlist', { p_learner_id: avaId, p_school_ids: [s1.id] }],
    ['get_admissions_calendar', { p_learner_id: avaId }],
    ['get_school_preparation_alignment', { p_learner_id: avaId, p_school_id: s1.id }]
  ]) {
    const denied = await rpc(fn, body, tutorToken);
    assert.ok(denied.status >= 400, `Expected tutor to be denied ${fn}`);
  }
});
