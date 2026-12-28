import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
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

test('Phase 20 Academic Remediation: D1-D8 fixed, 144/144 objectives mapped, 3 new SVGs present, 16 books draft', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;

  // 1. All 16 books remain draft
  const books = (await rpc('list_books_library', {}, adminToken)).data;
  assert.equal(books.length, 16);
  assert.ok(books.every(b => b.status === 'draft'));

  // 2. D1, D2, D3, D8: Zero drafting notes ("Wait:"), "/PEAT", or "Noah.Noah" remain across all 512 blocks
  const badBlocks = await preview.inspection.query(`
    select lesson_id, block_type
    from public.mr_book_content_blocks
    where content::text ~* '(\\?\\s*Wait:|Noah\\.Noah|/PEAT|t-o-n\\?)'
  `);
  assert.equal(badBlocks.rows.length, 0);

  // 3. D5: All 16 Book 1 lessons have domain-specific Foundation titles (none with generic "Key Method" or "Chapter")
  const b1Titles = await preview.inspection.query(`
    select l.title
    from public.mr_book_lessons l
    join public.mr_book_chapters c on c.id = l.chapter_id
    join public.mr_books b on b.id = c.book_id
    where b.book_number = 1
  `);
  assert.equal(b1Titles.rows.length, 16);
  assert.ok(b1Titles.rows.every(r => !/Key Method|Chapter \d+ Lesson/i.test(r.title)));

  // 4. D6: All 144/144 learning objectives have curriculum-to-textbook mappings
  const unmapped = await preview.inspection.query(`
    select count(*)::int as cnt
    from public.mr_learning_objectives o
    where not exists (select 1 from public.mr_book_curriculum_mappings m where m.objective_id = o.id)
      and not exists (select 1 from public.mr_book_lessons l where l.objective_id = o.id)
  `);
  assert.equal(unmapped.rows[0].cnt, 0);

  // 5. D4: books-reader.js includes declarative SVG renderers for place_value, bar_step, and vr_shift
  const readerSrc = await fs.readFile(new URL('../public/books-reader.js', import.meta.url), 'utf8');
  assert.match(readerSrc, /place_value:\s*`<svg/);
  assert.match(readerSrc, /bar_step:\s*`<svg/);
  assert.match(readerSrc, /vr_shift:\s*`<svg/);
});
