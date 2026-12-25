import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileClosedSections } from '../public/assessment-state.js';
test('closing a section rebases rejected late drafts and preserves current-section work', () => {
  const questions = [{
      id: 'q1',
      position: 1
    }, {
      id: 'q2',
      position: 2
    }, {
      id: 'q3',
      position: 3
    }],
    responses = new Map([['q1', {
      answer: 'B',
      revision: 2,
      dirty: true
    }], ['q2', {
      answer: 'D',
      revision: 1,
      dirty: true
    }], ['q3', {
      answer: 'C',
      revision: 2,
      dirty: true
    }]]);
  const result = reconcileClosedSections(questions, responses, {
    sections: [{
      first_position: 1,
      last_position: 2,
      closed_at: '2026-11-05'
    }],
    responses: [{
      question_version_id: 'q1',
      answer: 'A',
      revision: 1
    }]
  });
  assert.equal(result.discarded, 2);
  assert.equal(responses.get('q1').answer, 'A');
  assert.equal(responses.get('q1').revision, 1);
  assert.equal(responses.get('q1').dirty, false);
  assert.equal(responses.has('q2'), false);
  assert.equal(responses.get('q3').dirty, true);
  assert.equal(responses.get('q3').answer, 'C');
});
test('a lost save acknowledgement is recovered from the authoritative accepted response', () => {
  const responses = new Map([['q', {
    answer: 'A',
    revision: 2,
    dirty: true
  }]]);
  const result = reconcileClosedSections([{
    id: 'q',
    position: 1
  }], responses, {
    sections: [{
      first_position: 1,
      last_position: 1,
      closed_at: '2026-11-05'
    }],
    responses: [{
      question_version_id: 'q',
      answer: 'A',
      revision: 2
    }]
  });
  assert.equal(result.discarded, 0);
  assert.equal(responses.get('q').dirty, false);
});
