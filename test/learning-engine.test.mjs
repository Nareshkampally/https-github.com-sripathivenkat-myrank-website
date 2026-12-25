import test from 'node:test';
import assert from 'node:assert/strict';
import { posterior, processFeatures, predictResponse, analyseLearning, FEATURE_VERSION } from '../public/learning-engine.js';
import { trainResponseModel } from '../scripts/train-response-model.mjs';
import { verifyResponseModel } from '../scripts/verify-response-model.mjs';
export function observation(n, extra = {}) {
  return {
    attempt_id: 'activity-' + Math.floor(n / 6),
    question_version_id: 'q-' + n,
    family_id: 'family-' + n,
    source: 'online_server_marked',
    title: 'Fractions',
    subject: 'Mathematics',
    skill: 'Equivalent fractions',
    topic: 'Fractions',
    difficulty: 'foundation',
    mode: 'independent',
    year_group: 5,
    position: n % 6 + 1,
    max_score: 6,
    submitted_at: new Date(Date.UTC(2026, 9, 1 + Math.floor(n / 6))).toISOString(),
    correct: false,
    recorded_revisions: 1,
    previous_exposures: 0,
    helped: false,
    stem: 'Which fraction is equivalent to one half?',
    options: [{
      id: 'A',
      text: 'Two quarters'
    }],
    events: [{
      kind: 'view',
      session_id: 's',
      active_ms: 0,
      elapsed_ms: 0
    }, {
      kind: 'decision',
      session_id: 's',
      active_ms: 12000,
      elapsed_ms: 14000
    }],
    ...extra
  };
}
const model = {
  schema: 'myrank-response-logit-v1',
  feature_version: FEATURE_VERSION,
  weights: [-2, 0, 0, 0, 0, 0],
  means: [0, 0, 0, 0, 0, 0],
  scales: [1, 1, 1, 1, 1, 1],
  intercept: 4,
  threshold: .7,
  context: {
    modes: ['independent', 'timed'],
    year_groups: [5],
    extra_time_supported: false
  }
};
test('posterior uses real beta intervals and missing is distinct from failure', () => {
  assert.equal(posterior(0, 0).mean, null);
  assert.throws(() => posterior(3, 2));
  const p = posterior(0, 1);
  assert.ok(Math.abs(p.lower - .0125791171) < 1e-7);
  assert.ok(Math.abs(p.upper - .841886117) < 1e-7);
  const a = posterior(3, 6),
    b = posterior(300, 600);
  assert.equal(a.mean, .5);
  assert.ok(b.upper - b.lower < a.upper - a.lower);
  assert.ok(posterior(0, 10).upper < .3);
});
test('response features abstain on resumed, unavailable, offline and gapped timing', () => {
  const o = observation(0);
  assert.equal(processFeatures(o).length, 6);
  assert.equal(processFeatures({
    ...o,
    events: []
  }), null);
  assert.equal(processFeatures({
    ...o,
    source: 'offline_adult_verified'
  }), null);
  assert.equal(processFeatures({
    ...o,
    events: [...o.events, {
      kind: 'view',
      session_id: 'other'
    }]
  }), null);
  assert.equal(processFeatures({
    ...o,
    events: o.events.map(e => ({
      ...e,
      capture_gap: true
    }))
  }), null);
  assert.equal(processFeatures({
    ...o,
    mode: 'timed'
  }), null);
  assert.equal(predictResponse(o, null).state, 'uncalibrated');
  assert.equal(predictResponse({
    ...o,
    year_group: 6
  }, model).state, 'outside_validation_context');
  assert.equal(predictResponse({
    ...o,
    extra_time_percent: 25
  }, model).state, 'outside_validation_context');
  const supported = {
    ...model,
    context: {
      ...model.context,
      extra_time_supported: true,
      extra_time_percents: [0, 25]
    }
  };
  assert.equal(predictResponse({
    ...o,
    extra_time_percent: 25
  }, supported).state, 'estimated');
  assert.equal(predictResponse({
    ...o,
    extra_time_percent: 50
  }, supported).state, 'outside_validation_context');
  assert.equal(predictResponse({
    ...o,
    helped: true
  }, model).state, 'supported');
  assert.equal(predictResponse({
    ...o,
    previous_exposures: 1
  }, model).state, 'repeat_question');
  assert.deepEqual(processFeatures(o), processFeatures({
    ...o,
    correct: true,
    answer: 'D',
    learner_id: 'someone-else'
  }));
});
test('weak skills require evidence across sessions, preserve marks and show comparable trends', () => {
  const observations = Array.from({
      length: 12
    }, (_, n) => observation(n)),
    r = analyseLearning({
      observations
    });
  assert.equal(r.skills[0].state, 'Support recommended');
  assert.equal(r.skills[0].estimate.n, 12);
  assert.equal(r.skills[0].trend.earlier.n, 6);
  assert.equal(r.skills[0].trend.later.n, 6);
  assert.equal(r.totals.reviewActivities, 0);
  assert.equal(r.attempts[0].correct, 0);
  assert.equal(r.attempts[0].status, 'Behaviour model awaiting validation');
  assert.equal(analyseLearning({
    observations: observations.slice(0, 4)
  }).skills[0].state, 'Early evidence');
  const changed = observations.map((o, i) => ({
    ...o,
    correct: i >= 6
  }));
  assert.ok(analyseLearning({
    observations: changed
  }).skills[0].trend.change > .7);
  const mixed = changed.map((o, i) => ({
    ...o,
    difficulty: i >= 6 ? 'stretch' : 'foundation'
  }));
  assert.ok(analyseLearning({
    observations: mixed
  }).skills.every(s => !s.trend));
});
test('hints, repeats, context notes and duplicate observations cannot inflate independent understanding', () => {
  const items = [observation(0, {
    correct: true
  }), observation(1, {
    helped: true,
    correct: true
  }), observation(2, {
    previous_exposures: 1,
    correct: true
  }), observation(3, {
    context_note: {
      category: 'external_help'
    },
    correct: true
  }), observation(4, {
    family_id: 'family-0',
    correct: true
  }), observation(5, {
    source: 'offline_adult_verified',
    correct: true
  })];
  const r = analyseLearning({
    observations: [...items, items[0]]
  });
  assert.equal(r.skills[0].estimate.n, 1);
  assert.equal(r.skills[0].helped, 1);
  assert.equal(r.skills[0].repeated, 2);
  assert.equal(r.skills[0].contextExcluded, 1);
  assert.equal(r.attempts[0].correct, 5);
  assert.equal(analyseLearning({
    observations: [observation(0, {
      helped: true
    })]
  }).skills[0].estimate.mean, null);
  const offline = analyseLearning({
    observations: [],
    offline: [{
      ...observation(0),
      source: 'offline_adult_verified',
      verified_at: '2026-10-01',
      correct: true
    }]
  });
  assert.equal(offline.skills.length, 0);
  assert.equal(offline.offline[0].correct, 1);
});
test('fast answers alone without an approved model never become an effort judgement', () => {
  const observations = Array.from({
    length: 6
  }, (_, n) => observation(n, {
    correct: n % 2 === 0,
    events: [{
      kind: 'view',
      session_id: 's'
    }, {
      kind: 'decision',
      session_id: 's',
      active_ms: 150,
      elapsed_ms: 150
    }]
  }));
  const no = analyseLearning({
    observations
  });
  assert.equal(no.totals.reviewActivities, 0);
  assert.equal(no.skills[0].estimate.n, 6);
  const active = analyseLearning({
    observations,
    model: {
      id: 'engineering-fixture-only',
      artifact: model
    }
  });
  assert.equal(active.totals.reviewActivities, 1);
  assert.equal(active.skills[0].estimate.n, 0);
  assert.equal(active.attempts[0].correct, 3);
  assert.equal(active.skills[0].state, 'Not enough independent evidence');
  const partial = observations.map((o, i) => i === 0 ? {
      ...o,
      events: []
    } : o),
    unknown = analyseLearning({
      observations: partial,
      model: {
        id: 'engineering-fixture-only',
        artifact: model
      }
    });
  assert.equal(unknown.totals.reviewActivities, 0);
  assert.equal(unknown.attempts[0].modelEstimatedCount, 5);
  assert.equal(unknown.attempts[0].reviewAvailable, false);
  assert.match(unknown.attempts[0].status, /withheld/);
});
test('single errors do not establish misconceptions; repeated fresh patterns can be described', () => {
  const items = Array.from({
    length: 12
  }, (_, n) => observation(n, {
    misconception: n % 2 === 0 ? 'Added denominators' : null
  }));
  assert.equal(analyseLearning({
    observations: items.slice(0, 1)
  }).skills[0].misconceptions.length, 0);
  assert.equal(analyseLearning({
    observations: items
  }).skills[0].misconceptions[0].count, 6);
});
test('withdrawn content keeps its original marks while leaving current learning estimates', () => {
  const o = observation(0, {
      content_status: 'withdrawn',
      correct: true
    }),
    r = analyseLearning({
      observations: [o]
    });
  assert.equal(r.attempts[0].correct, 1);
  assert.equal(r.skills[0].contentExcluded, 1);
  assert.equal(r.skills[0].estimate.mean, null);
  assert.equal(processFeatures(o), null);
});
test('personal pacing comparisons require earlier comparable fresh evidence and never set an intent flag', () => {
  const items = Array.from({
    length: 18
  }, (_, n) => observation(n, {
    correct: true,
    events: [{
      kind: 'view',
      session_id: 's'
    }, {
      kind: 'decision',
      session_id: 's',
      active_ms: n < 12 ? 15000 : 1000,
      elapsed_ms: n < 12 ? 15000 : 1000
    }]
  }));
  const r = analyseLearning({
    observations: items
  });
  assert.equal(r.attempts[0].timingComparisons.length, 1);
  assert.equal(r.attempts[0].timingComparisons[0].priorMedianSeconds, 15);
  assert.equal(r.attempts[0].timingComparisons[0].currentMedianSeconds, 1);
  assert.equal(r.attempts[0].review, false);
  const mixed = items.map((o, i) => ({
    ...o,
    difficulty: i < 12 ? 'foundation' : 'stretch'
  }));
  assert.equal(analyseLearning({
    observations: mixed
  }).attempts[0].timingComparisons.length, 0);
});
test('offline training separates learners, tests the full pattern rule and cannot activate development fixtures', () => {
  const dataset = {
    source: 'synthetic_development',
    reviewed: true,
    validation_context: 'Synthetic engineering fixture only, never an educational validation.',
    context: {
      modes: ['independent'],
      year_groups: [5]
    },
    rows: []
  };
  for (let child = 0; child < 40; child++) for (let n = 0; n < 48; n++) {
    const label = n % 3 === 0 ? 1 : 0,
      o = observation(n, {
        attempt_id: 'attempt-' + Math.floor(n / 6),
        events: [{
          kind: 'view',
          session_id: 's'
        }, {
          kind: 'decision',
          session_id: 's',
          active_ms: label ? 100 : 12000,
          elapsed_ms: label ? 100 : 14000
        }]
      });
    dataset.rows.push({
      learner_id: 'synthetic-' + child,
      reviewer_id: 'engineer',
      review_note: 'Synthetic fixture label, not a real child.',
      label,
      observation: o
    });
  }
  const a = trainResponseModel(dataset);
  assert.equal(a.release_gates_met, false);
  assert.equal(a.evaluation.split, 'learner-held-out');
  assert.equal(a.evaluation.threshold_source, 'separate-learner-validation');
  assert.equal(Object.values(a.evaluation.partition_learners).reduce((a, b) => a + b, 0), 40);
  assert.ok(a.evaluation.partition_learners.test >= 2);
  assert.ok(a.evaluation.partition_learners.validation >= 2);
  assert.equal(a.evaluation.activity_patterns.rows, a.evaluation.partition_learners.test * 8);
  assert.equal(a.evaluation.fp, 0);
  assert.ok(a.evaluation.recall > .9);
  assert.equal(verifyResponseModel(dataset, a).reproducible, true);
  const tampered = structuredClone(a);
  tampered.weights[0] += .1;
  assert.throws(() => verifyResponseModel(dataset, tampered), /does not reproduce/);
  const same = trainResponseModel(dataset);
  assert.deepEqual(a.weights, same.weights);
  assert.equal(a.dataset.sha256, same.dataset.sha256);
  const bad = structuredClone(dataset);
  bad.rows[0].observation.events = [];
  assert.throws(() => trainResponseModel(bad), /timing/);
  const wrong = structuredClone(dataset);
  wrong.context.year_groups = [6];
  assert.throws(() => trainResponseModel(wrong), /context/);
});
test('indistinguishable fast fluent and fast guessing patterns do not produce a releasable classifier', () => {
  const dataset = {
    source: 'synthetic_development',
    reviewed: true,
    validation_context: 'Synthetic indistinguishability test. This is not a validation dataset.',
    context: {
      modes: ['independent'],
      year_groups: [5]
    },
    rows: []
  };
  for (let child = 0; child < 40; child++) for (let n = 0; n < 20; n++) dataset.rows.push({
    learner_id: 'fixture-' + child,
    reviewer_id: 'engineer',
    label: n % 2,
    review_note: 'Synthetic opposite labels with identical observable inputs.',
    observation: observation(0, {
      events: [{
        kind: 'view',
        session_id: 's'
      }, {
        kind: 'decision',
        session_id: 's',
        active_ms: 500,
        elapsed_ms: 500
      }]
    })
  });
  const a = trainResponseModel(dataset);
  assert.equal(a.release_gates_met, false);
  assert.equal(a.evaluation.recall, 0);
  assert.equal(a.evaluation.fp, 0);
});
