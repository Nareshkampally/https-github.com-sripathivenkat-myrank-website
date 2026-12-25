import { auth, friendlyError, settings } from './api.js';
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── 1. Google & Email Account Modal (Supabase Auth — Unchanged Logic) ──── */
const dialog = document.querySelector('.account-dialog');
const form = dialog.querySelector('form');
const title = dialog.querySelector('h2');
const description = dialog.querySelector('[data-account-description]');
const adultCheck = dialog.querySelector('.adult-check');
const emailLink = dialog.querySelector('.email-link');
const googleButton = form.querySelector('button[type="submit"]');
const googleLabel = googleButton.querySelector('[data-google-label]');
const feedback = form.querySelector('.account-error');
let accountTrigger;
let submission = 0;
for (const link of document.querySelectorAll('[data-account]')) {
  if (auth.current()) {
    link.href = 'platform.html#adult/home';
    const labelSpan = link.querySelector('span');
    if (labelSpan) labelSpan.textContent = 'Open MyRank';else link.textContent = 'Open MyRank';
    continue;
  }
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    accountTrigger = link;
    const signup = link.dataset.account === 'signup';
    form.reset();
    title.textContent = signup ? 'Create Your MyRank Account' : 'Sign In to MyRank';
    description.textContent = signup ? 'Use your own Google account to set up your family’s learning space.' : 'Continue with the Google account you use for MyRank.';
    adultCheck.hidden = !signup;
    form.elements.adult.disabled = !signup;
    emailLink.href = link.href;
    emailLink.textContent = 'Use Email Instead';
    if (settings.previewMode) {
      const live = new URL(link.href);
      live.searchParams.set('live', '1');
      emailLink.href = live.href;
      emailLink.textContent = 'Open Live Account Access';
    }
    feedback.hidden = true;
    dialog.showModal();
  });
}
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  submission++;
  googleLabel.textContent = 'Continue with Google';
  googleButton.disabled = false;
  accountTrigger?.focus();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++submission;
  googleButton.disabled = true;
  googleLabel.textContent = 'Connecting to Google…';
  feedback.hidden = true;
  try {
    if (settings.previewMode) {
      throw new Error('This preview uses sample profiles. Open live account access to use Google.');
    }
    const available = await auth.googleAvailable();
    if (current !== submission || !dialog.open) return;
    if (!available) {
      throw new Error('Google sign-in is currently unavailable. Please try again or continue with email.');
    }
    // Supabase handles both new and returning Google users. The platform
    // callback checks for a learner profile to decide which screen to open.
    await auth.signInWithGoogle(null, false);
  } catch (error) {
    if (current !== submission || !dialog.open) return;
    feedback.textContent = friendlyError(error);
    feedback.hidden = false;
    googleLabel.textContent = 'Continue with Google';
    googleButton.disabled = false;
  }
});
window.addEventListener('pageshow', () => {
  googleLabel.textContent = 'Continue with Google';
  googleButton.disabled = false;
});

/* ── 2. Floating Glass Header Scroll Morph & Mobile Nav ─────────────────── */
const header = document.querySelector('[data-header]');
const sentinel = document.querySelector('[data-hero-sentinel]');
if (header && sentinel && 'IntersectionObserver' in window) {
  const headerObserver = new IntersectionObserver(entries => {
    const heroVisible = entries[0].isIntersecting || entries[0].boundingClientRect.top > 0;
    header.classList.toggle('is-scrolled', !heroVisible);
  }, {
    threshold: 0
  });
  headerObserver.observe(sentinel);
}
const navToggle = document.querySelector('.nav-toggle');
const siteNav = document.querySelector('#site-nav');
if (navToggle && siteNav) {
  navToggle.addEventListener('click', () => {
    const open = siteNav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(open));
  });
  for (const anchor of siteNav.querySelectorAll('a')) {
    anchor.addEventListener('click', () => {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  }
}

/* ── 3. Hero Cursor-Reactive Spotlight ──────────────────────────────────── */
const heroEl = document.querySelector('[data-hero]');
if (heroEl && !prefersReducedMotion) {
  let rafId = 0;
  let targetX = 50;
  let targetY = 24;
  heroEl.addEventListener('pointermove', event => {
    const rect = heroEl.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width * 100;
    targetY = (event.clientY - rect.top) / rect.height * 100;
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        heroEl.style.setProperty('--mx', `${targetX.toFixed(1)}%`);
        heroEl.style.setProperty('--my', `${targetY.toFixed(1)}%`);
        rafId = 0;
      });
    }
  });
}

