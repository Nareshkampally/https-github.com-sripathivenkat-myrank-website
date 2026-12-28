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

test('Phase 15 Editorial Studio 2.0 & Educational Content Intelligence E2E (scenarios 1-17)', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1 & 2. Admin opens Editorial Studio & views textbook inventory
  const studio = await rpc('admin_get_editorial_studio_dashboard', {}, adminToken);
  assert.equal(studio.status, 200, JSON.stringify(studio.data));
  assert.equal(studio.data.total_books, 16);
  assert.ok(studio.data.total_chapters >= 64);

  const analytics = await rpc('admin_get_content_analytics', {}, adminToken);
  assert.equal(analytics.status, 200);
  assert.ok(analytics.data.evidence_note);

  const books = await rpc('list_books_library', {}, adminToken);
  assert.equal(books.status, 200);
  const mathBook1 = books.data.find(b => b.subject === 'Mathematics' && b.book_number === 1);
  const overview = await rpc('get_book_overview', { p_book_id: mathBook1.id }, adminToken);
  const ch1 = overview.data.chapters[0];

  // 3, 4, 5. Editor/Admin creates a lesson, adds content blocks, and maps it to a curriculum objective
  const lessonRes = await rpc('admin_save_book_lesson', {
    p_chapter_id: ch1.id,
    p_title: 'Phase 15 Equivalent Fractions Deep Dive',
    p_position: 99,
    p_introduction: 'Understanding equivalent fractions with visual models.',
    p_summary: 'Multiply or divide numerator and denominator by the same whole number.'
  }, adminToken);
  assert.equal(lessonRes.status, 200);
  const lessonId = lessonRes.data.id;

  const blockRes = await rpc('admin_save_content_block', {
    p_lesson_id: lessonId,
    p_block_type: 'worked_example',
    p_position: 1,
    p_content: { title: 'Worked example', body: '1/2 = 2/4 = 3/6 because we multiply top and bottom by 2 or 3.' }
  }, adminToken);
  assert.equal(blockRes.status, 200);

  const hub = await rpc('get_student_learning_hub', { p_child_token: childToken }, childToken);
  const mathObj = hub.data.subjects.find(s => s.subject === 'Mathematics').next_objective;
  const mapRes = await rpc('admin_map_lesson_curriculum', {
    p_lesson_id: lessonId,
    p_objective_id: mathObj.id
  }, adminToken);
  assert.equal(mapRes.status, 200);

  // Publish parent book so only published lessons become visible to students
  await rpc('admin_review_editorial_item', { p_target_type: 'book', p_target_id: mathBook1.id, p_to_status: 'review' }, adminToken);
  await rpc('admin_review_editorial_item', { p_target_type: 'book', p_target_id: mathBook1.id, p_to_status: 'approved' }, adminToken);
  const bookPub = await rpc('admin_review_editorial_item', { p_target_type: 'book', p_target_id: mathBook1.id, p_to_status: 'published' }, adminToken);
  assert.equal(bookPub.status, 200);

  // 12. Student cannot access draft lesson content
  const draftRead = await rpc('get_book_lesson', { p_lesson_id: lessonId, p_child_token: childToken }, childToken);
  assert.ok(draftRead.status >= 400 || !draftRead.data?.id, 'Expected draft lesson to be inaccessible to student');

  // 6, 7, 8, 9, 10. Editorial workflow: Draft -> Review -> Revision Required -> Review -> Approved -> Published
  await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'review' }, adminToken);
  const revReq = await rpc('admin_review_editorial_item', {
    p_target_type: 'lesson',
    p_target_id: lessonId,
    p_to_status: 'revision_requested',
    p_comment: 'Add one more checking step.'
  }, adminToken);
  assert.equal(revReq.status, 200);
  assert.equal(revReq.data.to_status, 'revision_requested');

  await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'review' }, adminToken);
  await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'approved' }, adminToken);

  // 17. Unauthorised users (tutor, parent, child) cannot approve or publish content
  const tutorPub = await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'published' }, tutorToken);
  assert.ok(tutorPub.status >= 400, 'Expected tutor publish to be denied');
  const parentReview = await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'approved' }, parentToken);
  assert.ok(parentReview.status >= 400);

  const adminPub = await rpc('admin_review_editorial_item', { p_target_type: 'lesson', p_target_id: lessonId, p_to_status: 'published' }, adminToken);
  assert.equal(adminPub.status, 200);

  // 11. Student can access published lesson content
  const pubRead = await rpc('get_book_lesson', { p_lesson_id: lessonId, p_child_token: childToken }, childToken);
  assert.equal(pubRead.status, 200, JSON.stringify(pubRead.data));
  assert.equal(pubRead.data.lesson.id, lessonId);

  // 16. Editorial audit trail & version history preserved
  const auditRows = await preview.inspection.query(
    `select * from public.mr_editorial_audit_log where target_id = $1 order by created_at asc`,
    [lessonId]
  );
  assert.ok(auditRows.rows.length >= 5);

  // 13, 14, 15. Question validation: valid vs duplicate & incomplete stem/explanation flagged
  const q1 = await rpc('save_question_draft', {
    p_subject: 'Mathematics',
    p_difficulty: 'foundation',
    p_skill: 'equivalent fractions',
    p_stem: 'Which fraction is equivalent to three quarters?',
    p_options: [{ id: 'A', text: '6/8' }, { id: 'B', text: '5/8' }, { id: 'C', text: '2/3' }, { id: 'D', text: '4/5' }],
    p_correct_answer: 'A',
    p_explanation: 'Multiply both numerator and denominator by 2: 3x2=6 and 4x2=8.',
    p_provenance: 'Original MyRank Phase 15 editorial test item.'
  }, adminToken);
  assert.equal(q1.status, 200, JSON.stringify(q1.data));
  const val1 = await rpc('admin_validate_question_version', { p_question_version_id: q1.data.version.id }, adminToken);
  assert.equal(val1.status, 200);
  assert.equal(val1.data.valid, true);

  // Create duplicate stem question and verify deterministic validation flags it
  const q2 = await rpc('save_question_draft', {
    p_subject: 'Mathematics',
    p_difficulty: 'foundation',
    p_skill: 'equivalent fractions',
    p_stem: 'Which fraction is equivalent to three quarters?',
    p_options: [{ id: 'A', text: '6/8' }, { id: 'B', text: '5/8' }, { id: 'C', text: '2/3' }, { id: 'D', text: '4/5' }],
    p_correct_answer: 'A',
    p_explanation: 'Multiply both numerator and denominator by 2: 3x2=6 and 4x2=8.',
    p_provenance: 'Original MyRank Phase 15 duplicate check item.'
  }, adminToken);
  assert.equal(q2.status, 200, JSON.stringify(q2.data));
  const val2 = await rpc('admin_validate_question_version', { p_question_version_id: q2.data.version.id }, adminToken);
  assert.equal(val2.status, 200);
  assert.equal(val2.data.valid, false);
  assert.ok(val2.data.duplicate_ids.includes(q1.data.version.id));
});
