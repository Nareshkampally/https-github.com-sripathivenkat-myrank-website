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

test('Phase 10 student journeys 1-6: unified hub, My Learning, Digital Library, Practice, Homework, Revision & Progress', async () => {
  const adminToken = (await post('/session', { role: 'admin' })).data.session.access_token;
  const parentToken = (await post('/session', { role: 'parent' })).data.session.access_token;
  const childSess = (await post('/session', { role: 'child' })).data.child;
  const childToken = childSess.token;
  const learnerId = childSess.learner.id;

  // Publish Maths Book 1 for Journey 2
  const books = (await rpc('list_books_library', {}, adminToken)).data;
  const mathBook1 = books.find(b => b.subject === 'Mathematics' && b.book_number === 1);
  await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'review' }, adminToken);
  await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'approved' }, adminToken);
  await rpc('admin_transition_book_status', { p_book_id: mathBook1.id, p_status: 'published' }, adminToken);

  // Journey 1: Dashboard -> Learning Hub -> Mathematics -> Week 1 -> Lesson -> Knowledge Check step
  const hub = (await rpc('get_student_learning_hub', { p_child_token: childToken })).data;
  assert.equal(hub.programme.current_phase, 1);
  assert.equal(hub.subjects.length, 4);
  const mathSubj = hub.subjects.find(s => s.subject === 'Mathematics');
  assert.ok(mathSubj.total_objectives >= 36 && mathSubj.next_objective);

  await rpc('record_journey_step', { p_objective_id: mathSubj.next_objective.id, p_step_number: 7, p_status: 'completed', p_child_token: childToken });

  // Journey 2: Digital Library -> Open Book -> Chapter -> Lesson -> Bookmark -> Resume Reading
  const lib = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.ok(lib.some(b => b.id === mathBook1.id));
  const bookOverview = (await rpc('get_book_overview', { p_book_id: mathBook1.id, p_child_token: childToken })).data;
  const lessonId = bookOverview.chapters[0].lessons[0].id;
  await rpc('toggle_book_bookmark', { p_book_id: mathBook1.id, p_chapter_id: bookOverview.chapters[0].id, p_lesson_id: lessonId, p_label: 'Week 1 Lesson', p_child_token: childToken });
  await rpc('save_reading_progress', { p_lesson_id: lessonId, p_last_block_index: 2, p_scroll_percent: 60, p_completed: false, p_child_token: childToken });
  const libAfter = (await rpc('list_books_library', { p_child_token: childToken })).data;
  assert.equal(libAfter.find(b => b.id === mathBook1.id).last_lesson_id, lessonId);

  // Journey 3: Practice -> Submit -> Feedback -> Save Question
  const boot = (await rpc('app_bootstrap', { p_child_token: childToken })).data;
  const paper = boot.papers[0];
  const att = (await rpc('start_attempt', { p_learner_id: learnerId, p_paper_id: paper.id, p_mode: 'practice', p_child_token: childToken })).data;
  const qvId = att.questions[0].id;
  await rpc('save_answer', { p_attempt_id: att.attempt.id, p_question_version_id: qvId, p_answer: 'A', p_revision: 1, p_child_token: childToken });
  const sub = (await rpc('submit_attempt', { p_attempt_id: att.attempt.id, p_request_id: crypto.randomUUID(), p_child_token: childToken })).data;
  assert.equal(sub.attempt.status, 'submitted');
  await rpc('toggle_saved_question', { p_question_version_id: qvId, p_note: 'Revisit method', p_child_token: childToken });

  // Journey 4: Homework -> Assign -> Submit -> Review
  const hw = (await rpc('assign_curriculum_homework', { p_learner_id: learnerId, p_objective_id: mathSubj.next_objective.id, p_title: 'Week 1 Maths HW' }, parentToken)).data;
  await rpc('complete_homework_assignment', { p_homework_id: hw.id, p_child_token: childToken });
  const revHw = (await rpc('review_homework_assignment', { p_homework_id: hw.id, p_status: 'reviewed' }, parentToken)).data;
  assert.equal(revHw.status, 'reviewed');

  // Journey 5 & 6: Revision Centre + Progress Dashboard
  const rev = (await rpc('get_revision_centre', { p_child_token: childToken })).data;
  assert.ok(rev.saved_questions.length >= 1 && rev.completed_steps >= 1);
  const prog = (await rpc('get_progress', { p_learner_id: learnerId, p_child_token: childToken })).data;
  assert.ok(prog.stats.completed_attempts >= 1);
});
