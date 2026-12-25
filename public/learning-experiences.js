import { methodCatalogue, curriculumLesson } from './method-studio.js';
import { esc, icon, modal, notice, empty, date } from './ui.js';
export const learningDestinations = () => `<nav class="learning-destinations" aria-label="Ways to learn">${[['learn-solve', 'Learn & Solve', 'Explore a method visually', 'book', 'blue'], ['vocabulary', 'Word practice', 'Cards, synonyms, antonyms & cloze', 'edit', 'yellow'], ['mocks', 'Mock exams', 'A focused, independent assessment', 'clock', 'lilac'], ['mistakes', 'My notebook', 'Revisit a tricky question', 'progress', 'peach']].map(([path, title, copy, symbol, tone]) => `<a class="experience-card ${tone}" href="#child/${path}">${icon(symbol)}<span><strong>${title}</strong><small>${copy}</small></span>${icon('arrow')}</a>`).join('')}</nav>`;
export function vocabularyTabs(active = 'cards') {
  return `<nav class="pill-tabs" aria-label="Vocabulary activities">${[['cards', 'Word cards'], ['synonyms', 'Synonyms'], ['antonyms', 'Antonyms'], ['cloze', 'Cloze sentences']].map(([id, label]) => `<a href="#child/${id === 'cards' ? 'vocabulary' : 'vocab-drills?mode=' + id}" class="${active === id ? 'active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}
export function mockPreflight(ctx, p, learnerId) {
  const learner = ctx.state.boot.learners.find(l => l.id === learnerId),
    factor = 1 + (learner?.extra_time_percent || 0) / 100;
  modal('Before your mock begins', `<span class="tag blue">${esc(p.format_label || 'Configured mock')}</span><h3 class="mt">${esc(p.title)}</h3><p class="mt">${esc(p.instructions || 'Work independently. Your answers save as you go.')}</p>${p.is_sample ? notice('Sample format and questions for review. This is not an official exam-board simulation.', 'warning') : ''}<ol class="mock-instructions">${(p.sections || []).map(s => `<li><strong>${esc(s.title)}</strong><span>${s.last_position - s.first_position + 1} questions · ${Math.round(s.duration_seconds * factor / 60 * 10) / 10} minutes${factor > 1 ? ' with configured extra time' : ''}</span></li>`).join('')}</ol><p class="small">Each section has its own clock. Once a section closes, you cannot return to it. Leaving the page does not pause the clock. Hints and answer keys are unavailable until submission.</p><p class="form-error mt" role="alert" hidden></p><button class="button full mt" id="begin-mock">Begin independent mock ${icon('arrow')}</button>`, (dialog, close) => {
    dialog.querySelector('#begin-mock').onclick = async e => {
      e.target.disabled = true;
      try {
        const result = await ctx.api.startAttempt(learnerId, p.id, 'timed');
        ctx.state.attemptCache.set(result.attempt.id, result);
        ctx.state.boot = null;
        close();
        ctx.navigate(`attempt/${result.attempt.id}`);
      } catch (error) {
        const output = dialog.querySelector('[role=alert]');
        output.hidden = false;
        output.textContent = ctx.error(error);
        e.target.disabled = false;
      }
    };
  });
}
export function activityExperience(ctx, page, query, boot, learner) {
  if (page === 'mocks') {
    const papers = boot.papers.filter(p => p.kind === 'mock'),
      history = (boot.recent_attempts || []).filter(a => a.assessment_kind === 'mock'),
      active = boot.active_attempt?.assessment_kind === 'mock' ? boot.active_attempt : null;
    return {
      title: 'Mock exams',
      content: `<div class="page-head"><div><span class="eyebrow">An independent check</span><h1 class="mt">Your mock exams</h1><p>Choose a paper, read the instructions and work through one section at a time.</p></div></div>${active ? `<section class="card mb"><span class="tag blue">Your place is saved</span><h2 class="mt">${esc(active.title)}</h2><p class="mt">Your mock clock continues while you are away. Return to complete the active section or submit your saved answers.</p><a class="button mt" href="#attempt/${esc(active.id)}">Return to this mock ${icon('arrow')}</a></section>` : ''}<section class="notice mb">Practice helps you learn. A mock checks what you can do independently under its configured timing rules. Your report keeps those conditions separate.</section><div class="grid2">${papers.map(p => `<article class="card mock-paper"><span class="tag blue">${esc(p.format_label)}</span><h2 class="mt">${esc(p.title)}</h2><p class="mt">${p.question_count} questions · ${p.sections.length} sections</p><ol class="mock-instructions">${p.sections.map(s => `<li><strong>${esc(s.title)}</strong><span>${s.last_position - s.first_position + 1} questions · ${Math.round(s.duration_seconds * (1 + (learner.extra_time_percent || 0) / 100) / 60 * 10) / 10} minutes</span></li>`).join('')}</ol>${p.is_sample ? '<p class="small mb">Original sample content. Academic approval is pending.</p>' : ''}<button class="button" data-action="choose-paper" data-id="${esc(p.id)}">Read instructions ${icon('arrow')}</button></article>`).join('') || empty('No approved mock papers available yet', 'Your grown-up will add reviewed papers with the appropriate format and section rules.')}</div><section class="card mt"><h2>Your recent mocks</h2><p class="small mt">Original marks and saved answers. These are not national rankings or official standardised scores. This list comes from your latest 30 activities.</p>${history.slice(0, 6).map(a => `<div class="activity-row"><div class="activity-info"><h3>${esc(a.title)}</h3><p>${date(a.submitted_at)} · ${esc(a.format_label || 'Configured mock')}</p></div><a class="activity-score" href="#result/${esc(a.id)}">${a.raw_score}/${a.max_score}<small>View answers</small></a></div>`).join('') || '<p class="small mt">Your completed mocks will appear here.</p>'}</section>`
    };
  }
  const kind = ['synonyms', 'antonyms', 'cloze'].includes(query.get('mode')) ? query.get('mode') : 'synonyms';
  const papers = boot.papers.filter(p => p.kind === kind),
    descriptions = {
      synonyms: 'Find words with a similar meaning.',
      antonyms: 'Explore words with opposite meanings.',
      cloze: 'Use the sentence to choose the word that fits.'
    };
  return {
    title: 'Vocabulary practice',
    content: `<div class="page-head"><div><span class="eyebrow">Build your word knowledge</span><h1 class="mt">Words in action</h1><p>${descriptions[kind]} Your saved answers help show which skills to practise next.</p></div></div>${vocabularyTabs(kind)}<div class="grid2">${papers.map(p => `<article class="card"><span class="tag">${kind === 'cloze' ? 'Cloze sentences' : kind[0].toUpperCase() + kind.slice(1)}</span><h2 class="mt">${esc(p.title)}</h2><p class="mt">${p.question_count} questions. Choose supported, independent or timed practice before you begin.</p>${p.is_sample ? '<p class="small mt">Original sample activity for review.</p>' : ''}<button class="button mt" data-action="choose-paper" data-id="${esc(p.id)}">Choose this activity ${icon('arrow')}</button></article>`).join('') || empty('More word practice is on the way', 'Reviewed questions for this activity have not been added yet.')}</div>`
  };
}
const lessons = [{
  id: 'fractions',
  subject: 'Mathematics',
  title: 'See equivalent fractions',
  skill: 'Equivalent fractions',
  description: 'Build a whole, shade equal parts and connect the picture to the fraction.',
  concrete: 'Share a whole into equal pieces. Select how many pieces you have. All pieces must be the same size.',
  pictorial: 'The shaded parts and unshaded parts together make one whole. The same amount can have different fraction names.',
  abstract: 'The denominator counts all equal parts. The numerator counts the selected parts. Divide both numbers by their highest common factor to simplify.'
}, {
  id: 'bar-model',
  subject: 'Mathematics',
  title: 'Solve with a bar model',
  skill: 'Ratio and proportion',
  description: 'Use equal-sized units to work from a total to its parts.',
  concrete: 'A collection has three blue groups and two gold groups. There are five equal-sized groups altogether.',
  pictorial: 'The bar picture shows the ratio three to two. Change the unit size and watch both amounts grow together.',
  abstract: 'For a total of 25, one unit is 25 divided by 5, which is 5. The blue amount is 3 times 5, which is 15.'
}, {
  id: 'balance',
  subject: 'Mathematics',
  title: 'Keep the equation balanced',
  skill: 'Missing numbers',
  description: 'Discover a missing number by balancing two sides.',
  concrete: 'One mystery box and three counters weigh the same as eleven counters. Find the number inside the box.',
  pictorial: 'Equal quantities make a level balance. Change the mystery number until both sides have the same total.',
  abstract: 'If x plus 3 equals 11, subtract 3 from both sides. So x equals 8.'
}, {
  id: 'cube',
  subject: 'Non-Verbal Reasoning',
  title: 'Turn a cube in your mind',
  skill: 'Spatial reasoning',
  description: 'Rotate a labelled cube and compare opposite faces.',
  concrete: 'A cube has six faces. Front is opposite back, left is opposite right, and top is opposite bottom.',
  pictorial: 'Rotate the cube with the two controls. Labels and colours stay attached to their faces. The face list also describes each opposite pair.',
  abstract: 'A rotation changes which face you see, but does not change which faces are opposite.'
}, {
  id: 'number-line',
  subject: 'Mathematics',
  title: 'Move along a number line',
  skill: 'Negative numbers',
  description: 'Connect movement left and right to addition.',
  concrete: 'Choose a starting number. A positive step moves right. A negative step moves left.',
  pictorial: 'The arrow shows the direction and distance of your movement from the starting point.',
  abstract: 'The finishing number is the starting number plus the step. Starting at minus 2 and moving 4 right gives 2.'
}, {
  id: 'analogy',
  subject: 'Verbal Reasoning',
  title: 'Find the relationship',
  skill: 'Analogies',
  description: 'Use a familiar example to recognise a word relationship.',
  concrete: 'A wing is a body part of a bird. A fin is a body part of a fish.',
  pictorial: 'Follow the same relationship across both pairs: body part to animal.',
  abstract: 'Wing is to bird as fin is to fish. Keep the direction and type of relationship the same.'
}, {
  id: 'context',
  subject: 'English',
  title: 'Read for a contrast',
  skill: 'Conjunctions',
  description: 'Use the meaning of a sentence to choose a connecting word.',
  concrete: 'Maya went outside even though it was raining. Those ideas contrast with what we might expect.',
  pictorial: 'Rain would usually make someone stay inside. Going outside is the contrasting action.',
  abstract: 'Although introduces the contrast: Although it was raining, Maya went outside. Because would describe a reason instead.'
}];
const gcd = (a, b) => b ? gcd(b, a % b) : a;
function visual(lesson, state) {
  if (lesson.id === 'fractions') {
    const d = state.denominator || 8,
      n = Math.min(d, state.numerator ?? 4),
      g = gcd(n, d) || 1;
    return `<div class="lesson-controls"><label class="field"><span>Equal parts: ${d}</span><input type="range" id="fraction-denominator" min="2" max="12" value="${d}"></label><label class="field"><span>Selected parts: ${n}</span><input type="range" id="fraction-numerator" min="0" max="${d}" value="${n}"></label></div><div class="fraction-pieces" role="img" aria-label="${n} of ${d} equal parts shaded">${Array.from({
      length: d
    }, (_, i) => `<span class="${i < n ? 'shaded' : ''}"></span>`).join('')}</div><p class="lesson-equation">${n}/${d} = ${n / g}/${d / g}</p><p>Try to show one half. With ${d} equal pieces, how many would you select?</p><p class="lesson-feedback" role="status">${n * 2 === d ? 'You have shown exactly one half.' : d % 2 ? 'This number of equal pieces cannot show exactly one half using whole pieces.' : 'Try changing the number of selected pieces.'}</p>`;
  }
  if (lesson.id === 'bar-model') {
    const unit = state.unit || 5;
    return `<label class="field"><span>Items in one equal group: ${unit}</span><input id="bar-unit" type="range" min="1" max="10" value="${unit}"></label><div class="ratio-bars" role="img" aria-label="Three blue groups make ${3 * unit}; two gold groups make ${2 * unit}"><div>${Array(3).fill(`<span class="blue">${unit}</span>`).join('')}</div><div>${Array(2).fill(`<span class="yellow">${unit}</span>`).join('')}</div></div><p class="lesson-equation">${3 * unit} + ${2 * unit} = ${5 * unit}</p><p>Find the unit size that gives a total of 25.</p><p class="lesson-feedback" role="status">${unit === 5 ? 'One unit is 5. The blue part is 15 and the gold part is 10.' : 'Change the unit size. There are five equal units in the total.'}</p>`;
  }
  if (lesson.id === 'balance') {
    const x = state.x ?? 4;
    return `<label class="field"><span>Mystery number: ${x}</span><input id="balance-value" type="range" min="0" max="12" value="${x}"></label><div class="balance-model"><div class="balance-arm" style="transform:rotate(${Math.max(-8, Math.min(8, (8 - x) * 2))}deg)"><span>Box ${x} + 3</span><span>11 counters</span></div><div class="balance-base" aria-hidden="true"></div></div><p class="lesson-equation">${x} + 3 ${x + 3 === 11 ? '=' : x + 3 < 11 ? '&lt;' : '&gt;'} 11</p><p class="lesson-feedback" role="status">${x === 8 ? 'The balance is level: 8 plus 3 equals 11.' : 'Change the mystery number until the totals are equal.'}</p>`;
  }
  if (lesson.id === 'cube') {
    const check = `<label class="field mt"><span>Which face is opposite the top?</span><select id="cube-check"><option value="">Choose a face</option>${['front', 'back', 'left', 'right', 'bottom'].map(f => `<option ${state.cubeAnswer === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label><p class="lesson-feedback" role="status">${state.cubeAnswer ? state.cubeAnswer === 'bottom' ? 'Yes. Top and bottom remain opposite after every rotation.' : 'Look at the opposite-pair list, then rotate the cube again.' : 'Use the controls or the face list to explore.'}</p>`;
    if (state.stage === 1) return `<div class="cube-net" role="img" aria-label="An unfolded cube net: top above front, bottom below front, left and right beside front, and back beside right.">${['front', 'back', 'right', 'left', 'top', 'bottom'].map(f => `<span class="net-${f}">${f}</span>`).join('')}</div><p>The net unfolds the same cube. Fold the four middle faces around to form its sides; top and bottom close the ends.</p>${check}`;
    if (state.stage === 2) return `<div class="opposite-pairs"><p>front ↔ back</p><p>left ↔ right</p><p>top ↔ bottom</p></div><p>A rotation preserves these three opposite-face pairs. If top is facing you, bottom must be facing away.</p>${check}`;
    const x = state.rx ?? -20,
      y = state.ry ?? -30;
    return `<div class="cube-scene" aria-hidden="true"><div class="learning-cube" style="transform:rotateX(${x}deg) rotateY(${y}deg)">${['front', 'back', 'right', 'left', 'top', 'bottom'].map(face => `<div class="cube-face ${face}">${face}</div>`).join('')}</div></div><div class="lesson-controls"><label class="field"><span>Rotate up or down: ${x} degrees</span><input id="cube-x" type="range" min="-180" max="180" value="${x}"></label><label class="field"><span>Rotate left or right: ${y} degrees</span><input id="cube-y" type="range" min="-180" max="180" value="${y}"></label></div><p>Opposite pairs: front ↔ back; left ↔ right; top ↔ bottom.</p><label class="field mt"><span>Which face is opposite the top?</span><select id="cube-check"><option value="">Choose a face</option>${['front', 'back', 'left', 'right', 'bottom'].map(f => `<option ${state.cubeAnswer === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label><p class="lesson-feedback" role="status">${state.cubeAnswer ? state.cubeAnswer === 'bottom' ? 'Yes. Top and bottom remain opposite after every rotation.' : 'Look at the opposite-pair list, then rotate the cube again.' : 'Use the controls or the face list to explore.'}</p>`;
  }
  if (lesson.id === 'number-line') {
    const start = state.start ?? -2,
      step = state.step ?? 4,
      end = start + step;
    return `<div class="lesson-controls"><label class="field"><span>Start: ${start}</span><input id="line-start" type="range" min="-5" max="5" value="${start}"></label><label class="field"><span>Step: ${step}</span><input id="line-step" type="range" min="-5" max="5" value="${step}"></label></div><svg class="number-line" viewBox="0 0 500 110" role="img" aria-label="Start at ${start}, move ${Math.abs(step)} ${step < 0 ? 'left' : 'right'}, arrive at ${end}"><path d="M20 65H480" stroke="currentColor" stroke-width="2"/>${Array.from({
      length: 21
    }, (_, i) => `<path d="M${20 + i * 23} 59v12" stroke="currentColor"/><text x="${20 + i * 23}" y="92" text-anchor="middle">${i - 10}</text>`).join('')}<defs><marker id="number-line-arrow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" fill="#2356d8"/></marker></defs><path d="M${250 + start * 23} 42H${250 + end * 23}" stroke="#2356d8" stroke-width="5" ${step ? 'marker-end="url(#number-line-arrow)"' : ''}/><circle cx="${250 + start * 23}" cy="42" r="6" fill="#cb7a48"/><circle cx="${250 + end * 23}" cy="42" r="6" fill="#2356d8"/></svg><p class="lesson-equation">${start} + (${step}) = ${end}</p><p>${step === 0 ? 'A zero step keeps the same number.' : step < 0 ? 'A negative step moves left.' : 'A positive step moves right.'} The finishing number is ${end}.</p>`;
  }
  if (lesson.id === 'analogy') return `<div class="word-relationship"><span>Wing</span>${icon('arrow')}<span>Bird</span><span>Fin</span>${icon('arrow')}<span>?</span></div><label class="field"><span>Which animal completes the same relationship?</span><select id="word-check"><option value="">Choose an answer</option>${['fish', 'tree', 'stone'].map(v => `<option ${state.wordAnswer === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p class="lesson-feedback" role="status">${state.wordAnswer ? state.wordAnswer === 'fish' ? 'Yes. A fin belongs to a fish, just as a wing belongs to a bird.' : 'Keep the relationship “body part of an animal” the same.' : 'Look for the relationship, rather than matching a word by appearance.'}</p>`;
  return `<div class="sentence-model"><span>It was raining.</span><strong>↔ contrast</strong><span>Maya went outside.</span></div><label class="field"><span>Which word introduces the contrast?</span><select id="word-check"><option value="">Choose a word</option>${['Although', 'Because'].map(v => `<option ${state.wordAnswer === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p class="lesson-feedback" role="status">${state.wordAnswer ? state.wordAnswer === 'Although' ? 'Although it was raining, Maya went outside. “Although” introduces the contrast.' : '“Because” would present a reason. The question asks for a contrast.' : 'Choose the word that signals contrast.'}</p>`;
}
export function learnSolveView(ctx, query, boot, learner) {
  if (query.get('method')) return curriculumLesson(ctx, query, boot);
  if (!query.get('lesson')) return methodCatalogue(ctx, query);
  const lesson = lessons.find(l => l.id === query.get('lesson')),
    selected = query.get('subject') || '';
  if (!lesson) return {
    title: 'Learn & Solve',
    content: `<div class="page-head"><div><span class="eyebrow">See it. Try it. Understand it.</span><h1 class="mt">Learn &amp; Solve</h1><p>Explore an idea with objects, a picture and a written method.</p></div></div><nav class="pill-tabs" aria-label="Lesson subject">${['', 'Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'].map(s => `<a class="${selected === s ? 'active' : ''}" href="#child/learn-solve${s ? '?subject=' + encodeURIComponent(s) : ''}">${s || 'All subjects'}</a>`).join('')}</nav><div class="grid2">${lessons.filter(l => !selected || l.subject === selected).map(l => `<article class="card lesson-card"><span class="tag blue">${l.subject}</span><h2 class="mt">${l.title}</h2><p class="mt">${l.description}</p><a class="button mt" href="#child/learn-solve?lesson=${l.id}">Explore this method ${icon('arrow')}</a></article>`).join('')}</div><p class="small mt">These original sample lessons are learning explorations, not scored assessments. Educational review is required before release to real learners.</p>`
  };
  const state = {
    stage: 0
  };
  let speech = null;
  const stages = [['concrete', 'Build the idea'], ['pictorial', 'See the picture'], ['abstract', 'Connect the method']];
  const related = boot.papers.filter(p => p.subject === lesson.subject && p.kind !== 'mock');
  return {
    title: lesson.title,
    content: `<div class="page-head"><div><a href="#child/learn-solve" class="small">${icon('back')} All methods</a><h1 class="mt">${lesson.title}</h1><p>${lesson.description}</p></div><span class="tag">${lesson.subject}</span></div><section class="lesson-workspace"><nav class="lesson-stages" aria-label="Learning stages">${stages.map(([id, title], i) => `<button data-action="lesson-stage" data-stage="${i}" aria-pressed="${i === 0}"><span>${i + 1}</span>${title}</button>`).join('')}</nav><div class="lesson-body"><div class="lesson-instruction"><span class="eyebrow" id="lesson-stage-label">Concrete exploration</span><h2 id="lesson-stage-title">${stages[0][1]}</h2><p id="lesson-stage-copy">${lesson.concrete}</p><button class="button secondary small mt" id="lesson-audio" data-action="lesson-audio">${icon('help')} Listen to this explanation</button><p class="small mt" id="lesson-audio-status" role="status"></p></div><div class="lesson-interaction" id="lesson-visual" data-stage="0">${visual(lesson, state)}</div></div><div class="row between wrap lesson-stage-actions"><button class="button secondary" data-action="lesson-previous" disabled>${icon('back')}Previous stage</button><button class="button" data-action="lesson-next">Next stage ${icon('arrow')}</button></div></section><section class="card mt"><h2>Try a fresh activity next</h2><p class="mt">Exploring a model is a learning step. A saved answer to a fresh question provides new assessment evidence.</p><div class="row wrap mt">${related.slice(0, 2).map(p => `<button class="button secondary" data-action="choose-paper" data-id="${esc(p.id)}">${esc(p.title)} ${icon('arrow')}</button>`).join('') || '<p>Your grown-up can assign related questions when they are ready.</p>'}</div></section>`,
    actions: {
      'lesson-stage': button => setStage(Number(button.dataset.stage)),
      'lesson-previous': () => setStage(state.stage - 1),
      'lesson-next': () => setStage(state.stage + 1),
      'lesson-audio': () => {
        const status = document.getElementById('lesson-audio-status');
        if (!('speechSynthesis' in window)) {
          status.textContent = 'Audio is unavailable on this device. The full explanation is written above.';
          return;
        }
        window.speechSynthesis.cancel();
        speech = new SpeechSynthesisUtterance(lesson[stages[state.stage][0]]);
        speech.lang = 'en-GB';
        speech.rate = .95;
        speech.onend = () => status.textContent = 'Explanation finished.';
        speech.onerror = () => status.textContent = 'Audio could not play. The written explanation remains available.';
        status.textContent = 'Reading the explanation. Select another stage to stop.';
        window.speechSynthesis.speak(speech);
      }
    },
    mount(root) {
      bind(root);
      return () => {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      };
    }
  };
  function setStage(stage) {
    state.stage = Math.max(0, Math.min(2, stage));
    const visualHost = document.getElementById('lesson-visual');
    visualHost.dataset.stage = String(state.stage);
    visualHost.innerHTML = visual(lesson, state);
    bind(visualHost);
    document.querySelector('[data-action="lesson-previous"]').disabled = state.stage === 0;
    document.querySelector('[data-action="lesson-next"]').disabled = state.stage === 2;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    document.getElementById('lesson-stage-label').textContent = stages[state.stage][0][0].toUpperCase() + stages[state.stage][0].slice(1) + ' exploration';
    document.getElementById('lesson-stage-title').textContent = stages[state.stage][1];
    document.getElementById('lesson-stage-copy').textContent = lesson[stages[state.stage][0]];
    document.querySelectorAll('[data-action="lesson-stage"]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.stage) === state.stage)));
    document.getElementById('lesson-audio-status').textContent = '';
  }
  function bind(root) {
    const mappings = {
      'fraction-denominator': 'denominator',
      'fraction-numerator': 'numerator',
      'bar-unit': 'unit',
      'balance-value': 'x',
      'cube-x': 'rx',
      'cube-y': 'ry',
      'line-start': 'start',
      'line-step': 'step',
      'cube-check': 'cubeAnswer',
      'word-check': 'wordAnswer'
    };
    for (const [id, key] of Object.entries(mappings)) {
      const input = root.querySelector('#' + id);
      if (input) input.onchange = e => {
        state[key] = e.target.type === 'range' ? Number(e.target.value) : e.target.value;
        if (key === 'denominator') state.numerator = Math.min(state.numerator ?? 4, state.denominator);
        const host = document.getElementById('lesson-visual');
        host.innerHTML = visual(lesson, state);
        bind(host);
        host.querySelector('#' + id)?.focus();
      };
    }
  }
}