/* ── 4. Scroll-Triggered Editorial Reveals ──────────────────────────────── */
const revealEls = [...document.querySelectorAll('.reveal')];
if (revealEls.length) {
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    for (const el of revealEls) el.classList.add('is-visible');
  } else {
    const revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      }
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -40px 0px'
    });
    for (const el of revealEls) revealObserver.observe(el);
  }
}

/* ── 5. Hero Interactive 11+ Stage + Live Connected Parent Mastery Ring ─── */
const SUBJECT_ORDER = ['maths', 'english', 'verbal', 'nvr'];
const RING_CIRCUMFERENCE = 2 * Math.PI * 48;
const SAMPLE_QUESTIONS = {
  maths: {
    label: 'Mathematics',
    meta: 'Mathematics · Fractions & Proportion · Year 5',
    question: 'A ribbon is cut into 8 equal parts and 3 parts are shaded. What percentage is shaded?',
    options: ['30%', '37.5%', '38%', '62.5%'],
    answer: 1,
    baseMastery: 84,
    ringColor: '#ffcf52',
    methodName: 'Fraction Bar Model',
    explanation: 'Each eighth is 100% ÷ 8 = 12.5%. Three eighths equal 3 × 12.5% = 37.5%.',
    renderVisual(container) {
      const bar = document.createElement('div');
      bar.className = 'fx-bar';
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', 'Eight equal segments with three highlighted');
      for (let i = 0; i < 8; i++) {
        const seg = document.createElement('span');
        if (i < 3) seg.className = 'is-lit';
        bar.append(seg);
      }
      const legend = document.createElement('div');
      legend.className = 'fx-legend';
      const l = document.createElement('span');
      l.textContent = '3 shaded parts';
      const r = document.createElement('span');
      r.textContent = '8 equal parts total';
      legend.append(l, r);
      container.append(bar, legend);
    }
  },
  english: {
    label: 'English',
    meta: 'English · Inference & Context · Year 5',
    question: 'In the extract below, what does “reluctant” reveal about Sam’s attitude?',
    options: ['Eager to step inside', 'Hesitant and unsure', 'Angry with his sister', 'Tired from walking'],
    answer: 1,
    baseMastery: 79,
    ringColor: '#4fd18b',
    methodName: 'Inference Clue Highlighter',
    explanation: '“Reluctant” signals hesitation. Pausing on the doorstep and gripping his rucksack reinforce his reluctance.',
    renderVisual(container) {
      const quote = document.createElement('blockquote');
      quote.className = 'fx-quote';
      quote.textContent = '“Sam paused on the stone doorstep, gripping his rucksack strap. Though his sister waved from the hall, he remained reluctant to cross the threshold.”';
      container.append(quote);
    }
  },
  verbal: {
    label: 'Verbal Reasoning',
    meta: 'Verbal Reasoning · Word Analogies · Year 5',
    question: 'Which word completes the second pair in the exact same relationship as the first?',
    options: ['Brush', 'Museum', 'Frame', 'Canvas'],
    answer: 0,
    baseMastery: 72,
    ringColor: '#a78bfa',
    methodName: 'Word Relationship Bridge',
    explanation: 'An author creates work using a pen; a painter creates work using a brush.',
    renderVisual(container) {
      const wrap = document.createElement('div');
      wrap.className = 'fx-words';
      for (const [text, isChip] of [['AUTHOR', true], ['→', false], ['PEN', true], ['::', false], ['PAINTER', true], ['→', false], ['?', true]]) {
        const el = document.createElement('span');
        el.className = isChip ? 'fx-chip' : 'fx-op';
        el.textContent = text;
        wrap.append(el);
      }
      container.append(wrap);
    }
  },
  nvr: {
    label: 'Non-Verbal Reasoning',
    meta: 'Non-Verbal Reasoning · Clockwise Rotation · Year 5',
    question: 'Each tile rotates 90° clockwise. Which corner holds the glowing dot in the fourth tile?',
    options: ['Top-right', 'Bottom-right', 'Bottom-left', 'Top-left'],
    answer: 2,
    baseMastery: 68,
    ringColor: '#60a5fa',
    methodName: 'Rotation Compass Model',
    explanation: 'Rotating 90° clockwise shifts the dot corner by corner: top-left → top-right → bottom-right → bottom-left.',
    renderVisual(container) {
      const seq = document.createElement('div');
      seq.className = 'fx-nvr';
      seq.setAttribute('role', 'img');
      seq.setAttribute('aria-label', 'Three square tiles showing a dot moving clockwise across corners, followed by a mystery tile');
      const svgNS = 'http://www.w3.org/2000/svg';
      for (const pos of [{
        cx: 16,
        cy: 16
      }, {
        cx: 44,
        cy: 16
      }, {
        cx: 44,
        cy: 44
      }]) {
        const cell = document.createElement('div');
        cell.className = 'fx-tile';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', '0 0 60 60');
        svg.setAttribute('width', '50');
        svg.setAttribute('height', '50');
        const l1 = document.createElementNS(svgNS, 'line');
        l1.setAttribute('x1', '30');
        l1.setAttribute('y1', '6');
        l1.setAttribute('x2', '30');
        l1.setAttribute('y2', '54');
        l1.setAttribute('stroke', 'rgba(255,255,255,0.16)');
        l1.setAttribute('stroke-width', '2');
        const l2 = document.createElementNS(svgNS, 'line');
        l2.setAttribute('x1', '6');
        l2.setAttribute('y1', '30');
        l2.setAttribute('x2', '54');
        l2.setAttribute('y2', '30');
        l2.setAttribute('stroke', 'rgba(255,255,255,0.16)');
        l2.setAttribute('stroke-width', '2');
        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', String(pos.cx));
        dot.setAttribute('cy', String(pos.cy));
        dot.setAttribute('r', '7.5');
        dot.setAttribute('fill', '#ffcf52');
        svg.append(l1, l2, dot);
        cell.append(svg);
        seq.append(cell);
      }
      const q = document.createElement('div');
      q.className = 'fx-tile is-q';
      q.textContent = '?';
      seq.append(q);
      container.append(seq);
    }
  }
};
const quizRoot = document.querySelector('[data-quiz]');
const parentSignal = document.querySelector('[data-parent-signal]');
if (quizRoot) {
  const tabs = [...quizRoot.querySelectorAll('[data-quiz-subject]')];
  const metaEl = quizRoot.querySelector('[data-quiz-meta]');
  const questionEl = quizRoot.querySelector('[data-quiz-question]');
  const visualEl = quizRoot.querySelector('[data-quiz-visual]');
  const optionsEl = quizRoot.querySelector('[data-quiz-options]');
  const feedbackEl = quizRoot.querySelector('[data-quiz-feedback]');
  const scoreEl = quizRoot.querySelector('[data-quiz-score]');
  const nextBtn = quizRoot.querySelector('[data-quiz-next]');
  const ringCircle = parentSignal?.querySelector('[data-ring-circle]');
  const ringValue = parentSignal?.querySelector('[data-ring-value]');
  const ringSubject = parentSignal?.querySelector('[data-ring-subject]');
  const signalStatus = parentSignal?.querySelector('[data-signal-status]');
  const signalTitle = parentSignal?.querySelector('[data-signal-title]');
  const signalDesc = parentSignal?.querySelector('[data-signal-desc]');
  const letters = ['A', 'B', 'C', 'D'];
  const answersGiven = new Map();
  let currentSubject = 'maths';
  let pulseTimer = 0;
  function syncParentSignal(subject, justAnswered = false) {
    if (!parentSignal) return;
    const item = SAMPLE_QUESTIONS[subject];
    const picked = answersGiven.get(subject);
    let pct = item.baseMastery;
    if (picked !== undefined) {
      const correct = picked === item.answer;
      pct = correct ? Math.min(99, item.baseMastery + 4) : Math.max(40, item.baseMastery - 3);
      signalStatus.textContent = correct ? 'Mastery +4%' : 'Method Queued';
      signalStatus.classList.toggle('is-alert', !correct);
      signalTitle.textContent = correct ? `${item.label} evidence strengthened` : `Review: ${item.methodName}`;
      signalDesc.textContent = correct ? 'Fresh independent answer recorded in the Parent Overview.' : `Logged misconception — 3-minute ${item.methodName} suggested next.`;
    } else {
      signalStatus.textContent = 'Live Sync';
      signalStatus.classList.remove('is-alert');
      signalTitle.textContent = `Strong evidence · GL Route`;
      signalDesc.textContent = 'Answer in the centre card to see real-time mastery & method routing.';
    }
    if (ringCircle) {
      ringCircle.style.stroke = item.ringColor;
      ringCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct / 100));
    }
    if (ringValue) ringValue.textContent = `${pct}%`;
    if (ringSubject) ringSubject.textContent = item.label;
    if (justAnswered) {
      parentSignal.classList.add('is-pulsed');
      clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => parentSignal.classList.remove('is-pulsed'), 900);
    }
  }
  function updateScore() {
    let correct = 0;
    for (const [subj, choice] of answersGiven.entries()) {
      if (choice === SAMPLE_QUESTIONS[subj].answer) correct++;
    }
    scoreEl.textContent = answersGiven.size ? `${correct} / ${answersGiven.size} correct` : 'Try a question';
  }
  function renderQuestion(subject, justAnswered = false) {
    currentSubject = subject;
    const item = SAMPLE_QUESTIONS[subject];
    const picked = answersGiven.get(subject);
    for (const tab of tabs) {
      const active = tab.dataset.quizSubject === subject;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    metaEl.textContent = item.meta;
    questionEl.textContent = item.question;
    visualEl.replaceChildren();
    item.renderVisual(visualEl);
    optionsEl.replaceChildren();
    item.options.forEach((optText, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'core-opt';
      btn.dataset.option = String(index);
      if (picked !== undefined) {
        if (index === item.answer) btn.classList.add('is-correct');else if (index === picked) btn.classList.add('is-wrong');
      }
      const key = document.createElement('span');
      key.className = 'core-key';
      key.textContent = letters[index];
      const text = document.createElement('span');
      text.textContent = optText;
      btn.append(key, text);
      btn.addEventListener('click', () => {
        answersGiven.set(subject, index);
        updateScore();
        renderQuestion(subject, true);
      });
      optionsEl.append(btn);
    });
    if (picked !== undefined) {
      const isRight = picked === item.answer;
      feedbackEl.hidden = false;
      feedbackEl.className = `core-feedback ${isRight ? 'is-correct' : 'is-wrong'}`;
      feedbackEl.replaceChildren();
      const lead = document.createElement('strong');
      lead.textContent = isRight ? 'Spot on! ' : `Good try — answer is ${letters[item.answer]} (${item.options[item.answer]}). `;
      feedbackEl.append(lead, document.createTextNode(item.explanation));
    } else {
      feedbackEl.hidden = true;
    }
    syncParentSignal(subject, justAnswered);
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => renderQuestion(tab.dataset.quizSubject));
  }
  nextBtn.addEventListener('click', () => {
    const idx = SUBJECT_ORDER.indexOf(currentSubject);
    renderQuestion(SUBJECT_ORDER[(idx + 1) % SUBJECT_ORDER.length]);
  });
  renderQuestion('maths');
}

