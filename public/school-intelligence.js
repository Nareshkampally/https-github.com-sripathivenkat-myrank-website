import { esc, icon, empty, modal, toast, field, errorOutput, formError, busy, date } from './ui.js';

const APP_STATUSES = [
  ['interested', 'Interested'],
  ['shortlisted', 'Shortlisted'],
  ['open_day_booked', 'Open day booked'],
  ['registration_pending', 'Registration pending'],
  ['applied', 'Applied'],
  ['exam_scheduled', 'Exam scheduled'],
  ['interview_scheduled', 'Interview scheduled'],
  ['offer_received', 'Offer received'],
  ['accepted', 'Accepted'],
  ['declined', 'Declined'],
  ['withdrawn', 'Withdrawn']
];

const VERIFY_TAG = status => {
  if (status === 'verified' || status === 'school_published') return `<span class="tag green">${esc(status.replace('_', ' '))}</span>`;
  if (status === 'awaiting_verification') return '<span class="tag amber">Awaiting verification</span>';
  return `<span class="tag">${esc(status || 'Unavailable')}</span>`;
};

export async function schoolDiscoveryView(ctx, learner, query) {
  const q = query.get('q') || '';
  const nation = query.get('nation') || '';
  const schoolType = query.get('schoolType') || '';
  const examProvider = query.get('examProvider') || '';
  const page = Math.max(0, Number(query.get('page') || 0));
  const res = await ctx.rpc('search_schools_directory', {
    p_query: q,
    p_nation: nation,
    p_school_type: schoolType,
    p_exam_provider: examProvider,
    p_limit: 20,
    p_offset: page * 20
  });
  const schools = res.schools || [];
  const total = res.total || 0;

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">UK 11+ & Independent School Intelligence</span>
        <h1 class="mt">School discovery (${total} schools)</h1>
        <p class="small">Search verified and awaiting-verification UK/NI schools. Missing data is never invented.</p>
      </div>
      <div class="row wrap">
        <a class="button secondary" href="#adult/compare">Compare shortlist</a>
        <a class="button secondary" href="#adult/applications">Applications</a>
      </div>
    </div>

    <section class="card mt">
      <form id="school-search-form" class="row wrap">
        ${field('Search name, town, area or postcode', 'q', 'search', `value="${esc(q)}" placeholder="e.g. Essex, Belfast, SS0"`)}
        <label class="field"><span>Nation</span><select name="nation"><option value="">All</option><option value="England" ${nation === 'England' ? 'selected' : ''}>England</option><option value="Northern Ireland" ${nation === 'Northern Ireland' ? 'selected' : ''}>Northern Ireland</option></select></label>
        <label class="field"><span>Type</span><select name="schoolType"><option value="">All types</option><option value="Grammar" ${schoolType === 'Grammar' ? 'selected' : ''}>Grammar</option><option value="Independent" ${schoolType === 'Independent' ? 'selected' : ''}>Independent</option></select></label>
        ${field('Exam provider', 'examProvider', 'text', `value="${esc(examProvider)}" placeholder="e.g. GL, CSSE, SEAG"`)}
        <button class="button" type="submit">Search</button>
      </form>
    </section>

    <div class="stack mt">
      ${schools.length ? schools.map(s => `
        <article class="card">
          <div class="row spread wrap">
            <div>
              <div class="row wrap">
                ${VERIFY_TAG(s.verification_status)}
                <span class="tag">${esc(s.state_or_independent)} · ${esc(s.school_type)}</span>
              </div>
              <h2 class="mt">${esc(s.name)}</h2>
              <p class="small muted">${esc(s.town)}, ${esc(s.area)} (${esc(s.postcode)}) · ${esc(s.nation)} · Route: ${esc(s.exam_provider || s.admissions_route || 'Awaiting verification')}</p>
            </div>
            <div class="row wrap">
              <a class="button secondary" href="#adult/school/${esc(s.id)}">Profile & readiness</a>
              ${learner ? `<button class="button" type="button" data-action="shortlist-add" data-id="${esc(s.id)}">Shortlist</button>` : ''}
            </div>
          </div>
        </article>
      `).join('') : empty('No schools matched your search', 'Try clearing filters or searching by town or county.')}
    </div>

    ${total > 20 ? `<div class="row spread mt">
      ${page > 0 ? `<a class="button secondary" href="#adult/discovery?q=${encodeURIComponent(q)}&nation=${encodeURIComponent(nation)}&page=${page - 1}">← Previous</a>` : '<span></span>'}
      <span class="small muted">Page ${page + 1} of ${Math.ceil(total / 20)}</span>
      ${(page + 1) * 20 < total ? `<a class="button secondary" href="#adult/discovery?q=${encodeURIComponent(q)}&nation=${encodeURIComponent(nation)}&page=${page + 1}">Next →</a>` : '<span></span>'}
    </div>` : ''}
  `;

  const actions = {
    'shortlist-add': async btn => {
      if (!learner) return;
      await ctx.rpc('manage_school_shortlist', { p_learner_id: learner.id, p_school_id: btn.dataset.id, p_action: 'add' });
      toast('Added to shortlist.');
    }
  };

  const mount = root => {
    const form = root.querySelector('#school-search-form');
    if (form) {
      form.onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(form);
        ctx.navigate(`adult/discovery?q=${encodeURIComponent(fd.get('q'))}&nation=${encodeURIComponent(fd.get('nation'))}&schoolType=${encodeURIComponent(fd.get('schoolType') || '')}&examProvider=${encodeURIComponent(fd.get('examProvider') || '')}`);
      };
    }
  };

  return { title: 'School discovery', content, actions, mount };
}

export async function schoolProfileView(ctx, learner, schoolId) {
  const [profile, readiness, alignment] = await Promise.all([
    ctx.rpc('get_school_profile', { p_school_id: schoolId }),
    learner ? ctx.rpc('get_evidence_based_readiness', { p_learner_id: learner.id, p_school_id: schoolId }).catch(() => null) : null,
    learner ? ctx.rpc('get_school_preparation_alignment', { p_learner_id: learner.id, p_school_id: schoolId }).catch(() => null) : null
  ]);
  const s = profile.school;
  const sources = profile.sources || [];

  const content = `
    <div class="page-head">
      <div>
        <a class="small" href="#adult/discovery">← Back to school discovery</a>
        <h1 class="mt">${esc(s.name)}</h1>
        <p class="small muted">${esc(s.town)}, ${esc(s.area)} (${esc(s.postcode)}) · ${esc(s.nation)}</p>
      </div>
      <div class="row wrap">
        ${VERIFY_TAG(s.verification_status)}
        ${learner ? `<button class="button" type="button" data-action="shortlist-add" data-id="${esc(s.id)}">Add to shortlist</button>` : ''}
        ${learner ? `<button class="button secondary" type="button" data-action="app-start" data-id="${esc(s.id)}">Track application</button>` : ''}
      </div>
    </div>

    <div class="grid2 mt">
      <section class="card">
        <h2>School details</h2>
        <dl class="stack mt small">
          <div><strong>Type:</strong> ${esc(s.state_or_independent)} · ${esc(s.school_type)} (${esc(s.selective_status)})</div>
          <div><strong>Boarding / Gender:</strong> ${esc(s.day_or_boarding)} · ${esc(s.gender_policy)} · Ages ${esc(s.age_range)}</div>
          <div><strong>Examination provider:</strong> ${esc(s.exam_provider || s.admissions_route || 'Information awaiting verification')}</div>
          <div><strong>Application deadline:</strong> ${esc(s.application_deadline || 'Information awaiting verification')}</div>
          <div><strong>Fees:</strong> ${esc(s.fees_info || (s.state_or_independent === 'State' ? 'State-funded (no tuition fees)' : 'Information not available'))}</div>
          <div><strong>Scholarships / bursaries:</strong> ${esc(s.scholarships_info || 'Information not available')}</div>
          <div><strong>Last verified:</strong> ${s.last_verified_at ? date(s.last_verified_at) : 'Awaiting staff verification'}</div>
          ${s.source_url ? `<div><strong>Official / source link:</strong> <a href="${esc(s.source_url)}" target="_blank" rel="noopener noreferrer">${esc(s.source_url)}</a></div>` : ''}
        </dl>
      </section>

      <section class="card">
        <h2>Evidence-based preparation readiness</h2>
        ${readiness ? `
          <p class="small muted mt">${esc(readiness.disclaimer)}</p>
          <div class="stack mt">
            ${(readiness.dimensions || []).map(d => `
              <div class="activity-row">
                <div class="activity-info"><strong>${esc(d.dimension)}</strong><p class="small muted">${d.answered_items} item(s) answered${d.accuracy_percent != null ? ` · ${d.accuracy_percent}%` : ''}</p></div>
                <span class="tag">${esc(d.indicator)}</span>
              </div>
            `).join('')}
          </div>
        ` : '<p class="small muted mt">Select a learner to view preparation readiness.</p>'}
      </section>
    </div>

    ${alignment ? `<section class="card mt"><h2>Learning &amp; Subject Preparation Alignment</h2><p class="small muted">${esc(alignment.disclaimer)}</p><div class="stack mt">${(alignment.subject_suggestions || []).map(sub => `<div class="row between"><span class="small"><strong>${esc(sub.subject)}:</strong> ${esc(sub.suggestion)}</span><span class="tag">${sub.attempts_count ? Math.round(Number(sub.recorded_accuracy) * 100) + '%' : 'Baseline'}</span></div>`).join('')}</div></section>` : ''}
    ${sources.length ? `<section class="card mt"><h2>Source references</h2><div class="stack mt">${sources.map(src => `<div class="small">${esc(src.source_type)}: <a href="${esc(src.source_url)}" target="_blank" rel="noopener noreferrer">${esc(src.source_url)}</a> (${esc(src.verification_status)})</div>`).join('')}</div></section>` : ''}
  `;

  const actions = {
    'shortlist-add': async btn => {
      await ctx.rpc('manage_school_shortlist', { p_learner_id: learner.id, p_school_id: btn.dataset.id, p_action: 'add' });
      toast('Added to shortlist.');
    },
    'app-start': async btn => {
      await ctx.rpc('save_school_application', { p_learner_id: learner.id, p_school_id: btn.dataset.id, p_status: 'shortlisted' });
      toast('Application tracker started.');
      ctx.navigate('adult/applications');
    }
  };

  return { title: s.name, content, actions };
}

export async function schoolComparisonView(ctx, learner) {
  if (!learner) return { title: 'Compare schools', content: empty('Select a learner first', 'Add or choose a learner to compare shortlisted schools.'), actions: {} };
  const list = await ctx.rpc('list_school_shortlist', { p_learner_id: learner.id });

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Side-by-Side Comparison</span>
        <h1 class="mt">School shortlist (${list.length})</h1>
        <p class="small">Compare shortlisted schools without misleading rankings. Missing information is clearly labelled.</p>
      </div>
      <a class="button" href="#adult/discovery">Discover schools</a>
    </div>

    ${list.length ? `
      <section class="card mt data-table-wrap">
        <table>
          <thead><tr><th>School</th><th>Location</th><th>Type</th><th>Exam provider</th><th>Deadline</th><th>Fees</th><th>Verification</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.map(item => {
              const s = item.school;
              return `<tr>
                <td><a href="#adult/school/${esc(s.id)}"><strong>${esc(s.name)}</strong></a></td>
                <td>${esc(s.town)}, ${esc(s.area)}</td>
                <td>${esc(s.state_or_independent)} · ${esc(s.school_type)}</td>
                <td>${esc(s.exam_provider || s.admissions_route || 'Awaiting verification')}</td>
                <td>${esc(s.application_deadline || 'Awaiting verification')}</td>
                <td>${esc(s.fees_info || (s.state_or_independent === 'State' ? 'State-funded' : 'Not available'))}</td>
                <td>${VERIFY_TAG(s.verification_status)}</td>
                <td><button class="text-button small" type="button" data-action="shortlist-remove" data-id="${esc(s.id)}">Remove</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    ` : empty('No schools shortlisted yet', 'Search the UK/NI school directory and add schools to compare them side by side.')}
  `;

  const actions = {
    'shortlist-remove': async btn => {
      await ctx.rpc('manage_school_shortlist', { p_learner_id: learner.id, p_school_id: btn.dataset.id, p_action: 'remove' });
      toast('Removed from shortlist.');
      await ctx.refresh();
    }
  };

  return { title: 'School comparison', content, actions };
}

export async function schoolApplicationsView(ctx, learner) {
  if (!learner) return { title: 'School applications', content: empty('Select a learner first', 'Choose a learner to track school applications and deadlines.'), actions: {} };
  const [apps, calendar] = await Promise.all([
    ctx.rpc('list_school_applications', { p_learner_id: learner.id }),
    ctx.rpc('get_admissions_calendar', { p_learner_id: learner.id }).catch(() => [])
  ]);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Admissions Planning</span>
        <h1 class="mt">School applications (${apps.length})</h1>
        <p class="small">Track open days, registration deadlines, exam dates and required documents.</p>
      </div>
      <a class="button secondary" href="#adult/discovery">Find schools</a>
    </div>

    ${(calendar || []).length ? `<section class="card mt">
      <h2>Admissions Preparation Calendar</h2>
      <div class="stack mt">
        ${calendar.slice(0, 8).map(ev => `<div class="row between"><span class="small"><strong>${esc(ev.school_name)}</strong> · ${esc(ev.milestone)}</span><span class="tag">${date(ev.event_date)}</span></div>`).join('')}
      </div>
    </section>` : ''}

    <div class="stack mt">
      ${apps.length ? apps.map(({ application: a, school_name, town, tasks }) => `
        <section class="card">
          <div class="row spread wrap">
            <div>
              <span class="tag blue">${esc(APP_STATUSES.find(s => s[0] === a.status)?.[1] || a.status)}</span>
              <h2 class="mt">${esc(school_name)} (${esc(town)})</h2>
              <p class="small muted">Deadline: ${a.application_deadline ? date(a.application_deadline) : 'Not set'} · Exam: ${a.exam_date ? date(a.exam_date) : 'Not set'}</p>
            </div>
            <div class="row wrap">
              <button class="button secondary" type="button" data-action="app-edit" data-school="${esc(a.school_id)}" data-status="${esc(a.status)}">Update status & dates</button>
              <button class="button secondary" type="button" data-action="app-task-add" data-app="${esc(a.id)}">Add task</button>
            </div>
          </div>
          ${tasks.length ? `<ul class="stack mt small">${tasks.map(t => `<li>${t.completed_at ? '✓ ' : '• '}${esc(t.title)}${t.due_date ? ` (due ${date(t.due_date)})` : ''}</li>`).join('')}</ul>` : ''}
        </section>
      `).join('') : empty('No applications tracked yet', 'Open any school profile and click "Track application" to start planning.')}
    </div>
  `;

  const actions = {
    'app-edit': btn => {
      modal('Update application', `<form class="form">
        <label class="field"><span>Status</span><select name="status">${APP_STATUSES.map(([k, l]) => `<option value="${k}" ${btn.dataset.status === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        ${field('Application deadline', 'application_deadline', 'date', '')}
        ${field('Exam date', 'exam_date', 'date', '')}
        <label class="field"><span>Notes</span><textarea name="notes" rows="2"></textarea></label>
        ${errorOutput()}
        <button class="button" type="submit">Save application</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('save_school_application', {
              p_learner_id: learner.id,
              p_school_id: btn.dataset.school,
              p_status: fd.get('status'),
              p_application_deadline: fd.get('application_deadline') || null,
              p_exam_date: fd.get('exam_date') || null,
              p_notes: fd.get('notes')
            });
            close();
            toast('Application updated.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'app-task-add': btn => {
      modal('Add application task', `<form class="form">
        ${field('Task', 'title', 'text', 'required placeholder="e.g. Upload proof of address"')}
        ${field('Due date', 'due_date', 'date', '')}
        ${errorOutput()}
        <button class="button" type="submit">Save task</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('save_application_task', {
              p_application_id: btn.dataset.app,
              p_title: fd.get('title'),
              p_due_date: fd.get('due_date') || null
            });
            close();
            toast('Task added.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: 'School applications', content, actions };
}

export async function parentSupportView(ctx, learner, query) {
  const period = query.get('period') || '30d';
  const [report, prefs] = await Promise.all([
    learner ? ctx.rpc('get_parent_learning_report', { p_learner_id: learner.id, p_period: period }).catch(() => null) : null,
    ctx.rpc('get_parent_preferences', {}).catch(() => ({}))
  ]);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Parent Learning Support & Reports</span>
        <h1 class="mt">Support & detailed reports</h1>
        <p class="small">Evidence-based progress across subjects, question types, reading, homework and notifications.</p>
      </div>
      <div class="row wrap">
        ${[['7d', '7 days'], ['30d', '30 days'], ['90d', '90 days'], ['term', 'Term'], ['all', 'All']].map(([p, l]) => `<a class="tag ${period === p ? 'blue' : ''}" href="#adult/support?period=${p}">${l}</a>`).join('')}
      </div>
    </div>

    ${report ? `
      <div class="grid2 mt">
        <section class="card">
          <h2>Period summary (${esc(period)})</h2>
          <p class="small mt">Submitted activities: <strong>${report.attempts_count}</strong> · Completed curriculum steps: <strong>${report.curriculum_steps_completed}</strong></p>
          <p class="small mt">Homework: ${report.homework_summary.assigned} assigned, ${report.homework_summary.submitted} submitted, ${report.homework_summary.reviewed} reviewed</p>
          <p class="small mt">Textbook reading: ${report.reading_summary.completed_lessons} lessons completed</p>
          ${report.attempts_count === 0 ? '<p class="small muted mt">Insufficient activity evidence in this reporting period; no historical scores are fabricated.</p>' : ''}
        </section>

        <section class="card">
          <h2>How to support your child</h2>
          <ul class="stack small mt">
            <li><strong>Steady routine:</strong> Short, regular 20–30 minute sessions beat weekend cramming.</li>
            <li><strong>Mistakes as clues:</strong> Review the Revision Centre together without focusing on speed first.</li>
            <li><strong>Calm exam habits:</strong> Use timed mode only after accuracy is established in practice mode.</li>
          </ul>
        </section>
      </div>
    ` : ''}

    <div class="grid2 mt">
      <section class="card">
        <h2>Notification preferences</h2>
        <form id="parent-prefs-form" class="form mt">
          <label class="option-row"><span>Homework deadlines</span><input type="checkbox" name="notify_homework" ${prefs.notify_homework !== false ? 'checked' : ''}></label>
          <label class="option-row"><span>Mock assessment reminders</span><input type="checkbox" name="notify_mocks" ${prefs.notify_mocks !== false ? 'checked' : ''}></label>
          <label class="option-row"><span>Weekly learning summaries</span><input type="checkbox" name="notify_weekly_summary" ${prefs.notify_weekly_summary !== false ? 'checked' : ''}></label>
          <label class="option-row"><span>AI study-plan proposals</span><input type="checkbox" name="notify_study_plans" ${prefs.notify_study_plans !== false ? 'checked' : ''}></label>
          <label class="option-row"><span>School application deadlines</span><input type="checkbox" name="notify_school_deadlines" ${prefs.notify_school_deadlines !== false ? 'checked' : ''}></label>
          <button class="button" type="submit">Save preferences</button>
        </form>
      </section>

      <section class="card">
        <h2>Parent feedback & questions</h2>
        <form id="parent-feedback-form" class="form mt">
          <label class="field"><span>Topic</span><select name="category"><option value="feedback">General feedback</option><option value="support">Learning support question</option><option value="concern">Raise a concern</option></select></label>
          <label class="field"><span>Message</span><textarea name="message" rows="3" required minlength="3" maxlength="2000"></textarea></label>
          <button class="button secondary" type="submit">Send message</button>
        </form>
      </section>
    </div>
  `;

  const mount = root => {
    const pf = root.querySelector('#parent-prefs-form');
    if (pf) {
      pf.onsubmit = async e => {
        e.preventDefault();
        const fd = new FormData(pf);
        await ctx.rpc('save_parent_preferences', {
          p_notify_homework: fd.has('notify_homework'),
          p_notify_mocks: fd.has('notify_mocks'),
          p_notify_weekly_summary: fd.has('notify_weekly_summary'),
          p_notify_study_plans: fd.has('notify_study_plans'),
          p_notify_school_deadlines: fd.has('notify_school_deadlines')
        });
        toast('Notification preferences saved.');
      };
    }
    const ff = root.querySelector('#parent-feedback-form');
    if (ff) {
      ff.onsubmit = async e => {
        e.preventDefault();
        const fd = new FormData(ff);
        await ctx.rpc('submit_parent_feedback', {
          p_learner_id: learner?.id || null,
          p_category: fd.get('category'),
          p_message: fd.get('message')
        });
        ff.reset();
        toast('Thank you — your message has been recorded.');
      };
    }
  };

  return { title: 'Parent support & reports', content, actions: {}, mount };
}

export async function adminSchoolsView(ctx, query) {
  const q = query.get('q') || '';
  const res = await ctx.rpc('search_schools_directory', { p_query: q, p_include_archived: true, p_limit: 20 });
  const schools = res.schools || [];

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">School Intelligence Administration</span>
        <h1 class="mt">School records (${res.total || 0})</h1>
        <p class="small">Verify admissions details, record official sources and maintain audit history.</p>
      </div>
    </div>

    <div class="stack mt">
      ${schools.map(s => `
        <article class="card">
          <div class="row spread wrap">
            <div>
              ${VERIFY_TAG(s.verification_status)}
              <h2 class="mt">${esc(s.name)}</h2>
              <p class="small muted">${esc(s.town)} · ${esc(s.exam_provider || s.admissions_route)}</p>
            </div>
            <button class="button secondary" type="button" data-action="admin-verify-school" data-id="${esc(s.id)}">Verify / Update</button>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  const actions = {
    'admin-verify-school': btn => {
      modal('Verify school intelligence', `<form class="form">
        <label class="field"><span>Verification status</span><select name="status"><option value="verified">verified</option><option value="school_published">school_published</option><option value="third_party">third_party</option><option value="awaiting_verification">awaiting_verification</option></select></label>
        ${field('Official source URL', 'source_url', 'url', 'placeholder="https://..."')}
        ${field('Exam provider / format', 'exam_provider', 'text', '')}
        ${field('Application deadline', 'application_deadline', 'text', '')}
        ${field('Verification notes', 'notes', 'text', '')}
        ${errorOutput()}
        <button class="button" type="submit">Save verification</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('admin_verify_school', {
              p_school_id: btn.dataset.id,
              p_verification_status: fd.get('status'),
              p_source_url: fd.get('source_url'),
              p_exam_provider: fd.get('exam_provider') || null,
              p_application_deadline: fd.get('application_deadline') || null,
              p_notes: fd.get('notes')
            });
            close();
            toast('School verification saved.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: 'School intelligence admin', content, actions };
}
