import { esc, icon, date, empty, toast, subjectInfo } from './ui.js';

export async function tutorDashboardView(ctx) {
  const [learners, notifications] = await Promise.all([
    ctx.rpc('get_tutor_dashboard', {}).catch(() => []),
    ctx.rpc('list_adult_notifications', {}).catch(() => [])
  ]);

  const attention = (learners || []).filter(l => (l.weak_topics || []).length || Number(l.pending_homework) > 0 || Number(l.open_interventions) > 0);

  return `
    <div class="page-head">
      <div>
        <span class="eyebrow">Tutor Intelligence</span>
        <h1 class="mt">Your teaching desk</h1>
        <p>Manage assigned learners, review evidence-based interventions, and assign curriculum-aligned practice.</p>
      </div>
    </div>

    <section class="grid4 mt">
      <article class="card"><span class="tag blue">Assigned learners</span><h2 class="mt">${(learners || []).length}</h2></article>
      <article class="card"><span class="tag amber">Need attention</span><h2 class="mt">${attention.length}</h2></article>
      <article class="card"><span class="tag">Unread updates</span><h2 class="mt">${(notifications || []).filter(n => !n.is_read).length}</h2></article>
      <article class="card"><span class="tag green">Privacy</span><h2 class="mt">Authorised only</h2></article>
    </section>

    <section class="card mt">
      <h2>Assigned Learners</h2>
      <div class="stack mt">
        ${(learners || []).length ? learners.map(l => `
          <article class="activity-row staff-learner-row">
            <div class="activity-info">
              <h3>${esc(l.display_name)} · Year ${esc(l.year_group || 5)}</h3>
              <p class="small">${esc(l.completed_steps)} steps completed · ${esc(l.submitted_exams)} exams · ${esc(l.pending_homework)} homework items · ${esc(l.open_interventions)} suggested interventions</p>
              ${(l.weak_topics || []).length ? `<p class="small muted">Focus areas: ${l.weak_topics.map(t => esc(t)).join(' · ')}</p>` : ''}
            </div>
            <a class="button secondary small" href="#adult/tutor-learner?learner=${encodeURIComponent(l.learner_id)}">Open profile ${icon('arrow')}</a>
          </article>
        `).join('') : empty('No assigned learners yet', 'Parents can invite you to a learner profile using a private tutor invitation.')}
      </div>
    </section>
  `;
}

export async function tutorLearnerProfileView(ctx, learnerId) {
  if (!learnerId) return empty('Choose a learner', 'Select an assigned learner from your Teaching Desk.');
  const profile = await ctx.rpc('get_tutor_learner_profile', { p_learner_id: learnerId });
  const l = profile.learner || {};
  const ai = profile.ai_summary || {};
  const interventions = profile.interventions || [];

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Tutor Learner Profile</span>
        <h1 class="mt">${esc(l.display_name)} · Year ${esc(l.year_group || 5)}</h1>
        <p class="small">Authorised academic, assessment, homework and intervention view. Private parent school plans, student notes and AI transcripts are excluded.</p>
      </div>
      <div class="row wrap">
        <a class="button secondary" href="#adult/home">Back to Teaching Desk</a>
        <button class="button" type="button" data-action="tutor-generate-interventions" data-id="${esc(l.id)}">Refresh Interventions</button>
      </div>
    </div>

    <div class="grid2 mt">
      <section class="card">
        <h2>Subject Performance</h2>
        <div class="stack mt">
          ${(profile.subject_performance || []).length ? profile.subject_performance.map(s => `
            <div class="row between">
              <span class="tag ${subjectInfo(s.subject).color}">${esc(s.subject)}</span>
              <strong>${esc(s.raw_score)} / ${esc(s.max_score)} (${s.max_score > 0 ? Math.round((s.raw_score / s.max_score) * 100) : 0}%) · ${esc(s.attempts)} attempts</strong>
            </div>
          `).join('') : '<p class="small muted">No submitted subject attempts recorded yet.</p>'}
        </div>

        <h3 class="mt">AI Learning Summary</h3>
        <p class="small muted">14-day active days: ${esc(ai.learning_consistency?.active_days_14d ?? 0)} · Timed exams: ${esc(ai.learning_consistency?.submitted_exams_14d ?? 0)}</p>
        ${(ai.topics_needing_attention || []).length ? `<p class="small mt"><strong>Needs attention:</strong> ${ai.topics_needing_attention.map(t => `${esc(t.skill)} (${Math.round(Number(t.accuracy) * 100)}%)`).join(' · ')}</p>` : ''}
      </section>

      <section class="card">
        <h2>Evidence-Based Interventions</h2>
        <div class="stack mt">
          ${interventions.length ? interventions.map(i => `
            <article class="card">
              <div class="row between">
                <span class="tag ${subjectInfo(i.subject).color}">${esc(i.subject)}</span>
                <span class="tag">${esc(i.status)}</span>
              </div>
              <h3 class="mt">${esc(i.title)}</h3>
              <p class="small mt">${esc(i.evidence_summary)}</p>
              <p class="small muted mt">${esc(i.recommended_action)}</p>
              ${i.tutor_note ? `<p class="small mt"><strong>Tutor note:</strong> ${esc(i.tutor_note)}</p>` : ''}
              <div class="row wrap mt">
                <button class="button secondary small" type="button" data-action="tutor-int-decide" data-id="${esc(i.id)}" data-decision="accepted">Accept</button>
                <button class="button secondary small" type="button" data-action="tutor-int-decide" data-id="${esc(i.id)}" data-decision="modified">Modify</button>
                <button class="text-button small" type="button" data-action="tutor-int-decide" data-id="${esc(i.id)}" data-decision="dismissed">Dismiss</button>
              </div>
            </article>
          `).join('') : '<p class="small muted">No interventions suggested yet. Click "Refresh Interventions" to analyse recorded evidence.</p>'}
        </div>
      </section>
    </div>

    <section class="card mt">
      <h2>Recent Examination History</h2>
      <div class="stack mt">
        ${(profile.exam_history || []).length ? profile.exam_history.slice(0, 6).map(h => `
          <div class="row between">
            <span><strong>${esc(h.title)}</strong> (${esc(h.subject)} · ${esc(h.mode)})</span>
            <span>${esc(h.raw_score)} / ${esc(h.max_score)} (${esc(h.percentage)}%) · ${date(h.submitted_at)}</span>
          </div>
        `).join('') : '<p class="small muted">No completed examinations yet.</p>'}
      </div>
    </section>
  `;

  return {
    title: `${l.display_name || 'Learner'} · Tutor Profile`,
    content,
    actions: {
      'tutor-generate-interventions': async btn => {
        await ctx.rpc('generate_tutor_interventions', { p_learner_id: btn.dataset.id });
        toast('Interventions refreshed from recorded evidence.');
        await ctx.render();
      },
      'tutor-int-decide': async btn => {
        const decision = btn.dataset.decision;
        const note = decision === 'modified' ? 'Adjusted plan after reviewing recent topic accuracy.' : '';
        await ctx.rpc('respond_tutor_intervention', {
          p_intervention_id: btn.dataset.id,
          p_decision: decision,
          p_note: note
        });
        toast(`Intervention marked ${decision}.`);
        await ctx.render();
      }
    }
  };
}
