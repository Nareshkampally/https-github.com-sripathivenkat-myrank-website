import test from 'node:test';
import assert from 'node:assert/strict';
import { createLearningTelemetry } from '../public/learning-telemetry.js';
const storage = () => {
  const m = new Map();
  return {
    getItem: k => m.get(k),
    setItem: (k, v) => m.set(k, v)
  };
};
const doc = () => ({
  visibilityState: 'visible',
  listeners: new Map(),
  addEventListener(k, f) {
    this.listeners.set(k, f);
  },
  removeEventListener(k) {
    this.listeners.delete(k);
  }
});
test('visibility changes exclude hidden time and all answer revisions remain separate observations', async () => {
  let now = 0;
  const d = doc(),
    received = [];
  const t = createLearningTelemetry({
    attemptId: 'a',
    document: d,
    storage: storage(),
    clock: () => now,
    rpc: async (_n, p) => {
      received.push(...p.p_events);
      return {};
    }
  });
  t.start();
  t.view('q');
  await t.flush();
  now = 3000;
  d.visibilityState = 'hidden';
  d.listeners.get('visibilitychange')();
  await t.flush();
  now = 23000;
  d.visibilityState = 'visible';
  d.listeners.get('visibilitychange')();
  await t.flush();
  now = 24000;
  await t.beforeAnswer();
  await t.flush();
  const decision = received.find(e => e.kind === 'decision');
  assert.equal(decision.active_ms, 4000);
  assert.equal(decision.elapsed_ms, 24000);
  assert.equal(decision.capture_gap, false);
  now = 26000;
  await t.beforeAnswer();
  await t.flush();
  assert.equal(received.filter(e => e.kind === 'decision').length, 2);
  t.stop();
  await t.flush();
  assert.equal(d.listeners.size, 0);
});
test('timing retries preserve UUIDs and never block an answer save', async () => {
  let now = 0,
    fail = true;
  const d = doc(),
    s = storage(),
    received = [];
  const t = createLearningTelemetry({
    attemptId: 'retry',
    document: d,
    storage: s,
    clock: () => now,
    rpc: async (_n, p) => {
      if (fail) throw new Error('offline');
      received.push(...p.p_events);
      return {};
    }
  });
  t.view('q');
  await t.flush();
  now = 1000;
  await t.beforeAnswer();
  await t.flush();
  assert.equal(t.pending, 2);
  const ids = JSON.parse(s.getItem('myrank.events.retry')).map(e => e.id);
  fail = false;
  await t.flush();
  assert.equal(t.pending, 0);
  assert.deepEqual(received.map(e => e.id), ids);
  let release,
    first = true;
  const blocked = createLearningTelemetry({
    attemptId: 'blocked',
    document: d,
    storage: storage(),
    clock: () => now,
    rpc: () => {
      if (first) {
        first = false;
        return new Promise(r => release = r);
      }
      return Promise.resolve({});
    }
  });
  blocked.view('q');
  now = 2000;
  assert.equal(await Promise.race([blocked.beforeAnswer().then(() => true), new Promise(r => setTimeout(() => r(false), 30))]), true);
  release({});
  await blocked.flush();
  blocked.stop();
  t.stop();
});
test('long scheduling gaps are explicitly marked incomplete and resumed uploads keep session identity', async () => {
  let now = 0;
  const d = doc(),
    s = storage();
  const t = createLearningTelemetry({
    attemptId: 'gap',
    document: d,
    storage: s,
    clock: () => now,
    rpc: async () => {
      throw new Error('offline');
    }
  });
  t.view('q');
  await t.flush();
  now = 120000;
  await t.beforeAnswer();
  await t.flush();
  const retained = JSON.parse(s.getItem('myrank.events.gap'));
  assert.equal(retained.at(-1).capture_gap, true);
  const received = [],
    resumed = createLearningTelemetry({
      attemptId: 'gap',
      document: d,
      storage: s,
      clock: () => now,
      rpc: async (_n, p) => {
        received.push(...p.p_events);
        return {};
      }
    });
  resumed.view('q');
  await resumed.flush();
  assert.equal(new Set(received.filter(e => e.kind === 'view').map(e => e.session_id)).size, 2);
  t.stop();
  resumed.stop();
  await resumed.flush();
});
test('disabled optional observations attach no listeners, read no queue and send no timing data', async () => {
  const d = doc();
  let reads = 0,
    writes = 0,
    requests = 0;
  const t = createLearningTelemetry({
    enabled: false,
    attemptId: 'disabled',
    document: d,
    storage: {
      getItem() {
        reads++;
        return '[]';
      },
      setItem() {
        writes++;
      }
    },
    rpc: async () => {
      requests++;
      return {};
    }
  });
  t.start();
  t.view('question');
  t.event('visibility');
  await t.beforeAnswer();
  await t.flush();
  t.stop();
  assert.equal(d.listeners.size, 0);
  assert.equal(reads, 0);
  assert.equal(writes, 0);
  assert.equal(requests, 0);
  assert.equal(t.pending, 0);
});