/* ── 6. Inside MyRank Role Explorer + Live Avatar & World Customiser ────── */
const roleTabs = [...document.querySelectorAll('[data-role-tab]')];
const rolePanels = [...document.querySelectorAll('[data-role-panel]')];
for (const tab of roleTabs) {
  tab.addEventListener('click', () => {
    const target = tab.dataset.roleTab;
    for (const t of roleTabs) {
      const active = t.dataset.roleTab === target;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    }
    for (const p of rolePanels) {
      const active = p.dataset.rolePanel === target;
      p.hidden = !active;
    }
  });
}
const avatarImg = document.querySelector('[data-avatar-img]');
const avatarBtns = [...document.querySelectorAll('[data-pick-avatar]')];
for (const btn of avatarBtns) {
  btn.addEventListener('click', () => {
    if (avatarImg) {
      avatarImg.src = btn.dataset.pickAvatar;
      avatarImg.classList.add('is-popping');
      setTimeout(() => avatarImg.classList.remove('is-popping'), 260);
    }
    for (const b of avatarBtns) b.classList.toggle('is-selected', b === btn);
  });
}
const worldImg = document.querySelector('[data-world-img]');
const worldLabel = document.querySelector('[data-world-label]');
const worldBtns = [...document.querySelectorAll('[data-pick-world]')];
for (const btn of worldBtns) {
  btn.addEventListener('click', () => {
    if (worldImg) worldImg.src = btn.dataset.pickWorld;
    if (worldLabel) worldLabel.textContent = btn.dataset.worldName;
    for (const b of worldBtns) b.classList.toggle('is-selected', b === btn);
  });
}

