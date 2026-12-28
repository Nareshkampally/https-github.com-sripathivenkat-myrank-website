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

test('Phase 25 Academic Content Validation, VR/NVR Expansion, Review Management & Balance', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. 20 new original draft reasoning questions added (10 VR + 10 NVR) across diverse types
  const added = (await preview.inspection.query(
    `select mq.subject, mq.difficulty, qv.question_type, qv.status
     from public.mr_question_versions qv
     join public.mr_questions mq on mq.id = qv.question_id
     where qv.provenance like 'Phase 25 original curated%'`
  )).rows;
  assert.equal(added.length, 20, `Expected 20 new Phase 25 draft questions, got ${added.length}`);
  assert.ok(added.every(r => r.status === 'draft'), 'All new Phase 25 questions must remain draft');
  assert.equal(added.filter(r => r.subject === 'Verbal Reasoning').length, 10);
  assert.equal(added.filter(r => r.subject === 'Non-Verbal Reasoning').length, 10);
  const distinctTypes = new Set(added.map(r => r.question_type));
  assert.ok(distinctTypes.size >= 6, `Expected diverse question types (>=6), got ${[...distinctTypes].join(', ')}`);

  // 2. Question Bank Balance dashboard exposes real gaps (not just a single count)
  const bal = await rpc('admin_get_question_bank_balance', {}, adminToken);
  assert.equal(bal.status, 200, JSON.stringify(bal.data));
  assert.equal(bal.data.by_subject.length, 4);
  assert.ok(bal.data.by_subject.find(s => s.subject === 'Verbal Reasoning')?.low_coverage === true);
  assert.ok(bal.data.by_subject.find(s => s.subject === 'Non-Verbal Reasoning')?.low_coverage === true);
  assert.ok(bal.data.by_difficulty.find(d => d.difficulty === 'stretch')?.published === 0);
  assert.ok(bal.data.by_question_type.length >= 6);
  assert.equal(bal.data.objective_coverage.mapped_to_books, 144);

  // 3. Duplicate stem investigation is non-destructive and preserves history
  const dup = await rpc('admin_investigate_duplicate_stem', { p_stem: 'which fraction is equal to one half?' }, adminToken);
  assert.equal(dup.status, 200, JSON.stringify(dup.data));
  assert.equal(dup.data.total_versions, 26);
  assert.equal(dup.data.safe_to_delete, false);
  assert.ok(dup.data.canonical_version_id);
  assert.equal(dup.data.items.filter(i => i.is_canonical).length, 1);
  assert.ok(dup.data.items.some(i => i.response_count > 0));

  // 4. Educator review assignment tracking & checklist guard
  const sampleBook = (await preview.inspection.query(`select id from public.mr_books where status = 'draft' limit 1`)).rows[0];
  const badAssign = await rpc('admin_upsert_review_assignment', {
    p_target_type: 'book',
    p_target_id: sampleBook.id,
    p_subject: 'Mathematics',
    p_difficulty: 'foundation',
    p_review_status: 'approved',
    p_checklist_complete: false
  }, adminToken);
  assert.ok(badAssign.status >= 400, 'Approved assignment requires checklist_complete=true');

  const okAssign = await rpc('admin_upsert_review_assignment', {
    p_target_type: 'book',
    p_target_id: sampleBook.id,
    p_subject: 'Mathematics',
    p_difficulty: 'foundation',
    p_assigned_reviewer_label: 'Unassigned Reviewer Slot',
    p_review_status: 'corrections_required',
    p_due_date: '2026-01-01',
    p_checklist_complete: false,
    p_required_corrections: 'Verify unit label on worked example.'
  }, adminToken);
  assert.equal(okAssign.status, 200, JSON.stringify(okAssign.data));

  // 5. Consolidated Educator Review Dashboard counts overdue & corrections
  const dash = await rpc('admin_get_educator_review_dashboard', { p_subject: 'Mathematics' }, adminToken);
  assert.equal(dash.status, 200, JSON.stringify(dash.data));
  assert.equal(dash.data.books_awaiting_review, 4);
  assert.equal(dash.data.outstanding_corrections, 1);
  assert.equal(dash.data.overdue_reviews, 1);

  // 6. Security: non-staff roles strictly denied all Phase 25 editorial RPCs
  for (const deniedToken of [parentToken, tutorToken, childToken]) {
    assert.ok((await rpc('admin_get_educator_review_dashboard', {}, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_get_question_bank_balance', {}, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_investigate_duplicate_stem', {}, deniedToken)).status >= 400);
    assert.ok((await rpc('admin_upsert_review_assignment', {
      p_target_type: 'book', p_target_id: sampleBook.id, p_subject: 'Mathematics', p_review_status: 'assigned'
    }, deniedToken)).status >= 400);
  }

  // 7. All 16 textbooks remain strictly draft
  const pubBooks = (await preview.inspection.query(`select count(*)::int as c from public.mr_books where status = 'published'`)).rows[0].c;
  assert.equal(pubBooks, 0);
});
