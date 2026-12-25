import test from 'node:test';
import assert from 'node:assert/strict';
import { titleCase } from '../public/typography.js';
test('interface titles capitalise words while preserving brands, acronyms and possessives', () => {
  for (const [input, expected] of [['Results by topic', 'Results By Topic'], ['Recent activities', 'Recent Activities'], ["Ava's learning so far", "Ava's Learning So Far"], ['Non-verbal reasoning', 'Non-Verbal Reasoning'], ['Set up child sign-in', 'Set Up Child Sign-In'], ['MyRank PDF and AI', 'MyRank PDF And AI'], ['  people & access  ', '  People & Access  ']]) assert.equal(titleCase(input), expected);
});
test('sentences, questions and exclamations keep their punctuation and casing', () => {
  for (const text of ['Completed activities will appear here.', 'What will you discover?', 'Make it mine!', 'Good content. Clear oversight.', 'Read "the first sentence." Then try again.', 'Your saved activity…']) assert.equal(titleCase(text), text);
});
test('technical identifiers and contact details retain their exact spelling', () => {
  for (const text of ['parent@example.com', 'https://example.com/path', 'model_v2', 'papers/answer.pdf']) {
    assert.equal(titleCase(text), text);
  }
});
