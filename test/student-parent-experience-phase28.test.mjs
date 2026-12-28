import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview({ inspection: true });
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
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('Phase 28 four-subject analytics, chronological history, parent report & privacy isolation', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const avaId = childSess.learner.id;
  const leoId = preview.learners.leo.id;
  const leoToken = (await rpc('open_child_session', { p_learner_id: leoId }, parentToken)).data.token;

  // 1. Four-subject analytics returns all 4 subjects, excludes unsubmitted attempts, zero answer keys
  const four = await rpc('get_four_subject_performance', { p_child_token: childToken }, childToken);
  assert.equal(four.status, 200, JSON.stringify(four.data));
  assert.equal(four.data.length, 4);
  for (const s of four.data) {
    if (s.questions_attempted === 0) {
      assert.equal(s.insufficient_data, true);
      assert.equal(s.accuracy, null);
      assert.equal(s.status_label, 'Not enough data yet');
    } else {
      assert.equal(s.insufficient_data, false);
      assert.ok(s.accuracy >= 0 && s.accuracy <= 100);
    }
  }
  assert.equal(JSON.stringify(four.data).includes('correct_answer'), false);

  // 2. Chronological history distinguishes mock_exam vs practice and excludes answer keys
  const hist = await rpc('get_chronological_performance_history', { p_limit: 10, p_child_token: childToken }, childToken);
  assert.equal(hist.status, 200, JSON.stringify(hist.data));
  assert.ok(Array.isArray(hist.data));
  for (const row of hist.data) {
    assert.ok(['mock_exam', 'practice'].includes(row.attempt_kind));
  }
  assert.equal(JSON.stringify(hist.data).includes('correct_answer'), false);

  // Record a private AI chat message to verify parent report never leaks it
  await rpc('record_ai_tutor_turn', {
    p_subject: 'Mathematics',
    p_mode: 'explain',
    p_user_message: 'SECRET_PRIVATE_CHAT_P28_XYZ',
    p_tutor_reply: 'Private reply text.',
    p_child_token: childToken
  }, childToken);

  // 3. Parent & Tutor can download progress report with honest disclaimers and NO private chat leak
  for (const roleToken of [parentToken, tutorToken]) {
    const rep = await rpc('generate_parent_progress_report', { p_learner_id: avaId, p_days: 30 }, roleToken);
    assert.equal(rep.status, 200, JSON.stringify(rep.data));
    assert.equal(rep.data.subject_performance.length, 4);
    assert.ok(Array.isArray(rep.data.examination_history));
    assert.ok(rep.data.admission_disclaimer.includes('do not predict'));
    assert.equal(JSON.stringify(rep.data).includes('SECRET_PRIVATE_CHAT_P28_XYZ'), false);
  }

  // 4. Child tokens cannot invoke adult progress report RPC; cross-learner analytics denied
  assert.ok((await rpc('generate_parent_progress_report', { p_learner_id: avaId }, childToken)).status >= 400);
  assert.ok((await rpc('get_four_subject_performance', { p_learner_id: avaId, p_child_token: leoToken }, leoToken)).status >= 400);

  // 5. All 16 textbooks remain strictly draft
  assert.equal((await preview.inspection.query(`select count(*)::int as c from public.mr_books where status = 'published'`)).rows[0].c, 0);
});
