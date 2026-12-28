import { analyseLearning } from './learning-engine.js';
import { esc, icon, subjectIcon, date, notice, modal, toast } from './ui.js';

export function renderParentReportMarkup(report) {
  const subjectsList = Array.isArray(report.subject_performance) ? report.subject_performance : [];
  const historyList = Array.isArray(report.examination_history) ? report.examination_history : [];
  const strengths = Array.isArray(report.strengths) ? report.strengths : [];
  const attention = Array.isArray(report.areas_needing_attention) ? report.areas_needing_attention : [];
  const nextSteps = Array.isArray(report.recommended_next_activities) ? report.recommended_next_activities : [];

  return `<article class="parent-report-sheet" aria-label="Progress report for ${esc(report.learner_name)}">
    <div class="row between wrap">
      <div>
        <span class="eyebrow">MyRank Progress Report</span>
        <h2 class="mt">${esc(report.learner_name)}${report.year_group ? ` · Year ${esc(report.year_group)}` : ''}</h2>
        <p class="small muted">Reporting period: Last ${esc(report.reporting_period_days)} days · Generated ${date(report.generated_at)}</p>
      </div>
    </div>

    <div class="grid3 mt">
      <div class="stat"><strong>${esc(report.lessons_completed ?? 0)}</strong><span>Lessons completed</span></div>
      <div class="stat"><strong>${esc(report.homework?.completed ?? 0)} / ${esc((report.homework?.assigned ?? 0) + (report.homework?.completed ?? 0))}</strong><span>Homework completed</span></div>
      <div class="stat"><strong>${esc(historyList.length)}</strong><span>Recent submitted assessments</span></div>
    </div>

    <section class="mt">
      <h3>Four-Subject Performance</h3>
      <div class="data-table-wrap mt"><table>
        <thead><tr><th>Subject</th><th>Attempted</th><th>Correct</th><th>Accuracy</th><th>Status</th></tr></thead>
        <tbody>
          ${subjectsList.map(s => `<tr>
            <td><strong>${esc(s.subject)}</strong></td>
            <td>${esc(s.questions_attempted ?? 0)}</td>
            <td>${esc(s.questions_correct ?? 0)}</td>
            <td>${s.insufficient_data ? '—' : `${esc(s.accuracy)}%`}</td>
            <td>${esc(s.status_label || (s.insufficient_data ? 'Not enough data yet' : ''))}</td>
          </tr>`).join('') || '<tr><td colspan="5">Not enough data yet.</td></tr>'}
        </tbody>
      </table></div>
    </section>

    <section class="mt">
      <h3>Examination History</h3>
      ${historyList.length ? `<div class="data-table-wrap mt"><table>
        <thead><tr><th>Assessment</th><th>Subject</th><th>Type</th><th>Score</th><th>Date</th></tr></thead>
        <tbody>
          ${historyList.map(h => `<tr>
            <td>${esc(h.title)}</td>
            <td>${esc(h.subject)}</td>
            <td>${esc(h.attempt_kind === 'mock_exam' ? 'Mock exam' : 'Practice')}</td>
            <td>${esc(h.raw_score)} / ${esc(h.max_score)} (${h.percentage === null ? '—' : esc(h.percentage) + '%'})</td>
            <td>${date(h.submitted_at)}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>` : '<p class="small muted mt">Not enough data yet.</p>'}
    </section>

    <section class="grid2 mt">
      <div class="card">
        <h3>Strengths</h3>
        ${strengths.length ? `<ul>${strengths.map(s => `<li class="small">${esc(s.skill)} (${Math.round(Number(s.accuracy) * 100)}%)</li>`).join('')}</ul>` : '<p class="small muted">Not enough data yet.</p>'}
      </div>
      <div class="card">
        <h3>Topics Needing Attention</h3>
        ${attention.length ? `<ul>${attention.map(t => `<li class="small">${esc(t.skill)} (${Math.round(Number(t.accuracy) * 100)}%)</li>`).join('')}</ul>` : '<p class="small muted">Not enough data yet.</p>'}
      </div>
    </section>

    ${nextSteps.length ? `<section class="mt"><h3>Recommended Next Activities</h3><ul>${nextSteps.map(step => `<li class="small">${esc(step)}</li>`).join('')}</ul></section>` : ''}

    <hr class="divider mt">
    <p class="small muted"><strong>Privacy:</strong> ${esc(report.privacy_note || 'Private AI Tutor conversations and private textbook notes are excluded from parent reports.')}</p>
    <p class="small muted mt"><strong>Important:</strong> ${esc(report.admission_disclaimer || 'Results reflect recorded MyRank activity only and do not predict or guarantee admission to any school.')}</p>
  </article>`;
}

export function openParentReportModal(ctx, learnerId) {
  let latestReport = null;
  modal(
    'Download Progress Report',
    `<div class="form">
      <div class="row wrap between">
        <label class="field">
          <span>Reporting period</span>
          <select id="report-days">
            <option value="7">Last 7 days</option>
            <option value="30" selected>Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </label>
        <div class="row wrap no-print">
          <button type="button" class="button secondary small" id="report-print-btn" disabled>Print / Save PDF</button>
          <button type="button" class="button secondary small" id="report-json-btn" disabled>Download JSON</button>
        </div>
      </div>
      <div id="report-preview" class="mt" aria-live="polite"><p class="small muted">Loading progress report…</p></div>
    </div>`,
    (dialog) => {
      const daysSelect = dialog.querySelector('#report-days');
      const preview = dialog.querySelector('#report-preview');
      const printBtn = dialog.querySelector('#report-print-btn');
      const jsonBtn = dialog.querySelector('#report-json-btn');

      const loadReport = async () => {
        preview.innerHTML = '<p class="small muted">Loading progress report…</p>';
        printBtn.disabled = true;
        jsonBtn.disabled = true;
        try {
          latestReport = await ctx.rpc('generate_parent_progress_report', {
            p_learner_id: learnerId,
            p_days: Number(daysSelect.value || 30)
          });
          preview.innerHTML = renderParentReportMarkup(latestReport);
          printBtn.disabled = false;
          jsonBtn.disabled = false;
        } catch (err) {
          latestReport = null;
          preview.innerHTML = `<p class="small muted" role="alert">${esc(ctx.error(err))}</p>`;
        }
      };

      daysSelect.onchange = loadReport;
      printBtn.onclick = () => {
        if (!latestReport) return;
        window.print();
      };
      jsonBtn.onclick = () => {
        if (!latestReport) return;
        const blob = new Blob([JSON.stringify(latestReport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `myrank-progress-report-${daysSelect.value}d-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast('Progress report downloaded.');
      };

      loadReport();
    }
  );
}
const subjects = [{
  code: 'Mathematics',
  name: 'Mathematics',
  tone: 'peach'
}, {
  code: 'English',
  name: 'English',
  tone: 'blue'
}, {
  code: 'Verbal Reasoning',
  name: 'Verbal Reasoning',
  tone: 'yellow'
}, {
  code: 'Non-Verbal Reasoning',
  name: 'Non-Verbal Reasoning',
  tone: 'lilac'
}];
const timestamp = value => value ? new Date(value).getTime() : NaN;
const marks = item => item && item.raw_score != null && item.max_score != null && Number.isFinite(Number(item.raw_score)) && Number(item.max_score) > 0 && Number(item.raw_score) >= 0 && Number(item.raw_score) <= Number(item.max_score);
const percent = item => marks(item) ? Math.round(Number(item.raw_score) / Number(item.max_score) * 100) : null;
const label = subject => subjects.find(s => s.code === subject)?.name || subject || 'Activity';
const routeFor = (page, learner) => `#adult/${page}?learner=${encodeURIComponent(learner.id)}`;

