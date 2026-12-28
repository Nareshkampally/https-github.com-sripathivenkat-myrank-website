import { esc, icon, empty, modal, toast, field, errorOutput, formError, busy, subjectInfo } from './ui.js';
import { contentCompletionView } from './content-completion.js';

const STEP_KINDS = [
  ['lesson', 'Lesson'],
  ['worked_example', 'Worked example'],
  ['guided_practice', 'Guided practice'],
  ['independent_practice', 'Independent practice'],
  ['homework', 'Homework'],
  ['knowledge_check', 'Knowledge check'],
  ['assessment', 'Assessment']
];

const SUBJECTS = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];

export async function curriculumAdminView(ctx, query) {
  const b = ctx.state.boot;
  const role = b?.profile?.role;
  if (!['admin', 'editor'].includes(role)) {
    return {
      title: 'Curriculum engine',
      content: empty('Curriculum access is restricted', 'Only authorised administrators and editors can configure the 36-week academic programme.'),
      actions: {}
    };
  }
  if (query.get('tab') === 'completion') {
    return contentCompletionView(ctx);
  }

  const data = await ctx.rpc('get_curriculum_overview', { p_programme_slug: '11-plus-36-week' });
  const programme = data.programme;
  const phases = data.phases || [];
  const weeks = data.weeks || [];
  const topics = data.topics || [];
  const objectives = data.objectives || [];
  const activities = data.activities || [];

  if (!programme) {
    return {
      title: 'Curriculum engine',
      content: empty('No curriculum programme found', 'Seed or create a 36-week programme to begin.'),
      actions: {}
    };
  }

  const requestedWeek = Number(query.get('week') || 1);
  const selectedWeek = weeks.find(w => w.week_number === requestedWeek) || weeks[0];
  const selectedPhase = phases.find(p => p.id === selectedWeek?.phase_id) || phases[0];
  const phaseWeeks = weeks.filter(w => w.phase_id === selectedPhase?.id);
  const weekObjectives = objectives.filter(o => o.week_id === selectedWeek?.id);
  const papers = b.papers || [];

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">36-Week Academic Programme</span>
        <h1 class="mt">${esc(programme.title)}</h1>
        <p class="small">Target age: ${esc(programme.target_age)} · Status: <span class="tag ${programme.status === 'published' ? 'green' : 'amber'}">${esc(programme.status)}</span></p>
      </div>
      <div class="row wrap">
        <a class="button secondary" href="#adult/curriculum?tab=completion">Completion & QC</a>
        <button class="button secondary" type="button" data-action="curr-journey-rules">Journey & mastery rules</button>
        <button class="button secondary" type="button" data-action="curr-add-topic">Topics (${topics.length})</button>
        <button class="button secondary" type="button" data-action="curr-edit-prog">Programme settings</button>
      </div>
    </div>

    <section class="card mt">
      <h2>Programme phases</h2>
      <div class="row wrap mt">
        ${phases.map(p => `<a class="button ${p.id === selectedPhase?.id ? '' : 'secondary'}" href="#adult/curriculum?week=${p.week_start}">Phase ${p.phase_number}: ${esc(p.title)} (W${p.week_start}–${p.week_end})</a>`).join('')}
      </div>
      ${selectedPhase ? `<p class="small muted mt">${esc(selectedPhase.description)}</p>` : ''}
      <div class="row wrap mt">
        ${phaseWeeks.map(w => `<a class="tag ${w.id === selectedWeek?.id ? 'blue' : ''}" href="#adult/curriculum?week=${w.week_number}">Week ${w.week_number}${w.status === 'draft' ? ' (draft)' : ''}</a>`).join('')}
      </div>
    </section>

    ${selectedWeek ? `
    <section class="card mt">
      <div class="row spread wrap">
        <div>
          <h2>Week ${selectedWeek.week_number}: ${esc(selectedWeek.title)}</h2>
          <p class="small muted">${esc(selectedWeek.summary || 'No weekly summary yet.')}</p>
        </div>
        <div class="row wrap">
          <span class="tag ${selectedWeek.status === 'published' ? 'green' : 'amber'}">${esc(selectedWeek.status)}</span>
          <button class="button secondary" type="button" data-action="curr-edit-week">Edit week</button>
          <button class="button" type="button" data-action="curr-add-objective">Add objective ${icon('plus')}</button>
        </div>
      </div>

      <div class="stack mt">
        ${weekObjectives.length ? weekObjectives.map(obj => {
          const objActivities = activities.filter(a => a.objective_id === obj.id);
          const info = subjectInfo(obj.subject);
          return `
            <article class="card">
              <div class="row spread wrap">
                <div>
                  <span class="tag ${info.color}">${esc(obj.subject)}</span>
                  <span class="small muted"> · ${esc(obj.topic_title)}${obj.subtopic ? ' / ' + esc(obj.subtopic) : ''}${obj.skill ? ' · Skill: ' + esc(obj.skill) : ''}</span>
                  <h3 class="mt">${esc(obj.title)}</h3>
                </div>
                <div class="row wrap">
                  <button class="button secondary" type="button" data-action="curr-edit-objective" data-id="${esc(obj.id)}">Edit</button>
                  <button class="button secondary" type="button" data-action="curr-add-activity" data-objective="${esc(obj.id)}">Add activity</button>
                  <button class="text-button" type="button" data-action="curr-delete-objective" data-id="${esc(obj.id)}">Delete</button>
                </div>
              </div>
              <div class="stack mt">
                ${objActivities.length ? objActivities.map(act => `
                  <div class="activity-row">
                    <span class="tag">${esc(STEP_KINDS.find(k => k[0] === act.step_kind)?.[1] || act.step_kind)}</span>
                    <div class="activity-info">
                      <strong>${esc(act.title)}</strong>
                      <span class="small muted"> · ${esc(act.status)}${act.paper_id ? ' · Linked paper' : ''}</span>
                    </div>
                    <button class="text-button" type="button" data-action="curr-delete-activity" data-id="${esc(act.id)}">Remove</button>
                  </div>
                `).join('') : '<p class="small muted">No activities attached to this objective yet.</p>'}
              </div>
            </article>
          `;
        }).join('') : empty('No learning objectives for this week', 'Add an objective to connect subjects, topics, lessons, homework and assessments.')}
      </div>
    </section>
    ` : ''}
  `;

  const actions = {
    'curr-journey-rules': async () => {
      const rules = await ctx.rpc('get_journey_rules', { p_programme_slug: programme.slug });
      modal('Learning journey & mastery rules', `<form class="form">
        ${field('Mastery threshold (0.30 - 0.99)', 'mastery_threshold', 'number', `step="0.05" min="0.3" max="0.99" value="${esc(rules.mastery_threshold ?? 0.75)}" required`)}
        ${field('Minimum independent attempts', 'min_independent_attempts', 'number', `min="1" max="50" value="${esc(rules.min_independent_attempts ?? 5)}" required`)}
        ${field('Default lesson duration (minutes)', 'default_lesson_minutes', 'number', `min="5" max="120" value="${esc(rules.default_lesson_minutes ?? 20)}" required`)}
        ${field('Homework grace days', 'homework_grace_days', 'number', `min="0" max="30" value="${esc(rules.homework_grace_days ?? 3)}" required`)}
        <label class="option-row"><span>Allow students to reschedule weekly activities</span><input type="checkbox" name="allow_reschedule" ${rules.allow_reschedule !== false ? 'checked' : ''}></label>
        <label class="option-row"><span>Enforce topic prerequisites</span><input type="checkbox" name="require_prerequisites" ${rules.require_prerequisites ? 'checked' : ''}></label>
        ${errorOutput()}
        <button class="button" type="submit">Save rules</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_journey_rules', {
              p_programme_id: programme.id,
              p_mastery_threshold: Number(fd.get('mastery_threshold')),
              p_min_independent_attempts: Number(fd.get('min_independent_attempts')),
              p_default_lesson_minutes: Number(fd.get('default_lesson_minutes')),
              p_homework_grace_days: Number(fd.get('homework_grace_days')),
              p_allow_reschedule: fd.has('allow_reschedule'),
              p_require_prerequisites: fd.has('require_prerequisites')
            });
            close();
            toast('Journey and mastery rules updated.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'curr-edit-prog': () => {
      modal('Programme settings', `<form class="form">
        ${field('Title', 'title', 'text', `required value="${esc(programme.title)}"`)}
        ${field('Target age', 'target_age', 'text', `required value="${esc(programme.target_age)}"`)}
        <label class="field"><span>Status</span><select name="status">${['draft', 'published', 'archived'].map(s => `<option value="${s}" ${programme.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        ${errorOutput()}
        <button class="button" type="submit">Save programme</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_curriculum_programme', {
              p_id: programme.id,
              p_title: fd.get('title'),
              p_target_age: fd.get('target_age'),
              p_status: fd.get('status')
            });
            close();
            toast('Programme updated.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'curr-edit-week': () => {
      if (!selectedWeek) return;
      modal(`Week ${selectedWeek.week_number} settings`, `<form class="form">
        ${field('Week title', 'title', 'text', `required value="${esc(selectedWeek.title)}"`)}
        <label class="field"><span>Summary</span><textarea name="summary" rows="3">${esc(selectedWeek.summary || '')}</textarea></label>
        <label class="field"><span>Status</span><select name="status">${['draft', 'published'].map(s => `<option value="${s}" ${selectedWeek.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        ${errorOutput()}
        <button class="button" type="submit">Save week</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_curriculum_week', {
              p_id: selectedWeek.id,
              p_title: fd.get('title'),
              p_summary: fd.get('summary'),
              p_status: fd.get('status')
            });
            close();
            toast('Week updated.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'curr-add-topic': () => {
      modal('Curriculum topics', `<div class="stack mb">${topics.map(t => `<div class="row spread"><span><strong>${esc(t.subject)}</strong> · ${esc(t.title)}</span></div>`).join('')}</div>
        <form class="form">
          <label class="field"><span>Subject</span><select name="subject">${SUBJECTS.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select></label>
          ${field('Topic title', 'title', 'text', 'required placeholder="e.g. Ratio and Proportion"')}
          ${errorOutput()}
          <button class="button" type="submit">Add topic</button>
        </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_curriculum_topic', {
              p_subject: fd.get('subject'),
              p_title: fd.get('title'),
              p_position: topics.length + 1
            });
            close();
            toast('Topic added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'curr-add-objective': () => openObjectiveModal(null),
    'curr-edit-objective': btn => {
      const obj = weekObjectives.find(o => o.id === btn.dataset.id);
      if (obj) openObjectiveModal(obj);
    },
    'curr-delete-objective': async btn => {
      await ctx.rpc('admin_delete_curriculum_item', { p_kind: 'objective', p_id: btn.dataset.id });
      toast('Objective removed.');
      await ctx.refresh();
    },
    'curr-add-activity': btn => {
      const objectiveId = btn.dataset.objective;
      modal('Add week activity', `<form class="form">
        <label class="field"><span>Step type</span><select name="step_kind">${STEP_KINDS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        ${field('Title', 'title', 'text', 'required placeholder="e.g. Guided Fractions Practice"')}
        <label class="field"><span>Linked paper (optional)</span><select name="paper_id"><option value="">None</option>${papers.map(p => `<option value="${esc(p.id)}">${esc(p.title)} (${esc(p.subject)})</option>`).join('')}</select></label>
        <label class="field"><span>Status</span><select name="status"><option value="published">published</option><option value="draft">draft</option></select></label>
        ${errorOutput()}
        <button class="button" type="submit">Save activity</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_save_week_activity', {
              p_objective_id: objectiveId,
              p_step_kind: fd.get('step_kind'),
              p_title: fd.get('title'),
              p_paper_id: fd.get('paper_id') || null,
              p_position: activities.filter(a => a.objective_id === objectiveId).length + 1,
              p_status: fd.get('status')
            });
            close();
            toast('Activity added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'curr-delete-activity': async btn => {
      await ctx.rpc('admin_delete_curriculum_item', { p_kind: 'activity', p_id: btn.dataset.id });
      toast('Activity removed.');
      await ctx.refresh();
    }
  };

  function openObjectiveModal(existing) {
    modal(existing ? 'Edit learning objective' : 'Add learning objective', `<form class="form">
      <label class="field"><span>Topic</span><select name="topic_id" required>${topics.map(t => `<option value="${esc(t.id)}" ${existing?.topic_id === t.id ? 'selected' : ''}>${esc(t.subject)} · ${esc(t.title)}</option>`).join('')}</select></label>
      ${field('Subtopic', 'subtopic', 'text', `value="${esc(existing?.subtopic || '')}" placeholder="e.g. Equivalent fractions"`)}
      ${field('Learning objective', 'title', 'text', `required value="${esc(existing?.title || '')}"`)}
      ${field('Skill tag', 'skill', 'text', `value="${esc(existing?.skill || '')}" placeholder="e.g. Fractions"`)}
      ${errorOutput()}
      <button class="button" type="submit">Save objective</button>
    </form>`, (d, close) => {
      d.querySelector('form').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const fd = new FormData(f);
        busy(f, true);
        try {
          await ctx.rpc('admin_save_learning_objective', {
            p_id: existing?.id || null,
            p_week_id: selectedWeek.id,
            p_topic_id: fd.get('topic_id'),
            p_subtopic: fd.get('subtopic'),
            p_title: fd.get('title'),
            p_skill: fd.get('skill'),
            p_position: existing?.position ?? weekObjectives.length + 1
          });
          close();
          toast('Objective saved.');
          await ctx.refresh();
        } catch (err) {
          formError(f, ctx.error(err));
          busy(f, false);
        }
      };
    });
  }

  return { title: 'Curriculum engine', content, actions };
}
