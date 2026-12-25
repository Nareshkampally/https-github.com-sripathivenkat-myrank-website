import { modal, toast, empty } from './ui.js';
import { watchInterfaceTitles } from './typography.js';
import { mountOverviewLayout, mountPeerCardLayout } from './overview-layout.js';
watchInterfaceTitles([document.getElementById('app'), document.getElementById('modal-root'), document.getElementById('preview-tools')]);
import { childView, attemptView } from './views-child.js';
import { paintLearnerAppearance } from './learner-appearance.js';
import { onboardingPath, onboardingView, startOnboardingPreview } from './onboarding.js';
if (!location.hash) {
  startOnboardingPreview();
}
const data = await fetch('screens.json').then(r => {
  if (!r.ok) throw new Error('The review screens could not be loaded.');
  return r.json();
});
const reviewLearner = data.boots.child.learners[0];
let reviewRiddlesSolved = 0;
const reviewRiddleDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(new Date());
const reviewRiddleState = () => {
  const next = data.riddleExamples?.[reviewRiddlesSolved];
  return {
    day: reviewRiddleDay,
    solved: reviewRiddlesSolved,
    riddle: next ? {
      id: next.id,
      prompt: next.prompt
    } : null
  };
};
const normaliseReviewAnswer = answer => answer.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(an?|the) +/, '');
const appearanceKey = 'myrank.review.appearance.v1';
try {
  const saved = JSON.parse(localStorage.getItem(appearanceKey));
  if (saved) {
    reviewLearner.avatar = saved.avatar;
    reviewLearner.theme = saved.theme;
    reviewLearner.username = saved.username;
  }
} catch {/* Keep the starter look when browser storage is unavailable. */}
let demoCredits = 20;
async function reviewRpc(name, args) {
  if (role === 'child' && name === 'training_credits') {
    const cost = {
      balance: 0,
      reply: 1,
      scan: 3
    }[args.p_action];
    const ok = demoCredits >= cost;
    if (ok) demoCredits -= cost;
    return {
      ok,
      remaining: demoCredits,
      cap: 20,
      plan: 'starter'
    };
  }
  if (role === 'child' && name === 'reveal_daily_riddle') {
    const item = data.riddleExamples?.[reviewRiddlesSolved];
    return item && item.id === args.p_riddle_id && args.p_day === reviewRiddleDay ? {
      answer: item.answers[0]
    } : {};
  }
  if (name === 'record_learning_events') return {};
  if (name === 'get_target_practice' && role === 'child') return data.schoolReview.child;
  if (name === 'get_daily_riddle' && role === 'child') return reviewRiddleState();
  if (name === 'submit_daily_riddle' && role === 'child') {
    const next = data.riddleExamples?.[reviewRiddlesSolved];
    if (!next || next.id !== args.p_riddle_id || args.p_day !== reviewRiddleDay) return {
      ...reviewRiddleState(),
      status: 'changed'
    };
    if (!next.answers.some(answer => normaliseReviewAnswer(answer) === normaliseReviewAnswer(args.p_answer))) return {
      ...reviewRiddleState(),
      status: 'try_again'
    };
    reviewRiddlesSolved++;
    return {
      ...reviewRiddleState(),
      status: 'solved',
      explanation: next.explanation
    };
  }
  if (name === 'list_target_schools' && role === 'parent') return data.schoolReview.catalogue;
  if (['save_child_appearance', 'complete_learner_onboarding'].includes(name) && role === 'child') {
    const look = {
      avatar: args.p_avatar,
      theme: args.p_theme
    };
    if (name === 'complete_learner_onboarding') look.username = args.p_username;
    Object.assign(reviewLearner, look);
    try {
      localStorage.setItem(appearanceKey, JSON.stringify({
        ...look,
        username: reviewLearner.username
      }));
    } catch {/* Keep the current preview selection in memory. */}
    return look;
  }
  throw new Error('This shared preview illustrates the screen. Account, review and learning records are not saved.');
}
let role = null,
  cleanup,
  actions = {},
  revision = 0;
