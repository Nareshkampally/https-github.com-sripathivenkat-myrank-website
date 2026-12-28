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

test('Phase 18 Textbook Excellence Batch 1: Book 1s upgraded, diagrams & checks added, all books remain draft', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;

  // Verify all 16 books stay draft (never auto-published)
  const booksRes = await rpc('list_books_library', {}, adminToken);
  assert.equal(booksRes.status, 200);
  assert.equal(booksRes.data.length, 16);
  assert.ok(booksRes.data.every(b => b.status === 'draft'));

  // Run lesson excellence check
  const checkRes = await rpc('admin_run_lesson_excellence_check', {}, adminToken);
  assert.equal(checkRes.status, 200);
  assert.equal(checkRes.data.length, 64);

  const book1Lessons = checkRes.data.filter(l => l.book_number === 1);
  assert.equal(book1Lessons.length, 16);
  for (const l of book1Lessons) {
    assert.equal(l.has_objectives, true);
    assert.equal(l.has_diagram, true);
    assert.equal(l.has_worked_example, true);
    assert.equal(l.has_practice_and_check, true);
    assert.equal(l.uses_generic_placeholder, false);
    assert.equal(l.requires_human_review, true);
  }

  // All 64 lessons across Books 1-4 now pass Batch 1-4 standards
  assert.equal(checkRes.data.filter(l => l.uses_generic_placeholder === true).length, 0);
  assert.ok(checkRes.data.every(l => l.has_diagram && l.has_worked_example && l.has_practice_and_check));

  // Non-staff denied
  const denied = await rpc('admin_run_lesson_excellence_check', {}, parentToken);
  assert.ok(denied.status >= 400);
});
