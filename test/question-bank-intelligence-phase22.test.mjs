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

test('Phase 22 Question Bank Expansion & Assessment Intelligence: 16 drafts added, dashboard, dedup selector & security', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;

  // 1. All 16 textbooks remain draft
  const books = (await rpc('list_books_library', {}, adminToken)).data;
  assert.equal(books.length, 16);
  assert.ok(books.every(b => b.status === 'draft'));

  // 2. Question Bank Intelligence dashboard reflects the 16 new Phase 22 drafts (553 + 16 = 569 versions)
  const dash = await rpc('admin_get_question_bank_dashboard', {}, adminToken);
  assert.equal(dash.status, 200);
  assert.ok(dash.data.total_versions >= 569);
  assert.equal(dash.data.published_versions, 128);
  assert.ok(dash.data.draft_versions >= 441);
  assert.equal(dash.data.missing_explanations, 0);
  assert.equal(dash.data.distinct_question_duplicates, 1);
  assert.equal(dash.data.version_history_pairs, 24);

  // 3. New Phase 22 questions stay strictly draft (never auto-published)
  const p22 = await preview.inspection.query(`
    select status, count(*)::int as cnt
    from public.mr_question_versions
    where provenance like 'Phase 22 original%'
    group by status
  `);
  assert.equal(p22.rows.length, 1);
  assert.equal(p22.rows[0].status, 'draft');
  assert.equal(p22.rows[0].cnt, 16);

  // 4. Non-staff denied admin dashboard
  const deniedDash = await rpc('admin_get_question_bank_dashboard', {}, parentToken);
  assert.ok(deniedDash.status >= 400);

  // 5. Intelligent practice selector returns distinct stems without answer keys
  const set = await rpc('select_intelligent_practice_set', {
    p_subject: 'Mathematics',
    p_limit: 5,
    p_child_token: childToken
  }, childToken);
  assert.equal(set.status, 200);
  assert.ok(set.data.length >= 1);
  const stems = set.data.map(q => q.stem.trim().toLowerCase());
  assert.equal(new Set(stems).size, stems.length, 'Expected distinct question stems');
  for (const q of set.data) {
    assert.equal(q.correct_answer, undefined);
    assert.equal(q.explanation, undefined);
  }

  // 6. Invalid child token rejected
  const bad = await rpc('select_intelligent_practice_set', {
    p_subject: 'Mathematics',
    p_child_token: 'invalid-token'
  }, 'invalid-token');
  assert.ok(bad.status >= 400);
});
