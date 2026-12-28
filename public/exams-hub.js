import { esc, icon, empty, date, subjectInfo } from './ui.js';

export async function examsHubView(ctx) {
  const b = ctx.state.boot;
  const learner = b.learners?.[0] || {};
  const papers = b.papers || [];
  const mocks = papers.filter(p => p.kind === 'mock');
  const practicePapers = papers.filter(p => p.kind !== 'mock');
  const [history, fourSubject] = await Promise.all([
    ctx.rpc('get_chronological_performance_history', { p_limit: 20 }).catch(() => []),
    ctx.rpc('get_four_subject_performance', {}).catch(() => [])
  ]);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">11+ Examination & Assessment Centre</span>
        <h1 class="mt">Assessments & Exam History</h1>
        <p class="small">Take timed 11+ mock examinations, topic assessments, and review your completed transcripts. Unsubmitted attempts are never shown as final results.</p>
      </div>
      <a class="button secondary" href="#child/revision">Revision centre</a>
    </div>

    ${(fourSubject || []).length ? `<section class="card mt" aria-labelledby="four-subject-heading">
      <h2 id="four-subject-heading">Four-Subject Performance</h2>
      <p class="small muted mt">Calculated strictly from submitted attempts only.</p>
      <div class="grid4 mt">
        ${fourSubject.map(s => `<div class="stat"><strong>${s.insufficient_data ? '—' : `${esc(s.accuracy)}%`}</strong><span>${esc(s.subject)}</span><small class="muted">${esc(s.status_label)}</small></div>`).join('')}
      </div>
    </section>` : ''}

    <section class="card mt">
      <h2>Mock Examinations (${mocks.length})</h2>
      ${mocks.length ? `<div class="stack mt">${mocks.map(p => `
        <div class="activity-row">
          <span class="tag ${subjectInfo(p.subject).color}">${esc(p.subject)}</span>
          <div class="activity-info">
            <strong>${esc(p.title)}</strong>
            <p class="small muted">${p.question_count} questions · ${p.duration_minutes} mins</p>
          </div>
          <button class="button" type="button" data-action="choose-paper" data-id="${esc(p.id)}" data-learner="${esc(learner.id)}">Start exam ${icon('arrow')}</button>
        </div>
      `).join('')}</div>` : empty('No timed mock papers published yet', 'Try a subject practice assessment below or check back after editorial review.')}
    </section>

    <section class="card mt">
      <h2>Topic & Subject Assessments (${practicePapers.length})</h2>
      ${practicePapers.length ? `<div class="stack mt">${practicePapers.slice(0, 8).map(p => `
        <div class="activity-row">
          <span class="tag ${subjectInfo(p.subject).color}">${esc(p.subject)}</span>
          <div class="activity-info">
            <strong>${esc(p.title)}</strong>
            <p class="small muted">${p.question_count} questions · ${p.duration_minutes} mins</p>
          </div>
          <button class="button secondary" type="button" data-action="choose-paper" data-id="${esc(p.id)}" data-learner="${esc(learner.id)}">Start ${icon('arrow')}</button>
        </div>
      `).join('')}</div>` : '<p class="small muted mt">No assessments available yet.</p>'}
    </section>

    <section class="card mt">
      <h2>Examination History (${history.length})</h2>
      ${history.length ? `<div class="data-table-wrap mt"><table>
        <thead><tr><th>Assessment</th><th>Subject</th><th>Type</th><th>Score</th><th>Date</th><th>Review</th></tr></thead>
        <tbody>
          ${history.map(h => `<tr>
            <td><strong>${esc(h.title)}</strong></td>
            <td>${esc(h.subject)}</td>
            <td>${esc(h.attempt_kind === 'mock_exam' ? 'Mock exam' : 'Practice')}</td>
            <td>${h.raw_score} / ${h.max_score} (${h.percentage === null ? '—' : h.percentage + '%'})</td>
            <td>${date(h.submitted_at)}</td>
            <td><a class="button secondary small" href="#result/${esc(h.attempt_id)}">Review</a></td>
          </tr>`).join('')}
        </tbody>
      </table></div>` : empty('No completed assessments yet', 'Your submitted assessments and scores will appear here.')}
    </section>
  `;

  return { title: 'Assessments & Exam History', content, actions: {} };
}
