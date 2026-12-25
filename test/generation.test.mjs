import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDraft, validateRequest, validBearer } from '../supabase/functions/generate-question/validation.mjs';
const good = {
  stem: 'What is one half of twelve?',
  options: [{
    id: 'A',
    text: '4'
  }, {
    id: 'B',
    text: '6'
  }, {
    id: 'C',
    text: '8'
  }, {
    id: 'D',
    text: '10'
  }],
  correct_answer: 'B',
  explanation: 'Dividing twelve into two equal groups gives six in each group.'
};
test('editorial draft accepts one complete text MCQ', () => assert.equal(validateDraft(good).correct_answer, 'B'));
test('rejects ambiguous duplicate options, invalid keys and injected markup', () => {
  assert.throws(() => validateDraft({
    ...good,
    options: good.options.map(x => ({
      ...x,
      text: '6'
    }))
  }));
  assert.throws(() => validateDraft({
    ...good,
    correct_answer: 'Z'
  }));
  assert.throws(() => validateDraft({
    ...good,
    stem: '<img src=x onerror=alert(1)>'
  }));
  assert.throws(() => validateDraft({
    ...good,
    options: good.options.slice(0, 3)
  }));
});
test('only supported subjects and bounded editorial input', () => {
  assert.equal(validateRequest({
    subject: 'Mathematics',
    skill: 'Fractions'
  }).skill, 'Fractions');
  assert.throws(() => validateRequest({
    subject: 'Health',
    skill: 'Advice'
  }));
  assert.throws(() => validateRequest({
    subject: 'English',
    skill: 'x'.repeat(1000)
  }));
});
test('only a user JWT shaped bearer is accepted', () => {
  assert.equal(validBearer('Bearer abc.def.ghi'), true);
  assert.equal(validBearer('Bearer sb_publishable_abc'), false);
  assert.equal(validBearer('Bearer abc def ghi'), false);
});
