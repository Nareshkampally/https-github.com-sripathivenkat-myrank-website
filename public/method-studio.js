import { methods } from './method-catalogue.js';
import { renderMethodModel } from './method-models.js';
import { esc, icon, notice } from './ui.js';
const subjects = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];
const names = {
  'Mathematics': 'Mathematics',
  'English': 'English',
  'Verbal Reasoning': 'Word reasoning',
  'Non-Verbal Reasoning': 'Shape reasoning'
};
const route = (subject, id) => `#child/learn-solve?subject=${encodeURIComponent(subject)}${id ? '&method=' + encodeURIComponent(id) : ''}`;
const allowed = () => window.MYRANK_CONFIG?.previewMode ? methods : methods.filter(m => window.MYRANK_CONFIG?.approvedMethodVersions?.[m.id] === m.review_version);
export function methodCatalogue(ctx, query) {
  const subject = subjects.includes(query.get('subject')) ? query.get('subject') : 'Mathematics',
    catalogue = allowed().filter(m => m.subject === subject);
  return {
    title: 'Learn & Solve',
    content: `<div class="page-head"><div><span class="eyebrow">See it. Try it. Understand it.</span><h1 class="mt">Learn &amp; Solve</h1><p>Choose a subject, then explore one method at a time.</p></div></div><nav class="pill-tabs" aria-label="Choose a learning subject">${subjects.map(s => `<a href="${route(s)}" class="${subject === s ? 'active' : ''}" ${subject === s ? 'aria-current="page"' : ''}>${names[s]}</a>`).join('')}</nav><div class="method-catalogue">${catalogue.map((m, i) => `<a class="method-choice" href="${route(subject, m.id)}"><span class="method-choice-number">${i + 1}</span><span><strong>${esc(m.title)}</strong><small>Build the idea · explore a picture · connect the method</small></span>${icon('arrow')}</a>`).join('') || '<section class="card"><h2>Reviewed methods are on their way</h2><p class="mt">Your grown-up can choose a related practice activity while the teaching content is reviewed.</p></section>'}</div><details class="card mt"><summary>Quick visual activities</summary><p class="small mt">A short, focused exploration.</p><div class="method-quick-links mt">${[['fractions', 'Equivalent fractions'], ['bar-model', 'Ratio bars'], ['balance', 'A balance puzzle'], ['cube', 'A rotating cube'], ['number-line', 'A number line'], ['analogy', 'Word relationships'], ['context', 'Connecting ideas']].map(([id, title]) => `<a href="#child/learn-solve?lesson=${id}">${title} ${icon('arrow')}</a>`).join('')}</div></details>${window.MYRANK_CONFIG?.previewMode ? '<p class="small mt">Sample learning catalogue for the fictional preview. Academic review is pending; methods do not award assessment mastery.</p>' : ''}`
  };
}
export function curriculumLesson(ctx, query, boot) {
  const method = allowed().find(m => m.id === query.get('method'));
  if (!method) throw new Error('This teaching method is unavailable or awaiting review.');
  const state = {
      stage: 0
    },
    stages = ['Build the idea', 'Explore the picture', 'Connect the method'];
  const exact = boot.papers.filter(p => p.id === method.paper_id || p.skills?.includes(method.title)),
    related = (exact.length ? exact : boot.papers.filter(p => p.subject === method.subject && p.kind === 'practice')).slice(0, 2);
  const content = `<div class="page-head"><div><a class="small" href="${route(method.subject)}">${icon('back')} ${names[method.subject]} methods</a><h1 class="mt">${esc(method.title)}</h1><p>${esc(method.question)}</p></div><span class="tag blue">${names[method.subject]}</span></div><section class="lesson-workspace"><nav class="lesson-stages" aria-label="Learning stages">${stages.map((title, i) => `<button data-action="method-stage" data-stage="${i}" aria-pressed="${i === 0}"><span>${i + 1}</span>${title}</button>`).join('')}</nav><div class="lesson-body"><section class="lesson-instruction"><span class="eyebrow" id="method-stage-label">Step 1 of 3</span><h2 id="method-step-title">${esc(method.steps[0].title)}</h2><p id="method-step-copy">${esc(method.steps[0].detail)}</p><button class="button secondary small mt" data-action="method-audio">${icon('help')} Listen to this step</button><p class="small mt" id="method-audio-status" role="status"></p><details class="mt"><summary>A useful rule</summary><p class="small mt">${esc(method.rule)}</p><p class="small mt">${esc(method.trap)}</p></details></section><section class="lesson-interaction" id="method-visual" data-stage="0">${renderMethodModel(method.id, state)}</section></div><p id="method-live-status" class="sr-only" role="status" aria-live="polite"></p><div class="lesson-stage-actions row between wrap"><button class="button secondary" data-action="method-previous" disabled>${icon('back')} Previous step</button><button class="button" data-action="method-next">Next step ${icon('arrow')}</button></div></section><section class="card mt"><h2>Try a related activity</h2><p class="mt">Exploration helps you learn. Saved answers to fresh questions provide separate assessment evidence.</p><div class="row wrap mt">${related.map(p => `<button class="button secondary" data-action="choose-paper" data-id="${esc(p.id)}">${esc(p.title)} ${icon('arrow')}</button>`).join('') || '<p>Related challenge questions are awaiting content review.</p>'}</div></section>${window.MYRANK_CONFIG?.previewMode ? '<p class="small mt">Sample teaching method for review. The legacy challenge bank is kept separately for academic checking.</p>' : ''}`;
  let root;
  function paint() {
    const host = root.querySelector('#method-visual');
    host.innerHTML = renderMethodModel(method.id, state);
    host.dataset.stage = String(state.stage);
    bind(host);
    root.querySelector('#method-live-status').textContent = host.querySelector('.lesson-feedback')?.textContent || '';
  }
  function bind(host) {
    host.querySelectorAll('[data-parameter]').forEach(input => input.onchange = event => {
      const key = input.dataset.parameter;
      state[key] = input.type === 'range' ? Number(input.value) : input.value;
      paint();
      root.querySelector('#model-' + key)?.focus();
    });
  }
  function stage(index) {
    state.stage = Math.max(0, Math.min(2, index));
    window.speechSynthesis?.cancel();
    root.querySelector('#method-stage-label').textContent = `Step ${state.stage + 1} of 3`;
    root.querySelector('#method-step-title').textContent = method.steps[state.stage].title;
    root.querySelector('#method-step-copy').textContent = method.steps[state.stage].detail;
    root.querySelector('#method-audio-status').textContent = '';
    root.querySelectorAll('[data-action="method-stage"]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.stage) === state.stage)));
    root.querySelector('[data-action="method-previous"]').disabled = state.stage === 0;
    root.querySelector('[data-action="method-next"]').disabled = state.stage === 2;
    paint();
    const heading = root.querySelector('#method-step-title');
    heading.setAttribute('tabindex', '-1');
    heading.focus({
      preventScroll: true
    });
  }
  return {
    title: method.title,
    content,
    actions: {
      'method-stage': b => stage(Number(b.dataset.stage)),
      'method-previous': () => stage(state.stage - 1),
      'method-next': () => stage(state.stage + 1),
      'model-reveal': () => {
        state.reveal = !state.reveal;
        paint();
        root.querySelector('[data-action="model-reveal"]')?.focus();
      },
      'method-audio': () => {
        const output = root.querySelector('#method-audio-status');
        if (!window.speechSynthesis || !globalThis.SpeechSynthesisUtterance) {
          output.textContent = 'Audio is unavailable here. The full explanation is written above.';
          return;
        }
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(method.steps[state.stage].detail);
        speech.lang = 'en-GB';
        speech.rate = .95;
        speech.onend = () => output.textContent = 'Explanation finished.';
        speech.onerror = () => output.textContent = 'Audio could not play. The written explanation remains available.';
        output.textContent = 'Reading this step. Changing the step stops playback.';
        window.speechSynthesis.speak(speech);
      }
    },
    mount(host) {
      root = host;
      bind(root.querySelector('#method-visual'));
      return () => window.speechSynthesis?.cancel();
    }
  };
}
