// Standalone, fictional-data screen review. No live identity or database endpoints.
import { mkdir, readFile, writeFile, cp, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalPreview } from './local-preview.mjs';
import { createServer } from './dev.mjs';
import { createTestTransport } from '../test/http-transport.mjs';
const project = fileURLToPath(new URL('../', import.meta.url));
const embedded = process.argv.includes('--embedded');
const out = embedded ? path.join(project, 'dist', 'demo') : path.join(project, '.preview', 'netlify-review');
await mkdir(out, {
  recursive: true
});
const preview = await createLocalPreview({
    inspection: true
  }),
  transport = createTestTransport(createServer({
    preview
  }));
globalThis.fetch = transport.fetch;
globalThis.window = {
  MYRANK_CONFIG: {
    supabaseUrl: transport.base + '/__preview',
    publishableKey: 'local-preview-only',
    previewMode: true,
    sampleContent: true
  }
};
const storage = () => {
  const m = new Map();
  return {
    getItem: k => m.get(k) || null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k)
  };
};
globalThis.sessionStorage = storage();
globalThis.localStorage = storage();
globalThis.location = new URL(transport.base);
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
const {
  authView
} = await import('../public/views-auth.js');
const {
  methods
} = await import('../public/method-catalogue.js');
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
const frames = {},
  boots = {},
  launches = {},
  attempts = {},
  schoolReview = {
    catalogue: [],
    parents: {},
    child: []
  };
