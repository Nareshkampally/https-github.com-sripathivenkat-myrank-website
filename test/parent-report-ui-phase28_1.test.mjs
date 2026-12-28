import test from 'node:test';
import assert from 'node:assert/strict';
import { renderParentReportMarkup } from '../public/parent-overview.js';

test('Phase 28.1 parent progress report UI: complete preview, escaping, empty states & disclaimers', () => {
  const html = renderParentReportMarkup({
    learner_name: 'Ava <Test>',
    year_group: 5,
    reporting_period_days: 30,
    generated_at: '2026-12-27T12:00:00Z',
    lessons_completed: 4,
    homework: { assigned: 2, completed: 1 },
    subject_performance: [
      { subject: 'Mathematics', questions_attempted: 8, questions_correct: 6, accuracy: 75, insufficient_data: false, status_label: '6 / 8 correct (75%)' },
      { subject: 'Verbal Reasoning', questions_attempted: 0, questions_correct: 0, accuracy: null, insufficient_data: true, status_label: 'Not enough data yet' }
    ],
    examination_history: [],
    strengths: [],
    areas_needing_attention: [],
    recommended_next_activities: ['Revise equivalent fractions before the next timed practice.'],
    privacy_note: 'Private AI Tutor conversations and private textbook notes are excluded from parent reports.',
    admission_disclaimer: 'Results reflect recorded MyRank activity only and do not predict or guarantee admission to any school.'
  });

  assert.ok(html.includes('Ava &lt;Test&gt;'), 'Learner name must be HTML-escaped');
  assert.ok(!html.includes('<Test>'), 'Unescaped HTML must not appear');
  assert.ok(html.includes('Last 30 days'));
  assert.ok(html.includes('Not enough data yet'));
  assert.ok(html.includes('Private AI Tutor conversations'));
  assert.ok(html.includes('do not predict or guarantee admission'));
  assert.equal(html.includes('correct_answer'), false);
});
