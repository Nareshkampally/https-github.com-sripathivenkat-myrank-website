import { childPrivacySummary } from './privacy-info.js';
import { reconcileClosedSections } from './assessment-state.js';
import { learningDestinations, vocabularyTabs, activityExperience, learnSolveView, mockPreflight } from './learning-experiences.js';
import { createLearningTelemetry } from './learning-telemetry.js';
import { esc, icon, logo, subjectInfo, date, notice, empty, modal, toast } from './ui.js';
import { avatarDrawing } from './avatar-art.js';
import { appearanceView, worldCompanion } from './learner-appearance.js';
import { trainingView } from './training.js';
import { studentDashboard } from './student-dashboard.js';
import { mountDailyRiddle } from './daily-riddle.js';
import { booksLibraryView, bookOverviewView, interactiveReaderView } from './books-reader.js';
import { weeklyPlannerView, objectiveSessionView, homeworkView, revisionCentreView } from './learning-journey.js';
import { aiTutorView } from './ai-tutor-panel.js';
import { myLearningView } from './my-learning.js';
import { examsHubView } from './exams-hub.js';
import { renderMathText } from './math-render.js';
import { renderPromptExtras, renderQuestionInput, bindQuestionInput } from './question-renderers.js';
export function childShell(ctx, content, active = 'home') {
  const learner = ctx.state.boot?.learners?.[0] || ctx.auth.child()?.learner || {};
  const tabs = [['home', 'home', 'Dashboard'], ['learning', 'book', 'My Learning'], ['planner', 'clock', 'Planner'], ['books', 'book', 'Library'], ['practice', 'book', 'Practice'], ['homework', 'edit', 'Homework'], ['revision', 'progress', 'Revision'], ['exams', 'edit', 'Exams'], ['tutor', 'heart', 'AI Tutor'], ['progress', 'progress', 'My Progress']];
  return `<div class="child-shell"><header class="child-header">
    ${logo('child/home')}
    <nav class="child-nav" aria-label="Your learning">${tabs.map(([page, symbol, label]) => `<a href="#child/${page}" class="${active === page ? 'active' : ''}" ${active === page ? 'aria-current="page"' : ''}>${icon(symbol)}${label}</a>`).join('')}</nav>
    <div class="row"><a class="child-look-link" href="#child/appearance" ${active === 'appearance' ? 'aria-current="page"' : ''}><span class="look-chip-portrait" data-look-avatar>${avatarDrawing(learner.avatar)}</span>Make it mine</a><button class="icon-button" data-action="settings" aria-label="Reading preferences">${icon('settings')}</button></div>
    </header>
    <a class="world-side-companion" href="#child/appearance">${worldCompanion(learner, 'world-companion-portrait')}<span class="world-companion-action">Make it mine ${icon('arrow')}</span></a>
    <main id="main">${content}</main>
    <footer class="child-footer">
      <a class="world-footer-companion" href="#child/appearance" aria-label="Customize your avatar and world">${worldCompanion(learner, 'world-companion-portrait')}</a>
      <div class="row"><a href="#child/help">Need a hand?</a><a href="/privacy-child.html">Your information</a><button class="text-button" data-action="grownup">Grown-up space ${icon('logout')}</button></div>
    </footer></div>`;
}
function paperCard(p, learnerId) {
  const subject = subjectInfo(p.subject);
  return `<article class="paper-card">
    <div class="paper-card-heading">
      <span class="subject-symbol ${subject.color}" aria-hidden="true">${subject.symbol}</span>
      <span class="paper-card-subject">${esc(subject.name)}</span>
      ${window.MYRANK_CONFIG?.sampleContent ? '<span class="paper-sample">Sample activity</span>' : ''}
    </div>
    <h3>${esc(p.title)}</h3>
    <div class="paper-card-footer">
      <p class="paper-card-details"><span>${esc(p.question_count || 0)} questions</span>${p.duration_minutes ? `<span>${esc(p.duration_minutes)} min in timed mode</span>` : ''}</p>
      <button class="button small" data-action="choose-paper" data-id="${esc(p.id)}" data-learner="${esc(learnerId)}" aria-label="Let’s go with ${esc(p.title)}">Let’s go ${icon('arrow')}</button>
    </div>
  </article>`;
}
function recentRows(attempts) {
  return attempts.map(a => `<div class="activity-row"><span class="subject-symbol ${subjectInfo(a.subject).color}" aria-hidden="true">${subjectInfo(a.subject).symbol}</span><div class="activity-info"><h3>${esc(a.title || a.paper_title || a.subject)}</h3><p>${date(a.submitted_at || a.started_at)} · ${esc(a.mode || 'Practice')} · ${a.status === 'submitted' ? 'Finished' : 'In progress'}</p></div>${a.status === 'submitted' ? `<a class="activity-score" href="#result/${esc(a.id)}">${esc(a.raw_score ?? 0)} / ${esc(a.max_score ?? 0)}<small>marks · see review</small></a>` : `<a class="button secondary small" href="#attempt/${esc(a.id)}">Continue</a>`}</div>`).join('');
}
export async function childView(ctx, route) {
  const b = await ctx.bootstrap();
  const learner = b.learners?.[0] || ctx.auth.child()?.learner;
  if (!learner) throw new Error('This learning session is not linked to a learner. Please ask your grown-up to sign in again.');
  const page = route.split('?')[0].split('/')[1] || 'home';
  const query = new URLSearchParams(route.split('?')[1] || '');
  const selected = query.get('subject') || '';
  const papers = b.papers || [];
  const stats = learner.stats || {};
  let content,
    title,
    actions = {},
    mount;
  const tracks = ['home', 'practice'].includes(page) && ctx.auth.child() ? await ctx.rpc('get_target_practice') : [];
  const suggestedIds = [...new Set(tracks.flatMap(track => [track.mock_id, ...track.paper_ids.slice(0, 2)].filter(Boolean)))];
  const targetPapers = suggestedIds.map(id => papers.find(paper => paper.id === id)).filter(Boolean);
  if (page === 'home') {
    title = learner.display_name + "'s home";
    const hub = await ctx.rpc('get_student_learning_hub').catch(() => null);
    content = studentDashboard(b, learner, targetPapers[0], hub);
    mount = root => mountDailyRiddle(root, ctx.rpc);
  } else if (page === 'exams') {
    const view = await examsHubView(ctx);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'learning') {
    const view = await myLearningView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'training') {
    title = 'AI Training';
    ({
      content,
      mount
    } = trainingView(ctx));
  } else if (page === 'appearance') {
    ({
      title,
      content,
      mount
    } = appearanceView(ctx, learner, query.get('tab')));
  } else if (['learn-solve', 'mocks', 'vocab-drills'].includes(page)) {
    const experience = page === 'learn-solve' ? learnSolveView(ctx, query, b, learner) : activityExperience(ctx, page, query, b, learner);
    title = experience.title;
    content = experience.content;
    actions = experience.actions || {};
    mount = experience.mount;
  } else if (page.startsWith('practice')) {
    title = 'Let’s practise';
    const subjects = ['', 'Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];
    const filtered = papers.filter(p => (!p.kind || p.kind === 'practice') && (!selected || p.subject === selected));
    content = `<div class="page-head"><div><span class="eyebrow">One question at a time</span><h1 class="mt">Let’s practise.</h1><p>Choose something that sparks your curiosity. You can take your time.</p></div></div>${!selected && tracks.length ? `<section class="target-practice mb"><h2>My target-school practice</h2><p class="small">${esc(tracks.map(track => track.route).join(' · '))}</p>${targetPapers.length ? `<div class="practice-grid">${targetPapers.map(p => paperCard(p, learner.id)).join('')}</div>` : '<p class="small">Explore the subject activities below while we prepare more fresh practice.</p>'}</section>` : ''}${learningDestinations()}<nav class="pill-tabs" aria-label="Choose a subject">${subjects.map(s => `<a href="#child/practice${s ? `?subject=${encodeURIComponent(s)}` : ''}" class="${selected === s ? 'active' : ''}">${s ? subjectInfo(s).name : 'All subjects'}</a>`).join('')}</nav>${filtered.length ? `<div class="practice-grid">${filtered.map(p => paperCard(p, learner.id)).join('')}</div>` : empty('A little space to grow', 'Your grown-up is preparing more activities for this subject. Try another subject for now.')}<div class="practice-shortcuts grid2"><a class="card row between" href="#child/vocabulary"><div><h3>Fancy discovering a word?</h3><p class="small">Your word cards are ready whenever you are.</p></div>${icon('arrow')}</a><a class="card row between" href="#child/mistakes"><div><h3>Try a tricky idea again</h3><p class="small">Find your saved questions and helpful explanations.</p></div>${icon('arrow')}</a></div>`;
  } else if (page === 'progress' || page === 'mistakes') {
    const [progress, hub, examHistory] = await Promise.all([
      ctx.rpc('get_progress', { p_learner_id: learner.id }),
      page === 'progress' ? ctx.rpc('get_student_learning_hub', {}).catch(() => null) : null,
      page === 'progress' ? ctx.rpc('list_examination_history', {}).catch(() => []) : []
    ]);
    const st = progress.stats || stats;
    const lessonsDone = (hub?.subjects || []).reduce((sum, s) => sum + Number(s.completed_lessons || 0), 0);
    const totalObjs = (hub?.subjects || []).reduce((sum, s) => sum + Number(s.total_objectives || 0), 0);
    const practiceAttempts = (progress.attempts || []).filter(a => a.status === 'submitted' && a.mode !== 'timed');
    const examAttempts = Array.isArray(examHistory) ? examHistory.filter(e => e.mode === 'timed') : [];
    const practicePct = practiceAttempts.length && practiceAttempts.some(a => a.max_score > 0)
      ? Math.round(practiceAttempts.reduce((s, a) => s + Number(a.raw_score || 0), 0) / Math.max(1, practiceAttempts.reduce((s, a) => s + Number(a.max_score || 0), 0)) * 100) + '%'
      : 'Not yet recorded';
    title = page === 'mistakes' ? 'My not-yet notebook' : 'My little steps';
    content = `<div class="page-head"><div><span class="eyebrow">Your own learning story</span><h1 class="mt">${page === 'mistakes' ? 'My “not yet” notebook.' : 'Look how far you’ve come.'}</h1><p>${page === 'mistakes' ? 'Tricky questions are a chance to discover something new.' : 'This is your progress, at your pace. Every answer helps us understand what to explore next.'}</p></div></div>`;
    if (page === 'mistakes') {
      const mistakes = progress.mistakes || [];
      content += mistakes.length ? `<div class="stack">${mistakes.map((m, i) => `<article class="review-item"><span class="tag amber">${esc(m.skill || m.subject || 'A tricky idea')}</span><h3>${esc(m.stem)}</h3><div class="answer-review"><div class="answer-box"><small>Your answer</small>${esc(m.answer || 'Not answered')}</div><div class="answer-box correct"><small>An answer to explore</small>${esc(m.correct_answer)}</div></div><p class="explanation">${esc(m.explanation)}</p><a class="button secondary small mt" href="#child/practice?subject=${encodeURIComponent(m.subject || '')}">Explore this subject ${icon('arrow')}</a><p class="small mt">Viewing an explanation is a review step. A fresh independent question helps show what you’ve learned.</p></article>`).join('')}</div>` : empty('No tricky questions here yet', 'Finish an activity and any ideas worth revisiting will appear here.');
    } else {
      content += `<div class="stats-grid mb"><div class="stat"><strong>${esc(st.completed_attempts || 0)}</strong><span>activities finished</span></div><div class="stat"><strong>${esc(lessonsDone)}</strong><span>lessons completed</span></div><div class="stat"><strong>${esc(totalObjs)}</strong><span>curriculum objectives</span></div><div class="stat"><strong>${esc(st.learning_days || 0)}</strong><span>learning days</span></div><div class="stat"><strong>${esc(practicePct)}</strong><span>practice accuracy</span></div><div class="stat"><strong>${esc(examAttempts.length)}</strong><span>timed exams completed</span></div></div>${st.badges?.length ? `<section class="card mb"><div class="card-title"><h2>Little moments to keep</h2><span class="small muted">Effort &amp; consistency milestones</span></div><div class="row wrap">${st.badges.map((badge, i) => `<span class="earned-badge"><span aria-hidden="true">${['🌱', '🔎', '🌟'][i % 3]}</span>${esc(badge)}</span>`).join('')}</div><p class="small mt">${st.streak_days ? `${st.streak_days} learning ${st.streak_days === 1 ? 'day' : 'days'} in a row. ` : ''}Breaks are welcome. Your discoveries stay with you.</p></section>` : ''}<section class="card mb"><div class="card-title"><h2>Things you’ve explored</h2><span class="tag green">Your own pace</span></div>${progress.subjects?.length ? `<div class="activity-list">${progress.subjects.map(s => `<div class="activity-row"><span class="subject-symbol ${subjectInfo(s.subject).color}">${subjectInfo(s.subject).symbol}</span><div class="activity-info"><h3>${subjectInfo(s.subject).name}</h3><p>${esc(s.attempts)} ${s.attempts === 1 ? 'activity' : 'activities'} · most recent ${date(s.last_attempt_at)}</p></div><div class="activity-score">${esc(s.raw_score || 0)} / ${esc(s.max_score || 0)}<small>marks across these activities</small></div></div>`).join('')}</div>` : empty('Your learning story starts here', 'Try your first activity, then come back to see your discoveries.', '<a class="button mt" href="#child/practice">Choose an activity</a>')}<p class="small mt">Practice accuracy and timed examination results are shown separately so you can build confidence calmly without rushing.</p></section><section class="card"><h2 class="mb">Your recent activities</h2>${progress.attempts?.length ? recentRows(progress.attempts) : '<p class="small">Your finished activities will appear here.</p>'}</section><div class="grid2 mt"><a class="card" href="#child/revision"><h3>Revision centre ${icon('arrow')}</h3><p class="small mt">Practise topics needing attention with recommended activities.</p></a><a class="card" href="#child/mistakes"><h3>My “not yet” notebook ${icon('arrow')}</h3><p class="small mt">A calmer place to revisit tricky ideas.</p></a></div>`;
    }
  } else if (page === 'vocabulary') {
    title = 'My word cards';
    const result = await ctx.rpc('get_vocabulary');
    const words = result.words || [];
    const idx = Math.max(0, Math.min(Number(query.get('word') || 0), words.length - 1));
    const w = words[idx];
    content = `<div class="page-head"><div><span class="eyebrow">A word a little wiser</span><h1 class="mt">What will you discover?</h1><p>Take a moment with a word. Say it aloud, picture it, or try your own sentence.</p></div></div>${vocabularyTabs()}${w ? `<section class="vocab-card"><span class="tag blue">WORD ${idx + 1} OF ${words.length}</span><h2 class="vocab-word">${esc(w.word)}</h2><div id="word-meaning" hidden><p>${esc(w.meaning)}</p>${w.example ? `<p class="vocab-example">${esc(w.example)}</p>` : ''}</div><button class="button secondary" data-action="reveal-word" id="reveal-word">Discover its meaning ${icon('arrow')}</button><div id="word-ratings" hidden><p class="small mt">How did that feel?</p><div class="row wrap mt justify-center"><button class="button secondary" data-action="rate-word" data-id="${esc(w.id)}" data-rating="1">A new word for me</button><button class="button" data-action="rate-word" data-id="${esc(w.id)}" data-rating="3">I remembered it</button></div></div></section><div class="row between mt"><a class="button secondary" href="#child/vocabulary?word=${Math.max(0, idx - 1)}">${icon('back')}Previous word</a><a class="button secondary" href="#child/vocabulary?word=${(idx + 1) % words.length}">Another word ${icon('arrow')}</a></div>` : empty('Your word collection is growing', 'Word cards will appear after your grown-up adds approved vocabulary.')}<p class="small text-center mt">Your reflection helps plan revision. It isn’t a test score.</p>`;
    actions['reveal-word'] = () => {
      document.getElementById('word-meaning').hidden = false;
      document.getElementById('word-ratings').hidden = false;
      document.getElementById('reveal-word').hidden = true;
    };
    actions['rate-word'] = async button => {
      button.disabled = true;
      await ctx.rpc('review_vocabulary', {
        p_word_id: button.dataset.id,
        p_rating: Number(button.dataset.rating),
        p_learner_id: learner.id
      });
      toast('A little reflection, saved.');
      ctx.state.boot = null;
      ctx.navigate(`child/vocabulary?word=${(idx + 1) % words.length}`);
    };
  } else if (page === 'tutor') {
    const view = await aiTutorView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
    mount = view.mount;
  } else if (page === 'planner') {
    const view = await weeklyPlannerView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
    mount = view.mount;
  } else if (page === 'journey') {
    const objectiveId = route.split('/')[2];
    const view = objectiveId
      ? await objectiveSessionView(ctx, objectiveId)
      : await weeklyPlannerView(ctx, new URLSearchParams('week=1'));
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
    if (view.mount) mount = view.mount;
  } else if (page === 'homework') {
    const view = await homeworkView(ctx);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'revision') {
    const view = await revisionCentreView(ctx, learner);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'books') {
    const view = await booksLibraryView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'book') {
    const view = await bookOverviewView(ctx, route.split('/')[2]);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'reader') {
    const view = await interactiveReaderView(ctx, route.split('/')[2]);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
    mount = view.mount;
  } else if (page === 'competition') {
    title = 'Friendly challenge';
    const result = await ctx.rpc('get_leaderboard', {
      p_period: query.get('period') || 'weekly'
    });
    const entries = result.entries || [];
    content = `<div class="page-head"><div><span class="eyebrow">Always optional</span><h1 class="mt">A friendly little challenge.</h1><p>Learning isn’t a race. You can enjoy every activity without joining a board.</p></div></div><div class="notice mb">Only opted-in nicknames appear. Your grown-up controls whether you join. Scores keep their online or adult-verified paper source.</div><nav class="pill-tabs"><a class="${query.get('period') !== 'overall' ? 'active' : ''}" href="#child/competition?period=weekly">This week</a><a class="${query.get('period') === 'overall' ? 'active' : ''}" href="#child/competition?period=overall">Overall</a></nav><section class="card">${entries.length ? `<div class="activity-list">${entries.map((e, i) => `<div class="activity-row"><span class="tag">${i + 1}</span><div class="activity-info"><h3>${esc(e.nickname)}</h3><p>${esc(e.source || 'Verified platform activity')}</p></div><strong>${esc(e.xp || 0)} ✦</strong></div>`).join('')}</div>` : empty('No nicknames on this board yet', 'You can keep learning in your own space. Your grown-up can manage optional participation.')}<a class="button secondary mt" href="#child/home">Back to my learning ${icon('arrow')}</a></section>`;
  } else {
    title = 'A helping hand';
    content = childPrivacySummary() + `<div class="page-head"><div><span class="eyebrow">Make room for your own rhythm</span><h1 class="mt">You don’t have to rush.</h1><p>A few little things can make a big difference.</p></div></div><div class="grid2"><section class="card"><h2 class="mb">When something feels tricky</h2><ol class="method-list"><li><span class="method-number">1</span><div><h3>Take a little breath</h3><p>You have time to think. A tricky question is not a bad question.</p></div></li><li><span class="method-number">2</span><div><h3>Read it one more time</h3><p>What is it asking? Can you say it in your own words?</p></div></li><li><span class="method-number">3</span><div><h3>Make a little sketch</h3><p>Try the scratchpad, some paper, or a small example.</p></div></li><li><span class="method-number">4</span><div><h3>Come back to it</h3><p>Flag it and try another question. Your answers save as you go.</p></div></li></ol></section><section class="card"><h2 class="mb">Make it comfortable</h2><p>Larger words? Clearer colours? Less movement? You get to choose.</p><button class="button secondary mt" data-action="settings">My reading preferences ${icon('settings')}</button><hr class="divider"><h3>Need a grown-up?</h3><p class="small mt">Ask someone you trust if anything feels confusing or uncomfortable. Your grown-up can help with account settings.</p><button class="button ghost mt" data-action="grownup">Open grown-up sign in ${icon('arrow')}</button></section></div>`;
  }
  actions['choose-paper'] = button => preflight(ctx, button.dataset.id, learner.id);
  return {
    title,
    html: childShell(ctx, content, ['home', 'learning', 'appearance', 'training', 'planner', 'homework', 'tutor', 'revision'].includes(page) ? page : page === 'journey' ? 'learning' : ['books', 'book', 'reader'].includes(page) ? 'books' : ['progress', 'mistakes', 'competition', 'exams'].includes(page) ? 'progress' : 'practice'),
    actions,
    mount
  };
}
export function preflight(ctx, paperId, learnerId) {
  const p = ctx.state.boot.papers.find(p => p.id === paperId);
  if (!p) throw new Error('This activity is no longer available. Please refresh your space.');
  if (p.kind === 'mock') return mockPreflight(ctx, p, learnerId);
  const learner = ctx.state.boot.learners.find(l => l.id === learnerId);
  const extra = learner?.extra_time_percent || 0;
  const duration = Math.round(p.duration_minutes * (1 + extra / 100));
  modal('A little look before you begin', `<span class="tag">${esc(p.subject)}</span><h3 class="mt">${esc(p.title)}</h3><p class="mt small">${esc(p.question_count)} questions. Your answers save as you go. You can flag a question and come back to it.</p>${window.MYRANK_CONFIG?.sampleContent ? '<p class="small mt">A sample activity to explore together.</p>' : ''}<form id="preflight-form" class="form mt"><label class="answer-option"><input type="radio" name="mode" value="practice" checked><span><strong>Practise with a helping hand</strong><p class="small">No countdown. A thinking tip is available if you need it.</p></span></label><label class="answer-option"><input type="radio" name="mode" value="independent"><span><strong>Try it on my own</strong><p class="small">No countdown or hints. Discover what you can work out independently.</p></span></label>${p.duration_minutes ? `<label class="answer-option"><input type="radio" name="mode" value="timed"><span><strong>Try a timed activity</strong><p class="small">${esc(duration)} minutes${extra ? ` including ${extra}% extra time` : ''}. The clock continues if you leave. No hints or answers until you finish.</p></span></label>` : ''}<p class="form-error" role="alert" hidden></p><button type="submit" class="button full">I’m ready ${icon('arrow')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const button = e.target.querySelector('[type=submit]');
      button.disabled = true;
      try {
        const mode = new FormData(e.target).get('mode');
        const result = await ctx.api.startAttempt(learnerId, p.id, mode);
        ctx.state.attemptCache.set(result.attempt.id, result);
        ctx.state.boot = null;
        close();
        ctx.navigate(`attempt/${result.attempt.id}`);
      } catch (error) {
        button.disabled = false;
        const out = e.target.querySelector('[role=alert]');
        out.textContent = ctx.error(error);
        out.hidden = false;
      }
    };
  });
}
export async function attemptView(ctx, id) {
  const data = await ctx.api.attempt(id);
  ctx.state.attemptCache.set(id, data);
  if (data.attempt.status === 'submitted') {
    ctx.navigate(`result/${id}`, true);
    return {
      title: 'Activity complete',
      html: '<main id="main" class="initial-loading"><p>Opening your reflection…</p></main>'
    };
  }
  const attempt = data.attempt;
  let serverAnchor = Date.parse(data.server_now || new Date().toISOString()),
    monotonicAnchor = performance.now();
  const assessmentNow = () => serverAnchor + performance.now() - monotonicAnchor;
  const questions = data.questions || [];
  if (!questions.length) throw new Error('This activity has no available questions. Please return to your learning space.');
  const responses = new Map((data.responses || []).map(r => [r.question_version_id, {
    ...r
  }]));
  const key = `myrank.draft.${id}`;
  let drafts = {};
  try {
    drafts = JSON.parse(sessionStorage.getItem(key) || '{}');
  } catch {}
  for (const [qid, draft] of Object.entries(drafts)) {
    const saved = responses.get(qid);
    if (!saved || draft.revision > saved.revision) responses.set(qid, {
      ...draft,
      dirty: true
    });
  }
  let sections = data.sections || [],
    activeSection = sections.find(s => !s.closed_at);
  let current = activeSection ? activeSection.first_position - 1 : 0,
    flagged = new Set(),
    scratch = '',
    showScratch = false,
    saveLabel = 'All saved answers are up to date',
    saving = false;
  const queues = new Map();
  let timer;
  const requestKey = `myrank.submit.${id}`;
  let requestId;
  try {
    requestId = sessionStorage.getItem(requestKey);
  } catch {}
  if (!requestId) {
    requestId = crypto.randomUUID();
    try {
      sessionStorage.setItem(requestKey, requestId);
    } catch {}
  }
  const persist = () => {
    const pending = {};
    responses.forEach((r, qid) => {
      if (r.dirty) pending[qid] = {
        answer: r.answer,
        revision: r.revision,
        question_version_id: qid
      };
    });
    try {
      sessionStorage.setItem(key, JSON.stringify(pending));
    } catch {/* Server saving remains available when device storage is restricted. */}
  };
  const home = ctx.auth.child() ? 'child/home' : 'adult/home';
  const telemetry = createLearningTelemetry({
    enabled: ctx.settings.learningTelemetryEnabled,
    attemptId: id,
    rpc: ctx.rpc,
    timingWindow: () => {
      const end = activeSection?.deadline_at || attempt.deadline_at;
      return {
        remaining_ms: end ? Math.round(Math.max(0, Date.parse(end) - assessmentNow())) : null,
        window_ms: activeSection ? activeSection.duration_seconds * 1000 : attempt.deadline_at ? Date.parse(attempt.deadline_at) - Date.parse(attempt.started_at) : 0
      };
    },
    onStatus: message => {
      const node = document.getElementById('learning-event-status');
      if (node) node.textContent = message;
    }
  });
  function status(message, error = false) {
    saveLabel = message;
    const node = document.querySelector('#save-status');
    if (node) {
      node.classList.toggle('error', error);
      node.innerHTML = `${icon(error ? 'help' : 'check')}<span>${esc(message)}</span>`;
    }
    const retry = document.querySelector('#retry-answer');
    if (retry) retry.hidden = !error;
  }
  async function save(qid) {
    const r = responses.get(qid);
    if (!r?.dirty) return;
    const revision = r.revision;
    const answer = r.answer;
    status('Saving your answer…');
    const prior = queues.get(qid) || Promise.resolve();
    const next = prior.catch(() => {}).then(async () => {
      try {
        const result = await ctx.api.saveAnswer(id, qid, answer, revision);
        const latest = responses.get(qid);
        if (latest?.revision === revision) {
          if (result.stale) {
            latest.answer = result.answer;
            latest.revision = result.revision;
            latest.dirty = false;
            latest.saved_at = result.saved_at;
            persist();
            paint();
            status('A newer saved answer was found. Please check it before continuing.', true);
            toast('Your saved answer changed elsewhere. We refreshed it; please check the selection.');
          } else {
            latest.dirty = false;
            latest.saved_at = result.saved_at;
            persist();
            status('Answer saved');
          }
        }
        return result;
      } catch (error) {
        status(/conflict/i.test(error.message) ? 'A saved answer changed elsewhere. Reload saved answers before continuing.' : 'Not saved yet. Keep this tab open and retry.', true);
        if (/conflict/i.test(error.message)) {
          const reload = document.getElementById('reload-answers');
          if (reload) reload.hidden = false;
        }
        throw error;
      }
    });
    queues.set(qid, next);
    return next;
  }
  async function flush() {
    for (const [qid, r] of responses) if (r.dirty) await save(qid);
    await Promise.all([...queues.values()]);
  }
  function bounds() {
    return {
      first: activeSection ? activeSection.first_position - 1 : 0,
      last: activeSection ? activeSection.last_position - 1 : questions.length - 1
    };
  }
  let advancing = false,
    lastAdvanceTry = 0;
  async function advanceSection(automatic = false, expected = activeSection?.section_index) {
    if (advancing || !activeSection || activeSection.section_index !== expected) return;
    advancing = true;
    lastAdvanceTry = Date.now();
    try {
      if (automatic) await Promise.allSettled([...queues.values()]);else await flush();
      const next = await ctx.rpc('advance_mock_section', {
        p_attempt_id: id,
        p_expected_section: expected
      });
      Object.assign(attempt, next.attempt);
      serverAnchor = Date.parse(next.server_now || new Date().toISOString());
      monotonicAnchor = performance.now();
      questions.splice(0, questions.length, ...next.questions);
      const reconciled = reconcileClosedSections(questions, responses, next);
      persist();
      sections = next.sections || [];
      activeSection = sections.find(s => !s.closed_at);
      current = bounds().first;
      ctx.state.attemptCache.set(id, next);
      if (attempt.status === 'submitted') {
        ctx.state.boot = null;
        ctx.navigate(`result/${id}`);
        return;
      }
      paint();
      status(reconciled.discarded ? 'Section closed. Late unsaved choices were replaced with the answers accepted by the server.' : 'Section closed with your server-saved answers.');
    } catch (error) {
      status(ctx.error(error), true);
      if (!automatic) throw error;
    } finally {
      advancing = false;
    }
  }
  function finishSection() {
    const expected = activeSection.section_index;
    modal('Finish this section?', `<p>You cannot return to a closed section. Check any unanswered questions before moving on. The next section starts as soon as this one closes.</p><p class="form-error mt" role="alert" hidden></p><button class="button mt" id="confirm-next-section">Finish section & continue</button>`, (dialog, close) => {
      dialog.querySelector('button#confirm-next-section').onclick = async event => {
        event.target.disabled = true;
        try {
          await advanceSection(false, expected);
          close();
        } catch (error) {
          const out = dialog.querySelector('[role=alert]');
          out.hidden = false;
          out.textContent = ctx.error(error);
          event.target.disabled = false;
        }
      };
    });
  }
  function questionHtml() {
    const q = questions[current];
    const r = responses.get(q.id);
    const answered = [...responses.values()].filter(r => r.answer).length;
    return `${activeSection ? `<section class="mock-section-head"><span class="tag blue">Section ${activeSection.section_index} of ${sections.length}</span><strong>${esc(activeSection.title)}</strong><span class="small">Closed sections cannot be reopened.</span></section>` : ''}<section id="deadline-actions" class="notice warning mb" hidden><p>The time for this activity has ended. You can finish using the answers already accepted by the server.</p><button class="button mt" data-action="submit-saved">Finish with saved answers</button></section><div class="question-progress"><span>Question ${current + 1} of ${questions.length}</span><progress class="question-progress-bar" max="${questions.length}" value="${current + 1}" aria-label="Question progress"></progress><span>${answered} answered</span></div><section class="question-card" aria-labelledby="question-stem"><div class="row between"><span class="question-subject">${esc(q.subject)} · ${esc(q.skill || 'A little thinking')}</span>${flagged.has(q.id) ? '<span class="tag amber">Come back to this</span>' : ''}</div><h1 class="stem" id="question-stem">${renderMathText(q.stem)}</h1>${renderPromptExtras(q)}${(!q.question_type || q.question_type === 'text_mcq') ? `<fieldset class="answers" aria-label="Choose your answer"><legend class="sr-only">Choose one answer</legend>${(q.options || []).map(o => `<label class="answer-option"><input type="radio" name="answer" value="${esc(o.id)}" ${r?.answer === o.id ? 'checked' : ''}><span class="answer-letter" aria-hidden="true">${esc(o.id)}</span><span class="answer-text">${renderMathText(o.text)}</span></label>`).join('')}</fieldset>` : `<div id="advanced-question-input">${renderQuestionInput(q, r?.answer || '')}</div>`}<div class="question-tools"><button class="text-button" data-action="flag-question">${icon('flag')}${flagged.has(q.id) ? 'Unflag this question' : 'Come back to this one'}</button><div class="save-status ${r?.dirty ? 'error' : ''}" id="save-status" aria-live="polite">${icon(r?.dirty ? 'help' : 'check')}<span>${esc(r?.dirty ? 'Not saved yet. Keep this tab open and retry.' : saveLabel)}</span></div><button class="text-button" data-action="retry-answer" id="retry-answer" ${!r?.dirty ? 'hidden' : ''}>Retry saving</button><button class="text-button" data-action="reload-answers" id="reload-answers" hidden>Reload saved answers</button></div></section><div class="attempt-controls"><button class="button secondary" data-action="previous-question" ${current === bounds().first ? 'disabled' : ''}>${icon('back')}Back</button><button class="button ghost" data-action="scratchpad">${icon('edit')}Scratchpad</button>${current === bounds().last ? `<button class="button" data-action="finish-attempt">${activeSection && activeSection.section_index < sections.length ? 'Finish section' : 'Finish & reflect'} ${icon('check')}</button>` : `<button class="button" data-action="next-question">Next question ${icon('arrow')}</button>`}</div>${showScratch ? `<section class="scratchpad"><label class="field"><span>Room for a little thinking</span><textarea id="scratchpad" placeholder="Try a small example, jot a thought, or use some paper.">${esc(scratch)}</textarea><small>This scratchpad stays in this tab. It is not saved or marked.</small></label></section>` : ''}<nav class="question-dots" aria-label="Move to a question">${questions.map((x, i) => `<button data-action="jump-question" data-index="${i}" class="${current === i ? 'current ' : ''}${responses.get(x.id)?.answer ? 'answered ' : ''}${flagged.has(x.id) ? 'flagged' : ''}" ${i < bounds().first || i > bounds().last ? 'disabled' : ''} aria-label="Question ${i + 1}${responses.get(x.id)?.answer ? ', answered' : ''}${flagged.has(x.id) ? ', flagged' : ''}" ${current === i ? 'aria-current="step"' : ''}>${i + 1}</button>`).join('')}</nav><div class="row between wrap"><p class="small muted">You can change an answer before you finish.</p><div class="row">${attempt.mode === 'practice' ? '<button class="text-button small" data-action="thinking-tip">A thinking tip</button>' : ''}<button class="text-button small" data-action="report-question">Something unclear?</button></div></div>`;
  }
  function paint() {
    const host = document.getElementById('question-stage');
    telemetry.view(questions[current].id);
    host.innerHTML = questionHtml();
    const q = questions[current];
    const onAnswerChange = async val => {
      const previous = responses.get(q.id);
      responses.set(q.id, {
        question_version_id: q.id,
        answer: val,
        revision: (previous?.revision || 0) + 1,
        dirty: true
      });
      persist();
      await telemetry.beforeAnswer();
      try {
        await save(q.id);
      } catch {}
    };
    const fs = host.querySelector('fieldset');
    if (fs) {
      fs.onchange = event => onAnswerChange(event.target.value);
    } else {
      const adv = host.querySelector('#advanced-question-input');
      if (adv) bindQuestionInput(adv, q, onAnswerChange);
    }
    const pad = host.querySelector('#scratchpad');
    if (pad) pad.oninput = e => scratch = e.target.value;
    updateTimer();
  }
  function updateTimer() {
    const node = document.getElementById('attempt-clock');
    if (!node) return;
    const deadline = activeSection?.deadline_at || attempt.deadline_at;
    if (!deadline) {
      node.textContent = 'Your own pace';
      return;
    }
    const remaining = Math.max(0, Math.ceil((new Date(deadline) - assessmentNow()) / 1000));
    const globalExpired = attempt.deadline_at && Date.parse(attempt.deadline_at) <= assessmentNow();
    const deadlineActions = document.getElementById('deadline-actions');
    if (deadlineActions) deadlineActions.hidden = remaining > 0 || !globalExpired && activeSection && activeSection.section_index < sections.length;
    node.textContent = remaining ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} remaining` : 'Time is up · finish to see your reflection';
    if (!remaining) {
      document.querySelectorAll('.answers input, #advanced-question-input input, #advanced-question-input select').forEach(input => input.disabled = true);
      if (!globalExpired && activeSection && activeSection.section_index < sections.length && !advancing && Date.now() - lastAdvanceTry > 5000) void advanceSection(true);
      else if ((!activeSection || activeSection.section_index >= sections.length) && !advancing) {
        advancing = true;
        void Promise.allSettled([...queues.values()]).then(() => ctx.api.submitAttempt(id, requestId)).then(res => {
          ctx.state.attemptCache.set(id, res);
          ctx.state.boot = null;
          ctx.navigate(`result/${id}`, true);
        }).catch(() => { advancing = false; });
      }
    }
  }
  function finish(useSaved = false) {
    const answered = [...responses.values()].filter(r => r.answer).length;
    const deadline = activeSection?.deadline_at || attempt.deadline_at;
    const expired = deadline && new Date(deadline).getTime() <= assessmentNow();
    const savedOnly = useSaved || expired;
    const pending = [...responses.values()].filter(r => r.dirty).length;
    modal(savedOnly ? 'Finish with your saved answers?' : 'Ready to finish?', `<p>You’ve selected answers for ${answered} of ${questions.length} questions.${answered < questions.length ? ' Unanswered questions receive no marks.' : ''}</p>${savedOnly ? `<div class="notice warning mt">${pending ? 'Some changes have not been confirmed saved. ' : ''}We’ll submit only the last answers accepted by the server. Unsaved changes cannot be added after the timed deadline.</div>` : '<p class="small mt">We’ll save any remaining changes, then check your answers and show what to explore next.</p>'}<p class="form-error" role="alert" hidden></p><div class="form-actions mt"><button class="button" id="confirm-submit">${savedOnly ? 'Submit last saved answers' : 'Finish & reflect'} ${icon('check')}</button></div>`, (dialog, close) => {
      dialog.querySelector('#confirm-submit').onclick = async event => {
        event.target.disabled = true;
        const output = dialog.querySelector('[role=alert]');
        try {
          if (savedOnly) {
            await Promise.allSettled([...queues.values()]);
          } else {
            await flush();
          }
          await telemetry.flush();
          const result = await ctx.api.submitAttempt(id, requestId);
          ctx.state.attemptCache.set(id, result);
          ctx.state.boot = null;
          try {
            sessionStorage.removeItem(key);
          } catch {}
          close();
          ctx.navigate(`result/${id}`);
        } catch (error) {
          try {
            const check = await ctx.api.attempt(id);
            if (check.attempt.status === 'submitted') {
              ctx.state.attemptCache.set(id, check);
              ctx.state.boot = null;
              try {
                sessionStorage.removeItem(key);
              } catch {}
              close();
              ctx.navigate(`result/${id}`);
              return;
            }
          } catch {}
          output.textContent = `${ctx.error(error)} We haven’t confirmed a final result. You can retry safely with the same submission reference.`;
          output.hidden = false;
          event.target.disabled = false;
          if (/time has ended|deadline|time.*ended/i.test(error.message) && !dialog.querySelector('#submit-last-saved')) {
            const fallback = document.createElement('button');
            fallback.className = 'button secondary mt';
            fallback.id = 'submit-last-saved';
            fallback.textContent = 'Finish using last saved answers';
            fallback.onclick = () => {
              close();
              finish(true);
            };
            output.after(fallback);
          }
        }
      };
    });
  }
  const child = ctx.auth.child();
  const learner = child && (ctx.state.boot?.learners?.[0] || child.learner);
  return {
    title: attempt.title,
    html: `<div class="attempt-shell"><header class="attempt-header">${logo()}${learner ? `<div class="attempt-world-companion">${worldCompanion(learner, 'world-companion-portrait')}</div>` : ''}<div class="attempt-meta"><strong>${esc(attempt.title)}</strong><br><span id="attempt-clock">${attempt.mode === 'timed' ? 'Checking your clock…' : 'Your own pace'}</span></div><button class="button secondary small" data-action="save-leave">Save & leave</button></header><main id="main" class="attempt-body"><div id="question-stage"></div><p class="small muted mt" id="learning-event-status" role="status"></p></main></div>`,
    actions: {
      'submit-saved': () => finish(true),
      'next-question': () => {
        current = Math.min(bounds().last, current + 1);
        paint();
        document.getElementById('question-stem').focus();
      },
      'previous-question': () => {
        current = Math.max(bounds().first, current - 1);
        paint();
      },
      'jump-question': button => {
        const index = Number(button.dataset.index);
        if (index >= bounds().first && index <= bounds().last) {
          current = index;
          paint();
        }
      },
      'flag-question': () => {
        const qid = questions[current].id;
        flagged.has(qid) ? flagged.delete(qid) : flagged.add(qid);
        telemetry.event('flag');
        paint();
      },
      'scratchpad': () => {
        showScratch = !showScratch;
        paint();
        document.getElementById('scratchpad')?.focus();
      },
      'retry-answer': async () => {
        await flush();
        paint();
      },
      'reload-answers': () => {
        modal('Reload saved answers?', `<p>This reloads the answers accepted by the server and discards any unconfirmed changes in this tab. Review them before continuing.</p><button class="button mt" id="confirm-reload">Reload saved answers</button>`, (d, close) => {
          d.querySelector('#confirm-reload').onclick = () => {
            try {
              sessionStorage.removeItem(key);
            } catch {}
            close();
            ctx.render();
          };
        });
      },
      'thinking-tip': async () => {
        telemetry.event('hint');
        const q = questions[current];
        const hint = await ctx.rpc('get_hint', {
          p_attempt_id: id,
          p_question_version_id: q.id
        });
        modal('A little thinking tip', `<p>${esc(hint.hint)}</p><p class="small mt">A helping-hand view is recorded with this supported practice activity.</p>`);
      },
      'report-question': () => {
        const q = questions[current];
        modal('Something unclear?', `<p class="small mb">Tell us what feels confusing about this question. Please don’t include personal details.</p><form class="form"><label class="field"><span>Your note</span><textarea name="description" required minlength="10" maxlength="1000"></textarea></label><p class="form-error" role="alert" hidden></p><button class="button" type="submit">Save a question note</button></form>`, (d, close) => {
          d.querySelector('form').onsubmit = async e => {
            e.preventDefault();
            const button = e.target.querySelector('button');
            button.disabled = true;
            try {
              await ctx.rpc('report_question_issue', {
                p_attempt_id: id,
                p_question_version_id: q.id,
                p_description: new FormData(e.target).get('description')
              });
              close();
              toast('Your note is saved for content review. Thank you.');
            } catch (error) {
              const output = e.target.querySelector('[role=alert]');
              output.textContent = ctx.error(error);
              output.hidden = false;
              button.disabled = false;
            }
          };
        });
      },
      'finish-attempt': () => activeSection && activeSection.section_index < sections.length ? finishSection() : finish(false),
      'save-leave': async () => {
        await flush();
        ctx.state.boot = null;
        ctx.navigate(home);
      }
    },
    mount() {
      telemetry.start();
      paint();
      timer = setInterval(updateTimer, 1000);
      const onBeforeUnload = event => {
        if ([...responses.values()].some(r => r.dirty)) {
          event.preventDefault();
          event.returnValue = '';
        }
      };
      window.addEventListener('beforeunload', onBeforeUnload);
      return () => {
        telemetry.stop();
        clearInterval(timer);
        window.removeEventListener('beforeunload', onBeforeUnload);
      };
    }
  };
}
export async function resultView(ctx, id) {
  const data = await ctx.api.attempt(id);
  const a = data.attempt,
    r = data.result;
  if (a.status !== 'submitted' || !r) {
    ctx.navigate(`attempt/${id}`, true);
    return {
      title: 'Your saved activity',
      html: '<main id="main" class="initial-loading"><p>Opening your saved activity…</p></main>'
    };
  }
  const child = !!ctx.auth.child(),
    activityTitle = a.title || 'Saved activity',
    familyRoute = 'adult/home?learner=' + encodeURIComponent(a.learner_id),
    reportRoute = 'adult/progress?learner=' + encodeURIComponent(a.learner_id);
  const [items, analytics] = [
    r.items || [],
    await ctx.rpc('get_attempt_analytics', { p_attempt_id: id }).catch(() => null)
  ];
  const analyticsBanner = analytics ? `<section class="card mt mb"><div class="grid4"><div class="stat"><strong>${analytics.percentage}%</strong><span>Percentage</span></div><div class="stat"><strong>${analytics.correct_count}</strong><span>Correct</span></div><div class="stat"><strong>${analytics.incorrect_count}</strong><span>Incorrect</span></div><div class="stat"><strong>${analytics.unanswered_count}</strong><span>Unanswered</span></div></div>${(analytics.recommended_revision_topics || []).length ? `<p class="small mt"><strong>Recommended revision topics:</strong> ${analytics.recommended_revision_topics.map(t => esc(t)).join(', ')} · <a href="#child/revision">Open Revision Centre</a></p>` : ''}</section>` : '';
  const content = `<section class="result-hero" data-attempt-id="${esc(a.id)}"><div class="result-badge" aria-hidden="true">🌱</div><span class="eyebrow">A little more discovered</span><h1 class="mt">${child ? 'You gave it a go.' : esc(activityTitle)}</h1>${child ? `<h2 class="mt">${esc(activityTitle)}</h2>` : ''}<p>Let’s look at what you’ve explored, and any ideas you might like to try another way.</p><div class="result-score">${esc(r.raw_score ?? 0)}<span>/ ${esc(r.max_score ?? 0)}</span></div><p class="small">marks · ${esc(a.mode || 'practice')} · ${date(a.submitted_at)}</p><div class="row wrap mt justify-center"><a class="button" href="#${child ? 'child/practice' : familyRoute}">${ctx.auth.child() ? 'Find another discovery' : 'Back to family space'} ${icon('arrow')}</a><a class="button secondary" href="#${child ? 'child/progress' : reportRoute}">See progress</a></div></section>${analyticsBanner}<section class="child-section"><div class="section-line"><h2>Your questions, revisited</h2><p>${esc(r.answered ?? items.filter(i => i.answer).length)} answered · ${esc(r.total_questions ?? items.length)} questions</p></div><p class="small mb">These are your saved answers and the question versions from this activity. Reading an explanation is a good review step; a fresh question helps show what you’ve learned.</p><div class="stack">${items.map((item, i) => {
    const findOption = value => (item.options || []).find(o => o.id === value)?.text || value || 'Not answered';
    return `<article class="review-item"><div class="row between"><span class="tag">QUESTION ${i + 1}</span><span class="tag ${item.is_correct ? 'green' : 'amber'}">${item.is_correct ? 'A good connection' : 'Something to explore'}</span></div>${item.withdrawn ? '<div class="notice warning mt">This question has been withdrawn for review. The original marks are retained as a historical record; current skill estimates exclude it.</div>' : ''}<h3>${esc(item.stem)}</h3><div class="answer-review"><div class="answer-box"><small>Your answer</small>${esc(findOption(item.answer))}</div><div class="answer-box correct"><small>Correct answer</small>${esc(findOption(item.correct_answer))}</div></div><p class="explanation">${esc(item.explanation || 'An explanation has not been supplied for this question yet.')}</p></article>`;
  }).join('')}</div></section><p class="small text-center mt">A score is one moment in your learning. It doesn’t tell your whole story.</p>`;
  if (ctx.auth.child()) {
    await ctx.bootstrap();
    return {
      title: activityTitle,
      html: childShell(ctx, content, 'progress')
    };
  }
  return {
    title: activityTitle,
    html: `<div class="child-shell"><header class="child-header">${logo()}<a class="button secondary small" href="#${reportRoute}">${icon('back')}Back to reports</a></header><main id="main">${content}</main></div>`
  };
}
