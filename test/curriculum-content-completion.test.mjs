import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
import { createTestTransport } from './http-transport.mjs';

const preview = await createLocalPreview();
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

test('Phase 9: 36-week 4-subject curriculum, 16 books with 4 chapters each, quality checks & student navigation', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. All 36 weeks have distinct themes and 4-subject objectives (144 total)
  const overview = (await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week', p_child_token: childToken })).data;
  assert.equal(overview.phases.length, 5);
  assert.equal(overview.weeks.length, 36);
  assert.equal(overview.objectives.length, 144);
  const week18 = overview.weeks.find(w => w.week_number === 18);
  assert.ok(!/^Week \d+$/.test(week18.title), 'Week 18 must have a real theme title');

  // 2. Editorial completion dashboard shows 36/36 four-subject weeks & 16 books with 4 chapters each
  const dash = (await rpc('admin_get_content_completion_dashboard', {}, adminToken)).data;
  assert.equal(dash.curriculum.total_weeks, 36);
  assert.equal(dash.curriculum.weeks_with_all_4_subjects, 36);
  assert.equal(dash.books.length, 16);
  assert.ok(dash.books.every(b => b.chapters >= 4 && b.lessons >= 4 && b.status === 'draft'));

  // 3. Automated quality check passes on seeded 4-chapter Book 1 (mapped to Week 1 & Week 2)
  const mathBook1 = dash.books.find(b => b.subject === 'Mathematics' && b.book_number === 1);
  const qc = (await rpc('admin_run_content_quality_check', { p_target_kind: 'book', p_target_id: mathBook1.id }, adminToken)).data;
  assert.equal(qc.passed, true);
  assert.equal(qc.score, 100);

  // 4. Draft books remain hidden from students; weekly planner connects to Week 2 objectives
  const childBooks = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.equal(childBooks.length, 0);

  const week2Plan = (await rpc('get_weekly_learning_plan', { p_week_number: 2, p_child_token: childToken })).data;
  assert.equal(week2Plan.items.length, 4);
});
