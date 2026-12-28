import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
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

test('Phase 24 Academic Editorial Review: inventory, checklists, permissions, audit trail & review packs', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. Live inventory matches verified structure; all 16 books remain draft
  const inv = await rpc('admin_get_editorial_review_inventory', {}, adminToken);
  assert.equal(inv.status, 200, JSON.stringify(inv.data));
  assert.equal(inv.data.books_total, 16);
  assert.equal(inv.data.books_draft, 16);
  assert.equal(inv.data.books_published, 0);
  assert.equal(inv.data.chapters_total, 64);
  assert.equal(inv.data.lessons_total, 64);
  assert.equal(inv.data.lessons_draft, 64);
  assert.equal(inv.data.content_blocks_total, 512);
  assert.equal(inv.data.objectives_total, 144);
  assert.equal(inv.data.objectives_mapped, 144);
  assert.equal(inv.data.papers_published, 19);
  assert.equal(inv.data.missing_explanations, 0);
  assert.equal(inv.data.duplicate_stem_groups.length, 1);
  assert.equal(inv.data.duplicate_stem_groups[0].question_ids, 26);

  // Non-staff denied inventory & checklists
  for (const deniedToken of [parentToken, tutorToken, childToken]) {
    const deny = await rpc('admin_get_editorial_review_inventory', {}, deniedToken);
    assert.ok(deny.status >= 400, 'Non-staff must not access editorial inventory');
  }

  // 2. Subject checklists for all 4 subjects (human sign-off required, AI approval forbidden)
  for (const subject of ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning']) {
    const cl = await rpc('admin_get_subject_review_checklist', { p_subject: subject }, adminToken);
    assert.equal(cl.status, 200);
    assert.equal(cl.data.human_sign_off_required, true);
    assert.equal(cl.data.ai_approval_permitted, false);
    assert.ok(cl.data.items.length >= 4);
  }

  // 3. Structured review workflow validation: incomplete checklist rejected; audit log records transitions
  const sampleBook = (await preview.inspection.query(`select id from public.mr_books where status = 'draft' limit 1`)).rows[0];
  const badApprove = await rpc('admin_submit_structured_review', {
    p_target_type: 'book',
    p_target_id: sampleBook.id,
    p_decision: 'approved',
    p_checklist: { answer_recalculation: false },
    p_comment: 'Attempted incomplete approval'
  }, adminToken);
  assert.ok(badApprove.status >= 400, 'Incomplete checklist must block approval');

  const revReq = await rpc('admin_submit_structured_review', {
    p_target_type: 'book',
    p_target_id: sampleBook.id,
    p_decision: 'revision_requested',
    p_checklist: { answer_recalculation: true },
    p_comment: 'Test editorial feedback',
    p_required_corrections: 'Clarify worked example step 2.'
  }, adminToken);
  assert.equal(revReq.status, 200, JSON.stringify(revReq.data));
  assert.equal(revReq.data.to_status, 'revision_requested');

  const auditRows = (await preview.inspection.query(
    `select from_status, to_status, reviewer_id, comment, required_corrections, checklist, version_number
     from public.mr_editorial_audit_log
     where target_id = $1 order by created_at desc limit 1`,
    [sampleBook.id]
  )).rows;
  assert.equal(auditRows.length, 1);
  assert.equal(auditRows[0].to_status, 'revision_requested');
  assert.equal(auditRows[0].required_corrections, 'Clarify worked example step 2.');
  assert.ok(auditRows[0].reviewer_id);

  // Return test book back to draft so state stays clean
  await rpc('admin_submit_structured_review', {
    p_target_type: 'book',
    p_target_id: sampleBook.id,
    p_decision: 'draft',
    p_comment: 'Restore draft status after automated workflow test'
  }, adminToken);

  // 4. Editor cannot publish (only admin can publish)
  const editorUser = (await preview.inspection.query(
    `select id from auth.users where id <> $1 limit 1`,
    [preview.people.admin.id]
  )).rows[0];
  if (editorUser) {
    // Non-admin publish attempt must fail
    await assert.rejects(async () => {
      await preview.inspection.query(
        `begin;
         select set_config('request.jwt.claims', json_build_object('sub', $1::text, 'role', 'authenticated')::text, true);
         select public.admin_submit_structured_review('book', $2::uuid, 'published', '{}'::jsonb, 'unauthorised publish');
         rollback;`,
        [editorUser.id, sampleBook.id]
      );
    });
  }

  // 5. Export RPC returns 4 books / 16 lessons per subject with NO fabricated reviewer names/sign-offs
  for (const subject of ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning']) {
    const exp = await rpc('admin_export_subject_review_pack', { p_subject: subject }, adminToken);
    assert.equal(exp.status, 200);
    assert.equal(exp.data.reviewer_name, null);
    assert.equal(exp.data.reviewed_at, null);
    assert.equal(exp.data.approval_decision, null);
    assert.equal(exp.data.books.length, 4);
    const lessonCount = exp.data.books.reduce(
      (sum, b) => sum + b.chapters.reduce((cs, c) => cs + c.lessons.length, 0),
      0
    );
    assert.equal(lessonCount, 16);
  }

  // 6. All 4 printable Markdown review packs exist with draft banner & blank sign-off
  for (const filename of [
    'mathematics_review_pack.md',
    'english_review_pack.md',
    'verbal_reasoning_review_pack.md',
    'non_verbal_reasoning_review_pack.md'
  ]) {
    const text = await fs.readFile(path.resolve(process.cwd(), 'docs', 'review-packs', filename), 'utf8');
    assert.ok(text.includes('DRAFT — AWAITING QUALIFIED HUMAN ACADEMIC REVIEW'));
    assert.ok(text.includes('## Reviewer Checklist'));
    assert.ok(text.includes('Leave Blank Until Reviewed'));
  }

  // 7. Draft textbooks remain hidden from students
  const pubBooks = (await preview.inspection.query(`select count(*)::int as c from public.mr_books where status = 'published'`)).rows[0].c;
  assert.equal(pubBooks, 0);
});
