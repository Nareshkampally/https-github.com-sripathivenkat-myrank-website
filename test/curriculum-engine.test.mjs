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

test('curriculum engine seeds 5 phases and 36 weeks and enforces role & draft visibility', async () => {
  const adminSess = (await post('/session', { role: 'admin' })).data;
  const parentSess = (await post('/session', { role: 'parent' })).data;
  const childSess = (await post('/session', { role: 'child' })).data;

  const adminToken = adminSess.session.access_token;
  const parentToken = parentSess.session.access_token;
  const childToken = childSess.child.token;

  const adminRes = await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' }, adminToken);
  assert.equal(adminRes.status, 200);
  const adminOverview = adminRes.data;
  assert.equal(adminOverview.programme.slug, '11-plus-36-week');
  assert.equal(adminOverview.phases.length, 5);
  assert.equal(adminOverview.weeks.length, 36);
  assert.ok(adminOverview.topics.length >= 12);
  assert.ok(adminOverview.objectives.length >= 4);

  const week2 = adminOverview.weeks.find(w => w.week_number === 2);
  const mathTopic = adminOverview.topics.find(t => t.subject === 'Mathematics');
  assert.ok(week2 && mathTopic);

  // Admin adds an objective and a draft activity
  const objRes = await rpc('admin_save_learning_objective', {
    p_week_id: week2.id,
    p_topic_id: mathTopic.id,
    p_subtopic: 'Mental addition',
    p_title: 'Add 4-digit numbers mentally',
    p_skill: 'Addition',
    p_position: 1
  }, adminToken);
  assert.equal(objRes.status, 200);
  const obj = objRes.data;
  assert.equal(obj.title, 'Add 4-digit numbers mentally');

  const draftRes = await rpc('admin_save_week_activity', {
    p_objective_id: obj.id,
    p_step_kind: 'lesson',
    p_title: 'Draft Mental Addition Lesson',
    p_position: 1,
    p_status: 'draft'
  }, adminToken);
  assert.equal(draftRes.status, 200);
  const draftAct = draftRes.data;
  assert.equal(draftAct.status, 'draft');

  // Parent and child cannot see draft activities or mutate curriculum
  const parentOverview = (await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' }, parentToken)).data;
  assert.ok(!parentOverview.activities.some(a => a.id === draftAct.id), 'Parent must not see draft activity');

  const childOverview = (await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week', p_child_token: childToken })).data;
  assert.ok(!childOverview.activities.some(a => a.id === draftAct.id), 'Child must not see draft activity');

  const unauthTopic = await rpc('admin_save_curriculum_topic', { p_subject: 'Mathematics', p_title: 'Unauthorized' }, parentToken);
  assert.ok(unauthTopic.status >= 400, 'Parent must be rejected from admin curriculum RPCs');

  // Publish activity -> now visible to child
  const pubRes = await rpc('admin_save_week_activity', {
    p_id: draftAct.id,
    p_objective_id: obj.id,
    p_step_kind: 'lesson',
    p_title: 'Published Mental Addition Lesson',
    p_position: 1,
    p_status: 'published'
  }, adminToken);
  assert.equal(pubRes.status, 200);

  const childAfter = (await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week', p_child_token: childToken })).data;
  assert.ok(childAfter.activities.some(a => a.id === draftAct.id), 'Child sees published activity');

  // Homework assignment and listing
  const parentBoot = (await rpc('app_bootstrap', {}, parentToken)).data;
  const learnerId = parentBoot.learners[0].id;
  const hwRes = await rpc('assign_curriculum_homework', {
    p_learner_id: learnerId,
    p_objective_id: obj.id,
    p_title: 'Week 2 Mental Addition Homework'
  }, parentToken);
  assert.equal(hwRes.status, 200);
  const hw = hwRes.data;
  assert.equal(hw.status, 'assigned');

  const childHw = (await rpc('list_learner_homework', { p_child_token: childToken })).data;
  assert.ok(childHw.some(row => row.id === hw.id));
});