// Keep all summaries scoped to the selected learner. Offline results are never
// folded into online marks, and missing evidence is distinct from a zero score.
export function buildParentOverview(boot, learner, progress, now = new Date()) {
  const attempts = (progress.attempts || []).filter(a => !a.learner_id || a.learner_id === learner.id).slice().sort((a, b) => timestamp(b.submitted_at) - timestamp(a.submitted_at));
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  const thisWeek = attempts.filter(a => timestamp(a.submitted_at) >= weekStart.getTime() && timestamp(a.submitted_at) <= now.getTime());
  const assignments = (boot.assignments || []).filter(a => a.learner_id === learner.id && !a.completed_at).sort((a, b) => (timestamp(a.due_date) || Infinity) - (timestamp(b.due_date) || Infinity));
  const pendingPapers = (boot.offline_results || []).filter(r => r.learner_id === learner.id && !r.verified_at);
  const mistakes = (progress.mistakes || []).filter(m => !m.learner_id || m.learner_id === learner.id).slice().sort((a, b) => timestamp(b.submitted_at) - timestamp(a.submitted_at));
  const focus = mistakes[0];
  return {
    attempts,
    recent: attempts.slice(0, 6).reverse(),
    latest: attempts[0],
    thisWeek,
    assignments,
    pendingPapers,
    focus,
    subjects: subjects.map(s => {
      const evidence = (progress.subjects || []).find(item => item.subject === s.code);
      return {
        ...s,
        evidence,
        percentage: percent(evidence)
      };
    }),
    total: progress.stats?.completed_attempts ?? learner.stats?.completed_attempts ?? 0,
    percentage: percent(attempts[0]),
    encouragement: (boot.encouragements || []).filter(e => e.learner_id === learner.id).sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at))[0]
  };
}
function subjectRows(model) {
  return model.subjects.map(s => `<details class="overview-subject ${s.tone}">
    <summary>
      <span class="overview-subject-symbol" aria-hidden="true">${subjectIcon(s.code)}</span>
      <span class="overview-subject-name"><strong>${s.name}</strong><small>${s.percentage === null ? 'No subject total yet' : `${esc(s.evidence.raw_score)} of ${esc(s.evidence.max_score)} marks across ${esc(s.evidence.attempts)} ${Number(s.evidence.attempts) === 1 ? 'activity' : 'activities'}`}</small></span>
      ${s.percentage === null ? '' : `<strong class="overview-subject-score">${s.percentage}%</strong>`}<span class="overview-disclosure" aria-hidden="true"></span>
    </summary>
    <div class="overview-subject-detail">
      <h3 class="overview-detail-heading">Results By Topic</h3>
      ${s.topics.length ? `<p>Fresh questions answered independently in the latest 100 online activities.</p><ul class="overview-detail-chart" aria-label="${esc(s.name)} results by topic">${s.topics.map(topic => chartBar(topic.topic, topic.correct, topic.total, 'correct')).join('')}</ul>` : '<p>No independent topic results to show yet.</p>'}
      <h3 class="overview-detail-heading">Recent Activities</h3>
      ${s.activities.length ? `<ul class="overview-detail-chart" aria-label="${esc(s.name)} recent activities">${s.activities.map(a => chartBar(a.title || s.name, a.raw_score, a.max_score, 'marks', a)).join('')}</ul>` : '<p>Completed activities will appear here.</p>'}
    </div>
  </details>`).join('');
}
function chartBar(title, raw_score, max_score, unit, activity) {
  const score = percent({
    raw_score,
    max_score
  });
  const name = activity ? `<a href="#result/${esc(activity.id)}">${esc(title)}</a>` : esc(title);
  const detail = activity ? `<small>${date(activity.submitted_at)}${Number(activity.help_used) > 0 ? ' · hints used' : ''}</small>` : '';
  return `<li>
    <div class="overview-detail-label"><span><strong>${name}</strong>${detail}</span><span>${score === null ? 'Score unavailable' : `${esc(raw_score)}/${esc(max_score)} ${unit} · ${score}%`}</span></div>
    ${score === null ? '' : `<progress class="overview-progress" max="100" value="${score}" aria-label="${esc(title)}, ${esc(raw_score)} out of ${esc(max_score)} ${unit}"></progress>`}
  </li>`;
}
function addSubjectDetail(model, intelligence) {
  for (const subject of model.subjects) {
    const topics = new Map();
    for (const skill of intelligence?.skills || []) {
      if (skill.subject !== subject.code || !skill.estimate.n) continue;
      const item = topics.get(skill.topic) || {
        topic: skill.topic,
        correct: 0,
        total: 0
      };
      item.correct += skill.estimate.correct;
      item.total += skill.estimate.n;
      topics.set(skill.topic, item);
    }
    subject.topics = [...topics.values()].sort((a, b) => a.topic.localeCompare(b.topic, 'en-GB'));
    const mixedAttempts = new Map();
    for (const attempt of intelligence?.attempts || []) {
      const items = attempt.items.filter(item => item.subject === subject.code);
      if (items.length) mixedAttempts.set(attempt.id, items);
    }
    subject.activities = model.attempts.flatMap(a => {
      if (a.subject === subject.code) return [a];
      if (a.subject !== 'Mixed') return [];
      const items = mixedAttempts.get(a.id);
      return items?.length ? [{
        ...a,
        raw_score: items.filter(item => item.correct).length,
        max_score: items.length,
        help_used: items.filter(item => item.helped).length
      }] : [];
    }).slice(0, 6);
  }
}
function guidedExample(topic) {
  if (/fraction/i.test(topic)) return 'Draw two equal-sized bars and split them into the number of parts shown. Ask your child to shade and compare the parts.';
  if (/ratio|proportion/i.test(topic)) return 'Draw one box for each part of the ratio. Ask what one box represents before working out the whole amount.';
  if (/percentage/i.test(topic)) return 'Write down the whole amount as 100%. Find 10% together and ask how it helps you work out the amount needed.';
  if (/inference|comprehension|retrieval|reading/i.test(topic)) return 'Reread the relevant line together. Ask your child to point to a word or phrase and explain how it supports their answer.';
  if (/vocab|synonym|antonym|word meaning/i.test(topic)) return 'Read the whole sentence aloud. Try replacing the word with their suggestion and decide together whether the meaning still fits.';
  if (/punctuation|grammar|sentence/i.test(topic)) return 'Read the sentence aloud and try two versions side by side. Ask your child to explain which one follows the rule.';
  if (/symmetry|rotation|reflection|transformation/i.test(topic)) return 'Trace the shape on spare paper. Let your child turn or flip it and match one corner to the result.';
  if (/pattern|sequence/i.test(topic)) return 'Cover the answer choices and compare two neighbouring steps. Ask your child to explain the change before predicting the next one.';
  return null;
}
function supportCard(model, intelligence, learner, progressLink, unavailable) {
  const skill = intelligence?.skills.find(item => item.state === 'Support recommended');
  const question = skill?.eligible.findLast(item => !item.correct) || model.focus;
  const topic = skill?.skill || question?.skill || label(question?.subject);
  const usableQuestion = question?.attempt_id && question?.explanation;
  const guide = guidedExample(topic) || (usableQuestion ? 'Ask your child to tell you how they started. Read the explanation together, then have them try a fresh question on the same skill.' : 'Work through one short question together. Ask your child to explain the first step, then try a similar question on their own.');
  return `<section class="card overview-support-card" aria-labelledby="overview-support-title">
    <div class="overview-support-heading"><span class="overview-support-icon" aria-hidden="true">${icon('heart')}</span><h2 id="overview-support-title">${question || skill ? 'A focused area to support' : 'How you can help'}</h2></div>
    ${question || skill ? `<h3>${esc(topic)}</h3>
      <p class="overview-support-evidence">${skill ? `${skill.estimate.correct} of ${skill.estimate.n} fresh questions correct across ${skill.sessions} activities.` : 'Suggested from a recent answer.'}</p>
      <div class="overview-try-together"><strong>Try this together</strong><p>${guide}</p></div>
      ${usableQuestion ? `<details class="overview-worked-example"><summary>Walk through a saved question</summary>
        <p>${esc(question.stem || '')}</p>
        <ol class="overview-help-steps">
          <li>Ask your child to show how they started. Give them time to think aloud.</li>
          <li>Work through the explanation together. ${esc(question.explanation)}</li>
          <li>Give them a fresh question on the same skill to try independently.</li>
        </ol>
      </details>` : ''}
      <div class="overview-help-actions">${question?.attempt_id ? `<a class="text-button" href="#result/${esc(question.attempt_id)}">Review saved answers ${icon('arrow')}</a>` : `<a class="text-button" href="${progressLink}&tab=skills">Skills and next steps ${icon('arrow')}</a>`}</div>` : unavailable ? `<p>Open a recent result together. Ask which question felt tricky, then talk through its explanation.</p><a class="button secondary small" href="${progressLink}">Review recent learning ${icon('arrow')}</a>` : `<p>${model.total ? 'Choose another short activity and ask your child to explain one answer they felt sure about.' : 'Start with one short activity. Ask your child to show you how they worked out an answer.'}</p><button class="button secondary small" data-action="assign" data-id="${esc(learner.id)}">Choose an activity ${icon('arrow')}</button>`}
  </section>`;
}
function scoreHistory(model) {
  if (!model.recent.length) return '<div class="overview-empty"><span class="overview-empty-icon">' + icon('progress') + '</span><h3>The first result starts the story.</h3><p>Completed activities will appear here, with the questions and answers behind each score.</p></div>';
  const shortDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short'
  });
  return `<div class="overview-score-axis" aria-hidden="true"><div><span>0%</span><span>50%</span><span>100%</span></div></div>
  <ol class="overview-score-chart" aria-label="Recent online activity scores, oldest first">${model.recent.map(a => {
    const score = percent(a),
      subject = subjects.find(s => s.code === a.subject);
    const title = a.title || subject?.name || 'Learning activity';
    return `<li><a href="#result/${esc(a.id)}" title="${esc(title)}" aria-label="${esc(title)}, ${esc(subject?.name || a.subject || 'Activity')}, ${date(a.submitted_at)}, ${score === null ? 'score unavailable' : score + ' percent'}, ${esc(a.mode || 'practice')}${Number(a.help_used) > 0 ? ', hints used' : ''}. View answers.">
      ${subjectIcon(a.subject)}<span class="overview-chart-label"><span class="overview-chart-title">${esc(title)}</span><small class="overview-chart-date">${shortDate.format(new Date(a.submitted_at))}</small></span>
      <span class="overview-bar-track${score === null ? ' unavailable' : ''}" aria-hidden="true"><span class="overview-bar ${subject?.tone || 'mixed'}" style="width:${score ?? 0}%"></span></span>
      <strong>${score === null ? '—' : score + '%'}</strong></a></li>`;
  }).join('')}</ol><details class="overview-explainer"><summary>How to read these scores ${icon('help')}</summary><p>Each bar shows marks earned in one online activity. Activities may have different questions, difficulty and timing, and may include hints. This is a record of results, not a prediction or national ranking. Select an activity to see the answers.</p></details>`;
}
function planRows(model, boot, learner) {
  if (!model.assignments.length) return `<div class="overview-plan-empty">${icon('check')}<div><h3>No activities waiting.</h3><p>Choose a short practice when ${esc(learner.display_name)} is ready.</p></div></div>`;
  return `<ol class="overview-plan">${model.assignments.slice(0, 3).map(a => {
    const paper = boot.papers?.find(p => p.id === a.paper_id);
    return `<li><span class="overview-plan-icon" aria-hidden="true">${subjectIcon(a.paper_subject || paper?.subject)}</span><div><h3>${esc(a.paper_title || paper?.title || 'Learning activity')}</h3><p>${a.due_date ? 'Due ' + date(a.due_date) : 'At their own pace'}</p>${a.note ? `<p class="overview-plan-note">${esc(a.note)}</p>` : ''}</div></li>`;
  }).join('')}</ol>`;
}
export async function parentOverview(ctx, boot, learner) {
  const args = {
    p_learner_id: learner.id
  };
  const [progressResult, intelligence, aiSummary, notifications] = await Promise.all([
    ctx.rpc('get_progress', args).catch(() => null),
    ctx.rpc('get_learning_evidence', args).then(analyseLearning).catch(() => null),
    ctx.rpc('get_learner_ai_summary', args).catch(() => null),
    ctx.rpc('list_adult_notifications', {}).catch(() => [])
  ]);
  const unavailable = !progressResult;
  const progress = progressResult || {
    attempts: (boot.recent_attempts || []).filter(a => a.learner_id === learner.id)
  };
  const model = buildParentOverview(boot, learner, progress);
  addSubjectDetail(model, intelligence);
  const progressLink = routeFor('progress', learner),
    planLink = routeFor('assignments', learner);
  const name = esc(learner.display_name);
  const completed = Number(model.total);
  return `<div class="parent-overview">
    <div class="overview-heading"><h1>Your family dashboard</h1><button class="button" data-action="add-learner">Add a child ${icon('plus')}</button></div>
    <nav class="overview-learner-switch" aria-label="Choose a child">${boot.learners.map((l, i) => `<a href="${routeFor('home', l)}" class="overview-learner ${l.id === learner.id ? 'selected' : ''}" ${l.id === learner.id ? 'aria-current="page"' : ''}><span class="overview-avatar ${i % 2 ? 'blue' : 'peach'}" aria-hidden="true">${esc(l.display_name?.slice(0, 1) || '?')}</span><span><strong>${esc(l.display_name)}</strong><small>${l.year_group ? 'Year ' + esc(l.year_group) : ''}</small></span>${l.id === learner.id ? icon('check') : ''}</a>`).join('')}</nav>
    ${unavailable ? notice('Detailed progress could not be loaded. Recent saved results are shown below. Try again to refresh the full overview.', 'warning') + '<button class="text-button small" data-action="retry">Try again</button>' : ''}
    <section class="overview-learning-strip" aria-labelledby="overview-title">
      <h2 id="overview-title">${name}'s learning so far</h2>
      <dl class="overview-key-metrics">
        <div><dt>This week</dt><dd>${unavailable ? '–' : model.thisWeek.length}</dd></div>
        <div><dt>Finished</dt><dd>${esc(completed)}</dd></div>
        <div><dt>To do</dt><dd>${model.assignments.length}</dd></div>
        <div><dt>Latest score</dt><dd>${model.percentage === null ? '–' : model.percentage + '%'}</dd></div>
      </dl>
    </section>
    <div class="overview-main-grid">
      ${supportCard(model, intelligence, learner, progressLink, unavailable)}
      <section class="card overview-subject-card" aria-labelledby="overview-subject-title">
        <div class="overview-section-head"><h2 id="overview-subject-title">${icon('book')} Learning by subject</h2><a href="${progressLink}" aria-label="View full subject report">Full report ${icon('arrow')}</a></div>
        <p class="overview-section-copy">${unavailable ? 'Subject totals are temporarily unavailable. Try again to load them.' : 'Select a subject to see topic results and activity scores.'}</p>
        <div class="overview-subject-list">${subjectRows(model)}</div>
      </section>
      <section class="card overview-history" aria-labelledby="overview-score-title"><div class="overview-section-head"><div><h2 id="overview-score-title">${icon('progress')} Recent activity scores</h2></div><a href="${progressLink}">All results ${icon('arrow')}</a></div><p class="overview-section-copy">${model.recent.length ? 'Latest ' + model.recent.length + ' online ' + (model.recent.length === 1 ? 'activity' : 'activities') + ', oldest first.' : 'A record of their learning, as it happens.'}</p>${scoreHistory(model)}</section>
      <section class="card overview-plan-card" aria-labelledby="overview-plan-title"><div class="overview-section-head"><div><h2 id="overview-plan-title">${icon('clock')} Coming up</h2></div><a href="${planLink}">View plan ${icon('arrow')}</a></div>${planRows(model, boot, learner)}<button class="button secondary small" data-action="assign" data-id="${esc(learner.id)}">${icon('plus')} Assign an activity</button>${model.pendingPapers.length ? `<a class="overview-paper-alert" href="${progressLink}">${icon('print')}<span>${model.pendingPapers.length} paper ${model.pendingPapers.length === 1 ? 'result needs' : 'results need'} your verification</span>${icon('arrow')}</a>` : ''}</section>
      <section class="card" aria-labelledby="overview-ai-title">
        <div class="overview-section-head"><div><h2 id="overview-ai-title">${icon('sparkles')} AI Learning Insights</h2></div><a href="#adult/support?learner=${esc(learner.id)}">Support &amp; AI plan ${icon('arrow')}</a></div>
        ${aiSummary ? `
          <p class="small muted">14-day consistency: <strong>${esc(aiSummary.learning_consistency?.active_days_14d ?? 0)} active days</strong> · ${esc(aiSummary.learning_consistency?.submitted_attempts_14d ?? 0)} completed activities · Private AI chats remain private to ${name}.</p>
          ${(aiSummary.strengths || []).length ? `<p class="small mt"><strong>Strengths:</strong> ${aiSummary.strengths.slice(0, 3).map(s => `${esc(s.skill)} (${Math.round(Number(s.accuracy) * 100)}%)`).join(' · ')}</p>` : ''}
          ${(aiSummary.topics_needing_attention || []).length ? `<p class="small mt"><strong>Needs attention:</strong> ${aiSummary.topics_needing_attention.slice(0, 3).map(t => `${esc(t.skill)} (${Math.round(Number(t.accuracy) * 100)}%)`).join(' · ')}</p>` : ''}
          ${(aiSummary.exam_prep_recommendations || []).slice(0, 2).map(rec => `<p class="small mt">${esc(rec)}</p>`).join('')}
        ` : '<p class="small muted">AI learning insights will appear as practice and assessment evidence grows.</p>'}
        ${(notifications || []).length ? `<div class="stack mt"><strong>Recent updates</strong>${notifications.slice(0, 2).map(n => `<p class="small muted">${esc(n.title)}: ${esc(n.body)}</p>`).join('')}</div>` : ''}
      </section>
    </div>
    <nav class="overview-short-actions" aria-label="Learning shortcuts">
      <button class="button small" type="button" data-action="download-report" data-id="${esc(learner.id)}">Download Progress Report ${icon('print')}</button>
      <a class="button secondary small" href="${routeFor('schools', learner)}">School readiness ${icon('arrow')}</a>
      <button class="button secondary small" data-action="open-learner" data-id="${esc(learner.id)}">Open ${name}'s space ${icon('arrow')}</button>
      <button class="text-button" data-action="encouragement" data-id="${esc(learner.id)}">${icon('heart')} ${model.encouragement ? 'Send another encouragement' : 'Send encouragement'}</button>
      <a class="text-button" href="${progressLink}&tab=patterns">Response patterns ${icon('arrow')}</a>
    </nav>
    <details class="overview-more"><summary>More ways to support ${name}<span>Print, people &amp; preferences ${icon('plus')}</span></summary><div class="overview-shortcuts"><a href="${routeFor('printing', learner)}">${icon('print')}<span><strong>Printable papers</strong><small>Practice away from the screen</small></span>${icon('arrow')}</a><a href="${routeFor('access', learner)}">${icon('users')}<span><strong>People &amp; access</strong><small>Trusted tutors and optional challenges</small></span>${icon('arrow')}</a><button data-action="settings">${icon('settings')}<span><strong>Reading preferences</strong><small>Text size, contrast and movement</small></span>${icon('arrow')}</button></div></details>
  </div>`;
}
