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
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}

const rpc = (name, body, token) => post('/rest/v1/rpc/' + name, body, token);

test('digital books: 16 books seeded as draft, publishing workflow, reader, notes privacy & parent/tutor access', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const tutorToken = (await post('/session', { role: 'tutor' })).data.session.access_token;
  const childToken = (await post('/session', { role: 'child' })).data.child.token;

  // 1. Admin sees all 16 draft books across 4 subjects
  const adminBooks = (await rpc('list_books_library', {}, adminToken)).data;
  assert.equal(adminBooks.length, 16);
  for (const subj of ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning']) {
    assert.equal(adminBooks.filter(b => b.subject === subj).length, 4);
  }

  // 2. Child cannot see draft books
  const childBefore = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.equal(childBefore.length, 0);

  const mathBook1 = adminBooks.find(b => b.subject === 'Mathematics' && b.book_number === 1);
  assert.ok(mathBook1.cover_path.endsWith('/art/books/math-1.svg'));

  // 3. Cover review & replacement
  const rejectCover = await rpc('admin_review_book_cover', { p_book_id: mathBook1.id, p_status: 'rejected', p_review_note: 'Check contrast' }, adminToken);
  assert.equal(rejectCover.status, 200);
  const approveCover = await rpc('admin_review_book_cover', { p_book_id: mathBook1.id, p_status: 'approved' }, adminToken);
  assert.equal(approveCover.status, 200);

  // Unauthorised parent cannot publish or review covers
  const unauthPublish = await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'review' }, parentToken);
  assert.ok(unauthPublish.status >= 400);

  // 4. Valid publishing workflow: draft -> review -> approved -> published
  assert.equal((await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'review' }, adminToken)).data.status, 'review');
  assert.equal((await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'approved' }, adminToken)).data.status, 'approved');
  const pub = await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'published' }, adminToken);
  assert.equal(pub.data.status, 'published');

  // 5. Child can now see and open the published book, read lesson, save progress, bookmark & private note
  const childAfter = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.equal(childAfter.length, 1);

  const overview = (await rpc('get_book_overview', { p_book_id: mathBook1.id, p_child_token: childToken })).data;
  assert.ok(overview.chapters.length >= 2);
  const lessonId = overview.chapters[0].lessons[0].id;

  const lessonData = (await rpc('get_book_lesson', { p_lesson_id: lessonId, p_child_token: childToken })).data;
  assert.ok(lessonData.blocks.length >= 3);

  const prog = await rpc('save_reading_progress', {
    p_lesson_id: lessonId,
    p_last_block_index: 2,
    p_scroll_percent: 100,
    p_completed: true,
    p_child_token: childToken
  }, undefined);
  assert.equal(prog.status, 200);
  assert.ok(prog.data.completed_at);

  const bm = await rpc('toggle_book_bookmark', {
    p_book_id: mathBook1.id,
    p_chapter_id: overview.chapters[0].id,
    p_lesson_id: lessonId,
    p_label: 'Place value tip',
    p_child_token: childToken
  });
  assert.equal(bm.data.bookmarked, true);

  const note = await rpc('save_student_book_note', {
    p_lesson_id: lessonId,
    p_note_text: 'Remember to check hundreds vs thousands!',
    p_child_token: childToken
  });
  assert.equal(note.status, 200);

  // 6. Parent & Tutor can assign reading and view progress without seeing private notes
  const parentBoot = (await rpc('app_bootstrap', {}, parentToken)).data;
  const learnerId = parentBoot.learners[0].id;

  const assignRes = await rpc('assign_book_reading', { p_learner_id: learnerId, p_book_id: mathBook1.id }, parentToken);
  assert.equal(assignRes.status, 200);

  const parentProg = (await rpc('get_learner_book_progress', { p_learner_id: learnerId }, parentToken)).data;
  assert.ok(parentProg.completed_lessons.some(l => l.lesson_id === lessonId));
  assert.equal(JSON.stringify(parentProg).includes('hundreds vs thousands'), false, 'Private student notes must not leak to parents');

  const tutorProg = await rpc('get_learner_book_progress', { p_learner_id: learnerId }, tutorToken);
  assert.equal(tutorProg.status, 200);
  assert.equal(JSON.stringify(tutorProg.data).includes('hundreds vs thousands'), false, 'Private student notes must not leak to tutors');
});
