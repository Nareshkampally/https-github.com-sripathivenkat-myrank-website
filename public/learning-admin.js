import { esc, icon, modal, notice, field, errorOutput, formError, busy, toast } from './ui.js';
export async function modelManagement(ctx) {
  const data = await ctx.rpc('get_learning_model_status'),
    active = data.models.find(m => m.active),
    cohort = await ctx.rpc('get_learning_pilot_cohort');
  const content = `<div class="page-head"><div><span class="eyebrow">Learning intelligence · governance</span><h1 class="mt">Learning model</h1><p>Review evidence, train a candidate and inspect independent evaluation before activation.</p></div><button class="button secondary" data-action="export-training">Export reviewed pilot data</button></div>${active ? notice('Active response-quality model: ' + active.id) : notice('No response-quality classifier is active. Per-skill Bayesian learning estimates work independently; behavioural judgements remain withheld until a model passes validation.', 'warning')}<section class="card mt"><h2>A controlled training workflow</h2><ol class="mock-instructions"><li><strong>1. Review observed responses</strong><span>Use an approved pilot protocol and record response-process labels in a learner’s report. Labels concern evidence, never character or intent.</span></li><li><strong>2. Export eligible reviewed data</strong><span>Learners and reviewers are pseudonymised. Sample content stays marked as development data.</span></li><li><strong>3. Train and evaluate offline</strong><span>The supplied training command separates learners into training, threshold-validation and untouched test groups.</span></li><li><strong>4. Inspect and activate</strong><span>A registered real-data digest, held-out evaluation, documented context and an administrator’s review are required.</span></li></ol><p class="small">Minimum release checks are engineering safeguards, not proof that an assessment is educationally valid. Review representativeness, accessibility, false positives and the intended context before activation.</p></section><section class="card mt"><h2>Inspect a candidate</h2><p class="mt small">Upload the candidate JSON produced by the training tool. This reads a local file; it does not send raw pilot data to an AI provider.</p><label class="field mt"><span>Candidate model file</span><input type="file" id="candidate-file" accept=".json,application/json"></label><div id="candidate-summary" class="mt"></div></section>${active ? `<section class="card mt"><h2>Active model</h2><p class="mt">${esc(active.artifact.validation_context)}</p><div class="model-metrics mt">${metric('Held-out learners', active.artifact.evaluation.learners)}${metric('False-positive upper bound', percent(active.artifact.evaluation.false_positive_upper95))}${metric('Recall on held-out review labels', percent(active.artifact.evaluation.recall))}</div><button class="button danger mt" data-action="deactivate-model">Deactivate this model</button></section>` : ''}<section class="card mt"><h2>Activation history</h2>${data.models.map(m => `<div class="activity-row"><div class="activity-info"><h3>${esc(m.id)}</h3><p>${esc(m.artifact.validation_context)} · ${new Date(m.approved_at).toLocaleDateString('en-GB')}</p></div><span class="tag ${m.active && m.effective !== false ? 'green' : m.active ? 'amber' : ''}">${m.active && m.effective !== false ? 'Active' : m.active ? 'Blocked by participation change' : 'Inactive'}</span></div>`).join('') || '<p class="small mt">No model has been activated.</p>'}</section>`;
  const pilotContent = `<section class="card mt"><h2>Authorised pilot cohort</h2><p class="small mt">Detailed review access is limited to learners with an active guardian-authorised protocol. Participation is off by default and can be withdrawn.</p>${cohort.map(p => `<div class="activity-row"><div class="activity-info"><h3>${esc(p.display_name)} · Year ${p.year_group}</h3><p>${esc(p.protocol)}</p><p>${esc(p.purpose)}</p></div><a class="button secondary small" href="#adult/pilot?learner=${esc(p.learner_id)}&tab=patterns">Review evidence</a></div>`).join('') || '<p class="small mt">No learner is enrolled in an active pilot.</p>'}</section>`;
  let candidate = null;
  return {
    content: content + pilotContent,
    actions: {
      'export-training': () => exportTraining(ctx),
      'deactivate-model': () => deactivate(ctx)
    },
    mount(root) {
      root.querySelector('#candidate-file').onchange = async event => {
        const host = root.querySelector('#candidate-summary'),
          file = event.target.files[0];
        candidate = null;
        if (!file) return;
        try {
          if (file.size > 2_000_000) throw new Error('Choose a model artifact smaller than 2 MB, not the training dataset.');
          const item = JSON.parse(await file.text());
          if (item.schema !== 'myrank-response-logit-v1' || !item.evaluation || !item.dataset) throw new Error('This is not a compatible model artifact.');
          candidate = item;
          host.innerHTML = `${notice('Candidate only. No model has been changed.')}<p class="mt">${esc(item.validation_context)}</p><div class="model-metrics mt">${metric('Training data source', item.dataset.source)}${metric('Held-out learners', item.evaluation.learners)}${metric('False-positive upper 95% bound', percent(item.evaluation.false_positive_upper95))}${metric('Held-out recall', percent(item.evaluation.recall))}${metric('Probability error (Brier)', item.evaluation.brier == null ? 'Unavailable' : Number(item.evaluation.brier).toFixed(4))}${metric('Threshold selection', item.evaluation.threshold_source || 'Unspecified')}</div><p class="small mt">Dataset digest: ${esc(item.dataset.sha256)}. Context: ${esc(item.context?.modes?.join(', '))}; year groups ${esc(item.context?.year_groups?.join(', '))}.</p><form id="activate-model" class="form mt"><label class="checkbox"><input type="checkbox" required><span>I reviewed the actual pilot protocol, context coverage, held-out results and false-positive risks. A synthetic or sample-only model must not be activated.</span></label><label class="field"><span>Validation review and limitations</span><textarea name="review" required minlength="40" maxlength="1000" placeholder="Record what was reviewed, who reviewed it and the intended use and limitations."></textarea></label>${errorOutput()}<button class="button" type="submit">Request activation after server checks</button></form>`;
          host.querySelector('#activate-model').onsubmit = async e => {
            e.preventDefault();
            const form = e.target;
            busy(form, true);
            try {
              await ctx.rpc('approve_behaviour_model', {
                p_artifact: candidate,
                p_review_note: new FormData(form).get('review')
              });
              toast('Validated model activated with an audit record.');
              await ctx.refresh();
            } catch (error) {
              formError(form, ctx.error(error));
              busy(form, false);
            }
          };
        } catch (error) {
          host.innerHTML = notice(esc(error.message), 'error');
        }
      };
    }
  };
}
function percent(n) {
  return n != null && Number.isFinite(Number(n)) ? (Number(n) * 100).toFixed(1) + '%' : 'Unavailable';
}
function metric(label, value) {
  return `<div><strong>${esc(value ?? 'Unavailable')}</strong><span>${label}</span></div>`;
}
function deactivate(ctx) {
  modal('Deactivate response-quality judgements', `<p>Learning estimates and original marks remain available. Response-quality classifications will be withheld after deactivation.</p><form class="form mt"><label class="field"><span>Reason</span><textarea name="reason" required minlength="20" maxlength="1000"></textarea></label>${errorOutput()}<button class="button danger" type="submit">Deactivate model</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      busy(e.target, true);
      try {
        await ctx.rpc('deactivate_behaviour_model', {
          p_reason: new FormData(e.target).get('reason')
        });
        close();
        await ctx.refresh();
      } catch (error) {
        formError(e.target, ctx.error(error));
        busy(e.target, false);
      }
    };
  });
}
function exportTraining(ctx) {
  modal('Export a reviewed pilot cohort', `<p class="small mb">Only responses explicitly reviewed under this protocol are exported. Do not include names, contact details or medical information in review notes. Sample question data remains development-only.</p><form class="form">${field('Pilot protocol reference', 'protocol', 'text', 'required minlength="10" maxlength="160"')}<label class="field"><span>Validation context</span><textarea name="context" required minlength="30" maxlength="1000" placeholder="Question types, age/year groups, conditions, reviewer method and known limitations."></textarea></label><fieldset class="checklist"><legend>Assessment conditions represented in the reviewed cohort</legend>${['practice', 'independent', 'timed'].map(m => `<label class="checkbox"><input type="checkbox" name="mode" value="${m}"><span>${m}</span></label>`).join('')}</fieldset><fieldset class="checklist"><legend>Year groups represented</legend>${[3, 4, 5, 6, 7].map(n => `<label class="checkbox"><input type="checkbox" name="year" value="${n}"><span>Year ${n}</span></label>`).join('')}</fieldset><fieldset class="checklist"><legend>Exact extra-time conditions represented</legend>${[0, 25, 50, 100].map(n => `<label class="checkbox"><input type="checkbox" name="extra" value="${n}" ${n === 0 ? 'checked' : ''}><span>${n === 0 ? 'Standard timing' : n + '% extra time'}</span></label>`).join('')}</fieldset><label class="checkbox"><input type="checkbox" required><span>I am authorised to export this cohort for the documented educational validation purpose.</span></label>${errorOutput()}<button class="button" type="submit">Export pseudonymised reviewed rows</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const form = e.target,
        f = new FormData(form);
      busy(form, true);
      try {
        if (!f.getAll('mode').length || !f.getAll('year').length || !f.getAll('extra').length) throw new Error('Specify the conditions and year groups represented.');
        const result = await ctx.rpc('export_response_training_set', {
          p_protocol: f.get('protocol'),
          p_context: {
            modes: f.getAll('mode'),
            year_groups: f.getAll('year').map(Number),
            extra_time_supported: f.getAll('extra').some(x => Number(x) > 0),
            extra_time_percents: f.getAll('extra').map(Number)
          },
          p_validation_context: f.get('context')
        });
        const blob = new Blob([result.dataset_json], {
            type: 'application/json'
          }),
          url = URL.createObjectURL(blob),
          a = document.createElement('a');
        a.href = url;
        a.download = 'myrank-reviewed-pilot.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        close();
        toast(`${result.rows} reviewed rows exported (${result.source}). Keep this file private.`);
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export async function questionFeatures(ctx, q) {
  const existing = await ctx.rpc('get_question_features', {
    p_version_id: q.id
  });
  if (existing) {
    modal('Reviewed question metadata', `<p><strong>Topic:</strong> ${esc(existing.topic)}</p><p class="mt"><strong>Prerequisites:</strong> ${esc(existing.prerequisites.join(', ') || 'None recorded')}</p><div class="mt">${Object.entries(existing.misconceptions).map(([key, value]) => `<p><strong>${esc(key)}:</strong> ${esc(value)}</p>`).join('')}</div><p class="small mt">Metadata is immutable for this exact question version. Create a revised version to change its educational meaning.</p>`);
    return;
  }
  modal('Review learning metadata', `<p class="small mb">Exact question version ${esc(q.id)}. Use specific topic names and tag only misconception choices supported by educational review. A single wrong answer does not prove a misconception.</p><form class="form">${field('Topic', 'topic', 'text', `required minlength="2" maxlength="100" value="${esc(q.skill)}"`)}${field('Prerequisite skills (comma-separated)', 'prerequisites', 'text', 'maxlength="1000" placeholder="Equivalent fractions, Multiplication"')}${q.options.filter(o => o.id !== q.correct_answer).map(o => field(`Possible misconception for ${o.id}: ${o.text}`, 'misconception-' + o.id, 'text', 'maxlength="160" placeholder="Optional: name a specific reasoning error"')).join('')}<label class="checkbox"><input type="checkbox" required><span>I reviewed the topic, prerequisites and option mappings for this exact version.</span></label>${errorOutput()}<button class="button" type="submit">Save reviewed metadata</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const form = e.target,
        f = new FormData(form),
        misconceptions = {};
      for (const o of q.options) {
        const text = f.get('misconception-' + o.id);
        if (text) misconceptions[o.id] = text;
      }
      busy(form, true);
      try {
        await ctx.rpc('save_question_features', {
          p_version_id: q.id,
          p_topic: f.get('topic'),
          p_prerequisites: f.get('prerequisites').split(',').map(x => x.trim()).filter(Boolean),
          p_misconceptions: misconceptions
        });
        close();
        toast('Reviewed question metadata saved.');
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export function recordContext(ctx, attemptId) {
  modal('Add context to this activity', `<p class="small mb">Describe the activity conditions, rather than a judgement about the child. Original answers and marks stay recorded. Support, interruption and technical-problem notes keep this activity outside the independent learning estimate until a later context review changes that assessment.</p><form class="form"><label class="field"><span>Context</span><select name="category"><option value="interruption">Significant interruption</option><option value="external_help">Help outside the platform</option><option value="technical_problem">Technical problem</option><option value="review_requested">Request a closer review</option><option value="no_change">Reviewed; no exclusion needed</option></select></label><label class="field"><span>Note</span><textarea name="note" required minlength="10" maxlength="500" placeholder="Describe the conditions. Avoid medical or unnecessary personal details."></textarea></label>${errorOutput()}<button class="button" type="submit">Save context with audit history</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const form = e.target,
        f = new FormData(form);
      busy(form, true);
      try {
        await ctx.rpc('record_attempt_context', {
          p_attempt_id: attemptId,
          p_category: f.get('category'),
          p_note: f.get('note')
        });
        close();
        await ctx.refresh();
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export function reviewProcess(ctx, attemptId, questionId) {
  modal('Review response-process evidence', `<p class="small mb">Use a documented, authorised pilot protocol. Timing or a wrong answer alone is not a reliable label. Record independent observation/context supporting your decision; use “uncertain” when the evidence is insufficient.</p><form class="form">${field('Pilot protocol reference', 'protocol', 'text', 'required minlength="10" maxlength="160"')}<label class="field"><span>Process-evidence review</span><select name="label"><option value="uncertain">Uncertain — exclude from supervised training</option><option value="review_needed">Evidence supports a response-quality concern</option><option value="no_evidence_of_issue">Observed response process provides no evidence of a concern</option></select></label><label class="field"><span>Observed evidence and review rationale</span><textarea name="rationale" required minlength="20" maxlength="1000" placeholder="Describe the observation and method. Do not infer character or intent; avoid identifying or medical details."></textarea></label>${errorOutput()}<button class="button" type="submit">Save reviewed process label</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const form = e.target,
        f = new FormData(form);
      busy(form, true);
      try {
        await ctx.rpc('review_response_process', {
          p_attempt_id: attemptId,
          p_question_version_id: questionId,
          p_label: f.get('label'),
          p_rationale: f.get('rationale'),
          p_protocol: f.get('protocol')
        });
        close();
        toast('Process review saved. No model was trained or activated.');
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export async function configureAssessment(ctx, id) {
  const data = await ctx.rpc('get_assessment_configuration', {
    p_paper_id: id
  });
  if (!data) throw new Error('Paper unavailable.');
  const c = data.configuration,
    sections = c.sections.length ? c.sections : [{
      title: 'Section 1',
      first_position: 1,
      last_position: data.question_count,
      duration_seconds: Math.max(60, data.paper.duration_minutes * 60)
    }];
  modal('Configure assessment experience', `<p class="small mb">${esc(data.paper.title)} · ${data.question_count} questions. Sections must cover every question once, in order. Existing attempts keep their original settings. Publish only formats you have academically reviewed and have rights to use.</p><form class="form"><label class="field"><span>Experience</span><select name="kind">${[['practice', 'Regular practice'], ['mock', 'Sectioned mock assessment'], ['synonyms', 'Synonym drill'], ['antonyms', 'Antonym drill'], ['cloze', 'Cloze drill']].map(([v, t]) => `<option value="${v}" ${c.kind === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${field('Format label', 'format', 'text', `maxlength="100" value="${esc(c.format_label)}" placeholder="Describe the reviewed format; sample formats are not official simulations"`)}<label class="field"><span>Instructions</span><textarea name="instructions" maxlength="3000">${esc(c.instructions)}</textarea></label><fieldset><legend>Mock sections</legend><p class="small">Only used for sectioned mocks. Timing continues when the tab is closed. Completed sections cannot be reopened.</p><div id="section-config" class="stack mt"></div><button type="button" class="button secondary small mt" id="add-section">Add section</button></fieldset><label class="checkbox"><input type="checkbox" required><span>I reviewed the question order, instructions and timing for this configuration.</span></label>${errorOutput()}<button class="button" type="submit">Save reviewed configuration</button></form>`, (dialog, close) => {
    const host = dialog.querySelector('#section-config');
    const add = (s = {
      title: '',
      first_position: 1,
      last_position: data.question_count,
      duration_seconds: 480
    }) => {
      const row = document.createElement('div');
      row.className = 'card section-config-row';
      row.innerHTML = `${field('Section title', 'title', 'text', `required maxlength="100" value="${esc(s.title)}"`)}<div class="grid3">${field('First question', 'first', 'number', `required min="1" max="${data.question_count}" value="${s.first_position}"`)}${field('Last question', 'last', 'number', `required min="1" max="${data.question_count}" value="${s.last_position}"`)}${field('Minutes', 'minutes', 'number', `required min="0.5" max="180" step="0.5" value="${s.duration_seconds / 60}"`)}</div><button class="text-button small" type="button" data-remove>Remove section</button>`;
      row.querySelector('[data-remove]').onclick = () => row.remove();
      host.append(row);
    };
    sections.forEach(add);
    dialog.querySelector('#add-section').onclick = () => {
      if (host.children.length < 12) add();
    };
    const form = dialog.querySelector('form'),
      kind = form.elements.kind;
    const toggle = () => {
      host.querySelectorAll('input').forEach(i => i.disabled = kind.value !== 'mock');
      host.closest('fieldset').hidden = kind.value !== 'mock';
    };
    kind.onchange = toggle;
    toggle();
    form.onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(form);
      busy(form, true);
      try {
        const rows = kind.value === 'mock' ? [...host.children].map(row => ({
          title: row.querySelector('[name=title]').value,
          first_position: Number(row.querySelector('[name=first]').value),
          last_position: Number(row.querySelector('[name=last]').value),
          duration_seconds: Number(row.querySelector('[name=minutes]').value) * 60
        })) : [];
        await ctx.rpc('configure_assessment', {
          p_paper_id: id,
          p_kind: kind.value,
          p_format_label: f.get('format'),
          p_sections: rows,
          p_instructions: f.get('instructions')
        });
        close();
        toast('Assessment configuration saved. Existing attempts are unchanged.');
        await ctx.refresh();
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
export async function pilotParticipation(ctx, learnerId) {
  const entries = await ctx.rpc('get_learning_pilot_participation', {
    p_learner_id: learnerId
  });
  modal('Optional learning-model pilot', `<p>Learning reports and normal practice work without joining a pilot. Join only after the operator has explained the exact supervised study, data use, privacy information and withdrawal arrangements.</p><p class="small mt">Enabling participation covers the most recent 100 submitted activities and future activities within that rolling window. It allows authorised administrators to review this learner's responses and export eligible pseudonymised observations for that protocol. No camera, microphone or external browsing history is collected. Withdrawing blocks new exports and activation from the affected cohort; previously downloaded files require operator follow-up.</p>${entries.map((p, i) => `<div class="card mt"><h3>${esc(p.protocol)}</h3><p class="small mt">${esc(p.purpose)}</p><div class="row between mt"><span class="tag ${p.enabled ? 'green' : ''}">${p.enabled && p.effective !== false ? 'Enabled' : p.enabled ? 'Authorisation needs review' : 'Withdrawn'}</span>${p.enabled ? `<button class="button secondary small" data-withdraw="${i}">Withdraw participation</button>` : ''}</div></div>`).join('')}<form class="form mt"><h3>Authorise a documented protocol</h3>${field('Exact protocol reference supplied by the operator', 'protocol', 'text', 'required minlength="10" maxlength="160"')}<label class="field"><span>Documented purpose and conditions</span><textarea name="purpose" required minlength="30" maxlength="1000" placeholder="Use the description provided for this specific pilot. Avoid personal or medical details."></textarea></label><label class="checkbox"><input type="checkbox" required><span>I am entitled to authorise this learner's participation and have read the information for this exact protocol.</span></label>${errorOutput()}<button class="button" type="submit">Enable this protocol</button></form>`, (dialog, close) => {
    const form = dialog.querySelector('form');
    dialog.querySelectorAll('[data-withdraw]').forEach(button => button.onclick = async () => {
      const p = entries[Number(button.dataset.withdraw)];
      button.disabled = true;
      try {
        await ctx.rpc('set_learning_pilot_participation', {
          p_learner_id: learnerId,
          p_protocol: p.protocol,
          p_purpose: p.purpose,
          p_enabled: false
        });
        close();
        toast('Pilot participation withdrawn. New exports are blocked; contact the operator about prior copies.');
      } catch (error) {
        formError(form, ctx.error(error));
        button.disabled = false;
      }
    });
    form.onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(form);
      busy(form, true);
      try {
        await ctx.rpc('set_learning_pilot_participation', {
          p_learner_id: learnerId,
          p_protocol: f.get('protocol'),
          p_purpose: f.get('purpose'),
          p_enabled: true
        });
        close();
        toast('The specified pilot protocol is enabled with an audit record.');
      } catch (error) {
        formError(form, ctx.error(error));
        busy(form, false);
      }
    };
  });
}
