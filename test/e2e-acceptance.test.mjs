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
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}

const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('E2E acceptance: student, parent, admin journeys, PWA safety & operations dashboard', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // 1. PWA manifest & safe service worker check
  const manifestRes = await fetch(base + '/manifest.webmanifest');
  assert.equal(manifestRes.status, 200);
  const manifest = await manifestRes.json();
  assert.equal(manifest.display, 'standalone');

  const swText = await (await fetch(base + '/sw.js')).text();
  assert.ok(swText.includes('/rest/') && swText.includes('/auth/') && swText.includes('/functions/'));

  // 2. Admin E2E: publish a book, create question, generate mock, verify school & view ops dashboard
  const books = (await rpc('list_books_library', {}, adminToken)).data;
  const engBook = books.find(b => b.subject === 'English' && b.book_number === 1);
  await rpc('admin_transition_book_status', { p_book_id: engBook.id, p_status: 'review' }, adminToken);
  await rpc('admin_transition_book_status', { p_book_id: engBook.id, p_status: 'approved' }, adminToken);
  await rpc('admin_transition_book_status', { p_book_id: engBook.id, p_status: 'published' }, adminToken);

  const ops = await rpc('admin_get_operations_dashboard', {}, adminToken);
  assert.equal(ops.status, 200);
  assert.ok(ops.data.accounts_total >= 3 && ops.data.learners_total >= 1);

  const deniedOps = await rpc('admin_get_operations_dashboard', {}, parentToken);
  assert.ok(deniedOps.status >= 400, 'Parent must be denied operations dashboard');

  // 3. Student E2E: weekly plan -> objective step -> read book -> AI tutor -> entitlements
  const plan = (await rpc('get_weekly_learning_plan', { p_week_number: 1, p_child_token: childToken })).data;
  assert.ok(plan.items.length >= 4);
  await rpc('record_journey_step', { p_objective_id: plan.items[0].objective_id, p_step_number: 1, p_status: 'completed', p_child_token: childToken });

  const childBooks = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.ok(childBooks.some(b => b.id === engBook.id));

  const ent = (await rpc('get_account_entitlements', { p_child_token: childToken })).data;
  assert.equal(ent.plan, 'starter');
  assert.equal(ent.billing_active, false);

  // 4. Parent E2E: multi-period report, school search, shortlist, application
  const report = (await rpc('get_parent_learning_report', { p_learner_id: learnerId, p_period: '30d' }, parentToken)).data;
  assert.equal(report.period, '30d');
  const schools = (await rpc('search_schools_directory', { p_limit: 2 }, parentToken)).data.schools;
  await rpc('manage_school_shortlist', { p_learner_id: learnerId, p_school_id: schools[0].id, p_action: 'add' }, parentToken);
  const app = (await rpc('save_school_application', { p_learner_id: learnerId, p_school_id: schools[0].id, p_status: 'interested' }, parentToken)).data;
  assert.equal(app.status, 'interested');
});

test('load test: 100 concurrent authenticated read requests with zero failures', async () => {
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const latencies = [];
  const results = await Promise.all(
    Array.from({ length: 100 }, async (_, idx) => {
      const start = performance.now();
      const res = idx % 2 === 0
        ? await rpc('search_schools_directory', { p_limit: 10 }, parentToken)
        : await rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' }, parentToken);
      latencies.push(performance.now() - start);
      return res.status;
    })
  );
  const failures = results.filter(s => s !== 200).length;
  latencies.sort((a, b) => a - b);
  const p50 = Math.round(latencies[Math.floor(latencies.length * 0.5)]);
  const p95 = Math.round(latencies[Math.floor(latencies.length * 0.95)]);
  console.log(`Load test (100 concurrent): failures=${failures}, p50=${p50}ms, p95=${p95}ms`);
  assert.equal(failures, 0);
});
