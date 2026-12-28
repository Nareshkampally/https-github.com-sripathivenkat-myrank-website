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

test('Phase 18 Batch 3 (Book 3 Advanced Skills): 16 lessons completed, diagrams verified, all 16 books draft', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;

  // 1. All 16 books remain draft
  const books = (await rpc('list_books_library', {}, adminToken)).data;
  assert.equal(books.length, 16);
  assert.ok(books.every(b => b.status === 'draft'));

  // 2. Book 3 lesson excellence audit across all 16 Advanced lessons
  const check = (await rpc('admin_run_lesson_excellence_check', {}, adminToken)).data;
  const book3Lessons = check.filter(l => l.book_number === 3);
  assert.equal(book3Lessons.length, 16);
  for (const l of book3Lessons) {
    assert.equal(l.has_objectives, true);
    assert.equal(l.has_diagram, true);
    assert.equal(l.has_worked_example, true);
    assert.equal(l.has_practice_and_check, true);
    assert.equal(l.uses_generic_placeholder, false);
    assert.equal(l.requires_human_review, true);
  }

  // 3. Inspect actual stored blocks & diagram kinds for Book 3 across all 4 subjects
  const stored = await preview.inspection.query(`
    select b.subject, c.chapter_number, l.title,
           count(blk.id)::int as block_count,
           array_agg(blk.block_type order by blk.position) as block_types,
           max(case when blk.block_type = 'diagram' then blk.content->>'kind' end) as diagram_kind
    from public.mr_books b
    join public.mr_book_chapters c on c.book_id = b.id
    join public.mr_book_lessons l on l.chapter_id = c.id
    join public.mr_book_content_blocks blk on blk.lesson_id = l.id
    where b.book_number = 3
    group by b.subject, c.chapter_number, l.title
    order by b.subject, c.chapter_number
  `);
  assert.equal(stored.rows.length, 16);
  const supportedKinds = new Set([
    'ratio_bars', 'balance_scale', 'number_line', 'bar_chart',
    'concept_map', 'vr_cipher', 'nvr_rotation', 'nvr_matrix', 'nvr_net', 'geometry_rect'
  ]);
  for (const row of stored.rows) {
    assert.equal(row.block_count, 8);
    assert.deepEqual(row.block_types, [
      'heading', 'paragraph', 'diagram', 'worked_example',
      'practice_question', 'warning', 'knowledge_check', 'revision_summary'
    ]);
    assert.ok(supportedKinds.has(row.diagram_kind), `Unsupported diagram kind: ${row.diagram_kind}`);
  }
});