const root = document.querySelector('#app');
const navigate = route => {
  if (location.hash.slice(1) === route) render();else location.hash = route;
};
const clone = o => JSON.parse(JSON.stringify(o));
const ctx = {
  state: {
    boot: null,
    preferences: {},
    attemptCache: new Map(),
    requestIds: new Map()
  },
  bootstrap: async () => data.boots[role],
  auth: {
    child: () => role === 'child' ? {} : null,
    current: () => role && role !== 'child' ? {
      user: {
        id: role
      }
    } : null,
    openPreview: async nextRole => {
      role = nextRole;
    }
  },
  settings: {
    previewMode: true
  },
  navigate,
  toast,
  modal,
  error: e => e.message,
  refresh: async () => render(),
  render: async () => render(),
  rpc: reviewRpc,
  api: {
    attempt: async id => clone(data.attempts[id]),
    saveAnswer: async (_id, _q, answer, revision) => ({
      answer,
      revision,
      saved_at: new Date().toISOString()
    }),
    submitAttempt: async () => ({
      status: 'submitted'
    }),
    createLearner: async (name, year, avatar) => {
      const learner = {
        id: crypto.randomUUID(),
        display_name: name,
        year_group: Number(year),
        avatar,
        theme: 'sunny'
      };
      data.boots.parent.learners.push(learner);
      return learner;
    }
  }
};
window.MYRANK_CONFIG = {
  previewMode: true,
  sampleContent: true
};
function choosePaper(id) {
  const p = data.boots.child.papers.find(p => p.id === id);
  modal(p?.title || 'Sample activity', `<p>This is a fictional activity for reviewing the interface. Answers stay in this browser tab; no learning record is created.</p><div class="form-actions mt"><button class="button" id="review-start">Open activity</button></div>`, (dialog, close) => {
    dialog.querySelector('#review-start').onclick = () => {
      close();
      role = 'child';
      navigate('attempt/' + data.launches[id]);
    };
  });
}
async function render() {
  const current = ++revision;
  cleanup?.();
  cleanup = null;
  actions = {};
  let route = location.hash.slice(1) || onboardingPath();
  if (route === 'main') {
    document.getElementById('main')?.focus();
    return;
  }
  if (route.split('?')[0] === onboardingPath()) {
    const view = await onboardingView(ctx, route);
    if (current !== revision) return;
    root.innerHTML = view.html;
    paintLearnerAppearance(root, null);
    actions = view.actions || {};
    cleanup = view.mount?.(root);
    finishRender(view.title);
    return;
  }
  if (route.startsWith('child/') || !role && data.frames['child|' + route]) role = 'child';
  if ((!role || role === 'child') && route.startsWith('adult/')) role = 'parent';
  if (!role) role = 'parent';
  const lookup = r => data.frames[role + '|' + r];
  const page = route.split('?')[0];
  let frame = lookup(route) || (page === 'child/training' ? lookup('child/home') : page === 'child/appearance' ? lookup(page) : null) || (page.startsWith('auth/') ? data.frames['parent|' + page] : null) || Object.entries(data.frames).find(([key]) => key.startsWith(role + '|' + route.split('?')[0] + '?'))?.[1];
  if (!frame && route.startsWith('result/')) frame = {
    title: 'Activity unavailable',
    html: '<main id="main" class="adult-content">' + empty('Activity Not Available', 'This exact saved activity is not available in this preview. Return to the overview to choose another result.', '<a class="button secondary" href="#adult/home">Back To Overview</a>') + '</main>'
  };
  if (!frame) {
    route = role === 'child' ? 'child/home' : 'adult/home';
    frame = lookup(route);
    toast('Opening the available ' + role + ' review screen.');
  }
  root.innerHTML = frame.html;
  ctx.state.boot = data.boots[role];
  if (role === 'child' && (page === 'child/home' || page === 'child/training' || page === 'child/appearance' || route.startsWith('child/learn-solve') || route.startsWith('attempt/'))) {
    const view = route.startsWith('attempt/') ? await attemptView(ctx, route.split('/')[1]) : await childView(ctx, route);
    if (current !== revision) return;
    root.innerHTML = view.html;
    actions = view.actions || {};
    cleanup = view.mount?.(root);
  }
  paintLearnerAppearance(root, role === 'child' ? reviewLearner : null);
  const clearView = cleanup,
    clearOverview = mountOverviewLayout(root),
    clearPeers = mountPeerCardLayout(root);
  cleanup = () => {
    clearView?.();
    clearOverview();
    clearPeers();
  };
  root.querySelector('[data-readiness-learner]')?.addEventListener('change', e => navigate('adult/schools?learner=' + encodeURIComponent(e.target.value)));
  root.querySelector('#report-learner')?.addEventListener('change', e => navigate('adult/progress?learner=' + e.target.value + '&tab=overview'));
  root.querySelector('#analysis-filters')?.addEventListener('submit', e => {
    e.preventDefault();
    toast('These are sample report screens. The local application supports live filtering.');
  });
  root.querySelectorAll('form').forEach(f => {
    if (!f.closest('.coach,.student-riddle') && f.id !== 'learner-look-form' && !f.id.includes('analysis')) f.onsubmit = e => {
      e.preventDefault();
      if (f.id === 'print-form') {
        const key = Object.keys(data.frames).find(k => k.startsWith(role + '|adult/print?manifest=') && !k.includes('&key'));
        navigate(key.split('|')[1]);
      } else toast('Design preview only. This form does not create accounts or save records.');
    };
  });
  finishRender(frame.title);
}
function finishRender(title) {
  document.title = title + ' · MyRank design review';
  document.querySelectorAll('[data-role]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
  const main = document.getElementById('main');
  main?.setAttribute('tabindex', '-1');
  main?.focus({
    preventScroll: true
  });
  window.scrollTo(0, 0);
}
document.querySelector('.skip-link').onclick = event => {
  const main = document.getElementById('main');
  if (main) {
    event.preventDefault();
    main.focus();
  }
};
document.querySelector('#preview-tools').onclick = e => {
  const b = e.target.closest('[data-role]');
  if (b) {
    role = b.dataset.role;
    navigate(role === 'child' ? 'child/home' : 'adult/home');
  }
};
root.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const name = b.dataset.action;
  if (name === 'choose-paper') {
    choosePaper(b.dataset.id);
    return;
  }
  if (actions[name]) {
    const action = actions[name];
    e.preventDefault();
    Promise.resolve().then(() => action(b)).catch(e => toast(e.message));
    return;
  }
  if (name === 'print') {
    window.print();
    return;
  }
  if (name === 'open-learner') {
    const learner = data.boots[role]?.learners.find(item => item.id === b.dataset.id);
    if (!learner) return;
    role = 'child';
    reviewLearner.display_name = learner.display_name;
    if (learner.id !== reviewLearner.id) {
      reviewLearner.username = learner.username;
      reviewLearner.avatar = learner.avatar;
      reviewLearner.theme = learner.theme;
    }
    navigate(onboardingPath('student'));
    return;
  }
  if (name === 'grownup') {
    role = 'parent';
    navigate('adult/home');
    return;
  }
  if (name === 'signout') {
    role = 'parent';
    navigate('auth/login');
    return;
  }
  if (name === 'reveal-word') {
    const box = b.closest('article') || b.parentElement;
    box.querySelectorAll('[hidden]').forEach(x => x.hidden = false);
    return;
  }
  if (name === 'settings') {
    modal('Reading preferences', '<div class="stack"><button class="button secondary" id="large">Larger text</button><button class="button secondary" id="contrast">Stronger contrast</button><button class="button secondary" id="motion">Reduced motion</button></div>', d => {
      for (const [id, cls] of [['large', 'text-large'], ['contrast', 'contrast-high'], ['motion', 'reduce-motion']]) d.querySelector('#' + id).onclick = () => document.documentElement.classList.toggle(cls);
    });
    return;
  }
  modal('Design review', '<p>This shared prototype illustrates the current interface using fictional examples. Record-changing actions are available in the local application.</p>');
});
window.addEventListener('hashchange', () => render().catch(e => toast(e.message)));
await render();
