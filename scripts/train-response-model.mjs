// Offline supervised training. No network requests or automatic deployment.
// Labels describe reviewed response-process evidence, never a child's character.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { processFeatures, sigmoid, FEATURE_VERSION } from '../public/learning-engine.js';
export function wilsonUpper(successes, n) {
  if (!n) return 1;
  const z = 1.96,
    p = successes / n;
  return (p + z * z / (2 * n) + z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n);
}
function evaluate(rows, threshold) {
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0,
    brier = 0;
  for (const r of rows) {
    const flag = r.score >= threshold;
    if (r.label) {
      if (flag) tp++;else fn++;
    } else if (flag) fp++;else tn++;
    brier += (r.score - r.label) ** 2;
  }
  return {
    rows: rows.length,
    learners: new Set(rows.map(r => r.learner_id)).size,
    positive_count: tp + fn,
    negative_count: tn + fp,
    tp,
    fp,
    tn,
    fn,
    recall: tp + fn ? tp / (tp + fn) : 0,
    precision: tp + fp ? tp / (tp + fp) : 0,
    false_positive_rate: tn + fp ? fp / (tn + fp) : null,
    false_positive_upper95: wilsonUpper(fp, tn + fp),
    brier: rows.length ? brier / rows.length : null
  };
}
function evaluateActivities(rows, threshold) {
  const groups = new Map();
  for (const r of rows) {
    const key = r.learner_id + '|' + r.observation.attempt_id;
    if (!r.observation.attempt_id) continue;
    const list = groups.get(key) || [];
    list.push(r);
    groups.set(key, list);
  }
  const complete = [...groups.values()].filter(list => list.length === Number(list[0].observation.max_score) && new Set(list.map(r => r.observation.position)).size === list.length);
  const labelled = complete.map(list => {
    const actual = list.filter(r => r.label === 1).length,
      flagged = list.filter(r => r.score >= threshold).length;
    return {
      learner_id: list[0].learner_id,
      label: actual >= 3 && actual / list.length >= .2 ? 1 : 0,
      score: flagged >= 3 && flagged / list.length >= .2 ? 1 : 0
    };
  });
  return {
    ...evaluate(labelled, .5),
    unit: 'complete independently reviewed activities',
    label_basis: 'Repeated reviewed response concerns, not motivation or character'
  };
}
export function trainResponseModel(dataset, rawDataset = JSON.stringify(dataset)) {
  if (!Array.isArray(dataset.rows) || dataset.rows.length < 100) throw new Error('At least 100 reviewed development rows are required; release gates require substantially more.');
  if (!dataset.validation_context || !Array.isArray(dataset.context?.modes) || !dataset.context.modes.length || !Array.isArray(dataset.context.year_groups) || !dataset.context.year_groups.length) throw new Error('Document the intended validation context and modes.');
  const rows = dataset.rows.map((r, index) => {
    if (!r.learner_id || ![0, 1].includes(r.label) || !r.reviewer_id || !r.review_note) throw new Error('Each row needs a pseudonymous learner, reviewer, rationale and binary process label: ' + index);
    const features = processFeatures(r.observation);
    if (!features) throw new Error('Incomplete or resumed timing cannot be used as labelled training data: ' + index);
    if (r.observation.previous_exposures > 0 || r.observation.helped) throw new Error('Exclude repeated and supported responses from this classifier.');
    if (!dataset.context.modes.includes(r.observation.mode) || !dataset.context.year_groups.includes(Number(r.observation.year_group)) || !(dataset.context.extra_time_percents || [0]).includes(Number(r.observation.extra_time_percent) || 0)) throw new Error('A row is outside the documented validation context: ' + index);
    return {
      ...r,
      features
    };
  });
  const learners = [...new Set(rows.map(r => r.learner_id))];
  if (learners.length < 10) throw new Error('Use at least ten distinct learners for group-held-out development.');
  const partition = id => createHash('sha256').update('myrank-split-v1:' + id).digest()[0] % 4;
  const heldout = new Set(learners.filter(id => partition(id) === 0));
  const validationIds = new Set(learners.filter(id => partition(id) === 1));
  const train = rows.filter(r => !heldout.has(r.learner_id) && !validationIds.has(r.learner_id)),
    validation = rows.filter(r => validationIds.has(r.learner_id)),
    test = rows.filter(r => heldout.has(r.learner_id));
  for (const part of [train, validation, test]) if (!part.some(r => r.label === 0) || !part.some(r => r.label === 1)) throw new Error('Both label classes must exist in training and held-out learners.');
  const means = Array.from({
    length: 6
  }, (_, i) => train.reduce((s, r) => s + r.features[i], 0) / train.length);
  const scales = means.map((m, i) => Math.max(.001, Math.sqrt(train.reduce((s, r) => s + (r.features[i] - m) ** 2, 0) / train.length)));
  const standard = r => r.features.map((x, i) => (x - means[i]) / scales[i]);
  const x = train.map(standard),
    weights = Array(6).fill(0);
  let intercept = 0;
  for (let epoch = 0; epoch < 800; epoch++) {
    const grad = Array(6).fill(0);
    let bias = 0;
    for (let n = 0; n < train.length; n++) {
      const error = sigmoid(intercept + x[n].reduce((s, v, i) => s + v * weights[i], 0)) - train[n].label;
      bias += error;
      for (let i = 0; i < 6; i++) grad[i] += error * x[n][i];
    }
    intercept -= .12 * bias / train.length;
    for (let i = 0; i < 6; i++) weights[i] -= .12 * (grad[i] / train.length + .01 * weights[i]);
  }
  const validationScored = validation.map(r => ({
    ...r,
    score: sigmoid(intercept + standard(r).reduce((s, v, i) => s + v * weights[i], 0))
  }));
  const scored = test.map(r => ({
    ...r,
    score: sigmoid(intercept + standard(r).reduce((s, v, i) => s + v * weights[i], 0))
  }));
  let threshold = .999,
    validationEvaluation = evaluate(validationScored, threshold);
  for (let t = .5; t <= .995; t += .005) {
    const result = evaluate(validationScored, t);
    if (result.false_positive_upper95 <= .05 && result.recall > validationEvaluation.recall) {
      threshold = Number(t.toFixed(3));
      validationEvaluation = result;
    }
  }
  const evaluation = evaluate(scored, threshold);
  const bins = Array.from({
    length: 10
  }, (_, i) => {
    const list = scored.filter(r => Math.min(9, Math.floor(r.score * 10)) === i);
    return {
      from: i / 10,
      to: (i + 1) / 10,
      n: list.length,
      mean_score: list.length ? list.reduce((s, r) => s + r.score, 0) / list.length : null,
      observed_rate: list.length ? list.reduce((s, r) => s + r.label, 0) / list.length : null
    };
  });
  const byYear = [...new Set(scored.map(r => r.observation.year_group).filter(Boolean))].map(year => ({
    year_group: year,
    ...evaluate(scored.filter(r => r.observation.year_group === year), threshold)
  }));
  const byMode = dataset.context.modes.map(mode => ({
    mode,
    ...evaluate(scored.filter(r => r.observation.mode === mode), threshold)
  }));
  const extraPercents = dataset.context.extra_time_percents || [0],
    byExtra = extraPercents.map(percent => ({
      extra_time_percent: percent,
      ...evaluate(scored.filter(r => (Number(r.observation.extra_time_percent) || 0) === percent), threshold)
    }));
  const byContext = dataset.context.year_groups.flatMap(year => dataset.context.modes.flatMap(mode => extraPercents.map(extra => ({
    year_group: year,
    mode,
    extra_time_percent: extra,
    ...evaluate(scored.filter(r => Number(r.observation.year_group) === year && r.observation.mode === mode && (Number(r.observation.extra_time_percent) || 0) === extra), threshold)
  }))));
  const activityPatterns = evaluateActivities(scored, threshold);
  const coverage = [...dataset.context.year_groups.map(year => byYear.find(r => Number(r.year_group) === Number(year))), ...byMode, ...byExtra, ...byContext];
  const contextCoverage = coverage.every(r => r && r.negative_count >= 100 && r.positive_count >= 40 && r.false_positive_upper95 <= .05 && r.recall >= .5);
  const artifact = {
    schema: 'myrank-response-logit-v1',
    feature_version: FEATURE_VERSION,
    created_at: new Date().toISOString(),
    status: 'candidate',
    weights,
    means,
    scales,
    intercept,
    threshold,
    validation_context: dataset.validation_context,
    context: dataset.context,
    dataset: {
      source: dataset.source || 'unspecified',
      reviewed: dataset.reviewed === true,
      rows: rows.length,
      learners: learners.length,
      registry_id: dataset.training_export_id || null,
      sha256: createHash('sha256').update(rawDataset).digest('hex')
    },
    evaluation: {
      ...evaluation,
      split: 'learner-held-out',
      partition_policy: 'learner-hash-mod4-v1',
      threshold_source: 'separate-learner-validation',
      threshold_validation: validationEvaluation,
      calibration: bins,
      by_year: byYear,
      by_mode: byMode,
      by_extra: byExtra,
      by_context: byContext,
      context_coverage_passed: contextCoverage,
      activity_patterns: activityPatterns,
      partition_learners: {
        training: new Set(train.map(r => r.learner_id)).size,
        validation: validationIds.size,
        test: heldout.size
      }
    },
    limitations: ['Client-reported timing is fallible.', 'Prediction concerns responses, not intent or character.', 'Human validation and administrator activation are separate.', 'Thresholds must be revalidated after changes to question formats, age groups or support.']
  };
  artifact.release_gates_met = dataset.source === 'reviewed_pilot' && dataset.reviewed === true && rows.length >= 1000 && learners.length >= 30 && evaluation.rows >= 200 && evaluation.learners >= 10 && evaluation.negative_count >= 100 && evaluation.positive_count >= 40 && evaluation.false_positive_upper95 <= .05 && evaluation.recall >= .5 && contextCoverage && validationEvaluation.false_positive_upper95 <= .05 && activityPatterns.rows >= 100 && activityPatterns.negative_count >= 75 && activityPatterns.positive_count >= 20 && activityPatterns.false_positive_upper95 <= .05 && activityPatterns.recall >= .5;
  return artifact;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [input, output] = process.argv.slice(2);
    if (!input || !output) throw new Error('Usage: node scripts/train-response-model.mjs reviewed-dataset.json candidate-model.json');
    const raw = await readFile(input, 'utf8');
    const dataset = JSON.parse(raw);
    const artifact = trainResponseModel(dataset, raw);
    await writeFile(output, JSON.stringify(artifact, null, 2) + '\n');
    console.log(JSON.stringify({
      status: 'candidate',
      release_gates_met: artifact.release_gates_met,
      evaluation: artifact.evaluation,
      notice: 'No model was activated. Educational validation and administrator approval are required.'
    }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
