import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';
import { renderMathText, sanitizeSvg } from '../public/math-render.js';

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

async function publishAdvanced(adminToken, payload) {
  const created = await rpc('admin_save_advanced_question', payload, adminToken);
  assert.equal(created.status, 200);
  const qvId = created.data.version.id;
  const subRes = await rpc('submit_question_for_review', { p_version_id: qvId }, adminToken);
  assert.equal(subRes.status, 200, JSON.stringify(subRes.data));
  const revRes = await rpc('review_question', {
    p_version_id: qvId,
    p_approve: true,
    p_checks: { accuracy: true, answer: true, explanation: true, age_appropriate: true, rights: true, accessibility: true },
    p_note: 'Verified for Phase 4 test'
  }, adminToken);
  assert.equal(revRes.status, 200, JSON.stringify(revRes.data));
  const pubRes = await rpc('publish_question', { p_version_id: qvId }, adminToken);
  assert.equal(pubRes.status, 200, JSON.stringify(pubRes.data));
  return qvId;
}

test('advanced question engine: math, passages, matching, multi-select, bulk import & deterministic scoring', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // 1. Math notation & SVG sanitisation
  const mathHtml = renderMathText('Solve $\\frac{3}{4} + \\frac{1}{8}$ <script>alert(1)</script>');
  assert.ok(mathHtml.includes('math-frac') && !mathHtml.includes('<script>'));
  assert.equal(sanitizeSvg('<svg><script>evil()</script></svg>'), '');

  // 2. Passage & SVG diagram assets
  const passage = (await rpc('admin_save_passage', {
    p_title: 'The Observatory',
    p_subject: 'English',
    p_body_blocks: [{ text: 'Leo adjusted the brass telescope before dawn.' }]
  }, adminToken)).data;
  assert.ok(passage.id);

  const media = await rpc('admin_save_media_asset', {
    p_title: 'Right Triangle',
    p_alt_text: 'A right triangle with base 3 and height 4',
    p_svg_markup: '<svg viewBox="0 0 100 100"><polygon points="10,90 90,90 10,10"/></svg>'
  }, adminToken);
  assert.equal(media.status, 200);

  // 3. Author & publish numeric (fraction), multi_select (partial credit), ordering, matching, passage_question
  const qNum = await publishAdvanced(adminToken, {
    p_subject: 'Mathematics',
    p_skill: 'Fractions',
    p_stem: 'What is $\\frac{3}{4}$ as a decimal?',
    p_question_type: 'numeric',
    p_marking_rules: { numeric_value: 0.75, tolerance: 0.01, acceptable_answers: ['3/4'] },
    p_explanation: '3 divided by 4 equals 0.75.',
    p_marks: 2
  });

  const qMulti = await publishAdvanced(adminToken, {
    p_subject: 'Verbal Reasoning',
    p_skill: 'Synonyms',
    p_stem: 'Select the TWO words closest in meaning to "rapid".',
    p_question_type: 'multi_select',
    p_options: ['swift', 'slow', 'quick', 'heavy'],
    p_marking_rules: { correct_choices: ['A', 'C'], partial_credit: true },
    p_explanation: 'Both swift and quick mean fast.',
    p_marks: 2
  });

  const qMatch = await publishAdvanced(adminToken, {
    p_subject: 'Non-Verbal Reasoning',
    p_skill: 'Transformations',
    p_stem: 'Match each transformation to its effect.',
    p_question_type: 'matching',
    p_answer_config: { prompts: ['90° clockwise', 'Mirror'], choices: ['Quarter turn', 'Reflection'] },
    p_marking_rules: { pairs: { '90° clockwise': 'Quarter turn', 'Mirror': 'Reflection' } },
    p_explanation: 'A 90-degree turn is a quarter turn; a mirror produces a reflection.',
    p_marks: 2
  });

  const qPass = await publishAdvanced(adminToken, {
    p_subject: 'English',
    p_skill: 'Comprehension',
    p_stem: 'What did Leo adjust?',
    p_question_type: 'passage_question',
    p_passage_id: passage.id,
    p_options: [{ id: 'A', text: 'A compass' }, { id: 'B', text: 'A telescope' }, { id: 'C', text: 'A lantern' }, { id: 'D', text: 'A map' }],
    p_correct_answer: 'B',
    p_explanation: 'The passage states Leo adjusted the brass telescope.',
    p_marks: 1
  });

  // 4. Create mixed-type paper, start attempt, save answers & verify deterministic server score (2 + 1 + 2 + 1 = 6 / 7)
  const paperRes = await rpc('create_paper', {
    p_title: 'Mixed 11+ Advanced Check',
    p_subject: 'Mathematics',
    p_description: 'Mixed format paper',
    p_duration_minutes: 15,
    p_question_version_ids: [qNum, qMulti, qMatch, qPass]
  }, adminToken);
  assert.equal(paperRes.status, 200, JSON.stringify(paperRes.data));
  const paper = paperRes.data;

  const attemptRes = await rpc('start_attempt', {
    p_learner_id: learnerId,
    p_paper_id: paper.id,
    p_mode: 'independent',
    p_child_token: childToken
  });
  assert.equal(attemptRes.status, 200, JSON.stringify(attemptRes.data));
  const attempt = attemptRes.data;
  assert.equal(attempt.attempt.max_score, 7);

  await rpc('save_answer', { p_attempt_id: attempt.attempt.id, p_question_version_id: qNum, p_answer: '3/4', p_revision: 1, p_child_token: childToken });
  await rpc('save_answer', { p_attempt_id: attempt.attempt.id, p_question_version_id: qMulti, p_answer: JSON.stringify({ choices: ['A'] }), p_revision: 1, p_child_token: childToken });
  await rpc('save_answer', { p_attempt_id: attempt.attempt.id, p_question_version_id: qMatch, p_answer: JSON.stringify({ pairs: { '90° clockwise': 'Quarter turn', 'Mirror': 'Reflection' } }), p_revision: 1, p_child_token: childToken });
  await rpc('save_answer', { p_attempt_id: attempt.attempt.id, p_question_version_id: qPass, p_answer: 'B', p_revision: 1, p_child_token: childToken });

  const submitted = (await rpc('submit_attempt', {
    p_attempt_id: attempt.attempt.id,
    p_request_id: crypto.randomUUID(),
    p_child_token: childToken
  })).data;
  assert.equal(submitted.attempt.raw_score, 6);

  // 5. Bulk import enters draft status, detects duplicates, and rejects invalid rows
  const importRes = (await rpc('admin_import_questions_batch', {
    p_filename: 'sample.csv',
    p_rows: [
      { subject: 'Mathematics', skill: 'Percentages', question_type: 'numeric', stem: 'What is 25% of 80?', correct_answer: '20', marking_rules: { numeric_value: 20 }, explanation: '25% is one quarter; 80 / 4 = 20.' },
      { subject: 'Mathematics', skill: 'Percentages', question_type: 'numeric', stem: 'What is 25% of 80?', correct_answer: '20', marking_rules: { numeric_value: 20 }, explanation: 'Duplicate stem should reject.' },
      { subject: 'InvalidSubject', skill: 'Test', stem: 'Bad row', explanation: 'Invalid' }
    ]
  }, adminToken)).data;
  assert.equal(importRes.imported_count, 1);
  assert.equal(importRes.rejected_rows.length, 2);

  // Unauthorised parent cannot import
  const unauthImport = await rpc('admin_import_questions_batch', { p_filename: 'x.csv', p_rows: [] }, parentToken);
  assert.ok(unauthImport.status >= 400);
});
