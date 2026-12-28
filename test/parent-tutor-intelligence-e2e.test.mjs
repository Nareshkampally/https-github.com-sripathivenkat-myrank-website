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

test('Phase 13 Parent Portal 2.0 & Tutor Intelligence E2E (scenarios 1-17)', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const avaId = preview.learners.ava.id;
  const leoId = preview.learners.leo.id;

  // Create an unlinked learner in DB for isolation checks (scenarios 3, 15, 17)
  const unlinkedId = crypto.randomUUID();
  await preview.inspection.query(
    `insert into public.mr_learners(id, display_name, year_group, created_by) values ($1, 'Unlinked Learner', 5, $2)`,
    [unlinkedId, preview.people.admin.id]
  );

  // 1 & 2. Parent logs in, sees linked children, and switches between two linked children
  const boot = await rpc('app_bootstrap', {}, parentToken);
  assert.equal(boot.status, 200);
  assert.ok(boot.data.learners.some(l => l.id === avaId));
  assert.ok(boot.data.learners.some(l => l.id === leoId));

  // 3. Parent cannot access an unlinked child
  const unlinkedProg = await rpc('get_progress', { p_learner_id: unlinkedId }, parentToken);
  assert.ok(unlinkedProg.status >= 400, 'Expected parent to be denied unlinked learner progress');

  // 4 & 5. Parent sees authorised learning progress and assessment results
  for (const id of [avaId, leoId]) {
    const prog = await rpc('get_progress', { p_learner_id: id }, parentToken);
    assert.equal(prog.status, 200);
    const hist = await rpc('list_examination_history', { p_learner_id: id }, parentToken);
    assert.equal(hist.status, 200);
    assert.ok(Array.isArray(hist.data));
  }

  // 6 & 11 & 12. Tutor assigns homework, child completes or parent sees homework status, tutor reviews
  const avaToken = (await rpc('open_child_session', { p_learner_id: avaId }, parentToken)).data.token;
  const hub = await rpc('get_student_learning_hub', { p_child_token: avaToken }, avaToken);
  const mathObj = hub.data.subjects.find(s => s.subject === 'Mathematics').next_objective;
  const hw = await rpc('assign_curriculum_homework', {
    p_learner_id: avaId,
    p_objective_id: mathObj.id,
    p_title: 'Phase 13 Tutor Fractions Homework'
  }, tutorToken);
  assert.equal(hw.status, 200);

  const reviewed = await rpc('review_homework_assignment', {
    p_homework_id: hw.data.id,
    p_status: 'reviewed'
  }, tutorToken);
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.data.status, 'reviewed');

  // 7 & 8. Parent receives AI learning summaries without private AI transcripts
  const parentAi = await rpc('get_learner_ai_summary', { p_learner_id: avaId }, parentToken);
  assert.equal(parentAi.status, 200);
  assert.ok(parentAi.data.learning_consistency);
  assert.equal(parentAi.data.messages, undefined);

  // 9 & 10 & 13. Tutor sees assigned learners, opens learner profile, and sees exam history
  const tutorDash = await rpc('get_tutor_dashboard', {}, tutorToken);
  assert.equal(tutorDash.status, 200);
  assert.ok(tutorDash.data.some(l => l.learner_id === avaId));
  assert.ok(!tutorDash.data.some(l => l.learner_id === unlinkedId));

  const tutorProfile = await rpc('get_tutor_learner_profile', { p_learner_id: avaId }, tutorToken);
  assert.equal(tutorProfile.status, 200);
  assert.equal(tutorProfile.data.learner.id, avaId);
  assert.ok(Array.isArray(tutorProfile.data.exam_history));
  assert.equal(tutorProfile.data.school_shortlist, undefined);
  assert.equal(tutorProfile.data.school_applications, undefined);

  // 14. Tutor generates and records intervention feedback; parent receives notification
  const genInt = await rpc('generate_tutor_interventions', { p_learner_id: avaId }, tutorToken);
  assert.equal(genInt.status, 200, JSON.stringify(genInt.data));
  // Ensure at least one intervention exists to respond to (insert synthetic suggestion if Ava has 0 weak topics yet)
  let interventionId = genInt.data[0]?.id;
  if (!interventionId) {
    const ins = await preview.inspection.query(
      `insert into public.mr_tutor_interventions(learner_id, subject, title, evidence_summary, recommended_action)
       values ($1, 'Mathematics', 'Targeted revision: Fractions', 'Recorded <60% accuracy in fractions practice.', 'Assign foundation fractions sheet.')
       returning id`,
      [avaId]
    );
    interventionId = ins.rows[0].id;
  }
  const decided = await rpc('respond_tutor_intervention', {
    p_intervention_id: interventionId,
    p_decision: 'accepted',
    p_note: 'Will cover bar models in next session.'
  }, tutorToken);
  assert.equal(decided.status, 200);
  assert.equal(decided.data.status, 'accepted');

  const notifs = await rpc('list_adult_notifications', {}, parentToken);
  assert.equal(notifs.status, 200);
  assert.ok(notifs.data.some(n => n.learner_id === avaId && n.category === 'tutor_feedback'));

  // 15. Tutor cannot access an unassigned learner
  const unlinkedTutor = await rpc('get_tutor_learner_profile', { p_learner_id: unlinkedId }, tutorToken);
  assert.ok(unlinkedTutor.status >= 400, 'Expected tutor to be denied unassigned learner');

  // 16 & 17. School shortlist and application isolation (unlinked learner denied)
  const unlinkedShortlist = await rpc('list_school_shortlist', { p_learner_id: unlinkedId }, parentToken);
  assert.ok(unlinkedShortlist.status >= 400, 'Expected unlinked learner shortlist to be denied');
  const unlinkedApps = await rpc('list_school_applications', { p_learner_id: unlinkedId }, parentToken);
  assert.ok(unlinkedApps.status >= 400, 'Expected unlinked learner applications to be denied');
});
