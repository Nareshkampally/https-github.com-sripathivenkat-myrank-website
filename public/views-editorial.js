import { questionPaperFilesView } from './question-paper-files.js';
import { createPaper } from './paper-builder.js';
import { questionFeatures, configureAssessment } from './learning-admin.js';
import { esc, icon, date, notice, empty, field, errorOutput, formError, busy, modal, toast } from './ui.js';
import { adultShell } from './views-adult.js';
import { settings, auth } from './api.js';
import { advancedQuestionModal, bulkImportModal } from './editorial-advanced.js';
const subjects = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];
const statuses = {
  draft: 'Draft',
  review: 'In review',
  approved: 'Approved',
  published: 'Published',
  withdrawn: 'Withdrawn',
  rejected: 'Needs revision'
};
const statusTag = status => `<span class="tag ${['published', 'approved'].includes(status) ? 'green' : status === 'withdrawn' ? 'red' : 'amber'}">${esc(statuses[status] || status)}</span>`;
function questionPreview(q) {
  return `<section class="publication-preview"><div class="row between"><span class="tag">${esc(q.subject)} · ${esc(q.skill)}</span>${statusTag(q.status)}</div><h2 class="stem">${esc(q.stem)}</h2><div class="publication-options">${(q.options || []).map(o => `<div><strong>${esc(o.id)}.</strong> ${esc(o.text)} ${o.id === q.correct_answer ? '<span class="tag green">Key</span>' : ''}</div>`).join('')}</div><h3 class="mt">Explanation</h3><p class="small mt">${esc(q.explanation)}</p><hr class="divider"><p class="small"><strong>Provenance / rights:</strong> ${esc(q.provenance)}</p><p class="small mt">Version ${esc(q.version)} · exact reference ${esc(q.id)}</p>${q.is_sample ? notice('Illustrative sample content. It needs the operator’s academic and rights review before use with real learners.', 'warning') : ''}</section>`;
}
function draftFields(q = {}) {
  return `${!q.id ? `<div class="grid2"><label class="field"><span>Subject</span><select name="subject">${subjects.map(s => `<option ${q.subject === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label class="field"><span>Difficulty</span><select name="difficulty">${['foundation', 'developing', 'stretch'].map(s => `<option value="${s}" ${q.difficulty === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></label></div>${field('Skill', 'skill', 'text', `required maxlength="100" value="${esc(q.skill || '')}" placeholder="For example: equivalent fractions"`)}` : ''}<label class="field"><span>Question</span><textarea name="stem" required minlength="10" maxlength="4000" placeholder="Write a clear, age-appropriate question.">${esc(q.stem || '')}</textarea></label><div class="grid2">${['A', 'B', 'C', 'D'].map(id => field(`Option ${id}`, `option${id}`, 'text', `required maxlength="1000" value="${esc((q.options || []).find(o => o.id === id)?.text || '')}"`)).join('')}</div><label class="field"><span>Correct answer</span><select name="answer">${['A', 'B', 'C', 'D'].map(id => `<option value="${id}" ${q.correct_answer === id ? 'selected' : ''}>${id}</option>`).join('')}</select></label><label class="field"><span>Worked explanation</span><textarea name="explanation" required minlength="10" maxlength="4000" placeholder="Explain why the answer is correct, in language a learner can follow.">${esc(q.explanation || '')}</textarea></label><label class="field"><span>Content provenance and rights</span><textarea name="provenance" required minlength="10" maxlength="2000" placeholder="Record the source, author and permission or original-content basis. Do not paste licensed papers without rights.">${esc(q.provenance || '')}</textarea></label>`;
}
function questionForm(ctx, q) {
  modal(q ? 'Create a revised version' : 'Create a question draft', `<p class="small mb">One text-based multiple-choice question. Saving creates a new draft; it does not publish. ${q ? 'The current version and historical attempts are preserved.' : ''}</p><form class="form">${draftFields(q)}${errorOutput()}<button class="button" type="submit">Save ${q ? 'new version' : 'draft'} ${icon('check')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        v = new FormData(f),
        options = ['A', 'B', 'C', 'D'].map(id => ({
          id,
          text: v.get(`option${id}`).trim()
        }));
      busy(f, true);
      try {
        if (new Set(options.map(o => o.text.toLowerCase())).size !== 4) throw new Error('The four answer options must be distinct.');
        const common = {
          p_stem: v.get('stem'),
          p_options: options,
          p_correct_answer: v.get('answer'),
          p_explanation: v.get('explanation'),
          p_provenance: v.get('provenance')
        };
        const result = q ? await ctx.rpc('revise_question', {
          p_version_id: q.id,
          ...common
        }) : await ctx.rpc('save_question_draft', {
          ...common,
          p_subject: v.get('subject'),
          p_skill: v.get('skill'),
          p_difficulty: v.get('difficulty')
        });
        close();
        ctx.state.boot = null;
        toast('Draft saved. It still needs exact-version review and approval.');
        ctx.navigate(`adult/editorial?question=${result.version.id}`);
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
function reviewForm(ctx, q) {
  const checks = [['accuracy', 'The content and reasoning are accurate.'], ['answer', 'Exactly one option is correct, and the key matches.'], ['explanation', 'The explanation is clear and teaches the reasoning.'], ['age_appropriate', 'The wording and subject matter suit the intended learners.'], ['rights', 'The content provenance and publication rights are established.'], ['accessibility', 'The wording, symbols and presentation are accessible.']];
  modal(`Review exact version ${q.version}`, `<p class="small mb">Reference ${esc(q.id)}. Inspect the stem, every answer option, explanation and provenance before making a decision.</p><form class="form"><fieldset class="checklist"><legend class="sr-only">Required review checks</legend>${checks.map(([name, label]) => `<label class="checkbox"><input type="checkbox" name="${name}"><span>${label}</span></label>`).join('')}</fieldset><label class="field"><span>Review note</span><textarea name="note" required minlength="10" maxlength="2000" placeholder="Record what you checked and any reasons for approval or revision."></textarea></label>${errorOutput()}<div class="form-actions"><button class="button" name="decision" value="approve" type="submit">Approve this version ${icon('check')}</button><button class="button secondary" name="decision" value="reject" type="submit">Return for revision</button></div></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        v = new FormData(f),
        approve = e.submitter.value === 'approve',
        completed = Object.fromEntries(checks.map(([key]) => [key, v.has(key)]));
      busy(f, true);
      try {
        if (approve && Object.values(completed).some(x => !x)) throw new Error('Complete every review check before approving this exact version.');
        await ctx.rpc('review_question', {
          p_version_id: q.id,
          p_approve: approve,
          p_checks: completed,
          p_note: v.get('note')
        });
        close();
        toast(approve ? 'Version approved. Publication is a separate step.' : 'Returned for revision.');
        await ctx.refresh();
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
function publish(ctx, q) {
  modal('Publish this approved version?', `<p>The exact approved version will become eligible for new activities. This action does not rewrite historical attempts.</p><p class="small mt">Version ${esc(q.version)} · ${esc(q.id)}</p><p class="form-error" role="alert" hidden></p><button class="button mt" id="publish-confirm">Publish approved version ${icon('check')}</button>`, (d, close) => {
    d.querySelector('#publish-confirm').onclick = async e => {
      e.target.disabled = true;
      try {
        await ctx.rpc('publish_question', {
          p_version_id: q.id
        });
        close();
        toast('Approved content published. Add it to a paper to make an activity.');
        ctx.state.boot = null;
        await ctx.render();
      } catch (error) {
        d.querySelector('[role=alert]').textContent = ctx.error(error);
        d.querySelector('[role=alert]').hidden = false;
        e.target.disabled = false;
      }
    };
  });
}
function withdraw(ctx, q) {
  modal('Withdraw this question version', `<p class="small mb">It will no longer be eligible for new activities. Historical attempts keep their exact original content and marking.</p><form class="form"><label class="field"><span>Reason</span><textarea name="reason" required minlength="10" maxlength="1000" placeholder="Explain why this version should no longer be used."></textarea></label>${errorOutput()}<button class="button danger" type="submit">Withdraw this version</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      busy(e.target, true);
      try {
        await ctx.rpc('withdraw_question', {
          p_version_id: q.id,
          p_reason: new FormData(e.target).get('reason')
        });
        close();
        toast('Version withdrawn from future activities.');
        ctx.state.boot = null;
        await ctx.render();
      } catch (error) {
        formError(e.target, ctx.error(error));
        busy(e.target, false);
      }
    };
  });
}
function aiForm(ctx) {
  modal('AI-assisted text question', `<p class="small mb">Generate one text-based multiple-choice draft. No learner data is needed. Every output requires human review and a separate publication action.</p>${!window.MYRANK_CONFIG?.aiConfigured ? notice('An approved model provider has not been configured. Manual question authoring remains available; no AI generation will be simulated.', 'warning') : ''}<form class="form mt"><label class="field"><span>Subject</span><select name="subject">${subjects.map(s => `<option>${s}</option>`).join('')}</select></label>${field('Skill', 'skill', 'text', 'required maxlength="100" placeholder="For example: equivalent fractions"')}<label class="field"><span>Difficulty</span><select name="difficulty"><option>foundation</option><option>developing</option><option>stretch</option></select></label>${errorOutput()}<button class="button" type="submit" ${!window.MYRANK_CONFIG?.aiConfigured ? 'disabled' : ''}>Generate one draft ${icon('edit')}</button></form><button class="button secondary full mt" id="manual-instead">Write a draft myself</button>`, (d, close) => {
    d.querySelector('#manual-instead').onclick = () => {
      close();
      questionForm(ctx);
    };
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        v = new FormData(f);
      busy(f, true);
      try {
        if (!settings.aiUrl) throw new Error('The approved AI endpoint has not been configured.');
        const token = await auth.token();
        if (!token) throw new Error('Please sign in again before generating a question.');
        const response = await fetch(settings.aiUrl, {
          method: 'POST',
          headers: {
            apikey: settings.key,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            subject: v.get('subject'),
            skill: v.get('skill'),
            difficulty: v.get('difficulty')
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || data.error || 'The provider could not complete generation. No question was published.');
        close();
        toast('AI draft created. Review every detail before approval.');
        ctx.state.boot = null;
        ctx.navigate(`adult/editorial?question=${data.version.id}`);
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
async function schoolPracticePacks(ctx) {
  const packs = await ctx.rpc('list_school_practice_packs');
  return '<section class="card mb"><h2>School practice packs</h2><p class="small mt">Review the exact original questions before releasing a pack as skills practice.</p>' + '<div class="school-readiness-grid mt">' + packs.map(pack => '<article class="card"><h3>' + esc(pack.title) + '</h3><p class="small">' + esc(statuses[pack.status] || pack.status) + ' · ' + esc(pack.items.length) + ' questions</p>' + '<ul>' + pack.items.map((item, i) => '<li><a href="#adult/editorial?question=' + encodeURIComponent(item.id) + '">Question ' + (i + 1) + ' · ' + esc(item.skill) + '</a> <span class="small">(' + esc(statuses[item.status] || item.status) + ')</span></li>').join('') + '</ul>' + (pack.status === 'draft' ? '<button class="button secondary small" data-action="publish-school-pack" data-id="' + esc(pack.id) + '"' + (pack.ready ? '' : ' disabled') + '>Publish practice pack</button>' : '') + '</article>').join('') + '</div></section>';
}
function publishSchoolPack(ctx, id) {
  modal('Publish this school practice pack?', '<p>This releases the reviewed questions as a short skills activity.</p><p class="form-error" role="alert" hidden></p>' + '<button class="button mt" data-publish-pack>Publish practice pack</button>', (dialog, close) => {
    const button = dialog.querySelector('[data-publish-pack]');
    button.onclick = async () => {
      button.disabled = true;
      try {
        await ctx.rpc('publish_school_practice_pack', {
          p_paper_id: id
        });
        close();
        toast('School practice pack published.');
        await ctx.refresh();
      } catch (error) {
        const output = dialog.querySelector('[role="alert"]');
        output.textContent = ctx.error(error);
        output.hidden = false;
        button.disabled = false;
      }
    };
  });
}
export async function editorialView(ctx, route) {
  const b = await ctx.bootstrap();
  if (!['editor', 'admin'].includes(b.profile?.role)) throw new Error('This account does not have editorial access.');
  const params = new URLSearchParams(route.split('?')[1] || '');
  if (params.get('tab') === 'files') {
    const view = await questionPaperFilesView(ctx, params);
    return {
      title: view.title,
      html: adultShell(ctx, view.content, 'editorial'),
      mount: view.mount
    };
  }
  const id = params.get('question'),
    filter = params.get('status') || '',
    subject = params.get('subject') || '',
    search = params.get('search') || '',
    page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const data = await ctx.rpc('list_editorial_page', {
    p_status: filter,
    p_subject: subject,
    p_search: search,
    p_page: page,
    p_limit: 20
  });
  const questions = data.questions || [],
    q = id ? await ctx.rpc('get_editorial_question', {
      p_version_id: id
    }) : null;
  if (id && !q) throw new Error('That question version is unavailable.');
  const pageUrl = n => {
    const p = new URLSearchParams(params);
    p.delete('question');
    p.set('page', n);
    return '#adult/editorial?' + p;
  };
  let content;
  if (q) {
    content = `<div class="page-head"><div><span class="eyebrow">Content quality · exact-version workflow</span><h1 class="mt">Review question</h1><p>Version ${esc(q.version)} · ${esc(q.subject)} · ${esc(q.skill)}</p></div><a class="button secondary" href="#adult/editorial">${icon('back')}Question library</a></div><div class="editor-grid"><div class="stack">${questionPreview(q)}${q.review_note ? `<section class="card"><h3>Review record</h3><p class="small mt">${esc(q.review_note)}</p><p class="small mt">Approval applies only to this exact version.</p></section>` : ''}</div><aside class="stack"><section class="card"><h2 class="mb">Publication state</h2>${statusTag(q.status)}<p class="small mt">Draft → review → approval → publication. A new edit creates a new version and needs a new review.</p><div class="stack mt">${['draft', 'rejected'].includes(q.status) ? '<button class="button" data-action="send-review">Send this version for review ' + icon('arrow') + '</button>' : ''}${q.status === 'review' ? '<button class="button" data-action="review-question">Review exact version ' + icon('check') + '</button>' : ''}${q.status === 'approved' ? '<button class="button" data-action="publish-question">Publish approved version ' + icon('check') + '</button>' : ''}<button class="button secondary" data-action="revise-question">Create a revised draft ${icon('edit')}</button>${['published', 'approved'].includes(q.status) ? '<button class="button secondary" data-action="withdraw-question">Withdraw this version</button>' : ''}</div></section><section class="card"><h3>Learning evidence metadata</h3><p class="small mt">Review topic, prerequisites and possible distractor misconceptions for this exact version.</p><div class="row wrap mt"><button class="button secondary small" data-action="question-features">Review metadata</button><button class="button secondary small" data-action="validate-question">Run quality check</button></div></section><section class="card"><h3>Human judgement stays in charge</h3><p class="small mt">Check the academic content, age suitability, rights and accessible presentation. A generated draft is not an approved educational resource.</p></section></aside></div>`;
  } else {
    const [filtered, schoolPacks, studio, analytics, qbank, reviewDash, balance] = [
      questions,
      await schoolPracticePacks(ctx),
      await ctx.rpc('admin_get_editorial_studio_dashboard', {}).catch(() => null),
      await ctx.rpc('admin_get_content_analytics', {}).catch(() => null),
      await ctx.rpc('admin_get_question_bank_dashboard', {}).catch(() => null),
      await ctx.rpc('admin_get_educator_review_dashboard', { p_subject: subject || null }).catch(() => null),
      await ctx.rpc('admin_get_question_bank_balance', {}).catch(() => null)
    ];
    const qbankRow = qbank ? `<p class="small muted mt">Question bank: <strong>${esc(qbank.published_versions)} published</strong> / ${esc(qbank.draft_versions)} draft (${esc(qbank.total_versions)} versions) · ${esc(qbank.distinct_question_duplicates)} duplicate stem group(s) · ${esc(qbank.version_history_pairs)} version-history pair(s) · ${esc(qbank.missing_explanations)} missing explanations.</p>` : '';
    const balanceRow = balance ? `<p class="small muted mt">Balance by subject: ${(balance.by_subject || []).map(s => `${esc(s.subject)} (${esc(s.published)} pub / ${esc(s.draft)} draft${s.low_coverage ? ' · low' : ''})`).join(' · ')}.</p><p class="small muted mt">Question types: ${(balance.by_question_type || []).map(t => `${esc(t.question_type)}: ${esc(t.published + t.draft)}`).join(' · ')}.</p>` : '';
    const reviewDashRow = reviewDash ? `<div class="grid4 mt"><div class="stat"><strong>${esc(reviewDash.books_awaiting_review)}</strong><span>Books awaiting review</span></div><div class="stat"><strong>${esc(reviewDash.lessons_awaiting_review)}</strong><span>Lessons awaiting review</span></div><div class="stat"><strong>${esc(reviewDash.outstanding_corrections)}</strong><span>Outstanding corrections</span></div><div class="stat"><strong>${esc(reviewDash.overdue_reviews)}</strong><span>Overdue reviews</span></div></div>` : '';
    const studioPanel = studio ? `<section class="card mb">
      <div class="row between wrap">
        <div>
          <span class="eyebrow">Editorial Studio 2.0 · Phase 25 Validation</span>
          <h2 class="mt">Content Pipeline &amp; Quality Intelligence</h2>
        </div>
        <div class="row wrap">
          <a class="button secondary small" href="#adult/books">Books (${esc(studio.total_books)})</a>
          <a class="button secondary small" href="#adult/curriculum">Curriculum coverage</a>
        </div>
      </div>
      <div class="grid4 mt">
        <div class="stat"><strong>${esc(studio.books_by_status?.published ?? 0)} / ${esc(studio.total_books)}</strong><span>Published books</span></div>
        <div class="stat"><strong>${esc(studio.total_chapters)} · ${esc(studio.total_lessons)}</strong><span>Chapters · Lessons</span></div>
        <div class="stat"><strong>${esc(studio.missing_curriculum_mappings)}</strong><span>Missing mappings</span></div>
        <div class="stat"><strong>${esc(studio.quality_warnings)}</strong><span>Quality warnings</span></div>
      </div>
      ${reviewDashRow}
      ${qbankRow}
      ${balanceRow}
      ${analytics?.evidence_note ? `<p class="small muted mt">${esc(analytics.evidence_note)}</p>` : ''}
    </section>` : '';
    content = `<div class="page-head"><div><span class="eyebrow">An editorial workspace</span><h1 class="mt">Question studio</h1><p>Author, inspect and approve one text-based question type. Publication always follows an explicit human review.</p></div><div class="row wrap"><a class="button secondary" href="#adult/editorial?tab=files">Question paper files</a><button class="button secondary" data-action="bulk-import">Bulk CSV import</button><button class="button secondary" data-action="ai-draft">AI-assisted draft ${icon('edit')}</button><button class="button secondary" data-action="new-advanced-question">Advanced question ${icon('plus')}</button><button class="button" data-action="new-question">New question ${icon('plus')}</button></div></div>${studioPanel}${schoolPacks}<div class="grid4 mb">${[['draft', 'Drafts'], ['review', 'In review'], ['approved', 'Approved'], ['published', 'Published']].map(([key, label]) => `<div class="stat"><strong>${data.counts[key] || 0}</strong><span>${label}</span></div>`).join('')}</div><nav class="pill-tabs">${[['', 'All versions'], ...Object.entries(statuses)].map(([key, label]) => `<a class="${filter === key ? 'active' : ''}" href="#adult/editorial${key ? '?status=' + key : ''}">${label}</a>`).join('')}</nav><form id="editorial-search" class="editorial-search"><label class="field"><span>Subject</span><select name="subject"><option value="">All subjects</option>${subjects.map(s => `<option ${s === subject ? 'selected' : ''}>${s}</option>`).join('')}</select></label>${field('Search question or skill', 'search', 'search', `maxlength="100" value="${esc(search)}"`)}<button class="button secondary" type="submit">Search library</button></form><section class="card mb"><div class="data-table-wrap"><table><thead><tr><th>Question</th><th>Skill</th><th>Version</th><th>Status</th><th>Source</th><th>Inspect</th></tr></thead><tbody>${filtered.map(q => `<tr><td><strong>${esc(q.stem.slice(0, 120))}${q.stem.length > 120 ? '…' : ''}</strong><p class="small">${esc(q.subject)}</p></td><td>${esc(q.skill)}</td><td>${esc(q.version)}</td><td>${statusTag(q.status)}</td><td>${q.is_sample ? '<span class="tag amber">Sample</span>' : 'Recorded provenance'}</td><td><a class="button secondary small" href="#adult/editorial?question=${esc(q.id)}">Inspect ${icon('arrow')}</a></td></tr>`).join('') || '<tr><td colspan="6">No questions in this state.</td></tr>'}</tbody></table></div>${data.total > 20 ? `<nav class="analysis-pagination" aria-label="Question library pages">${page > 1 ? `<a class="button secondary small" href="${esc(pageUrl(page - 1))}">Previous</a>` : '<span></span>'}<span class="small">Page ${page} of ${Math.ceil(data.total / 20)} · ${data.total} versions</span>${page * 20 < data.total ? `<a class="button secondary small" href="${esc(pageUrl(page + 1))}">Next</a>` : '<span></span>'}</nav>` : ''}</section><section class="card"><div class="card-title"><h2>Activities & papers</h2><button class="button secondary small" data-action="create-paper">Create activity ${icon('plus')}</button></div>${data.papers?.length ? `<div class="activity-list">${data.papers.map(p => `<div class="activity-row"><div class="activity-info"><h3>${esc(p.title)}</h3><p>${esc(p.subject)} · ${esc(p.status)} · ${esc(p.duration_minutes)} minutes in timed mode</p></div><div class="row wrap"><button class="button secondary small" data-action="configure-assessment" data-id="${esc(p.id)}">Configure experience</button>${p.status === 'published' ? `<button class="text-button small" data-action="retire-paper" data-id="${esc(p.id)}">Retire</button>` : ''}</div></div>`).join('')}</div>` : empty('A focused activity starts with reviewed content', 'Publish approved question versions, then choose them to create a paper.')}</section>`;
  }
  return {
    title: q ? 'Question inspection' : 'Question studio',
    html: adultShell(ctx, content, 'editorial'),
    actions: {
      'publish-school-pack': button => publishSchoolPack(ctx, button.dataset.id),
      'question-features': () => questionFeatures(ctx, q),
      'configure-assessment': button => configureAssessment(ctx, button.dataset.id),
      'retire-paper': async button => {
        await ctx.rpc('admin_retire_paper', { p_paper_id: button.dataset.id });
        toast('Paper retired.');
        await ctx.refresh();
      },
      'new-question': () => questionForm(ctx),
      'new-advanced-question': () => advancedQuestionModal(ctx),
      'bulk-import': () => bulkImportModal(ctx),
      'revise-question': () => questionForm(ctx, q),
      'send-review': async () => {
        await ctx.rpc('submit_question_for_review', {
          p_version_id: q.id
        });
        toast('This exact version is ready for human review.');
        await ctx.refresh();
      },
      'review-question': () => reviewForm(ctx, q),
      'publish-question': () => publish(ctx, q),
      'withdraw-question': () => withdraw(ctx, q),
      'validate-question': async () => {
        const res = await ctx.rpc('admin_validate_question_version', { p_question_version_id: q.id });
        toast(res.valid ? 'Question passed deterministic validation checks.' : `Warnings: ${(res.warnings || []).join(' ')}`);
      },
      'create-paper': () => createPaper(ctx),
      'ai-draft': () => aiForm(ctx)
    },
    mount(root) {
      const form = root.querySelector('#editorial-search');
      if (form) form.onsubmit = e => {
        e.preventDefault();
        const f = new FormData(form),
          p = new URLSearchParams();
        if (filter) p.set('status', filter);
        if (f.get('subject')) p.set('subject', f.get('subject'));
        if (f.get('search')) p.set('search', f.get('search'));
        ctx.navigate('adult/editorial?' + p.toString());
      };
    }
  };
}