/* ── 7. Interactive Method Studio CPA Stepper ───────────────────────────── */
const cpaRoot = document.querySelector('[data-cpa]');
if (cpaRoot) {
  const stepBtns = [...cpaRoot.querySelectorAll('[data-cpa-stage]')];
  const canvas = cpaRoot.querySelector('[data-cpa-canvas]');
  const caption = cpaRoot.querySelector('[data-cpa-caption]');
  const CPA_STAGES = {
    concrete: {
      caption: 'Start with tangible equal units so children see why a 3 : 2 ratio contains 5 equal parts in total.',
      render(el) {
        const wrap = document.createElement('div');
        wrap.className = 'cpa-demo-blocks';
        const cubes = document.createElement('div');
        cubes.className = 'cpa-cubes';
        for (let i = 0; i < 5; i++) {
          const c = document.createElement('div');
          c.className = `cpa-cube ${i < 3 ? 'is-a' : 'is-b'}`;
          c.style.animationDelay = `${i * 55}ms`;
          c.textContent = '10';
          cubes.append(c);
        }
        const meta = document.createElement('div');
        meta.className = 'cpa-bar-meta';
        meta.textContent = '50 sweets shared 3 : 2 → 5 equal blocks of 10';
        wrap.append(cubes, meta);
        el.append(wrap);
      }
    },
    pictorial: {
      caption: 'Move to a proportional bar model — instantly visualising how 3 parts compare against 2 parts.',
      render(el) {
        const wrap = document.createElement('div');
        wrap.className = 'cpa-demo-bar';
        const track = document.createElement('div');
        track.className = 'cpa-bar-track';
        const a = document.createElement('span');
        a.textContent = '3 parts = 30';
        const b = document.createElement('span');
        b.textContent = '2 parts = 20';
        track.append(a, b);
        const meta = document.createElement('div');
        meta.className = 'cpa-bar-meta';
        meta.textContent = 'Total bar = 50 · One part = 50 ÷ 5 = 10';
        wrap.append(track, meta);
        el.append(wrap);
      }
    },
    abstract: {
      caption: 'Once the picture is secure, children scale any 11+ ratio mentally at exam speed without guessing.',
      render(el) {
        const wrap = document.createElement('div');
        wrap.className = 'cpa-demo-abstract';
        const eq = document.createElement('div');
        eq.className = 'cpa-eq';
        eq.textContent = '3 : 2  →  30 : 20';
        const sub = document.createElement('div');
        sub.className = 'cpa-eq-sub';
        sub.textContent = '3 + 2 = 5 parts · 50 ÷ 5 = 10 per part · Check: 30 + 20 = 50 ✓';
        wrap.append(eq, sub);
        el.append(wrap);
      }
    }
  };
  function renderCPA(stage) {
    for (const btn of stepBtns) {
      const active = btn.dataset.cpaStage === stage;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    canvas.replaceChildren();
    CPA_STAGES[stage].render(canvas);
    caption.textContent = CPA_STAGES[stage].caption;
  }
  for (const btn of stepBtns) {
    btn.addEventListener('click', () => renderCPA(btn.dataset.cpaStage));
  }
  renderCPA('concrete');
}
