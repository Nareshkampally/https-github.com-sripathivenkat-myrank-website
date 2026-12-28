import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';
import { QUESTION_TYPES, renderPromptExtras, renderQuestionInput } from '../public/question-renderers.js';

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

test('Phase 26 interactive renderer audit: all 15 question types render cleanly without [object Object]', () => {
  assert.equal(QUESTION_TYPES.length, 15);
  for (const [qtype] of QUESTION_TYPES) {
    const sample = {
      question_type: qtype,
      instructions: `Test instructions for ${qtype}`,
      options: qtype === 'ordering'
        ? [{ id: 'A', text: 'First step' }, { id: 'B', text: 'Second step' }, { id: 'C', text: 'Third step' }]
        : [{ id: 'A', text: 'Option A' }, { id: 'B', text: 'Option B' }, { id: 'C', text: 'Option C' }, { id: 'D', text: 'Option D' }],
      answer_config: qtype === 'matching'
        ? { pairs: { rapid: 'swift', calm: 'peaceful' } }
        : qtype === 'multi_step'
          ? { steps: { 'Step 1': '15', 'Step 2': '135' } }
          : qtype === 'numeric'
            ? { tolerance: 0, unit: '£' }
            : {},
      prompt_blocks: qtype === 'table_question'
        ? [{ type: 'table', rows: [['Col1', 'Col2'], ['1', '2']] }]
        : qtype === 'diagram_question'
          ? [{ type: 'diagram', kind: 'nvr_reflection', caption: 'Reflection diagram' }]
          : []
    };
    const extras = renderPromptExtras(sample);
    const input = renderQuestionInput(sample, '');
    assert.ok(extras.includes(`Test instructions for ${qtype}`), `Missing instructions for ${qtype}`);
    assert.ok(input.length > 20, `Empty input HTML for ${qtype}`);
    assert.equal(input.includes('[object Object]'), false, `Object leak in renderer for ${qtype}`);
  }
});

test('Phase 26 question diversity, blueprints, server-side scoring & security', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. 16 new Phase 26 draft questions added; total 605 versions; published stays 128 text_mcq
  const added = (await preview.inspection.query(
    `select q.subject, qv.question_type, qv.status
     from public.mr_question_versions qv
     join public.mr_questions q on q.id = qv.question_id
     where qv.provenance like 'Phase 26 original diverse%'`
  )).rows;
  assert.equal(added.length, 16, `Expected 16 Phase 26 draft items, got ${added.length}`);
  assert.ok(added.every(r => r.status === 'draft'), 'All Phase 26 questions must stay draft');
  assert.equal(added.filter(r => r.subject === 'Mathematics').length, 6);
  assert.equal(added.filter(r => r.subject === 'English').length, 6);
  assert.equal(added.filter(r => r.subject === 'Verbal Reasoning').length, 2);
  assert.equal(added.filter(r => r.subject === 'Non-Verbal Reasoning').length, 2);

  // 2. Quality dashboard RPC verifies published vs draft types & 3 draft blueprints
  const dash = await rpc('admin_get_phase26_quality_dashboard', {}, adminToken);
  assert.equal(dash.status, 200, JSON.stringify(dash.data));
  assert.equal(dash.data.published_versions, 128);
  assert.equal(dash.data.draft_versions, 477);
  assert.equal(dash.data.published_types.length, 1);
  assert.equal(dash.data.published_types[0].question_type, 'text_mcq');
  assert.ok(dash.data.draft_types.length >= 12, `Expected >=12 draft question types, got ${dash.data.draft_types.length}`);
  assert.equal(dash.data.papers_published_count, 19);
  assert.equal(dash.data.blueprints.length, 3);
  assert.ok(dash.data.blueprints.every(b => b.status === 'draft'));

  // 3. Deterministic server-side scoring checks (representative non-MCQ formats)
  const score = async (qtype, answer, payload, correct, rules, marks = 1) => {
    const r = await preview.inspection.query(
      `select myrank_private.score_question_response($1, $2, $3::jsonb, $4, $5::jsonb, $6::integer) as m`,
      [qtype, correct, JSON.stringify(rules), answer, JSON.stringify(payload), marks]
    );
    return Number(r.rows[0].m);
  };
  assert.equal(await score('text_mcq', 'C', {}, 'C', {}), 1);
  assert.equal(await score('text_mcq', 'A', {}, 'C', {}), 0);
  assert.equal(await score('numeric', '0.85', {}, '0.85', { numeric_value: 0.85, tolerance: 0 }), 1);
  assert.equal(await score('numeric', '17/20', {}, '0.85', { numeric_value: 0.85, tolerance: 0 }), 1);
  assert.equal(await score('numeric', '0.90', {}, '0.85', { numeric_value: 0.85, tolerance: 0 }), 0);
  assert.equal(await score('short_text', 'resolute', {}, 'resolute', { acceptable_answers: ['resolute'], case_sensitive: false }), 1);
  assert.equal(await score('sequence', '96', {}, '96', { acceptable_answers: ['96'], case_sensitive: false }), 1);
  assert.equal(await score('math_expression', 'x=9', {}, '9', { acceptable_answers: ['9', 'x=9'], case_sensitive: false }), 1);
  assert.equal(await score('multi_step', '', { steps: { 'Length (cm)': '15', 'Area (cm²)': '135' } }, '', { steps: { 'Length (cm)': '15', 'Area (cm²)': '135' } }, 2), 2);
  assert.equal(await score('matching', '', { pairs: { rapid: 'swift', calm: 'peaceful' } }, '', { pairs: { rapid: 'swift', calm: 'peaceful' } }, 2), 2);

  // 4. Security: non-staff denied Phase 26 dashboard
  for (const deniedToken of [parentToken, tutorToken, childToken]) {
    assert.ok((await rpc('admin_get_phase26_quality_dashboard', {}, deniedToken)).status >= 400);
  }

  // 5. All 16 textbooks remain strictly draft
  const pubBooks = (await preview.inspection.query(`select count(*)::int as c from public.mr_books where status = 'published'`)).rows[0].c;
  assert.equal(pubBooks, 0);
});
