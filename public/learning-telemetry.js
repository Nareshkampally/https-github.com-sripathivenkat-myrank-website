// First-party process observations only. No keystrokes, screen contents or external browsing history.
export function createLearningTelemetry({
  enabled = true,
  attemptId,
  rpc,
  document: doc = globalThis.document,
  clock = () => performance.now(),
  storage = globalThis.sessionStorage,
  onStatus = () => {},
  timingWindow = () => ({})
}) {
  if (!enabled) return {
    view() {},
    event() {},
    beforeAnswer: async () => {},
    flush: async () => {},
    start() {},
    stop() {},
    get pending() {
      return 0;
    }
  };
  const key = 'myrank.events.' + attemptId,
    sessionId = crypto.randomUUID();
  let sequence = 0,
    current = null,
    last = clock(),
    active = 0,
    elapsed = 0,
    disposed = false,
    queue = [],
    sending = null,
    periodic,
    gap = false,
    wasVisible = doc?.visibilityState !== 'hidden';
  const totals = new Map();
  try {
    queue = JSON.parse(storage.getItem(key) || '[]').filter(e => e && e.id && e.session_id).slice(-500);
  } catch {}
  function persist() {
    try {
      storage.setItem(key, JSON.stringify(queue));
    } catch {
      onStatus('Timing records could not be retained on this device.');
    }
  }
  function tick() {
    const now = clock(),
      raw = Math.max(0, now - last),
      delta = Math.min(60000, raw);
    if (current && raw > 60000) gap = true;
    last = now;
    if (current) {
      elapsed += delta;
      if (wasVisible) active += delta;
      totals.set(current, {
        active,
        elapsed,
        gap
      });
    }
    wasVisible = doc.visibilityState !== 'hidden';
  }
  function add(kind) {
    if (!current || disposed) return;
    tick();
    queue.push({
      id: crypto.randomUUID(),
      session_id: sessionId,
      sequence: ++sequence,
      question_version_id: current,
      kind,
      active_ms: Math.round(active),
      elapsed_ms: Math.round(elapsed),
      capture_gap: gap,
      visible: doc.visibilityState !== 'hidden',
      ...timingWindow()
    });
    if (queue.length > 500) {
      queue = queue.slice(-500);
      gap = true;
      for (const e of queue) e.capture_gap = true;
      onStatus('Some timing observations were dropped; the report will show incomplete evidence.');
    }
    persist();
  }
  async function flush() {
    if (sending) return sending;
    if (!queue.length) return;
    sending = (async () => {
      try {
        while (queue.length) {
          const batch = queue.slice(0, 40);
          const result = await rpc('record_learning_events', {
            p_attempt_id: attemptId,
            p_events: batch
          });
          const ids = new Set(batch.map(e => e.id));
          queue = queue.filter(e => !ids.has(e.id));
          persist();
          if (result.closed) {
            queue = [];
            persist();
            break;
          }
        }
        onStatus('');
      } catch {
        onStatus('Timing evidence has not synced. Saved answers and marks are separate.');
      } finally {
        sending = null;
      }
    })();
    return sending;
  }
  function view(id) {
    if (id === current) return;
    if (current) add('leave');
    current = id;
    const saved = totals.get(id);
    active = saved?.active || 0;
    elapsed = saved?.elapsed || 0;
    gap = saved?.gap || false;
    last = clock();
    add('view');
    void flush();
  }
  function event(kind) {
    add(kind);
    void flush();
  }
  async function beforeAnswer() {
    add('decision');
    void flush();
  }
  function visibility() {
    add('visibility');
    void flush();
  }
  function start() {
    doc.addEventListener('visibilitychange', visibility);
    periodic = setInterval(() => {
      add('interval');
      void flush();
    }, 15000);
  }
  function stop() {
    if (disposed) return;
    add('leave');
    disposed = true;
    clearInterval(periodic);
    doc.removeEventListener('visibilitychange', visibility);
    void flush();
  }
  return {
    view,
    event,
    beforeAnswer,
    flush,
    start,
    stop,
    get pending() {
      return queue.length;
    }
  };
}
