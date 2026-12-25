// Explainable, deterministic inference. Raw marks are never changed by this module.
export const FEATURE_VERSION = 'response-process-v1';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const number = x => Number.isFinite(Number(x)) ? Number(x) : 0;
export const sigmoid = x => 1 / (1 + Math.exp(-clamp(x, -35, 35)));

// Regularised incomplete beta, used for actual posterior intervals (not a made-up confidence score).
function logGamma(z) {
  const c = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
  if (z < .5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  z--;
  let x = .9999999999998099;
  for (let i = 0; i < c.length; i++) x += c[i] / (z + i + 1);
  const t = z + c.length - .5;
  return .5 * Math.log(2 * Math.PI) + (z + .5) * Math.log(t) - t + Math.log(x);
}
function betaFraction(a, b, x) {
  const tiny = 1e-30;
  let c = 1,
    d = 1 - (a + b) * x / (a + 1);
  d = 1 / (Math.abs(d) < tiny ? tiny : d);
  let h = d;
  for (let m = 1; m < 250; m++) {
    let aa = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-12) break;
  }
  return h;
}
function betaCDF(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return x < (a + 1) / (a + b + 2) ? bt * betaFraction(a, b, x) / a : 1 - bt * betaFraction(b, a, 1 - x) / b;
}
function quantile(p, a, b) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 55; i++) {
    const mid = (lo + hi) / 2;
    if (betaCDF(mid, a, b) < p) lo = mid;else hi = mid;
  }
  return (lo + hi) / 2;
}
export function posterior(correct, total) {
  if (!Number.isInteger(total) || !Number.isInteger(correct) || correct < 0 || correct > total) throw new Error('Invalid evidence counts');
  if (!total) return {
    mean: null,
    lower: null,
    upper: null,
    n: 0,
    correct: 0,
    prior: 'Beta(1,1)'
  };
  const a = correct + 1,
    b = total - correct + 1;
  return {
    mean: a / (a + b),
    lower: quantile(.025, a, b),
    upper: quantile(.975, a, b),
    n: total,
    correct,
    prior: 'Beta(1,1)'
  };
}
export function processFeatures(o) {
  if (o.source && o.source !== 'online_server_marked' || o.content_status === 'withdrawn') return null;
  const events = o.events || [],
    decision = events.find(e => e.kind === 'decision');
  if (events.some(e => e.capture_gap) || !decision || !events.some(e => e.kind === 'view' && e.session_id === decision.session_id)) return null;
  if (new Set(events.filter(e => e.kind === 'view').map(e => e.session_id)).size !== 1) return null;
  const active = number(decision.active_ms),
    elapsed = number(decision.elapsed_ms);
  if (active <= 0 || elapsed < active || elapsed > 21600000) return null;
  const words = Math.max(1, (String(o.stem || '') + ' ' + (o.options || []).map(x => x.text || '').join(' ')).trim().split(/\s+/).length);
  if (o.mode === 'timed' && (!Number.isFinite(decision.remaining_ms) || !Number.isFinite(decision.window_ms) || decision.window_ms <= 0)) return null;
  const remaining = o.mode === 'timed' ? clamp(decision.remaining_ms / decision.window_ms, 0, 1) : 1;
  return [Math.log1p(active / 1000), Math.log1p(active / (words + 12)), active / elapsed, remaining, Math.min(10, number(o.recorded_revisions)) / 10, clamp(number(o.position) / Math.max(1, number(o.max_score)), 0, 1)];
}
export function predictResponse(o, model) {
  const artifact = model?.artifact || model;
  if (!artifact || artifact.schema !== 'myrank-response-logit-v1' || artifact.feature_version !== FEATURE_VERSION) return {
    state: 'uncalibrated',
    score: null
  };
  const features = processFeatures(o);
  if (!features) return {
    state: 'timing_unavailable',
    score: null
  };
  if (number(o.previous_exposures) > 0) return {
    state: 'repeat_question',
    score: null
  };
  if (o.helped) return {
    state: 'supported',
    score: null
  };
  if (!artifact.context?.modes?.includes(o.mode) || !artifact.context?.year_groups?.includes(Number(o.year_group)) || !(artifact.context.extra_time_percents || [0]).includes(number(o.extra_time_percent))) return {
    state: 'outside_validation_context',
    score: null
  };
  if (artifact.weights?.length !== 6 || artifact.means?.length !== 6 || artifact.scales?.length !== 6) return {
    state: 'invalid_model',
    score: null
  };
  const z = features.reduce((s, x, i) => s + (x - artifact.means[i]) / artifact.scales[i] * artifact.weights[i], number(artifact.intercept));
  if (!Number.isFinite(z)) return {
    state: 'invalid_model',
    score: null
  };
  return {
    state: 'estimated',
    score: sigmoid(z),
    threshold: artifact.threshold,
    features
  };
}
export function analyseLearning(evidence) {
  const identities = new Set();
  const observations = (evidence.observations || []).filter(o => {
    const id = o.attempt_id + '|' + o.question_version_id;
    if (o.source !== 'online_server_marked' || identities.has(id)) return false;
    identities.add(id);
    return true;
  }).slice().sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at) || a.position - b.position);
  const approvedModel = evidence.model?.artifact || null,
    attempts = new Map(),
    skills = new Map();
  const records = observations.map(o => ({
    ...o,
    process: processFeatures(o),
    response: predictResponse(o, approvedModel)
  }));
  for (const o of records) {
    if (!attempts.has(o.attempt_id)) attempts.set(o.attempt_id, {
      id: o.attempt_id,
      title: o.title,
      mode: o.mode,
      date: o.submitted_at,
      items: [],
      review: false
    });
    attempts.get(o.attempt_id).items.push(o);
  }
  for (const a of attempts.values()) {
    const estimated = a.items.filter(o => o.response.state === 'estimated'),
      flagged = estimated.filter(o => o.response.score >= o.response.threshold);
    a.flagged = flagged.length;
    a.timingCount = a.items.filter(o => o.process).length;
    a.modelEstimatedCount = estimated.length;
    a.reviewAvailable = !!approvedModel && estimated.length === a.items.length && a.items.length === Number(a.items[0].max_score);
    a.review = a.reviewAvailable && flagged.length >= 3 && flagged.length / Math.max(1, estimated.length) >= .2;
    a.correct = a.items.filter(o => o.correct).length;
    a.total = a.items.length;
    const times = a.items.filter(o => o.process).map(o => {
      const d = o.events.find(e => e.kind === 'decision');
      return d.active_ms / 1000;
    }).sort((x, y) => x - y);
    a.medianSeconds = times.length ? (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2 : null;
    a.status = a.review ? 'Review response pattern' : !approvedModel ? 'Behaviour model awaiting validation' : !a.reviewAvailable ? 'Partial model coverage; activity judgement withheld' : 'No pattern flagged by the current model';
    // Descriptive comparisons use this learner's earlier, fresh responses in the
    // same topic/difficulty/mode/year context. No motivation threshold is inferred.
    const median = list => {
      const sorted = list.slice().sort((x, y) => x - y);
      return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    };
    const contexts = new Map(),
      contextKey = o => [o.subject, o.topic || o.skill, o.difficulty, o.mode, o.year_group].join('|');
    for (const o of a.items.filter(o => o.process && !o.helped && !number(o.previous_exposures) && !['external_help', 'interruption', 'technical_problem'].includes(o.context_note?.category))) {
      const key = contextKey(o);
      const list = contexts.get(key) || [];
      list.push(o);
      contexts.set(key, list);
    }
    a.timingComparisons = [...contexts.entries()].flatMap(([key, current]) => {
      const prior = records.filter(o => o.attempt_id !== a.id && new Date(o.submitted_at) < new Date(a.date) && contextKey(o) === key && o.process && !o.helped && !number(o.previous_exposures) && !['external_help', 'interruption', 'technical_problem'].includes(o.context_note?.category));
      if (prior.length < 10 || new Set(prior.map(o => o.attempt_id)).size < 2) return [];
      return [{
        subject: current[0].subject,
        topic: current[0].topic || current[0].skill,
        level: current[0].difficulty,
        mode: current[0].mode,
        priorN: prior.length,
        priorActivities: new Set(prior.map(o => o.attempt_id)).size,
        currentN: current.length,
        priorMedianSeconds: median(prior.map(o => o.events.find(e => e.kind === 'decision').active_ms / 1000)),
        currentMedianSeconds: median(current.map(o => o.events.find(e => e.kind === 'decision').active_ms / 1000))
      }];
    });
  }
  const seen = new Set();
  for (const o of records) {
    const topic = o.topic || o.skill || 'Unclassified',
      level = o.difficulty || 'Unspecified',
      context = o.mode === 'timed' ? 'timed' : 'untimed';
    const key = [o.subject, topic, o.skill, level, context].join('|');
    if (!skills.has(key)) skills.set(key, {
      key,
      subject: o.subject,
      topic,
      skill: o.skill || topic,
      level,
      context,
      all: [],
      eligible: [],
      helped: 0,
      repeated: 0,
      uncertain: 0,
      contextExcluded: 0,
      contentExcluded: 0,
      prerequisites: o.prerequisites || [],
      misconceptions: new Map()
    });
    const s = skills.get(key);
    s.all.push(o);
    const family = o.family_id || o.question_version_id;
    const repeated = number(o.previous_exposures) > 0 || seen.has(family);
    seen.add(family);
    const uncertain = attempts.get(o.attempt_id).review && o.response.state === 'estimated' && o.response.score >= o.response.threshold;
    if (o.content_status === 'withdrawn') {
      s.contentExcluded++;
      continue;
    }
    if (['external_help', 'technical_problem', 'interruption'].includes(o.context_note?.category)) {
      s.contextExcluded++;
      continue;
    }
    if (o.helped) {
      s.helped++;
      continue;
    }
    if (repeated) {
      s.repeated++;
      continue;
    }
    if (uncertain) {
      s.uncertain++;
      continue;
    }
    s.eligible.push(o);
    if (!o.correct && o.misconception) {
      const m = s.misconceptions.get(o.misconception) || {
        count: 0,
        attempts: new Set()
      };
      m.count++;
      m.attempts.add(o.attempt_id);
      s.misconceptions.set(o.misconception, m);
    }
  }
  const results = [...skills.values()].map(s => {
    const estimate = posterior(s.eligible.filter(o => o.correct).length, s.eligible.length),
      sessions = new Set(s.eligible.map(o => o.attempt_id)).size;
    const enough = estimate.n >= 5 && sessions >= 2;
    const state = !estimate.n ? 'Not enough independent evidence' : !enough ? 'Early evidence' : estimate.upper < .75 ? 'Support recommended' : estimate.lower >= .6 ? 'Encouraging evidence' : 'Developing evidence';
    const boundaries = s.eligible.map((o, i) => i > 0 && o.attempt_id !== s.eligible[i - 1].attempt_id ? i : null).filter(i => i !== null),
      half = boundaries.sort((a, b) => Math.abs(a - s.eligible.length / 2) - Math.abs(b - s.eligible.length / 2))[0] || 0,
      early = s.eligible.slice(0, half),
      late = s.eligible.slice(half);
    let trend = null;
    if (early.length >= 5 && late.length >= 5 && sessions >= 2 && early.at(-1).attempt_id !== late[0].attempt_id) {
      const p1 = posterior(early.filter(o => o.correct).length, early.length),
        p2 = posterior(late.filter(o => o.correct).length, late.length);
      trend = {
        earlier: p1,
        later: p2,
        change: p2.mean - p1.mean,
        clear: p2.lower > p1.upper || p1.lower > p2.upper
      };
    }
    const misconceptions = [...s.misconceptions.entries()].filter(([, v]) => v.count >= 3 && v.attempts.size >= 2).map(([label, v]) => ({
      label,
      count: v.count,
      activities: v.attempts.size
    }));
    const next = state === 'Support recommended' ? `Revisit ${s.skill} in Learn & Solve, then try fresh related questions.` : s.uncertain ? 'Try a short untimed check before drawing a stronger conclusion.' : s.helped && !estimate.n ? 'Try a fresh question without an in-app hint when ready.' : !enough ? 'Collect fresh answers across another activity.' : 'Continue with varied questions at this difficulty.';
    return {
      ...s,
      responseCoverage: {
        modelEstimated: s.eligible.filter(o => o.response.state === 'estimated').length,
        timingAvailable: s.eligible.filter(o => o.process).length,
        total: s.eligible.length
      },
      misconceptions,
      estimate,
      sessions,
      state,
      trend,
      next,
      last: s.all.at(-1),
      evidenceCount: s.all.length
    };
  }).sort((a, b) => ({
    'Support recommended': 0,
    'Not enough independent evidence': 4,
    'Early evidence': 3,
    'Developing evidence': 1,
    'Encouraging evidence': 2
  })[a.state] - {
    'Support recommended': 0,
    'Not enough independent evidence': 4,
    'Early evidence': 3,
    'Developing evidence': 1,
    'Encouraging evidence': 2
  }[b.state]);
  for (const s of results) s.prerequisiteEvidence = s.prerequisites.map(name => ({
    name,
    evidence: results.find(p => p.subject === s.subject && p.skill.toLowerCase() === name.toLowerCase() && p.context === s.context)
  }));
  const offline = (evidence.offline || []).filter(o => o.source === 'offline_adult_verified' && o.verified_at && o.content_status !== 'withdrawn').reduce((map, o) => {
    const key = [o.subject, o.topic || o.skill].join('|');
    const s = map.get(key) || {
      subject: o.subject,
      topic: o.topic || o.skill,
      total: 0,
      correct: 0,
      activities: new Set()
    };
    s.total++;
    if (o.correct) s.correct++;
    s.activities.add(o.attempt_id);
    map.set(key, s);
    return map;
  }, new Map());
  return {
    schema: 'learning-analysis-v1',
    model: approvedModel,
    modelId: evidence.model?.id || null,
    skills: results,
    attempts: [...attempts.values()].reverse(),
    offline: [...offline.values()].map(o => ({
      ...o,
      activities: o.activities.size
    })),
    totals: {
      questions: records.length,
      activities: attempts.size,
      reviewActivities: [...attempts.values()].filter(a => a.review).length,
      fresh: results.reduce((n, s) => n + s.estimate.n, 0)
    },
    generatedAt: evidence.generated_at,
    window: evidence.window || 'Most recent 100 submitted activities'
  };
}
