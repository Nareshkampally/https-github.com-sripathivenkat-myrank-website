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

test('Phase 11 advanced examinations: config, attempt lifecycle, analytics, parent/tutor visibility, expiry & isolation', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // Bootstrap and pick a published paper
  const boot = (await rpc('app_bootstrap', { p_child_token: childToken })).data;
  const paper = boot.papers.find(p => p.kind === 'mock' || p.assessment?.kind === 'mock') || boot.papers[0];
  assert.ok(paper?.id, 'Expected at least one published paper');
  const examMode = (paper.kind === 'mock' || paper.assessment?.kind === 'mock') ? 'timed' : 'practice';

  // Admin configures examination metadata (Stage 2 & Stage 9)
  const cfg = await rpc('admin_configure_examination', {
    p_paper_id: paper.id,
    p_exam_category: 'full_mock',
    p_format_label: '11+ GL Assessment Style',
    p_instructions: 'Answer all questions carefully. Unanswered questions score 0.',
    p_sections: [{ title: 'Section A', first_position: 1, last_position: 5, duration_seconds: 900 }],
    p_auto_submit: true,
    p_allow_back_navigation: true
  }, adminToken);
  assert.equal(cfg.status, 200);
  assert.equal(cfg.data.exam_category, 'full_mock');
  assert.equal(cfg.data.auto_submit, true);

  // 1. Student starts an assessment
  const started = await rpc('start_attempt', {
    p_learner_id: learnerId,
    p_paper_id: paper.id,
    p_mode: examMode,
    p_child_token: childToken
  }, childToken);
  assert.equal(started.status, 200, JSON.stringify(started.data));
  const attemptId = started.data.attempt.id;
  const questions = started.data.questions;
  assert.ok(questions.length >= 2, 'Expected multiple questions in assessment');

  // 14. Answer keys cannot be accessed before submission
  assert.equal(questions[0].correct_answer, undefined);
  assert.equal(questions[0].explanation, undefined);
  const preAnalytics = await rpc('get_attempt_analytics', {
    p_attempt_id: attemptId,
    p_child_token: childToken
  }, childToken);
  assert.ok(preAnalytics.status >= 400, 'Expected analytics to be rejected before submission');

  // 2 & 3. Student answers questions and navigates/updates an answer
  const q1 = questions[0];
  const q2 = questions[1];
  const save1 = await rpc('save_answer', {
    p_attempt_id: attemptId,
    p_question_version_id: q1.id,
    p_answer: 'A',
    p_revision: 1,
    p_child_token: childToken
  }, childToken);
  assert.equal(save1.status, 200);

  // Navigate to q2 and save, then navigate back and update q1 with revision 2
  const save2 = await rpc('save_answer', {
    p_attempt_id: attemptId,
    p_question_version_id: q2.id,
    p_answer: 'B',
    p_revision: 1,
    p_child_token: childToken
  }, childToken);
  assert.equal(save2.status, 200);

  const update1 = await rpc('save_answer', {
    p_attempt_id: attemptId,
    p_question_version_id: q1.id,
    p_answer: 'C',
    p_revision: 2,
    p_child_token: childToken
  }, childToken);
  assert.equal(update1.status, 200);

  // 4. Student marks a question for review / later revision
  const flagged = await rpc('toggle_saved_question', {
    p_question_version_id: q2.id,
    p_note: 'Marked for review during timed exam',
    p_child_token: childToken
  }, childToken);
  assert.equal(flagged.status, 200);

  // 5 & 6. Student submits assessment and system calculates score server-side
  const submitted = await rpc('submit_attempt', {
    p_attempt_id: attemptId,
    p_request_id: crypto.randomUUID(),
    p_child_token: childToken
  }, childToken);
  assert.equal(submitted.status, 200);
  assert.equal(submitted.data.attempt.status, 'submitted');
  assert.equal(typeof submitted.data.attempt.raw_score, 'number');
  assert.equal(typeof submitted.data.attempt.max_score, 'number');

  // 7, 8 & 9. Student receives results, reviews explanations, and sees weak/recommended revision topics
  const analytics = await rpc('get_attempt_analytics', {
    p_attempt_id: attemptId,
    p_child_token: childToken
  }, childToken);
  assert.equal(analytics.status, 200);
  assert.equal(analytics.data.attempt_id, attemptId);
  assert.equal(typeof analytics.data.percentage, 'number');
  assert.equal(
    analytics.data.correct_count + analytics.data.incorrect_count + analytics.data.unanswered_count,
    questions.length
  );
  assert.ok(Array.isArray(analytics.data.by_skill));
  assert.ok(Array.isArray(analytics.data.recommended_revision_topics));

  const postAttempt = await rpc('get_attempt', {
    p_attempt_id: attemptId,
    p_child_token: childToken
  }, childToken);
  assert.equal(postAttempt.status, 200);
  assert.ok(postAttempt.data.result.items.some(q => 'explanation' in q || 'correct_answer' in q));

  // 10. Parent sees permitted assessment summary & history
  const parentHist = await rpc('list_examination_history', { p_learner_id: learnerId }, parentToken);
  assert.equal(parentHist.status, 200);
  assert.ok(parentHist.data.some(h => h.attempt_id === attemptId));

  // 11. Tutor sees permitted learner information & history
  const tutorHist = await rpc('list_examination_history', { p_learner_id: learnerId }, tutorToken);
  assert.equal(tutorHist.status, 200);
  assert.ok(tutorHist.data.some(h => h.attempt_id === attemptId));

  // 12. Expired examination is handled correctly (rejects late answer saves, allows server-side auto-submit)
  const expStarted = await rpc('start_attempt', {
    p_learner_id: learnerId,
    p_paper_id: paper.id,
    p_mode: examMode,
    p_child_token: childToken
  }, childToken);
  assert.equal(expStarted.status, 200);
  const expAttemptId = expStarted.data.attempt.id;
  await preview.inspection.query(
    `update public.mr_attempts set deadline_at = now() - interval '5 minutes' where id = $1`,
    [expAttemptId]
  );
  const lateSave = await rpc('save_answer', {
    p_attempt_id: expAttemptId,
    p_question_version_id: q1.id,
    p_answer: 'A',
    p_revision: 1,
    p_child_token: childToken
  }, childToken);
  assert.ok(lateSave.status >= 400, 'Expected late save after deadline_at to be rejected');

  const autoSub = await rpc('submit_attempt', {
    p_attempt_id: expAttemptId,
    p_request_id: crypto.randomUUID(),
    p_child_token: childToken
  }, childToken);
  assert.equal(autoSub.status, 200);
  assert.equal(autoSub.data.attempt.status, 'submitted');

  // 13. A second learner cannot access another learner's attempt
  const learner2Id = preview.learners.leo.id;
  const child2Res = await rpc('open_child_session', { p_learner_id: learner2Id }, parentToken);
  assert.equal(child2Res.status, 200);
  const child2Token = child2Res.data.token;

  const crossRead = await rpc('get_attempt', {
    p_attempt_id: attemptId,
    p_child_token: child2Token
  }, child2Token);
  assert.ok(crossRead.status >= 400, 'Expected cross-learner get_attempt to be denied');

  const crossAnalytics = await rpc('get_attempt_analytics', {
    p_attempt_id: attemptId,
    p_child_token: child2Token
  }, child2Token);
  assert.ok(crossAnalytics.status >= 400, 'Expected cross-learner get_attempt_analytics to be denied');

  // Stage 9: Admin metrics and paper retirement
  const metrics = await rpc('admin_get_assessment_metrics', {}, adminToken);
  assert.equal(metrics.status, 200);
  assert.ok(metrics.data.some(m => m.paper_id === paper.id && Number(m.submitted_attempts) >= 2));

  const retired = await rpc('admin_retire_paper', { p_paper_id: paper.id }, adminToken);
  assert.equal(retired.status, 200);
  assert.equal(retired.data.status, 'withdrawn');
});
