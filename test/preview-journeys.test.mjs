import { createTestTransport } from './http-transport.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalPreview } from '../scripts/local-preview.mjs';
import { createServer } from '../scripts/dev.mjs';
function storage() {
  const data = new Map();
  return {
    getItem: k => data.get(k) || null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k)
  };
}
test('the actual API client and view modules support reviewing every profile without sign-up', async () => {
  const preview = await createLocalPreview();
  const server = createServer({
      preview
    }),
    transport = createTestTransport(server);
  const base = transport.base,
    originalFetch = globalThis.fetch;
  globalThis.fetch = transport.fetch;
  try {
    globalThis.window = {
      MYRANK_CONFIG: {
        supabaseUrl: base + '/__preview',
        publishableKey: 'local-preview-only',
        previewMode: true,
        sampleContent: true
      }
    };
    globalThis.sessionStorage = storage();
    globalThis.localStorage = storage();
    globalThis.location = new URL(base);
    const {
      auth,
      api,
      rpc,
      settings
    } = await import('../public/api.js');
    const {
      childView,
      attemptView,
      resultView
    } = await import('../public/views-child.js');
    const {
      adultView
    } = await import('../public/views-adult.js');
    const {
      editorialView
    } = await import('../public/views-editorial.js');
    const state = {
      boot: null,
      preferences: {},
      attemptCache: new Map(),
      requestIds: new Map()
    };
    const ctx = {
      auth,
      api,
      rpc,
      settings,
      state,
      navigate: () => {},
      refresh: async () => {},
      render: async () => {},
      toast: () => {},
      modal: () => {},
      error: e => e.message,
      bootstrap: async () => state.boot = await api.bootstrap()
    };
    await auth.openPreview('child');
    let view = await childView(ctx, 'child/home');
    assert.match(view.html, /Hello, Ava/);
    assert.equal((view.html.match(/class="subject-card"/g) || []).length, 4);
    assert.doesNotMatch(view.html, /Your little steps|WORDS TO KEEP/);
    assert.match(view.html, /Riddle of the day/);
    assert.equal((await rpc('get_daily_riddle')).riddle.id, 1);
    const started = await api.startAttempt(state.boot.learners[0].id, state.boot.papers[0].id, 'practice');
    view = await attemptView(ctx, started.attempt.id);
    assert.match(view.html, /Question|QUESTION|question/);
    await api.saveAnswer(started.attempt.id, started.questions[0].id, 'A', 1);
    await api.submitAttempt(started.attempt.id, crypto.randomUUID());
    view = await resultView(ctx, started.attempt.id);
    assert.match(view.html, /Your questions, revisited/);
    for (const page of ['child/practice', 'child/learn-solve', 'child/learn-solve?lesson=cube', 'child/mocks', 'child/vocab-drills?mode=synonyms', 'child/vocab-drills?mode=antonyms', 'child/vocab-drills?mode=cloze', 'child/progress', 'child/mistakes', 'child/vocabulary', 'child/help']) {
      view = await childView(ctx, page);
      assert.ok(view.html.length > 100, page);
    }
    await auth.openPreview('parent');
    state.boot = null;
    for (const page of ['adult/home', 'adult/progress', 'adult/assignments', 'adult/printing', 'adult/access', 'adult/help']) {
      view = await adultView(ctx, page);
      assert.ok(view.html.length > 100, page);
    }
    assert.match((await adultView(ctx, 'adult/home')).html, /Nina Miller/);
    const family = await api.bootstrap(),
      ava = family.learners.find(l => l.display_name === 'Ava'),
      leo = family.learners.find(l => l.display_name === 'Leo');
    view = await adultView(ctx, 'adult/home?learner=' + ava.id);
    assert.match(view.html, /Ava's learning so far/);
    assert.match(view.html, /Learning by subject/);
    assert.match(view.html, /A focused area to support/);
    assert.match(view.html, /<details class="overview-subject peach">/);
    assert.match(view.html, /Mathematics results by topic/);
    assert.equal((view.html.match(/class="overview-bar-track"/g) || []).length, 6);
    assert.ok((view.html.match(/class="overview-progress"/g) || []).length > 4);
    assert.match(view.html, /Draw two equal-sized bars/);
    assert.match(view.html, /Review saved answers/);
    assert.match(view.html, /data-action="encouragement"/);
    view = await adultView(ctx, 'adult/home?learner=' + leo.id);
    assert.match(view.html, /Leo's learning so far/);
    assert.doesNotMatch(view.html, /Ava's learning so far/);
    assert.equal((view.html.match(/class="overview-bar-track"/g) || []).length, 6);
    assert.doesNotMatch(view.html, /A few patterns to explore together/);
    const linkedActivities = new Set();
    for (const child of [ava, leo]) {
      const overview = await adultView(ctx, 'adult/home?learner=' + child.id);
      for (const match of overview.html.matchAll(/href="#result\/([^"#?]+)"/g)) linkedActivities.add(match[1]);
    }
    for (const id of linkedActivities) {
      const saved = await api.attempt(id),
        result = await resultView(ctx, id);
      assert.equal(saved.attempt.id, id);
      assert.equal(result.title, saved.attempt.title);
      assert.ok(result.html.includes('data-attempt-id="' + id + '"'));
      assert.ok(result.html.includes('#adult/progress?learner=' + saved.attempt.learner_id));
    }
    const {
      routeSummaries
    } = await import('../public/school-guidance.js');
    const catalogue = await rpc('list_target_schools');
    for (const school of catalogue) assert.ok(Object.hasOwn(routeSummaries, school.admissions_route), school.admissions_route);
    for (const [learner, expected] of [[ava, /continuous writing/], [leo, /28 scored literacy questions/]]) {
      view = await adultView(ctx, 'adult/schools?learner=' + learner.id);
      assert.match(view.html, /Admissions and exam guide/);
      assert.match(view.html, expected);
      assert.doesNotMatch(view.html, /(?:href|src)="(?:https?:|\/\/)|target="_blank"|<iframe/i);
    }
    view = await adultView(ctx, 'adult/progress?learner=' + ava.id + '&tab=skills');
    assert.match(view.html, /Support recommended/);
    assert.match(view.html, /95% model interval/);
    assert.match(view.html, /Suggested fresh activity/);
    view = await adultView(ctx, 'adult/progress?learner=' + leo.id + '&tab=skills');
    assert.match(view.html, /Encouraging evidence/);
    await rpc('set_learning_pilot_participation', {
      p_learner_id: ava.id,
      p_protocol: 'Fictional view rendering protocol',
      p_purpose: 'Only fictional technical records are reviewed in this test.',
      p_enabled: true
    });
    await auth.openPreview('tutor');
    state.boot = null;
    view = await adultView(ctx, 'adult/home');
    assert.match(view.html, /Sam Taylor/);
    assert.match(view.html, /Your teaching desk/);
    assert.match(view.html, /staff-learner-row/);
    assert.doesNotMatch(view.html, /Platform totals|Open question studio/);
    await auth.openPreview('admin');
    state.boot = null;
    view = await adultView(ctx, 'adult/admin');
    assert.match(view.html, /Jordan Wells/);
    assert.doesNotMatch(view.html, /href="#result\//);
    view = await adultView(ctx, 'adult/home');
    assert.match(view.html, /Your platform overview/);
    assert.match(view.html, /Question versions/);
    assert.match(view.html, /Accounts & records/);
    assert.doesNotMatch(view.html, /Your teaching desk/);
    view = await editorialView(ctx, 'adult/editorial');
    assert.match(view.html, /fraction|Fractions/);
    view = await editorialView(ctx, 'adult/editorial?tab=files');
    assert.match(view.html, /Question paper files/);
    assert.match(view.html, /Storage|storage/);
    assert.doesNotMatch(view.html, /id="question-paper-upload"/);
    view = await adultView(ctx, 'adult/models');
    assert.match(view.html, /No response-quality classifier is active/);
    assert.match(view.html, /Authorised pilot cohort/);
    view = await adultView(ctx, 'adult/pilot?learner=' + ava.id + '&tab=patterns');
    assert.match(view.html, /Record pilot review/);
    assert.doesNotMatch(view.html, /data-action="record-context"/);
    await auth.signOut();
  } finally {
    globalThis.fetch = originalFetch;
    await transport.close();
    await preview.close();
  }
});
