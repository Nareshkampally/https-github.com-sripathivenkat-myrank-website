import test from 'node:test';
import assert from 'node:assert/strict';
import { buildParentOverview, parentOverview } from '../public/parent-overview.js';
const learner = {
  id: 'ava',
  display_name: 'Ava',
  year_group: 5,
  stats: {
    completed_attempts: 3
  }
};
const other = {
  id: 'leo',
  display_name: 'Leo',
  year_group: 6
};
const now = new Date(2026, 10, 3, 12);
const at = (day, hour = 10) => new Date(2026, 10, day, hour).toISOString();
const attempt = (id, day, raw = 6, max = 8) => ({
  id,
  learner_id: 'ava',
  title: 'Reading practice',
  subject: 'English',
  mode: 'practice',
  submitted_at: at(day),
  raw_score: raw,
  max_score: max
});
const boot = () => ({
  profile: {
    display_name: 'Nina Miller',
    role: 'parent'
  },
  learners: [learner, other],
  papers: [],
  assignments: [],
  offline_results: []
});
test('the selected child summary counts this week only, preserves zero scores and keeps offline verification separate', () => {
  const b = boot();
  b.assignments = [{
    id: 'later',
    learner_id: 'ava',
    due_date: at(5)
  }, {
    id: 'next',
    learner_id: 'ava',
    due_date: at(4)
  }, {
    id: 'anytime',
    learner_id: 'ava'
  }, {
    learner_id: 'ava',
    completed_at: at(2)
  }, {
    learner_id: 'leo'
  }];
  b.offline_results = [{
    learner_id: 'ava',
    raw_score: 8,
    max_score: 8
  }, {
    learner_id: 'ava',
    verified_at: at(1),
    raw_score: 8,
    max_score: 8
  }, {
    learner_id: 'leo'
  }];
  const m = buildParentOverview(b, learner, {
    attempts: [attempt('old', 1), attempt('monday', 2), attempt('today', 3, 0), {
      ...attempt('other-child', 3),
      learner_id: 'leo'
    }],
    subjects: [{
      subject: 'English',
      raw_score: 12,
      max_score: 24,
      attempts: 3
    }]
  }, now);
  assert.equal(m.thisWeek.length, 2);
  assert.equal(m.latest.id, 'today');
  assert.equal(m.percentage, 0);
  assert.deepEqual(m.assignments.map(a => a.id), ['next', 'later', 'anytime']);
  assert.equal(m.pendingPapers.length, 1);
  assert.equal(m.subjects.find(s => s.code === 'English').percentage, 50);
  assert.equal(m.subjects.find(s => s.code === 'Mathematics').percentage, null);
  assert.equal(m.total, 3);
});
test('recent scores are chronological, future dates do not count this week and suggestions come from the latest saved mistake', () => {
  const attempts = Array.from({
    length: 8
  }, (_, i) => attempt(String(i), i + 1));
  const m = buildParentOverview(boot(), learner, {
    attempts,
    mistakes: [{
      skill: 'Earlier',
      submitted_at: at(1)
    }, {
      skill: 'Latest',
      submitted_at: at(3)
    }]
  }, now);
  assert.deepEqual(m.recent.map(a => a.id), ['2', '3', '4', '5', '6', '7']);
  assert.equal(m.thisWeek.length, 2);
  assert.equal(m.focus.skill, 'Latest');
});
test('an empty history does not invent scores or classify unattempted subjects as weak', () => {
  const m = buildParentOverview(boot(), learner, {
    attempts: [],
    subjects: []
  }, now);
  assert.equal(m.percentage, null);
  assert.equal(m.focus, undefined);
  assert.ok(m.subjects.every(s => s.percentage === null));
  const invalid = buildParentOverview(boot(), learner, {
    attempts: [attempt('invalid', 3, null, 8)]
  }, now);
  assert.equal(invalid.percentage, null);
});
test('subject disclosures show real topic marks and the matching portion of a mixed activity', async () => {
  const observation = (id, topic, correct, extra = {}) => ({
    attempt_id: 'mixed',
    question_version_id: id,
    family_id: id,
    source: 'online_server_marked',
    subject: 'English',
    skill: topic,
    topic,
    correct,
    submitted_at: at(3),
    max_score: 5,
    ...extra
  });
  const context = {
    rpc: async name => name === 'get_progress' ? {
      attempts: [{
        ...attempt('mixed', 3, 3, 5),
        title: 'Mixed mock',
        subject: 'Mixed'
      }],
      subjects: []
    } : {
      observations: [observation('r1', 'Inference', true), observation('r2', 'Inference', false), observation('r2', 'Inference', false), observation('r3', 'Inference', true, {
        helped: true
      }), observation('m1', 'Fractions', false, {
        subject: 'Mathematics'
      })]
    }
  };
  const html = await parentOverview(context, boot(), learner);
  const english = html.match(/<details class="overview-subject blue">[\s\S]*?<\/details>/)?.[0];
  assert.ok(english);
  assert.match(english, /Inference, 1 out of 2 correct/);
  assert.match(english, /Mixed mock, 2 out of 3 marks/);
  assert.match(english, /hints used/);
  assert.doesNotMatch(english, /Fractions|3 out of 5 marks/);
});
test('overview requests only the selected child and escapes saved content in labels, notes and guidance', async () => {
  const b = boot();
  const l = {
    ...learner,
    display_name: '<img src=x onerror=alert(1)>'
  };
  b.learners = [l, other];
  b.assignments = [{
    learner_id: 'ava',
    paper_title: '<script>unsafe</script>',
    note: '<img src=x>'
  }];
  const calls = [];
  const html = await parentOverview({
    rpc: async (name, args) => {
      calls.push([name, args]);
      return {
        attempts: [attempt('a', 3)],
        mistakes: [{
          skill: '<svg onload=alert(1)>',
          attempt_id: 'a',
          subject: 'English',
          submitted_at: at(3)
        }]
      };
    }
  }, b, l);
  assert.deepEqual(calls.map(([name]) => name).sort(), ['get_learner_ai_summary', 'get_learning_evidence', 'get_progress', 'list_adult_notifications']);
  assert.ok(calls.filter(([name]) => name !== 'list_adult_notifications').every(([, args]) => args.p_learner_id === 'ava'));
  assert.doesNotMatch(html, /<script>|<img|<svg onload/);
  assert.match(html, /&lt;script&gt;unsafe/);
  assert.match(html, /&lt;svg onload/);
  assert.match(html, /#adult\/home\?learner=leo/);
  assert.match(html, /#result\/a/);
  assert.match(html, /aria-current="page"/);
});
test('a progress failure preserves navigation and available results, while reporting unavailable subject totals', async () => {
  const b = boot();
  b.recent_attempts = [attempt('saved', 3), {
    ...attempt('private', 3),
    learner_id: 'leo'
  }];
  const html = await parentOverview({
    rpc: async () => {
      throw new Error('offline');
    }
  }, b, learner);
  assert.match(html, /Detailed progress could not be loaded/);
  assert.match(html, /#result\/saved/);
  assert.doesNotMatch(html, /#result\/private/);
  assert.match(html, /Subject totals are temporarily unavailable/);
  assert.match(html, /data-action="retry"/);
  assert.match(html, /data-action="open-learner"/);
});
