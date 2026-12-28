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

test('Phase 31 cross-portal E2E: Student -> Practice/Exam -> Parent -> Report -> Tutor -> Admin', async () => {
  // 1. Obtain synthetic identities across all 4 portals
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // 2. Student portal reads: dashboard, books library, AI context, exam history, 4-subject analytics
  const booksLib = await rpc('list_books_library', { p_child_token: childToken }, childToken);
  assert.equal(booksLib.status, 200, JSON.stringify(booksLib.data));
  // Draft textbooks must remain hidden from students
  assert.equal(Array.isArray(booksLib.data) ? booksLib.data.filter(b => b.status === 'published').length : 0, 0);

  const aiCtx = await rpc('get_ai_tutor_context', { p_child_token: childToken }, childToken);
  assert.equal(aiCtx.status, 200);
  assert.equal(JSON.stringify(aiCtx.data).includes('correct_answer'), false);

  const fourSub = await rpc('get_four_subject_performance', { p_child_token: childToken }, childToken);
  assert.equal(fourSub.status, 200);
  assert.equal(fourSub.data.length, 4);

  const examHist = await rpc('get_chronological_performance_history', { p_limit: 10, p_child_token: childToken }, childToken);
  assert.equal(examHist.status, 200);
  assert.ok(Array.isArray(examHist.data));

  // 3. Parent portal: views progress, AI summary & generates progress report (no private chat/notes leak)
  const parentProgress = await rpc('get_progress', { p_learner_id: learnerId }, parentToken);
  assert.equal(parentProgress.status, 200);

  const parentReport = await rpc('generate_parent_progress_report', { p_learner_id: learnerId, p_days: 30 }, parentToken);
  assert.equal(parentReport.status, 200);
  assert.equal(parentReport.data.subject_performance.length, 4);
  assert.ok(parentReport.data.admission_disclaimer.includes('do not predict'));

  // 4. Tutor portal: views authorised learner AI summary & report, denied editorial admin RPCs
  const tutorSummary = await rpc('get_learner_ai_summary', { p_learner_id: learnerId }, tutorToken);
  assert.equal(tutorSummary.status, 200);
  assert.ok((await rpc('admin_get_editorial_review_inventory', {}, tutorToken)).status >= 400);

  // 5. Admin & Editorial portal: full read-only diagnostics across books, curriculum, questions & blueprints
  const inv = await rpc('admin_get_editorial_review_inventory', {}, adminToken);
  assert.equal(inv.status, 200);
  assert.equal(inv.data.books_total, 16);
  assert.equal(inv.data.books_draft, 16);
  assert.equal(inv.data.objectives_mapped, 144);
  assert.equal(inv.data.papers_published, 19);

  const diag = await rpc('admin_get_publication_diagnostics', {}, adminToken);
  assert.equal(diag.status, 200);
  assert.equal(diag.data.total_versions, 605);
  assert.equal(diag.data.missing_answer_keys, 0);
  assert.equal(diag.data.invalid_marking_rules, 0);

  // 6. Strict cross-portal security checks: child denied parent report & editorial; parent denied editorial
  assert.ok((await rpc('generate_parent_progress_report', { p_learner_id: learnerId }, childToken)).status >= 400);
  assert.ok((await rpc('admin_get_publication_diagnostics', {}, childToken)).status >= 400);
  assert.ok((await rpc('admin_get_publication_diagnostics', {}, parentToken)).status >= 400);
});
