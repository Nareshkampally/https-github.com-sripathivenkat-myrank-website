import { esc, icon, empty, subjectInfo } from './ui.js';

const SUBJECTS = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];

export async function myLearningView(ctx, query) {
  const subject = SUBJECTS.includes(query.get('subject')) ? query.get('subject') : 'Mathematics';
  const phaseFilter = Number(query.get('phase') || 0);

  const [curr, hub, books] = await Promise.all([
    ctx.rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' }),
    ctx.rpc('get_student_learning_hub', {}).catch(() => null),
    ctx.rpc('list_books_library', {}).catch(() => [])
  ]);

  const phases = curr.phases || [];
  const weeks = curr.weeks || [];
  const topics = (curr.topics || []).filter(t => t.subject === subject);
  const subjectObjectives = (curr.objectives || []).filter(o => o.subject === subject);
  const subjectBooks = (books || []).filter(b => b.subject === subject);
  const subjectPapers = (ctx.state.boot?.papers || []).filter(p => p.subject === subject || p.subject === 'Mixed');
  const learnerId = ctx.state.boot?.learners?.[0]?.id;

  const weekToPhase = new Map();
  for (const wk of weeks) {
    const ph = phases.find(p => p.id === wk.phase_id);
    if (ph) weekToPhase.set(wk.id, ph.phase_number);
  }
  const weekToNumber = new Map(weeks.map(w => [w.id, w.week_number]));

  const filteredObjectives = subjectObjectives.filter(o => !phaseFilter || weekToPhase.get(o.week_id) === phaseFilter);
  const subjHub = (hub?.subjects || []).find(s => s.subject === subject);
  const info = subjectInfo(subject);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">MyRank 36-Week Academy</span>
        <h1 class="mt">My Learning · ${esc(subject)}</h1>
        <p class="small">Phase ${esc(hub?.programme?.current_phase || 1)} · Week ${esc(hub?.programme?.current_week || 1)} · ${subjectObjectives.length} learning objectives · ${subjHub?.completed_lessons || 0} completed lessons</p>
      </div>
      <div class="row wrap">
        ${subjHub?.next_objective ? `<a class="button" href="#child/journey/${esc(subjHub.next_objective.id)}">Continue next objective ${icon('arrow')}</a>` : ''}
        <a class="button secondary" href="#child/planner">Weekly planner</a>
      </div>
    </div>

    <nav class="pill-tabs mt" aria-label="Subjects">
      ${SUBJECTS.map(s => `<a class="${s === subject ? 'active' : ''}" href="#child/learning?subject=${encodeURIComponent(s)}">${esc(s)}</a>`).join('')}
    </nav>

    <div class="row wrap mt">
      <a class="tag ${phaseFilter === 0 ? 'blue' : ''}" href="#child/learning?subject=${encodeURIComponent(subject)}">All phases</a>
      ${phases.map(p => `<a class="tag ${phaseFilter === p.phase_number ? 'blue' : ''}" href="#child/learning?subject=${encodeURIComponent(subject)}&phase=${p.phase_number}">Phase ${p.phase_number} (W${p.week_start}–${p.week_end})</a>`).join('')}
    </div>

    <div class="grid2 mt">
      <section class="card">
        <h2>Core Topics</h2>
        <div class="row wrap mt">
          ${topics.map(t => `<span class="tag ${info.color}">${esc(t.title)}</span>`).join('')}
        </div>
      </section>
      <section class="card">
        <h2>Published Textbooks (${subjectBooks.length})</h2>
        ${subjectBooks.length ? `<div class="stack mt">${subjectBooks.map(bk => `<div class="activity-row"><div class="activity-info"><strong>Book ${bk.book_number}: ${esc(bk.title)}</strong><p class="small muted">${bk.completed_lessons}/${bk.lesson_count} lessons</p></div><a class="button secondary small" href="#child/book/${esc(bk.id)}">Open</a></div>`).join('')}</div>` : '<p class="small muted mt">Textbooks for this subject are in editorial review.</p>'}
      </section>
    </div>

    <section class="card mt">
      <h2>Learning Objectives (${filteredObjectives.length})</h2>
      <div class="stack mt">
        ${filteredObjectives.slice(0, 24).map(ob => `
          <div class="activity-row">
            <span class="tag ${info.color}">W${weekToNumber.get(ob.week_id) || '?'}</span>
            <div class="activity-info">
              <strong>${esc(ob.title)}</strong>
              <p class="small muted">${esc(ob.topic_title)}${ob.subtopic ? ' · ' + esc(ob.subtopic) : ''}</p>
            </div>
            <a class="button secondary small" href="#child/journey/${esc(ob.id)}">Open lesson ${icon('arrow')}</a>
          </div>
        `).join('') || empty('No objectives in this phase', 'Select another phase above.')}
      </div>
    </section>

    <section class="card mt">
      <h2>Practice Activities (${subjectPapers.length})</h2>
      ${subjectPapers.length ? `<div class="stack mt">${subjectPapers.slice(0, 6).map(p => `<div class="activity-row"><div class="activity-info"><strong>${esc(p.title)}</strong><p class="small muted">${p.question_count} questions</p></div><button class="button secondary small" type="button" data-action="choose-paper" data-id="${esc(p.id)}" data-learner="${esc(learnerId)}">Practise</button></div>`).join('')}</div>` : '<p class="small muted mt">No practice papers published for this subject yet.</p>'}
    </section>
  `;

  return { title: `My Learning · ${subject}`, content, actions: {} };
}
