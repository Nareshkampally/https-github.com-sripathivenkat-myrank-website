import { esc, icon, empty, toast, subjectInfo } from './ui.js';

const SUBJECTS = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];

const MODES = [
  ['explain', 'Explain concept'],
  ['hint', 'Hint'],
  ['check', 'Check answer'],
  ['step_by_step', 'Break into steps'],
  ['explain_mistake', 'Explain mistake'],
  ['similar_question', 'Similar question'],
  ['practice', 'Practise'],
  ['revision', 'Revise'],
  ['exam_prep', 'Exam prep']
];

const QUICK_PROMPTS = [
  ['explain', 'Explain this concept simply'],
  ['hint', 'Give me a hint first'],
  ['check', 'Check my answer and explain'],
  ['step_by_step', 'Break this problem into smaller steps'],
  ['explain_mistake', 'Help me understand where my method went wrong'],
  ['similar_question', 'Give me a similar 11+ question'],
  ['revision', 'Help me revise weak topics'],
  ['exam_prep', 'Help me prepare for my next examination']
];

export async function aiTutorView(ctx, query) {
  const objectiveId = query.get('objective') || null;
  const lessonId = query.get('lesson') || null;
  const questionId = query.get('question') || null;
  const mode = query.get('mode') || 'explain';
  const requestedSubject = query.get('subject') || '';
  const learner = ctx.state.boot?.learners?.[0] || {};

  const [context, recs, savedExplanations, adaptive, recentMistakes, intelligentSet] = await Promise.all([
    ctx.rpc('get_ai_tutor_context', {
      p_objective_id: objectiveId,
      p_lesson_id: lessonId,
      p_question_version_id: questionId
    }).catch(() => ({})),
    ctx.rpc('generate_adaptive_recommendations', {}).catch(() => []),
    ctx.rpc('list_saved_explanations', {}).catch(() => []),
    ctx.rpc('get_adaptive_practice_question', {
      p_subject: SUBJECTS.includes(requestedSubject) ? requestedSubject : 'Mathematics'
    }).catch(() => null),
    ctx.rpc('list_learner_recent_mistakes', { p_limit: 4 }).catch(() => []),
    ctx.rpc('select_intelligent_practice_set', {
      p_subject: SUBJECTS.includes(requestedSubject) ? requestedSubject : 'Mathematics',
      p_limit: 1
    }).catch(() => [])
  ]);

  const subject = SUBJECTS.includes(requestedSubject)
    ? requestedSubject
    : (context.objective?.subject || context.lesson?.subject || context.question?.subject || 'Mathematics');
  const pos = context.curriculum_position || { phase_number: 1, week_number: 1 };
  const contextLabel = context.objective?.title || context.lesson?.title || context.question?.stem?.slice(0, 80) || `${subject} 11+ Study`;
  const weakList = context.weak_topics || [];
  const nextPracticeItem = Array.isArray(intelligentSet) && intelligentSet[0] ? intelligentSet[0] : null;
  const aiConfigured = !ctx.settings.previewMode && Boolean(window.MYRANK_CONFIG?.aiConfigured);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">AI Tutor 3.0 · Phase ${esc(pos.phase_number)} · Week ${esc(pos.week_number)}</span>
        <h1 class="mt">MyRank AI Tutor</h1>
        <p class="small">Context: <strong>${esc(contextLabel)}</strong> · Year ${esc(context.learner_year || learner.year_group || 5)}${aiConfigured ? '' : ' · Local guided study mode'}</p>
      </div>
      <div class="row wrap">
        <a class="button secondary" href="#child/learning">Continue learning</a>
        <a class="button secondary" href="#child/planner">Weekly plan</a>
        <a class="button secondary" href="#child/exams">Examinations</a>
      </div>
    </div>

    <nav class="pill-tabs mt" aria-label="Choose subject for AI Tutor">
      ${SUBJECTS.map(s => `<a href="#child/tutor?subject=${encodeURIComponent(s)}${objectiveId ? `&objective=${encodeURIComponent(objectiveId)}` : ''}" class="${s === subject ? 'active' : ''}">${esc(s)}</a>`).join('')}
    </nav>

    <div class="grid2 mt">
      <section class="card">
        <div class="row wrap" role="tablist" aria-label="Tutor learning modes">
          ${MODES.map(([m, label]) => `<button type="button" class="tag ${m === mode ? 'blue' : ''}" data-action="tutor-mode" data-mode="${m}">${esc(label)}</button>`).join('')}
        </div>
        <div class="row wrap mt">
          ${QUICK_PROMPTS.map(([m, label]) => `<button type="button" class="button secondary small" data-action="tutor-quick" data-mode="${m}" data-prompt="${esc(label)}">${esc(label)}</button>`).join('')}
        </div>

        <div id="tutor-log" class="stack mt" role="log" aria-live="polite">
          <p class="small muted">Ask a question or pick a mode above. I am an automated study assistant (not a human teacher) and adapt to your Year ${esc(context.learner_year || learner.year_group || 5)} ${esc(subject)} evidence.</p>
          ${weakList.length ? `<p class="small"><strong>Topics to revisit:</strong> ${weakList.slice(0, 3).map(w => esc(w.skill)).join(' · ')}</p>` : ''}
        </div>

        <form id="tutor-form" class="form mt">
          <textarea name="message" rows="3" required maxlength="1500" aria-label="Ask AI Tutor a question" placeholder="Ask about a concept, share your working, or ask for a similar ${esc(subject)} question…"></textarea>
          <p id="tutor-status" class="small muted" role="status"></p>
          <button class="button" type="submit">Ask AI Tutor ${icon('arrow')}</button>
        </form>
      </section>

      <aside class="stack">
        <section class="card">
          <h2>Mistake Intelligence</h2>
          <p class="small muted">Pick a recent submitted mistake to see what the evidence supports, a worked example, and one similar question.</p>
          <div id="mistake-list" class="stack mt">
            ${(recentMistakes || []).map(m => `
              <article class="card">
                <span class="tag ${subjectInfo(m.subject).color}">${esc(m.subject)} · ${esc(m.skill)}</span>
                <p class="small mt">${esc(String(m.stem || '').slice(0, 120))}${String(m.stem || '').length > 120 ? '…' : ''}</p>
                <button class="button secondary small mt" type="button" data-action="diagnose-mistake" data-attempt-id="${esc(m.attempt_id)}" data-question-version-id="${esc(m.question_version_id)}">Explain my mistake</button>
              </article>
            `).join('') || '<p class="small muted">No recent mistakes from submitted attempts yet. Keep practising!</p>'}
          </div>
          <div id="mistake-diagnosis" class="stack mt" aria-live="polite"></div>
        </section>

        <section class="card">
          <h2>Adaptive Next Question</h2>
          ${(nextPracticeItem || adaptive?.question) ? `
            <span class="tag ${subjectInfo((nextPracticeItem || adaptive.question).subject).color}">${esc((nextPracticeItem || adaptive.question).subject)} · ${esc(nextPracticeItem?.difficulty || adaptive?.target_difficulty || 'foundation')}${nextPracticeItem && !nextPracticeItem.seen_before ? ' · Unseen' : ''}</span>
            <p class="small muted mt">${esc(adaptive?.adaptation_reason || 'Selected from published questions matching your current level.')}</p>
            <p class="mt"><strong>${esc((nextPracticeItem || adaptive.question).stem)}</strong></p>
            <a class="button secondary small mt" href="#child/practice?subject=${encodeURIComponent(subject)}">Open in Practice ${icon('arrow')}</a>
          ` : `<p class="small muted">${esc(adaptive?.adaptation_reason || 'Complete practice questions to unlock adaptive difficulty selection.')}</p>`}
        </section>

        <section class="card">
          <h2>Adaptive Recommendations</h2>
          <p class="small muted">Explainable suggestions from your saved learning evidence and exam results.</p>
          <div class="stack mt">
            ${(recs || []).slice(0, 3).map(r => `
              <article class="card">
                <span class="tag ${subjectInfo(r.subject).color}">${esc(r.subject)} · ${esc(r.recommendation_type)}</span>
                <p class="small mt">${esc(r.reason)}</p>
                ${r.status === 'pending' ? `
                  <div class="row wrap mt">
                    <button class="button secondary small" type="button" data-action="rec-accept" data-id="${esc(r.id)}">Accept</button>
                    <button class="text-button small" type="button" data-action="rec-dismiss" data-id="${esc(r.id)}">Dismiss</button>
                  </div>
                ` : `<span class="tag mt">${esc(r.status)}</span>`}
              </article>
            `).join('') || '<p class="small muted">Complete a lesson or practice activity to generate tailored recommendations.</p>'}
          </div>
        </section>

        <section class="card">
          <h2>Saved Explanations</h2>
          <div id="saved-explanations-list" class="stack mt">
            ${(savedExplanations || []).slice(0, 4).map(e => `
              <article class="card">
                <span class="tag">${esc(e.subject)} · ${esc(e.mode)}</span>
                <p class="small mt"><strong>${esc(e.title)}</strong></p>
                <p class="small muted">${esc(e.explanation_text.slice(0, 140))}${e.explanation_text.length > 140 ? '…' : ''}</p>
              </article>
            `).join('') || '<p class="small muted">Save helpful tutor explanations to build your revision notebook.</p>'}
          </div>
        </section>

        <section class="card">
          <h2>AI Study Planner</h2>
          <p class="small muted">Proposes a balanced weekly schedule without changing your official curriculum or homework.</p>
          <button class="button secondary mt" type="button" data-action="planner-propose">Propose Week ${esc(pos.week_number || 1)} Study Plan</button>
          <div id="ai-plan-preview" class="stack mt"></div>
        </section>
      </aside>
    </div>
  `;

  let activeMode = mode;
  let sessionId = null;
  let hintLevel = 1;

  const actions = {
    'tutor-mode': btn => {
      activeMode = btn.dataset.mode;
      btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('blue', b.dataset.mode === activeMode));
    },
    'tutor-quick': btn => {
      activeMode = btn.dataset.mode;
      const ta = document.querySelector('#tutor-form textarea');
      if (ta) {
        ta.value = btn.dataset.prompt;
        document.querySelector('#tutor-form').requestSubmit();
      }
    },
    'rec-accept': async btn => {
      await ctx.rpc('respond_adaptive_recommendation', { p_recommendation_id: btn.dataset.id, p_status: 'accepted' });
      toast('Recommendation accepted.');
      await ctx.render();
    },
    'rec-dismiss': async btn => {
      await ctx.rpc('respond_adaptive_recommendation', { p_recommendation_id: btn.dataset.id, p_status: 'dismissed' });
      toast('Recommendation dismissed.');
      await ctx.render();
    },
    'diagnose-mistake': async btn => {
      const host = document.getElementById('mistake-diagnosis');
      if (!host) return;
      host.innerHTML = '<p class="small muted">Analysing your submitted mistake…</p>';
      try {
        const d = await ctx.rpc('diagnose_learner_mistake', {
          p_attempt_id: btn.dataset.attemptId,
          p_question_version_id: btn.dataset.questionVersionId
        });
        if (!d.is_mistake) {
          host.innerHTML = `<article class="card"><p class="small">${esc(d.message || 'This answer was correct.')}</p></article>`;
          return;
        }
        const badge = d.confidence === 'supported_by_pattern' ? 'Pattern detected' : 'Needs your working';
        host.innerHTML = `
          <article class="card reader-example">
            <span class="tag blue">${esc(badge)} · ${esc(d.skill)}</span>
            <p class="small mt"><strong>What we know:</strong> ${esc(d.likely_misconception)}</p>
            <p class="small mt">${esc(d.simple_explanation)}</p>
            <p class="small mt"><strong>Worked example:</strong> ${esc(d.worked_example)}</p>
            ${d.recommended_question ? `<p class="small mt"><strong>Try a similar question:</strong> ${esc(d.recommended_question.stem)}</p><a class="button secondary small mt" href="#child/practice?subject=${encodeURIComponent(d.subject)}">Practise similar ${icon('arrow')}</a>` : ''}
          </article>
        `;
        toast('Mistake analysed and saved to your recommendations.');
      } catch (err) {
        host.innerHTML = `<p class="small muted">${esc(ctx.error(err))}</p>`;
      }
    },
    'planner-propose': async () => {
      const res = await ctx.rpc('generate_ai_revision_plan', { p_week_number: pos.week_number || 1, p_daily_minutes: 45 });
      const host = document.getElementById('ai-plan-preview');
      if (!host) return;
      const hwItems = res.upcoming_homework || [];
      host.innerHTML = `
        <p class="small"><strong>Proposed revision plan (${res.items.length} items):</strong></p>
        ${hwItems.length ? `<p class="small muted">Includes ${hwItems.length} assigned homework item(s) with real due dates.</p>` : ''}
        ${res.items.map(i => `<div class="small">Day ${i.recommended_day}: ${esc(i.subject)} · ${esc(i.title)} (${i.estimated_minutes}m · ${esc(i.kind)})</div>`).join('')}
        <div class="row wrap mt">
          <button class="button" type="button" data-action="planner-approve" data-id="${esc(res.plan.id)}">Approve & apply</button>
          <button class="text-button" type="button" data-action="planner-dismiss" data-id="${esc(res.plan.id)}">Dismiss</button>
        </div>
      `;
    },
    'planner-approve': async btn => {
      await ctx.rpc('approve_ai_study_plan', { p_plan_id: btn.dataset.id, p_approve: true });
      toast('Study plan approved and applied to your weekly planner.');
      await ctx.render();
    },
    'planner-dismiss': async btn => {
      await ctx.rpc('approve_ai_study_plan', { p_plan_id: btn.dataset.id, p_approve: false });
      toast('Proposed plan dismissed.');
      await ctx.render();
    }
  };

  const buildPreviewReply = (msg) => {
    const lessonInfo = context.lesson ? `Grounded in "${context.lesson.title}": ` : '';
    if (activeMode === 'hint') return `${lessonInfo}Hint ${hintLevel}/3: Identify what the ${subject} question asks for, then test one small step before choosing.`;
    if (activeMode === 'step_by_step') return `${lessonInfo}Step 1: Underline key numbers or clues. Step 2: Apply the ${subject} method. Step 3: Check units and reasonableness.`;
    if (activeMode === 'explain_mistake') return `${lessonInfo}Check where your working diverged from the rule—often a sign, unit conversion, or word clue was misread.`;
    if (activeMode === 'similar_question') return `${lessonInfo}Draft ${subject} practice: Try solving a parallel problem with smaller numbers first, then compare your method.`;
    if (activeMode === 'exam_prep') return `${lessonInfo}Focus on ${weakList[0]?.skill || subject} with timed 10-minute blocks and careful checking.`;
    return `${lessonInfo}Here is a guided explanation for ${contextLabel}: identify the rule, work a small example, and verify your final answer.`;
  };

  const mount = root => {
    const form = root.querySelector('#tutor-form');
    const log = root.querySelector('#tutor-log');
    const status = root.querySelector('#tutor-status');
    if (!form) return;

    form.onsubmit = async e => {
      e.preventDefault();
      const msg = String(new FormData(form).get('message') || '').trim();
      if (!msg) return;
      status.textContent = 'Thinking…';
      try {
        let replyText = '';
        let msgId = null;

        if (!ctx.settings.previewMode && window.MYRANK_CONFIG?.aiConfigured) {
          const child = ctx.auth.child();
          const token = await ctx.auth.token();
          const res = await fetch(`${ctx.settings.url}/functions/v1/ai-tutor`, {
            method: 'POST',
            headers: {
              apikey: ctx.settings.key,
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              mode: activeMode,
              message: msg,
              hint_level: hintLevel,
              session_id: sessionId,
              objective_id: objectiveId,
              lesson_id: lessonId,
              question_version_id: questionId,
              p_child_token: child?.token || null
            })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'AI Tutor is unavailable right now.');
          sessionId = data.session_id;
          replyText = data.reply;
          msgId = data.message?.id;
        } else {
          const budget = await ctx.rpc('consume_ai_tutor_budget', { p_mode: activeMode, p_provider: 'preview' });
          if (!budget.ok) throw new Error(budget.reason || 'AI limit reached.');
          replyText = buildPreviewReply(msg);
          const saved = await ctx.rpc('record_ai_tutor_turn', {
            p_session_id: sessionId,
            p_subject: subject,
            p_mode: activeMode,
            p_user_message: msg,
            p_tutor_reply: replyText,
            p_hint_level: hintLevel,
            p_objective_id: objectiveId,
            p_lesson_id: lessonId,
            p_question_version_id: questionId
          });
          sessionId = saved.session_id;
          msgId = saved.message?.id;
        }

        hintLevel = Math.min(3, hintLevel + 1);
        log.insertAdjacentHTML('beforeend', `
          <div class="card"><strong>You (${esc(activeMode)}):</strong><p class="mt">${esc(msg)}</p></div>
          <div class="card reader-example">
            <strong>MyRank Tutor:</strong>
            <p class="mt">${esc(replyText)}</p>
            <div class="row wrap mt">
              <button class="text-button small" type="button" data-save-exp="1">Save explanation</button>
              ${msgId ? `<button class="text-button small" type="button" data-fb="helpful" data-id="${esc(msgId)}">Helpful</button><button class="text-button small" type="button" data-fb="not_helpful" data-id="${esc(msgId)}">Needs work</button>` : ''}
            </div>
          </div>
        `);
        const lastCard = log.lastElementChild;
        const saveBtn = lastCard?.querySelector('[data-save-exp]');
        if (saveBtn) {
          saveBtn.onclick = async () => {
            await ctx.rpc('save_ai_explanation', {
              p_subject: subject,
              p_mode: activeMode,
              p_title: `${subject}: ${contextLabel}`.slice(0, 180),
              p_explanation_text: replyText,
              p_objective_id: objectiveId,
              p_lesson_id: lessonId
            });
            toast('Explanation saved to your notebook.');
            saveBtn.disabled = true;
          };
        }
        log.querySelectorAll('[data-fb]').forEach(b => {
          b.onclick = async () => {
            await ctx.rpc('submit_ai_feedback', { p_message_id: b.dataset.id, p_rating: b.dataset.fb });
            toast('Feedback recorded.');
            b.disabled = true;
          };
        });
        form.reset();
        status.textContent = '';
      } catch (err) {
        status.textContent = ctx.error(err);
      }
    };
  };

  return { title: 'MyRank AI Tutor', content, actions, mount };
}
