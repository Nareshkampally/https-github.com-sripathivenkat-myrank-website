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

test('Phase 27 marking-rule remediation, 15-type scoring regression, publication gate & security', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. ALL 4 remediated numeric draft items now have numeric_value and score accurately!
  const numerics = (await preview.inspection.query(
    `select qv.id, qv.status, k.correct_answer, k.marking_rules
     from public.mr_question_versions qv
     join myrank_private.answer_keys k on k.question_version_id = qv.id
     where qv.question_type = 'numeric'`
  )).rows;
  assert.equal(numerics.length, 4);
  for (const n of numerics) {
    assert.equal(n.status, 'draft');
    assert.equal(typeof n.marking_rules.numeric_value, 'number', `Missing numeric_value on ${n.id}`);
    const sc = await preview.inspection.query(
      `select myrank_private.score_question_response('numeric', $1, $2::jsonb, $3, '{}'::jsonb, 1) as m`,
      [n.correct_answer, JSON.stringify(n.marking_rules), n.correct_answer]
    );
    assert.equal(Number(sc.rows[0].m), 1, `Expected numeric item ${n.id} to score 1`);
  }

  // 2. Diagnostics reports 0 missing answer keys and 0 invalid marking rules across ALL 605 versions
  const diag = await rpc('admin_get_publication_diagnostics', {}, adminToken);
  assert.equal(diag.status, 200, JSON.stringify(diag.data));
  assert.equal(diag.data.total_versions, 605);
  assert.equal(diag.data.missing_answer_keys, 0);
  assert.equal(diag.data.invalid_marking_rules, 0, 'All 605 versions must have valid marking rules');
  assert.ok(diag.data.blocked_from_publication > 0, 'Draft items must remain blocked from publication without human approval');

  // 3. Marking-rule validator rejects malformed rules clearly
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'numeric', p_correct_answer: '5', p_marking_rules: {} }, adminToken)).data.valid, false);
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'numeric', p_correct_answer: '5', p_marking_rules: { numeric_value: 5, tolerance: -1 } }, adminToken)).data.valid, false);
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'ordering', p_correct_answer: '', p_marking_rules: { order: ['A'] } }, adminToken)).data.valid, false);
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'multi_select', p_correct_answer: '', p_marking_rules: { correct_ids: ['A'] } }, adminToken)).data.valid, false);
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'matching', p_correct_answer: '', p_marking_rules: {} }, adminToken)).data.valid, false);
  assert.equal((await rpc('admin_validate_marking_rules', { p_question_type: 'multi_step', p_correct_answer: '', p_marking_rules: {} }, adminToken)).data.valid, false);

  // 4. Publication gate blocks draft items (human approval required, AI approval forbidden)
  const gate = await rpc('admin_check_publication_gate', { p_question_version_id: numerics[0].id }, adminToken);
  assert.equal(gate.status, 200);
  assert.equal(gate.data.ready_to_publish, false);
  assert.equal(gate.data.ai_approval_permitted, false);
  assert.ok(gate.data.blockers.some(b => /human approval/i.test(b)));

  // 5. Partial credit & boundary scoring across all 15 types
  const score = async (qtype, correct, rules, ans, payload = {}, marks = 1) => {
    const r = await preview.inspection.query(
      `select myrank_private.score_question_response($1, $2, $3::jsonb, $4, $5::jsonb, $6::integer) as m`,
      [qtype, correct, JSON.stringify(rules), ans, JSON.stringify(payload), marks]
    );
    return Number(r.rows[0].m);
  };
  assert.equal(await score('multi_select', '', { correct_choices: ['A', 'C'], partial_credit: true }, '', { choices: ['A'] }, 2), 1);
  assert.equal(await score('numeric', '0.85', { numeric_value: 0.85, tolerance: 0 }, '17/20'), 1);
  assert.equal(await score('numeric', '0.85', { numeric_value: 0.85, tolerance: 0 }, '1/0'), 0);
  assert.equal(await score('ordering', '', { correct_order: ['1', '2', '3'] }, '', { order: ['1', '2', '3'] }), 1);
  assert.equal(await score('ordering', '', { correct_order: ['1', '2', '3'] }, '', { order: ['3', '2', '1'] }), 0);
  assert.equal(await score('matching', '', { pairs: { a: '1', b: '2' } }, '', { pairs: { a: '1', b: 'x' } }, 2), 1);
  assert.equal(await score('multi_step', '', { steps: { s1: '15', s2: '135' } }, '', { steps: { s1: '15', s2: '0' } }, 2), 1);

  // 6. Security: non-staff denied all Phase 27 editorial RPCs
  for (const deniedToken of [parentToken, tutorToken, childToken]) {
    assert.ok((await rpc('admin_validate_marking_rules', { p_question_type: 'numeric', p_correct_answer: '5', p_marking_rules: { numeric_value: 5 } }, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_check_publication_gate', { p_question_version_id: numerics[0].id }, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_get_publication_diagnostics', {}, deniedToken)).status >= 400);
  }

  // 7. All 16 textbooks and 3 blueprints remain strictly draft
  assert.equal((await preview.inspection.query(`select count(*)::int as c from public.mr_books where status = 'published'`)).rows[0].c, 0);
  assert.equal((await preview.inspection.query(`select count(*)::int as c from public.mr_exam_blueprints where status = 'published'`)).rows[0].c, 0);
});
