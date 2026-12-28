import { esc, icon, empty, toast, date, subjectInfo } from './ui.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export async function weeklyPlannerView(ctx, query) {
  const weekNum = Math.min(36, Math.max(1, Number(query.get('week') || 1)));
  const filter = query.get('filter') || 'all';
  const plan = await ctx.rpc('get_weekly_learning_plan', { p_week_number: weekNum });
  const items = (plan.items || []).filter(item => filter === 'missed' ? item.status === 'missed' || item.status === 'pending' : true);
  const allowReschedule = plan.rules?.allow_reschedule !== false;
  const totalMins = (plan.items || []).reduce((sum, i) => sum + (i.estimated_minutes || 0), 0);
  const completedCount = (plan.items || []).filter(i => i.status === 'completed').length;

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">${esc(plan.programme?.title || '36-Week Programme')} · Phase ${esc(plan.phase?.phase_number || 1)}</span>
        <h1 class="mt">Weekly learning planner · Week ${weekNum}</h1>
        <p class="small">${esc(plan.week?.summary || 'Structured four-subject plan')} · ${completedCount} of ${(plan.items || []).length} objectives complete · ~${totalMins} mins total</p>
      </div>
      <div class="row wrap">
        <a class="button ${filter === 'all' ? '' : 'secondary'}" href="#child/planner?week=${weekNum}">All activities</a>
        <a class="button ${filter === 'missed' ? '' : 'secondary'}" href="#child/planner?week=${weekNum}&filter=missed">Catch up & pending</a>
      </div>
    </div>

    <section class="card mt">
      <div class="row spread wrap">
        <strong>Jump to week (1–36)</strong>
        <div class="row wrap">
          ${weekNum > 1 ? `<a class="button secondary" href="#child/planner?week=${weekNum - 1}">← Week ${weekNum - 1}</a>` : ''}
          ${weekNum < 36 ? `<a class="button secondary" href="#child/planner?week=${weekNum + 1}">Week ${weekNum + 1} →</a>` : ''}
        </div>
      </div>
    </section>

    <div class="stack mt">
      ${DAYS.map((dayName, idx) => {
        const dayNum = idx + 1;
        const dayItems = items.filter(i => i.scheduled_day === dayNum);
        if (!dayItems.length && idx >= 5) return '';
        return `
          <section class="card">
            <h2>${dayName}</h2>
            ${dayItems.length ? `<div class="stack mt">${dayItems.map(item => {
              const info = subjectInfo(item.subject);
              return `
                <div class="activity-row">
                  <span class="tag ${info.color}">${esc(item.subject)}</span>
                  <div class="activity-info">
                    <strong>${esc(item.title)}</strong>
                    <p class="small muted">${esc(item.topic_title)} · ${item.estimated_minutes} mins · ${item.completed_steps}/10 steps · ${esc(item.status)}</p>
                  </div>
                  <div class="row wrap">
                    ${allowReschedule ? `<select class="planner-day-select" aria-label="Reschedule ${esc(item.title)}" data-action="plan-reschedule" data-id="${esc(item.id)}">${DAYS.map((d, di) => `<option value="${di + 1}" ${di + 1 === item.scheduled_day ? 'selected' : ''}>${d}</option>`).join('')}</select>` : ''}
                    <a class="button" href="#child/journey/${esc(item.objective_id)}">Start learning ${icon('arrow')}</a>
                  </div>
                </div>
              `;
            }).join('')}</div>` : '<p class="small muted mt">Rest or light revision day.</p>'}
          </section>
        `;
      }).join('')}
    </div>
  `;

  const mount = root => {
    root.querySelectorAll('[data-action="plan-reschedule"]').forEach(sel => {
      sel.onchange = async () => {
        await ctx.rpc('reschedule_plan_item', { p_plan_item_id: sel.dataset.id, p_new_day: Number(sel.value) });
        toast(`Moved to ${DAYS[Number(sel.value) - 1]}.`);
        await ctx.render();
      };
    });
  };

  return { title: `Week ${weekNum} Planner`, content, actions: {}, mount };
}

export async function objectiveSessionView(ctx, objectiveId) {
  if (!objectiveId) return weeklyPlannerView(ctx, new URLSearchParams('week=1'));
  const data = await ctx.rpc('get_objective_journey', { p_objective_id: objectiveId });
  const obj = data.objective;
  const steps = data.steps_template || [];
  const progressMap = new Map((data.step_progress || []).map(s => [s.step_number, s]));
  const completedCount = (data.step_progress || []).filter(s => s.status === 'completed').length;
  const pct = Math.round((completedCount / 10) * 100);
  const currentStep = steps.find(s => progressMap.get(s.step)?.status !== 'completed')?.step || 10;
  const learner = ctx.state.boot?.learners?.[0] || {};
  const fallbackPaper = (ctx.state.boot?.papers || []).find(p => p.subject === obj.subject && p.kind !== 'mock') || (ctx.state.boot?.papers || [])[0];

  const content = `
    <div class="page-head">
      <div>
        <a class="small" href="#child/planner?week=${esc(obj.week_number)}">← Back to Week ${esc(obj.week_number)} planner</a>
        <span class="eyebrow mt">${esc(obj.subject)} · ${esc(obj.topic_title)}${obj.subtopic ? ' · ' + esc(obj.subtopic) : ''}</span>
        <h1 class="mt">${esc(obj.title)}</h1>
        <p class="small muted">Estimated duration: ${esc(data.estimated_minutes)} mins · ${completedCount} of 10 steps complete (${pct}%)</p>
      </div>
      <div class="progress-track" style="max-width:240px" aria-label="Objective progress ${pct}%"><div class="progress-fill" style="width:${pct}%"></div></div>
    </div>

    <div class="stack mt">
      ${steps.map(st => {
        const state = progressMap.get(st.step)?.status || 'not_started';
        const isCurrent = st.step === currentStep;
        let actionHtml = `<button class="button secondary" type="button" data-action="step-complete" data-step="${st.step}">Mark step complete</button>`;
        if (st.step === 2 && data.book_lesson) {
          actionHtml = `<a class="button secondary" href="#child/reader/${esc(data.book_lesson.lesson_id)}">Open lesson: ${esc(data.book_lesson.title)}</a> <button class="button" type="button" data-action="step-complete" data-step="2">Mark lesson read</button>`;
        } else if (st.step === 3) {
          actionHtml = `<a class="button secondary" href="#child/learn-solve">Study worked examples</a> <button class="button" type="button" data-action="step-complete" data-step="3">Done</button>`;
        } else if ([4, 5, 7, 8].includes(st.step) && fallbackPaper) {
          actionHtml = `<button class="button secondary" type="button" data-action="choose-paper" data-id="${esc(fallbackPaper.id)}" data-learner="${esc(learner.id)}">Launch activity</button> <button class="button" type="button" data-action="step-complete" data-step="${st.step}">Mark complete</button>`;
        } else if (st.step === 6) {
          actionHtml = `<a class="button secondary" href="#child/homework">Open homework</a> <button class="button" type="button" data-action="step-complete" data-step="6">Mark complete</button>`;
        } else if (st.step === 9) {
          actionHtml = `<a class="button secondary" href="#child/revision">Open Revision Centre</a> <button class="button" type="button" data-action="step-complete" data-step="9">Mark reviewed</button>`;
        } else if (st.step === 10) {
          actionHtml = data.next_objective_id
            ? `<button class="button" type="button" data-action="step-next" data-next="${esc(data.next_objective_id)}">Complete & continue to next objective ${icon('arrow')}</button>`
            : `<button class="button" type="button" data-action="step-complete" data-step="10">Finish objective</button>`;
        }

        return `
          <article class="card ${isCurrent ? 'journey-step-current' : ''}">
            <div class="row spread wrap">
              <div>
                <span class="tag ${state === 'completed' ? 'green' : isCurrent ? 'blue' : ''}">Step ${st.step} · ${state === 'completed' ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}</span>
                <h2 class="mt">${esc(st.title)}</h2>
              </div>
              <div class="row wrap">${actionHtml}</div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  const actions = {
    'step-complete': async btn => {
      await ctx.rpc('record_journey_step', {
        p_objective_id: objectiveId,
        p_step_number: Number(btn.dataset.step),
        p_status: 'completed'
      });
      toast(`Step ${btn.dataset.step} completed!`);
      await ctx.render();
    },
    'step-next': async btn => {
      await ctx.rpc('record_journey_step', {
        p_objective_id: objectiveId,
        p_step_number: 10,
        p_status: 'completed'
      });
      ctx.navigate(`child/journey/${btn.dataset.next}`);
    }
  };

  return { title: obj.title, content, actions };
}

export async function homeworkView(ctx) {
  const rows = await ctx.rpc('list_learner_homework', {});
  const learner = ctx.state.boot?.learners?.[0] || {};

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Structured Homework</span>
        <h1 class="mt">My Homework</h1>
        <p class="small">Complete assigned homework and submit it for review.</p>
      </div>
      <a class="button secondary" href="#child/planner">Weekly planner</a>
    </div>

    <div class="stack mt">
      ${rows.length ? rows.map(hw => `
        <article class="card">
          <div class="row spread wrap">
            <div>
              <span class="tag ${subjectInfo(hw.subject).color}">${esc(hw.subject)}</span>
              <span class="tag ${hw.status === 'reviewed' ? 'green' : hw.status === 'submitted' ? 'blue' : 'amber'}">${esc(hw.status)}</span>
              <h2 class="mt">${esc(hw.title)}</h2>
              <p class="small muted">Week ${esc(hw.week_number)} · ${esc(hw.objective_title)}${hw.due_at ? ' · Due ' + date(hw.due_at) : ''}</p>
            </div>
            <div class="row wrap">
              ${hw.paper_id ? `<button class="button secondary" type="button" data-action="choose-paper" data-id="${esc(hw.paper_id)}" data-learner="${esc(learner.id)}">Open worksheet</button>` : ''}
              ${hw.status === 'assigned' ? `<button class="button" type="button" data-action="hw-submit" data-id="${esc(hw.id)}">Mark submitted</button>` : ''}
            </div>
          </div>
        </article>
      `).join('') : empty('No homework assigned yet', 'Check your weekly planner or ask your parent or tutor for your next task.')}
    </div>
  `;

  const actions = {
    'hw-submit': async btn => {
      await ctx.rpc('complete_homework_assignment', { p_homework_id: btn.dataset.id });
      toast('Homework submitted for review!');
      await ctx.render();
    }
  };

  return { title: 'My Homework', content, actions };
}

export async function revisionCentreView(ctx, learner) {
  const [progress, rev] = await Promise.all([
    ctx.rpc('get_progress', { p_learner_id: learner.id }),
    ctx.rpc('get_revision_centre', {})
  ]);
  const mistakes = progress.mistakes || [];
  const saved = rev.saved_questions || [];
  const weakSubjects = (progress.by_subject || []).filter(s => s.total > 0 && (s.correct / s.total) < 0.75);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Mistake Notebook & Revision Centre</span>
        <h1 class="mt">Revision Centre</h1>
        <p class="small">Review tricky questions, save items to revisit, and strengthen topics needing attention.</p>
      </div>
      <a class="button secondary" href="#child/planner?filter=missed">Catch-up planner</a>
    </div>

    <div class="grid2 mt">
      <section class="card">
        <h2>Topics requiring attention</h2>
        ${weakSubjects.length ? `<div class="stack mt">${weakSubjects.map(s => `<div class="activity-row"><span class="tag ${subjectInfo(s.subject).color}">${esc(s.subject)}</span><div class="activity-info"><strong>${Math.round((s.correct / s.total) * 100)}% accuracy</strong></div><a class="button secondary" href="#child/practice?subject=${encodeURIComponent(s.subject)}">Practise</a></div>`).join('')}</div>` : '<p class="small muted mt">No weak subject areas detected yet—keep building steady evidence!</p>'}
      </section>
      <section class="card">
        <h2>Saved questions (${saved.length})</h2>
        ${saved.length ? `<div class="stack mt">${saved.map(sq => `<div class="activity-row"><div class="activity-info"><strong>${esc(sq.subject)} · ${esc(sq.skill)}</strong><p class="small">${esc(sq.stem)}</p></div><button class="text-button" type="button" data-action="rev-unsave" data-id="${esc(sq.question_version_id)}">Remove</button></div>`).join('')}</div>` : '<p class="small muted mt">Save tricky questions from your mistakes below to revisit later.</p>'}
      </section>
    </div>

    <section class="card mt">
      <h2>Mistake Notebook (${mistakes.length})</h2>
      ${mistakes.length ? `<div class="stack mt">${mistakes.map(m => `
        <article class="card">
          <span class="tag">${esc(m.subject)} · ${esc(m.skill)}</span>
          <p class="mt"><strong>${esc(m.stem)}</strong></p>
          <p class="small mt">Your answer: <strong>${esc(m.selected)}</strong> · Correct: <strong>${esc(m.correct_answer)}</strong></p>
          ${m.explanation ? `<p class="small muted mt">${esc(m.explanation)}</p>` : ''}
          ${m.question_version_id ? `<button class="button secondary mt" type="button" data-action="rev-save" data-id="${esc(m.question_version_id)}">Save for revision</button>` : ''}
        </article>
      `).join('')}</div>` : empty('Your mistake notebook is clear', 'Any incorrect answers from your practice and assessments will appear here with explanations.')}
    </section>
  `;

  const actions = {
    'rev-save': async btn => {
      await ctx.rpc('toggle_saved_question', { p_question_version_id: btn.dataset.id, p_note: 'Review again' });
      toast('Saved to Revision Centre.');
      await ctx.render();
    },
    'rev-unsave': async btn => {
      await ctx.rpc('toggle_saved_question', { p_question_version_id: btn.dataset.id });
      toast('Removed from saved questions.');
      await ctx.render();
    }
  };

  return { title: 'Revision Centre', content, actions };
}