let captured = 0;
async function capture(role, route) {
  try {
    let view = route.startsWith('result/') ? await resultView(ctx, route.split('/')[1]) : route.startsWith('auth/') ? await authView(ctx, route) : route.startsWith('adult/editorial') ? await editorialView(ctx, route) : role === 'child' ? await childView(ctx, route) : await adultView(ctx, route);
    frames[role + '|' + route] = {
      title: view.title,
      html: view.html
    };
    captured++;
  } catch (e) {
    throw new Error(role + ' ' + route + ': ' + e.message);
  }
}
try {
  for (const role of ['child', 'parent', 'tutor', 'admin']) {
    await auth.openPreview(role);
    state.boot = null;
    const boot = await ctx.bootstrap();
    boots[role] = {
      ...boot,
      profile: boot.profile,
      learners: boot.learners,
      papers: boot.papers
    };
    if (role === 'parent') {
      schoolReview.catalogue = await rpc('list_target_schools');
      for (const learner of boot.learners) schoolReview.parents[learner.id] = await rpc('get_school_readiness', {
        p_learner_id: learner.id
      });
    } else if (role === 'child') schoolReview.child = await rpc('get_target_practice');
    const routes = role === 'child' ? ['child/home', 'child/appearance', 'child/practice', 'child/progress', 'child/mistakes', 'child/vocabulary', 'child/competition', 'child/competition?period=overall', 'child/help', 'child/mocks', ...['synonyms', 'antonyms', 'cloze'].map(mode => 'child/vocab-drills?mode=' + mode), ...['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'].flatMap(subject => ['child/practice?subject=' + encodeURIComponent(subject), 'child/learn-solve?subject=' + encodeURIComponent(subject)]), ...methods.map(m => 'child/learn-solve?subject=' + encodeURIComponent(m.subject) + '&method=' + encodeURIComponent(m.id)), ...['fractions', 'bar-model', 'balance', 'cube', 'number-line', 'analogy', 'context'].map(lesson => 'child/learn-solve?lesson=' + lesson)] : role === 'admin' ? ['adult/home', 'adult/admin', 'adult/editorial', 'adult/editorial?tab=files', 'adult/models', 'adult/printing', 'adult/help'] : ['adult/home', 'adult/progress', 'adult/assignments', 'adult/printing', 'adult/access', 'adult/help', ...boot.learners.flatMap(l => ['adult/home?learner=' + l.id, ...['overview', 'skills', 'patterns', 'history'].map(tab => 'adult/progress?learner=' + l.id + '&tab=' + tab)])];
    if (role === 'parent') routes.push('adult/schools', ...boot.learners.map(l => 'adult/schools?learner=' + l.id));
    for (const route of routes) await capture(role, route);
    // Include every result linked by the captured screens, not just a handful of
    // recent attempts. Subject histories can link to older work for either child.
    const resultIds = new Set((boot.recent_attempts || []).filter(a => a.status === 'submitted').map(a => a.id));
    for (const [key, frame] of Object.entries(frames)) if (key.startsWith(role + '|')) {
      for (const match of frame.html.matchAll(/href="#result\/([^"#?]+)"/g)) resultIds.add(match[1]);
    }
    for (const id of resultIds) await capture(role, 'result/' + id);
    if (role === 'child') {
      for (const paper of boot.papers) {
        const started = await api.startAttempt(boot.learners[0].id, paper.id, paper.kind === 'mock' ? 'timed' : 'practice');
        const id = started.attempt.id;
        launches[paper.id] = id;
        attempts[id] = await api.attempt(id);
        const view = await attemptView(ctx, id);
        frames['child|attempt/' + id] = {
          title: view.title,
          html: view.html
        };
        if (paper.kind !== 'mock') for (const q of started.questions) await api.saveAnswer(id, q.id, 'A', 1);
        if (paper.kind !== 'mock') {
          await api.submitAttempt(id, crypto.randomUUID());
          await capture('child', 'result/' + id);
        }
      }
    }
    if (role !== 'child') {
      const print = await rpc('create_print_manifest', {
        p_paper_id: boot.papers[0].id
      });
      const manifest = print.manifest.id;
      await capture(role, 'adult/print?manifest=' + manifest);
      await capture(role, 'adult/print?manifest=' + manifest + '&key=1');
    }
    if (role === 'admin') {
      const page = await rpc('list_editorial_page', {
        p_status: '',
        p_subject: '',
        p_search: '',
        p_page: 1,
        p_limit: 20
      });
      for (const q of page.questions.slice(0, 3)) await capture(role, 'adult/editorial?question=' + q.id);
    }
  }
  await capture('parent', 'auth/login');
  await capture('parent', 'auth/signup');
  await capture('parent', 'auth/recovery');
  await capture('parent', 'auth/child-login');
  for (const [key, frame] of Object.entries(frames)) {
    const role = key.split('|')[0];
    for (const match of frame.html.matchAll(/href="#result\/([^"#?]+)"/g)) {
      if (!frames[role + '|result/' + match[1]]) throw new Error('Missing exact result destination: ' + key + ' -> ' + match[1]);
    }
  }
  for (const file of await readdir(path.join(project, 'public'))) {
    if (/\.(css|svg|js)$/.test(file) && !['app.js', 'config.js'].includes(file)) await cp(path.join(project, 'public', file), path.join(out, file));
  }
  await cp(path.join(project, 'public', 'fonts'), path.join(out, 'fonts'), {
    recursive: true
  });
  await cp(path.join(project, 'public', 'art'), path.join(out, 'art'), {
    recursive: true
  });
  for (const file of ['privacy.html', 'privacy-child.html']) await cp(path.join(project, 'public', file), path.join(out, file));
  const {
    rows: riddleExamples
  } = await preview.inspection.query('select id,prompt,answers,explanation from myrank_private.daily_riddles order by id limit 3');
  await writeFile(path.join(out, 'screens.json'), JSON.stringify({
    frames,
    boots,
    launches,
    attempts,
    schoolReview,
    riddleExamples
  }));
  const liveLink = embedded ? '<a href="../#auth/login">Live sign-in</a>' : '';
  await writeFile(path.join(out, 'index.html'), `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="connect-src 'self'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MyRank · Design review</title>
<link rel="icon" href="favicon.svg">
<link rel="stylesheet" href="platform.css">
<link rel="stylesheet" href="learning.css">
<link rel="stylesheet" href="learner-appearance.css">
<link rel="stylesheet" href="student-workspace.css">
<link rel="stylesheet" href="world-environments.css">
<link rel="stylesheet" href="onboarding.css">
<link rel="stylesheet" href="school-plans.css">
<link rel="stylesheet" href="parent-workspace.css">
<link rel="stylesheet" href="parent-design.css">
</head>
<body class="preview-mode">
<a class="skip-link" href="#main">Skip to content</a>
<div id="preview-tools" class="preview-bar no-print">
  <div class="preview-label"><strong>MyRank demo</strong><span>Fictional profiles · no live accounts or saved results</span></div>
  <nav class="preview-profiles" aria-label="Demo profile">
    <button type="button" data-role="child">Child</button>
    <button type="button" data-role="parent">Parent</button>
    <button type="button" data-role="tutor">Tutor</button>
    <button type="button" data-role="admin">Admin</button>
  </nav>
  <div class="preview-links"><a href="#auth/onboarding">Onboarding</a>${liveLink}</div>
</div>
<div id="app"><main id="main" class="initial-loading"><h1>MyRank</h1><p>Opening the demo…</p></main></div>
<div id="modal-root"></div>
<div id="toast" class="toast" role="status" hidden></div>
<script type="module" src="review.js"></script>
</body>
</html>`);
  await cp(new URL('./netlify-review-client.js', import.meta.url), path.join(out, 'review.js'));
  if (!embedded) {
    await writeFile(path.join(out, '_headers'), "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\n");
    await writeFile(path.join(out, '_redirects'), '/* /index.html 200\n');
  }
  console.log('Design review built: ' + out + '; ' + Object.keys(frames).length + ' screens; ' + Object.keys(attempts).length + ' sample activities.');
} finally {
  await transport.close();
  await preview.close();
}
