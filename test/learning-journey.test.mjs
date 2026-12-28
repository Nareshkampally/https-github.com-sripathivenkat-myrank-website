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

test('structured student learning journey: weekly planner, 10-step sequence, homework, revision & rules', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. Weekly learning plan materialises Week 1 items for child
  const planRes = await rpc('get_weekly_learning_plan', { p_week_number: 1, p_child_token: childToken });
  assert.equal(planRes.status, 200);
  const plan = planRes.data;
  assert.equal(plan.week.week_number, 1);
  assert.ok(plan.items.length >= 4);

  const firstItem = plan.items[0];
  const resched = await rpc('reschedule_plan_item', {
    p_plan_item_id: firstItem.id,
    p_new_day: 5,
    p_child_token: childToken
  });
  assert.equal(resched.status, 200);
  assert.equal(resched.data.scheduled_day, 5);
  assert.equal(resched.data.rescheduled_from_day, firstItem.scheduled_day);

  // 2. 10-step objective journey: opening does not auto-complete; explicit completion persists
  const journey = (await rpc('get_objective_journey', {
    p_objective_id: firstItem.objective_id,
    p_child_token: childToken
  })).data;
  assert.equal(journey.steps_template.length, 10);
  assert.equal(journey.step_progress.length, 0);

  const openStep2 = await rpc('record_journey_step', {
    p_objective_id: firstItem.objective_id,
    p_step_number: 2,
    p_status: 'in_progress',
    p_child_token: childToken
  });
  assert.equal(openStep2.data.status, 'in_progress');
  assert.equal(openStep2.data.completed_at, null);

  const completeStep1 = await rpc('record_journey_step', {
    p_objective_id: firstItem.objective_id,
    p_step_number: 1,
    p_status: 'completed',
    p_child_token: childToken
  });
  assert.equal(completeStep1.data.status, 'completed');
  assert.ok(completeStep1.data.completed_at);

  // 3. Homework assign -> child submit -> tutor review
  const parentBoot = (await rpc('app_bootstrap', {}, parentToken)).data;
  const learnerId = parentBoot.learners[0].id;
  const hw = (await rpc('assign_curriculum_homework', {
    p_learner_id: learnerId,
    p_objective_id: firstItem.objective_id,
    p_title: 'Week 1 Place Value Sheet'
  }, tutorToken)).data;
  assert.equal(hw.status, 'assigned');

  const submitted = (await rpc('complete_homework_assignment', {
    p_homework_id: hw.id,
    p_child_token: childToken
  })).data;
  assert.equal(submitted.status, 'submitted');

  const reviewed = (await rpc('review_homework_assignment', {
    p_homework_id: hw.id,
    p_status: 'reviewed'
  }, tutorToken)).data;
  assert.equal(reviewed.status, 'reviewed');

  // Parent can read child's weekly plan
  const parentPlan = await rpc('get_weekly_learning_plan', { p_week_number: 1, p_learner_id: learnerId }, parentToken);
  assert.equal(parentPlan.status, 200);
  assert.ok(parentPlan.data.items.some(i => i.completed_steps >= 1));

  // 4. Revision centre & saved questions
  const rev = (await rpc('get_revision_centre', { p_child_token: childToken })).data;
  assert.ok(rev.completed_steps >= 1);

  // 5. Admin journey rules can disable rescheduling
  const curr = (await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' }, adminToken)).data;
  const rulesRes = await rpc('admin_save_journey_rules', {
    p_programme_id: curr.programme.id,
    p_mastery_threshold: 0.8,
    p_min_independent_attempts: 6,
    p_default_lesson_minutes: 25,
    p_homework_grace_days: 2,
    p_allow_reschedule: false,
    p_require_prerequisites: true
  }, adminToken);
  assert.equal(rulesRes.status, 200);
  assert.equal(rulesRes.data.allow_reschedule, false);

  const blockedResched = await rpc('reschedule_plan_item', {
    p_plan_item_id: firstItem.id,
    p_new_day: 2,
    p_child_token: childToken
  });
  assert.ok(blockedResched.status >= 400);
});
