import { reviewOffline as verifyOffline } from './offline-review.js';
import { modelManagement, recordContext, reviewProcess, pilotParticipation } from './learning-admin.js';
import { learningReport } from './learning-reports.js';
import { staffOverview } from './staff-overview.js';
import { parentOverview, openParentReportModal } from './parent-overview.js';
import { mountOverviewLayout } from './overview-layout.js';
import { schoolReadinessView } from './school-plans.js';
import { curriculumAdminView } from './curriculum-admin.js';
import { booksAdminView } from './books-admin.js';
import { schoolDiscoveryView, schoolProfileView, schoolComparisonView, schoolApplicationsView, parentSupportView, adminSchoolsView } from './school-intelligence.js';
import { examIntelligenceView } from './exam-intelligence.js';
import { opsDashboardView } from './ops-dashboard.js';
import { tutorDashboardView, tutorLearnerProfileView } from './tutor-workspace.js';
import { renderPlanComparison, renderParentSubscriptionCard, renderAdminCommercialPanel } from './membership-ui.js';
import { esc, icon, logo, avatar, date, notice, empty, modal, toast, field, errorOutput, formError, busy, subjectInfo } from './ui.js';
const nav = [['home', 'home', 'Overview'], ['progress', 'progress', 'Learning reports'], ['schools', 'book', 'School readiness'], ['discovery', 'book', 'School discovery'], ['compare', 'book', 'Compare'], ['applications', 'edit', 'Applications'], ['assignments', 'book', 'Learning plan'], ['membership', 'shield', 'Membership'], ['support', 'heart', 'Support & settings'], ['printing', 'print', 'Printable papers'], ['access', 'shield', 'People & access']];
export function adultShell(ctx, content, active = 'home') {
  const profile = ctx.state.boot?.profile || {},
    role = profile.role || 'parent';
  const entries = role === 'admin' ? [['home', 'home', 'Platform overview'], ['curriculum', 'book', 'Curriculum'], ['books', 'book', 'Books'], ['schools-admin', 'book', 'Schools admin'], ['exam-intel', 'progress', 'Exam intelligence'], ['membership', 'shield', 'Commercial'], ['ops', 'shield', 'Operations'], ['editorial', 'edit', 'Question studio'], ['admin', 'users', 'Accounts & records'], ['models', 'progress', 'Learning model'], ['printing', 'print', 'Print workspace']] : role === 'editor' ? [['home', 'home', 'Editorial desk'], ['curriculum', 'book', 'Curriculum'], ['books', 'book', 'Books'], ['schools-admin', 'book', 'Schools admin'], ['exam-intel', 'progress', 'Exam intelligence'], ['editorial', 'edit', 'Question studio'], ['printing', 'print', 'Print workspace']] : nav.filter(item => role === 'parent' || !['schools', 'discovery', 'compare', 'applications', 'membership'].includes(item[0])).map(item => item[0] === 'home' && role === 'tutor' ? ['home', 'home', 'Teaching desk'] : item[0] === 'progress' && role === 'tutor' ? ['progress', 'progress', 'Learner reports'] : item);
  const workspace = {
    parent: 'Parent workspace',
    tutor: 'Tutor workspace',
    admin: 'Admin workspace',
    editor: 'Editorial workspace'
  }[role] || 'Your workspace';
  return `<aside class="adult-sidebar" data-workspace="${esc(role)}">${logo()}<div class="sidebar-label">${workspace}</div><nav aria-label="Workspace navigation">${entries.map(([id, ico, label]) => `<a href="#adult/${id}" class="${active === id ? 'active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${icon(ico)}${label}</a>`).join('')}</nav><div class="sidebar-bottom"><p>Learning, with a clear next step.</p><div class="stack mt"><a href="#adult/help">Help & privacy</a><button class="text-button" data-action="signout">Sign out ${icon('logout')}</button></div></div></aside><div class="adult-workspace"><header class="adult-topbar"><nav class="workspace-breadcrumb" aria-label="Breadcrumb"><span>MyRank</span>${icon('arrow')}<strong>${entries.find(e => e[0] === active)?.[2] || 'Help & privacy'}</strong></nav><span class="mobile-only">${logo()}</span><div class="account"><button class="icon-button" data-action="settings" aria-label="Reading preferences">${icon('settings')}</button><span class="account-avatar" aria-hidden="true">${esc((profile.display_name || 'G').slice(0, 1).toUpperCase())}</span><span class="account-name"><strong>${esc(profile.display_name || 'Grown-up')}</strong><br><span class="muted">${esc(role.charAt(0).toUpperCase() + role.slice(1))} account</span></span></div></header><main id="main" class="adult-content">${window.MYRANK_CONFIG?.environment === 'setup' ? notice('Private setup workspace. Use fictional profiles while launch checks are completed.', 'warning') : ''}${content}</main><nav class="adult-mobile-nav" aria-label="Workspace navigation">${entries.map(([id, ico, label]) => `<a href="#adult/${id}" class="${active === id ? 'active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${icon(ico)}${{
    home: 'Overview',
    progress: 'Reports',
    schools: 'Schools',
    assignments: 'Plan',
    printing: 'Papers',
    access: 'Access',
    editorial: 'Questions',
    admin: 'Accounts',
    models: 'Model'
  }[id] || label}</a>`).join('')}</nav></div>`;
}
function learnerSelect(b, id, name = 'learner') {
  return `<label class="field"><span>Learner</span><select name="${name}" id="report-learner">${(b.learners || []).map(l => `<option value="${esc(l.id)}" ${l.id === id ? 'selected' : ''}>${esc(l.display_name)}</option>`).join('')}</select></label>`;
}
function activityRows(attempts, learners = [], canReview = true) {
  return attempts.map(a => `<div class="activity-row"><span class="subject-symbol ${subjectInfo(a.subject).color}">${subjectInfo(a.subject).symbol}</span><div class="activity-info"><h3>${esc(a.title || a.paper_title || 'Learning activity')}</h3><p>${esc(learners.find(l => l.id === a.learner_id)?.display_name || '')} · ${date(a.submitted_at || a.started_at)} · ${esc(a.mode || 'practice')}</p></div>${a.status === 'submitted' && canReview ? `<a class="activity-score" href="#result/${esc(a.id)}">${esc(a.raw_score ?? 0)} / ${esc(a.max_score ?? 0)}<small>raw marks · view transcript</small></a>` : a.status === 'submitted' ? `<span class="activity-score">${esc(a.raw_score ?? 0)} / ${esc(a.max_score ?? 0)}<small>raw marks</small></span>` : `<span class="tag amber">In progress</span>`}</div>`).join('');
}
function encouragement(ctx, id) {
  const learner = ctx.state.boot.learners.find(l => l.id === id);
  modal(`A little encouragement for ${learner?.display_name || 'your learner'}`, `<p class="small mb">A simple supportive note appears in their learning space. This is not a direct messaging chat.</p><form class="form"><label class="field"><span>Your note</span><textarea name="message" required maxlength="200" placeholder="I’m proud of how you kept trying today."></textarea><small>Keep it warm, short and free of personal contact details.</small></label>${errorOutput()}<button class="button" type="submit">Save encouragement ${icon('heart')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      busy(f, true);
      try {
        await ctx.rpc('send_encouragement', {
          p_learner_id: id,
          p_message: new FormData(f).get('message')
        });
        close();
        toast('Your note is saved for their next visit.');
        await ctx.refresh();
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
function assign(ctx, id, subject, paperId, skill) {
  const b = ctx.state.boot;
  modal('One clear next activity', `<p class="small mb">Choose a manageable task. It will appear as the learner’s next activity.</p><form class="form">${learnerSelect(b, id)}<label class="field"><span>Activity</span><select name="paper" required>${b.papers.map(p => `<option value="${esc(p.id)}" ${p.id === (paperId || b.papers.find(x => x.subject === subject && x.skills?.includes(skill) && x.kind !== 'mock')?.id || b.papers.find(x => x.subject === subject && x.kind === 'practice')?.id) ? 'selected' : ''}>${esc(p.title)} · ${esc(p.question_count)} questions</option>`).join('')}</select></label>${field('Due date (optional)', 'due', 'date')}<label class="field"><span>A short note (optional)</span><textarea name="note" maxlength="200" placeholder="Try a few questions at your own pace."></textarea></label>${errorOutput()}<button type="submit" class="button">Assign activity ${icon('check')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        data = new FormData(f);
      busy(f, true);
      try {
        await ctx.rpc('assign_paper', {
          p_learner_id: data.get('learner'),
          p_paper_id: data.get('paper'),
          p_due_date: data.get('due') || null,
          p_note: data.get('note') || ''
        });
        close();
        toast('The activity is assigned.');
        await ctx.refresh();
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
function invite(ctx, id) {
  modal('Invite a trusted grown-up', `<p class="small mb">An invitation is restricted to this learner and the invited account’s email. You’ll copy a private link to share yourself.</p><form class="form">${learnerSelect(ctx.state.boot, id)}${field('Their account email', 'email', 'email', 'required autocomplete="off" placeholder="tutor@example.com"')}<label class="field"><span>Relationship</span><select name="kind">${ctx.settings.tutorsEnabled ? '<option value="tutor">Tutor</option>' : ''}<option value="guardian">Parent or guardian</option></select><small>Only invite someone entitled to access this learner’s records.</small></label>${errorOutput()}<button type="submit" class="button">Create private invitation ${icon('plus')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        data = new FormData(f);
      busy(f, true);
      try {
        const result = await ctx.rpc('create_relationship_invite', {
          p_learner_id: data.get('learner'),
          p_email: data.get('email'),
          p_kind: data.get('kind')
        });
        const link = `${location.origin}${location.pathname}#adult/accept?token=${encodeURIComponent(result.token)}`;
        f.innerHTML = `${notice('Invitation created. No email has been sent. Copy this private link and share it with the intended person.')}<label class="field"><span>Private invitation link</span><input readonly value="${esc(link)}" id="invite-link"></label><p class="small">Expires ${date(result.expires_at)}. The recipient must sign in using the invited email.</p><button class="button" id="copy-invite" type="button">Copy private link</button>`;
        f.querySelector('#copy-invite').onclick = async () => {
          try {
            await navigator.clipboard.writeText(link);
            toast('Private invitation link copied.');
          } catch {
            f.querySelector('#invite-link').select();
            toast('Select and copy the private link.');
          }
        };
        ctx.state.boot = null;
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
function competition(ctx, id) {
  const b = ctx.state.boot,
    l = b.learners.find(x => x.id === id),
    pref = (b.leaderboard_preferences || []).find(p => p.learner_id === id) || {};
  modal(`Optional challenge · ${l?.display_name || 'learner'}`, `<p class="small mb">Off by default. Joining shares only a nickname and eligible activity points. Your child can use the whole learning platform without joining.</p><form class="form"><label class="checkbox"><input type="checkbox" name="optIn" ${pref.opt_in ? 'checked' : ''}><span>I authorise participation in the optional nickname leaderboard.</span></label>${field('Public nickname', 'nickname', 'text', `maxlength="24" autocomplete="off" value="${esc(pref.nickname || '')}" placeholder="CuriousFox"`)}<p class="small">Avoid names, schools, ages or contact details. Only eligible online and adult-verified offline activity contributes; sources remain identified.</p>${errorOutput()}<button type="submit" class="button">Save preference ${icon('check')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        data = new FormData(f);
      busy(f, true);
      try {
        if (data.has('optIn') && !String(data.get('nickname')).trim()) throw new Error('Choose a non-identifying nickname before opting in.');
        await ctx.rpc('set_leaderboard_preference', {
          p_learner_id: id,
          p_opt_in: data.has('optIn'),
          p_nickname: data.get('nickname') || ''
        });
        close();
        toast('Participation preference saved.');
        await ctx.refresh();
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
export async function adultView(ctx, route) {
  const b = await ctx.bootstrap();
  const page = route.split('?')[0].split('/')[1] || 'home',
    query = new URLSearchParams(route.split('?')[1] || '');
  const learners = b.learners || [];
  const learner = learners.find(l => l.id === query.get('learner')) || learners.find(l => l.id === ctx.state.selectedLearner) || learners[0];
  if (learner) ctx.state.selectedLearner = learner.id;
  let content,
    title,
    actions = {
      'add-learner': () => ctx.navigate('auth/onboarding?role=parent&step=learner'),
      'download-report': button => openParentReportModal(ctx, button.dataset.id || learner?.id),
      'encouragement': button => encouragement(ctx, button.dataset.id),
      'assign': button => assign(ctx, button.dataset.id || learner?.id, button.dataset.subject, button.dataset.paper, button.dataset.skill),
      'invite': button => invite(ctx, button.dataset.id || learner?.id),
      'competition': button => competition(ctx, button.dataset.id),
      'export-data': async button => {
        const data = await ctx.rpc('export_learner_data', {
          p_learner_id: button.dataset.id
        });
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: 'application/json'
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `myrank-learner-${button.dataset.id}-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('Authorised records exported. Keep the download private.');
      }
    },
    mount;
  if (page === 'home' && b.profile?.role === 'tutor') {
    title = 'Teaching desk';
    content = await tutorDashboardView(ctx);
  } else if (page === 'home' && ['admin', 'editor'].includes(b.profile?.role)) {
    title = 'Platform overview';
    content = await staffOverview(ctx, b);
  } else if (page === 'tutor-learner') {
    const view = await tutorLearnerProfileView(ctx, learner?.id || query.get('learner'));
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'home' && learner) {
    title = 'Family overview';
    content = await parentOverview(ctx, b, learner);
    mount = mountOverviewLayout;
  } else if (page === 'home') {
    title = 'Your family’s learning space';
    const total = learners.reduce((s, l) => s + (l.stats?.completed_attempts || 0), 0);
    content = `<div class="page-head"><div><span class="eyebrow">A clear view. A little reassurance.</span><h1 class="mt">Good to see you, ${esc((b.profile?.display_name || 'there').split(' ')[0])}.</h1><p>A thoughtful space to support each learner, one manageable step at a time.</p></div>${b.profile?.role !== 'tutor' ? `<button class="button" data-action="add-learner">${icon('plus')}Add a learner</button>` : ''}</div>${!learners.length ? empty('Their story starts with a name', 'Set up a child profile and sign-in, then let your child choose their avatar and world.', `<button class="button mt" data-action="add-learner">Add your first learner ${icon('arrow')}</button>`) : `<section class="grid2 mb">${learners.map(l => `<article class="card learner-card"><div class="learner-head">${avatar(l.avatar, 'big')}<div><h3>${esc(l.display_name)}</h3><p>Year ${esc(l.year_group)} · private learning space</p></div></div><div class="stats-grid"><div class="stat"><strong>${esc(l.stats?.completed_attempts || 0)}</strong><span>activities finished</span></div><div class="stat"><strong>${esc(l.stats?.learning_days || 0)}</strong><span>learning days</span></div><div class="stat"><strong>${esc(l.stats?.xp || 0)} ✦</strong><span>activity points</span></div></div><div class="card-actions">${b.profile?.role !== 'tutor' ? `<button class="button" data-action="open-learner" data-id="${esc(l.id)}">Open their space ${icon('arrow')}</button>` : ''}<a class="button secondary" href="#adult/progress?learner=${esc(l.id)}">View progress</a></div><div class="row between wrap mt"><button class="text-button small" data-action="encouragement" data-id="${esc(l.id)}">${icon('heart')}A little encouragement</button><button class="text-button small" data-action="assign" data-id="${esc(l.id)}">Assign an activity</button></div></article>`).join('')}</section>`}<div class="grid2 mt"><section class="card"><div class="card-title"><h2>Recent learning</h2><a class="small" href="#adult/progress">See progress</a></div>${b.recent_attempts?.length ? activityRows(b.recent_attempts.slice(0, 5), learners) : empty('Room for their first discovery', 'Finished activities and saved results will appear here.')}</section><section class="card mint"><span class="eyebrow">A gentle reminder</span><h2 class="mt">Support the effort.<br>Leave room for curiosity.</h2><p class="mt small">A raw score is one piece of evidence. Look at the questions, the mode, and whether help was used before deciding what comes next.</p><hr class="divider"><p class="small">${total ? 'You can revisit the exact questions and answers behind every result.' : 'Start small: one short activity, then a conversation about what felt interesting.'}</p><a class="button secondary mt" href="#adult/help">How MyRank supports learning ${icon('arrow')}</a></section></div>`;
  } else if (page === 'membership') {
    if (!['parent', 'admin'].includes(b.profile?.role)) throw new Error('Membership and billing are available only to parents and administrators.');
    title = b.profile?.role === 'admin' ? 'Commercial platform' : 'Membership & Plans';
    const [plans, mySub, adminDash] = await Promise.all([
      ctx.rpc('list_subscription_plans', {}).catch(() => []),
      ctx.rpc('get_my_subscription', {}).catch(() => null),
      b.profile?.role === 'admin' ? ctx.rpc('admin_get_commercial_dashboard', {}).catch(() => null) : Promise.resolve(null)
    ]);
    content = `<div class="page-head"><div><span class="eyebrow">MyRank Commercial Platform</span><h1 class="mt">${b.profile?.role === 'admin' ? 'Commercial & Subscriptions' : 'Membership & Plans'}</h1><p class="small">Starter 7-day trial, Premium and Family plans. Live payment processing is disabled.</p></div></div>
      ${adminDash ? renderAdminCommercialPanel(adminDash) : ''}
      ${mySub ? `<div class="mt">${renderParentSubscriptionCard(mySub)}</div>
        <div class="row wrap mt">
          <button class="button secondary small" type="button" data-action="sub-start-trial">Start / check 7-day trial</button>
          <button class="button secondary small" type="button" data-action="sub-cancel">Request end-of-period cancellation</button>
        </div>` : ''}
      <div class="mt">${renderPlanComparison(plans || [], mySub?.plan?.id || 'starter')}</div>`;
    actions['sub-start-trial'] = async () => {
      await ctx.rpc('manage_my_subscription', { p_action: 'start_trial' });
      toast('7-day Starter trial confirmed.');
      await ctx.refresh();
    };
    actions['sub-cancel'] = async () => {
      await ctx.rpc('manage_my_subscription', { p_action: 'cancel' });
      toast('Cancellation scheduled. Access stays active through the paid-through date.');
      await ctx.refresh();
    };
  } else if (page === 'models') {
    if (b.profile?.role !== 'admin') throw new Error('Administrator access required.');
    title = 'Learning model';
    const result = await modelManagement(ctx);
    content = result.content;
    mount = result.mount;
    Object.assign(actions, result.actions);
  } else if (page === 'pilot') {
    if (b.profile?.role !== 'admin') throw new Error('Administrator access required.');
    const cohort = await ctx.rpc('get_learning_pilot_cohort'),
      selected = cohort.find(l => l.learner_id === query.get('learner'));
    if (!selected) throw new Error('No active authorised pilot enrolment for this learner.');
    const pilotLearner = {
      id: selected.learner_id,
      display_name: selected.display_name,
      year_group: selected.year_group
    };
    const pilotBoot = {
      ...b,
      learners: cohort.filter((p, i, a) => a.findIndex(x => x.learner_id === p.learner_id) === i).map(p => ({
        id: p.learner_id,
        display_name: p.display_name,
        year_group: p.year_group
      }))
    };
    const result = await learningReport(ctx, pilotBoot, pilotLearner, query);
    content = result.content;
    mount = result.mount;
    title = 'Pilot evidence review';
  } else if (page === 'schools') {
    if (b.profile?.role !== 'parent') throw new Error('Parent access required.');
    title = 'School readiness';
    const result = await schoolReadinessView(ctx, b, learner);
    content = result.content;
    mount = result.mount;
    Object.assign(actions, result.actions);
  } else if (page === 'progress') {
    title = 'Learning report';
    if (!learner) {
      content = b.profile?.role === 'tutor' ? empty('No learner linked yet', 'A parent or guardian must grant access before reports are available.') : empty('No learner linked yet', 'Add a learner to begin seeing their activity evidence.', '<button class="button mt" data-action="add-learner">Add a learner</button>');
    } else {
      const result = await learningReport(ctx, b, learner, query);
      content = result.content;
      mount = result.mount;
    }
  } else if (page === 'assignments') {
    title = 'Activities and tasks';
    const [bookProgress, weeklyPlan, hwList, aiSummary] = learner ? await Promise.all([
      ctx.rpc('get_learner_book_progress', { p_learner_id: learner.id }).catch(() => null),
      ctx.rpc('get_weekly_learning_plan', { p_week_number: 1, p_learner_id: learner.id }).catch(() => null),
      ctx.rpc('list_learner_homework', { p_learner_id: learner.id }).catch(() => []),
      ctx.rpc('get_learner_ai_summary', { p_learner_id: learner.id }).catch(() => null)
    ]) : [null, null, [], null];
    const assignedBooks = bookProgress?.assigned_reading || [];
    const completedLessons = bookProgress?.completed_lessons || [];
    const availableBooks = bookProgress?.books || [];
    const planItems = weeklyPlan?.items || [];
    const planDone = planItems.filter(i => i.status === 'completed').length;
    content = `<div class="page-head"><div><span class="eyebrow">A manageable next step</span><h1 class="mt">Learning plan</h1><p>Choose a focused activity, curriculum homework or textbook reading and leave space to reflect afterwards.</p></div><div class="row wrap">${learner ? '<button class="button" data-action="assign">Assign an activity ' + icon('plus') + '</button>' : ''}${learner && availableBooks.length ? '<button class="button secondary" data-action="assign-reading">Assign reading ' + icon('book') + '</button>' : ''}</div></div>${aiSummary ? `<section class="card mb"><h2 class="mb">AI Tutor & adaptive summary</h2><p class="small muted">Tutor sessions: ${aiSummary.total_sessions} · Recommendations: ${(aiSummary.recommendations || []).length} · Study plans: ${(aiSummary.study_plans || []).length}. Private conversation transcripts remain private to the learner.</p></section>` : ''}<section class="card mb"><h2 class="mb">Weekly curriculum plan & homework</h2><p class="small muted mb">Week 1 objectives completed: ${planDone} / ${planItems.length} · Completed textbook lessons: ${completedLessons.length} · Homework items: ${hwList.length}</p>${hwList.length ? `<div class="stack mb">${hwList.map(hw => `<div class="activity-row"><span class="tag ${subjectInfo(hw.subject).color}">${esc(hw.subject)}</span><div class="activity-info"><strong>${esc(hw.title)}</strong><p class="small muted">Week ${hw.week_number} · ${esc(hw.status)}</p></div>${hw.status === 'submitted' ? `<button class="button secondary" type="button" data-action="review-hw" data-id="${esc(hw.id)}">Mark reviewed</button>` : ''}</div>`).join('')}</div>` : ''}${assignedBooks.length ? `<div class="stack">${assignedBooks.map(ar => `<div class="activity-row"><span class="tag">${esc(ar.subject)}</span><div class="activity-info"><strong>${esc(ar.book_title)}</strong></div><span class="tag ${ar.status === 'completed' ? 'green' : 'amber'}">${esc(ar.status)}</span></div>`).join('')}</div>` : '<p class="small muted">No textbook reading assigned yet.</p>'}</section><section class="card mb"><h2 class="mb">Assigned activities</h2>${b.assignments?.length ? `<div class="data-table-wrap"><table><thead><tr><th>Learner</th><th>Activity</th><th>Due</th><th>Note</th><th>Status</th></tr></thead><tbody>${b.assignments.map(a => `<tr><td>${esc(learners.find(l => l.id === a.learner_id)?.display_name || a.learner_name || 'Learner')}</td><td>${esc(a.paper_title || b.papers.find(p => p.id === a.paper_id)?.title || 'Activity')}</td><td>${a.due_date ? date(a.due_date) : 'At their own pace'}</td><td>${esc(a.note)}</td><td><span class="tag ${a.completed_at ? 'green' : 'amber'}">${a.completed_at ? 'Completed' : 'Assigned'}</span></td></tr>`).join('')}</tbody></table></div>` : empty('One clear activity is plenty', 'Assign a short activity when your learner is ready.')}</section><h2 class="mb">Available activities</h2><div class="grid2">${(b.papers || []).map(p => `<article class="card activity-choice-card"><span class="tag">${esc(p.subject)}</span><h3 class="mt">${esc(p.title)}</h3><p class="small mt">${esc(p.question_count)} questions · ${esc(p.description || 'Practice at a comfortable pace, or choose the agreed timed mode.')}</p><button class="button secondary small mt" data-action="assign">Choose for a learner ${icon('arrow')}</button></article>`).join('')}</div>`;
    actions['review-hw'] = async btn => {
      await ctx.rpc('review_homework_assignment', { p_homework_id: btn.dataset.id, p_status: 'reviewed' });
      toast('Homework marked reviewed.');
      await ctx.refresh();
    };
    if (learner && availableBooks.length) {
      actions['assign-reading'] = () => modal('Assign textbook reading', `<form class="form"><label class="field"><span>Book</span><select name="book_id" required>${availableBooks.map(bk => `<option value="${esc(bk.id)}">${esc(bk.subject)} · Book ${bk.book_number}: ${esc(bk.title)}</option>`).join('')}</select></label>${field('Due date (optional)', 'due_at', 'date')}${errorOutput()}<button class="button" type="submit">Assign reading</button></form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            await ctx.rpc('assign_book_reading', { p_learner_id: learner.id, p_book_id: fd.get('book_id'), p_due_at: fd.get('due_at') || null });
            close();
            toast('Reading assigned.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  } else if (page === 'access') {
    title = 'People and access';
    const access = await ctx.rpc('get_relationships');
    const guardian = b.profile?.role === 'parent';
    content = `<div class="page-head"><div><span class="eyebrow">Private by default</span><h1 class="mt">People &amp; access</h1><p>Only active, authorised relationships can access a learner’s records.</p></div>${guardian && learner ? '<button class="button" data-action="invite">Invite a grown-up ' + icon('plus') + '</button>' : ''}</div><section class="card mb"><h2 class="mb">Parents & guardians</h2>${access.parents?.length ? `<div class="activity-list">${access.parents.map(p => `<div class="activity-row"><span class="account-avatar">${icon('users')}</span><div class="activity-info"><h3>${esc(p.display_name)}</h3><p>${esc(learners.find(l => l.id === p.learner_id)?.display_name || 'Learner')} · ${esc(p.relationship || 'Parent/guardian')}</p></div><span class="tag green">${esc(p.status || 'Active')}</span>${guardian && p.parent_id !== b.profile?.id ? `<button class="button secondary small" data-action="revoke-parent" data-id="${esc(p.parent_id)}" data-learner="${esc(p.learner_id)}">Revoke</button>` : ''}</div>`).join('')}</div>` : '<p class="small">No additional parent relationships to show.</p>'}</section><section class="card mb"><h2 class="mb">Tutor grants</h2>${access.grants?.length ? access.grants.map(g => `<div class="activity-row"><div class="activity-info"><h3>${esc(g.display_name || g.tutor_name || 'Authorised tutor')}</h3><p>${esc(learners.find(l => l.id === g.learner_id)?.display_name || 'Learner')} · ${esc(g.status || 'active')}</p></div>${guardian && g.status !== 'revoked' ? `<button class="button secondary small" data-action="revoke-tutor" data-id="${esc(g.id)}">Revoke access</button>` : `<span class="tag">${esc(g.status || 'Active')}</span>`}</div>`).join('') : empty('No tutor access granted', 'Create a private invitation when a trusted tutor needs access.')}</section><section class="card mb"><h2 class="mb">Invitations</h2>${access.invitations?.length ? access.invitations.map(i => `<div class="activity-row"><div class="activity-info"><h3>${esc(i.email)}</h3><p>${esc(i.kind)} · expires ${date(i.expires_at)} · ${i.accepted_at ? 'accepted' : i.revoked_at ? 'revoked' : 'pending'}</p></div>${guardian && !i.accepted_at && !i.revoked_at ? `<button class="button secondary small" data-action="revoke-invite" data-id="${esc(i.id)}">Revoke link</button>` : ''}</div>`).join('') : '<p class="small">No pending invitations.</p>'}</section><section class="card"><h2 class="mb">Optional nickname challenges</h2><p class="small mb">Participation starts off. No real names, school names or contact details belong in public nicknames.</p>${(guardian ? learners : []).map(l => `<div class="activity-row">${avatar(l.avatar, 'tiny')}<div class="activity-info"><h3>${esc(l.display_name)}</h3><p>${(b.leaderboard_preferences || []).find(p => p.learner_id === l.id)?.opt_in ? 'Opted in with an approved nickname' : 'Participation off'}</p></div><button class="button secondary small" data-action="competition" data-id="${esc(l.id)}">Manage</button></div>`).join('')}</section>`;
  } else if (page === 'accept') {
    title = 'Accept a private invitation';
    const token = query.get('token') || sessionStorage.getItem('myrank.pendingInvite') || '';
    content = `<div class="page-head"><div><span class="eyebrow">A trusted connection</span><h1 class="mt">Join a learner’s support circle.</h1><p>You must be signed in using the invited email. The server checks the recipient and expiry before granting access.</p></div></div><section class="card"><form id="accept-invite-form" class="form"><label class="field"><span>Private invitation token</span><input name="token" required value="${esc(token)}" autocomplete="off"></label>${errorOutput()}<button type="submit" class="button">Accept invitation ${icon('check')}</button></form></section>`;
    mount = root => {
      const f = root.querySelector('form');
      f.onsubmit = async e => {
        e.preventDefault();
        busy(f, true);
        try {
          await ctx.rpc('accept_relationship_invite', {
            p_token: new FormData(f).get('token')
          });
          sessionStorage.removeItem('myrank.pendingInvite');
          ctx.state.boot = null;
          toast('Your authorised learner connection is active.');
          ctx.navigate('adult/home');
        } catch (error) {
          formError(f, ctx.error(error));
          busy(f, false);
        }
      };
    };
  } else if (page === 'printing' || page === 'print') {
    const result = await printView(ctx, query, learner);
    title = result.title;
    content = result.content;
    actions = {
      ...actions,
      ...result.actions
    };
    mount = result.mount;
  } else if (page === 'discovery') {
    const view = await schoolDiscoveryView(ctx, learner, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
    mount = view.mount;
  } else if (page === 'school') {
    const view = await schoolProfileView(ctx, learner, route.split('/')[2]);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'compare') {
    const view = await schoolComparisonView(ctx, learner);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'applications') {
    const view = await schoolApplicationsView(ctx, learner);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'support') {
    const view = await parentSupportView(ctx, learner, query);
    title = view.title;
    content = view.content;
    mount = view.mount;
  } else if (page === 'ops') {
    const view = await opsDashboardView(ctx);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'exam-intel') {
    const view = await examIntelligenceView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'schools-admin') {
    const view = await adminSchoolsView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'books') {
    const view = await booksAdminView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'curriculum') {
    const view = await curriculumAdminView(ctx, query);
    title = view.title;
    content = view.content;
    Object.assign(actions, view.actions || {});
  } else if (page === 'admin') {
    const result = await adminView(ctx);
    title = result.title;
    content = result.content;
    actions = {
      ...actions,
      ...result.actions
    };
  } else {
    title = 'Help and privacy';
    content = helpContent(ctx, learner);
    actions['privacy-request'] = button => privacyRequest(ctx, button.dataset.kind, learner?.id);
  }
  actions['pilot-participation'] = button => pilotParticipation(ctx, button.dataset.id || learner?.id);
  actions['record-context'] = button => recordContext(ctx, button.dataset.attempt);
  actions['review-process'] = button => reviewProcess(ctx, button.dataset.attempt, button.dataset.question);
  actions['review-offline'] = button => verifyOffline(ctx, button.dataset.id);
  actions['verify-offline'] = button => verifyOffline(ctx, button.dataset.id);
  actions['revoke-tutor'] = button => revokeDialog(ctx, 'revoke_tutor_grant', {
    p_grant_id: button.dataset.id
  });
  actions['revoke-invite'] = button => revokeDialog(ctx, 'revoke_relationship_invite', {
    p_invite_id: button.dataset.id
  });
  actions['revoke-parent'] = button => revokeDialog(ctx, 'revoke_parent_link', {
    p_learner_id: button.dataset.learner,
    p_parent_id: button.dataset.id
  });
  return {
    title,
    html: adultShell(ctx, content, page === 'print' ? 'printing' : page === 'pilot' ? 'models' : page),
    actions,
    mount
  };
}
function revokeDialog(ctx, name, args) {
  modal('Revoke this access?', `<p>This relationship or invitation will no longer allow access to the learner. Existing historical learning records are preserved.</p><p class="form-error" role="alert" hidden></p><div class="form-actions mt"><button class="button danger" id="confirm-revoke">Revoke access</button></div>`, (d, close) => {
    d.querySelector('#confirm-revoke').onclick = async e => {
      e.target.disabled = true;
      try {
        await ctx.rpc(name, args);
        close();
        toast('Access revoked.');
        await ctx.refresh();
      } catch (error) {
        d.querySelector('[role=alert]').hidden = false;
        d.querySelector('[role=alert]').textContent = ctx.error(error);
        e.target.disabled = false;
      }
    };
  });
}
async function printView(ctx, query, learner) {
  const b = ctx.state.boot,
    manifestId = query.get('manifest');
  if (!manifestId) return {
    title: 'Printable papers',
    content: `<div class="page-head"><div><span class="eyebrow">One paper. One clear reference.</span><h1 class="mt">Printable papers</h1><p>Create an identifiable A4 assessment and its matching answer pack. Paper results are entered manually and verified by an authorised adult.</p></div></div><section class="card"><h2 class="mb">Create a standard paper</h2><form id="print-form" class="form"><label class="field"><span>Activity</span><select name="paper" required>${b.papers.map(p => `<option value="${esc(p.id)}">${esc(p.title)} · ${esc(p.question_count)} questions</option>`).join('')}</select></label><p class="small">The paper reference keeps the exact question versions and order. The answer pack stays in the grown-up space.</p>${errorOutput()}<button type="submit" class="button">Create paper & answer pack ${icon('print')}</button></form></section><section class="card mt"><h3>Record a paper you already created</h3><p class="small mt">Open its saved reference to view the exact paper and record a result.</p><form id="open-print-form" class="form mt">${field('Paper reference', 'manifest', 'text', 'required placeholder="Paper reference UUID"')}<button class="button secondary" type="submit">Open paper reference ${icon('arrow')}</button></form></section>`,
    actions: {},
    mount(root) {
      const f = root.querySelector('#print-form');
      f.onsubmit = async e => {
        e.preventDefault();
        busy(f, true);
        try {
          const data = await ctx.rpc('create_print_manifest', {
            p_paper_id: new FormData(f).get('paper')
          });
          ctx.navigate(`adult/print?manifest=${data.manifest.id}`);
        } catch (error) {
          formError(f, ctx.error(error));
          busy(f, false);
        }
      };
      root.querySelector('#open-print-form').onsubmit = e => {
        e.preventDefault();
        ctx.navigate(`adult/print?manifest=${encodeURIComponent(new FormData(e.target).get('manifest').trim())}`);
      };
    }
  };
  const data = await ctx.rpc('get_print_manifest', {
    p_manifest_id: manifestId
  });
  const m = data.manifest,
    questions = m.content_manifest || [],
    isKey = query.get('key') === '1';
  return {
    title: isKey ? 'Matching answer pack' : 'Printable paper',
    content: `<div class="page-head no-print"><div><span class="eyebrow">Standard A4 template · ${esc(m.template_version)}</span><h1 class="mt">${isKey ? 'The matching answer pack.' : 'Your paper is ready.'}</h1><p>Reference ${esc(m.id)} · exact content snapshot created ${date(m.created_at)}</p></div><a class="button secondary" href="#adult/printing">Create another paper</a></div><div class="print-toolbar"><button class="button" data-action="print">Print ${isKey ? 'answer pack' : 'assessment'} ${icon('print')}</button><a class="button secondary" href="#adult/print?manifest=${esc(m.id)}${isKey ? '' : '&key=1'}">${isKey ? 'View assessment' : 'View matching answer pack'}</a>${learner ? `<button class="button secondary" data-action="record-paper-result">Record a result</button>` : ''}</div><article class="print-page"><header class="print-head"><h1>${esc(m.title)}${isKey ? ' · Answer pack' : ''}</h1><p class="print-meta">MyRank · Standard A4 ${isKey ? 'answer pack' : 'assessment'}<br>Paper reference: ${esc(m.id)}<br>Template: ${esc(m.template_version)} · ${esc(m.max_score)} marks · ${date(m.created_at)}</p>${!isKey ? '<p class="print-meta">Learner: ____________________________ &nbsp; Date: ___________________<br>Read each question carefully. Circle one answer. You may use the space below for working.</p>' : '<p class="print-meta">For authorised grown-ups. Check the paper reference and question order before marking. Record the actual marks, then verify the result separately.</p>'}</header>${isKey ? (data.answer_pack || []).map(a => `<section class="print-question"><h3>${esc(a.position)}. ${esc(a.stem)}</h3><p><strong>Answer: ${esc(a.correct_answer)}</strong></p><p>${esc(a.explanation)}</p></section>`).join('') : questions.map((q, i) => `<section class="print-question"><h3>${esc(q.position || i + 1)}. ${esc(q.stem)}</h3>${(q.options || []).map(o => `<p class="print-option">${esc(o.id)}. ${esc(o.text)}</p>`).join('')}<div class="print-workings" aria-label="Space for working"></div></section>`).join('')}<footer class="print-meta">End of ${isKey ? 'answer pack' : 'assessment'} · ${esc(m.id)} · This paper provides learning evidence, not a national standardised score.</footer></article>`,
    actions: {
      'record-paper-result': () => recordOffline(ctx, m, learner?.id)
    },
    mount: null
  };
}
function recordOffline(ctx, manifest, learnerId) {
  modal('Record this paper’s answers', `<p class="small mb">Reference ${esc(manifest.id)}. Enter the child’s actual choice for each question. The platform marks these against this exact paper’s key; a separate adult verification is still required.</p><form class="form">${learnerSelect(ctx.state.boot, learnerId)}<div class="offline-answer-entry">${manifest.content_manifest.map((q, i) => `<label class="field"><span>${i + 1}. ${esc(q.stem)}</span><select name="answer-${esc(q.id)}"><option value="">Left blank</option>${q.options.map(o => `<option value="${esc(o.id)}">${esc(o.id)}. ${esc(o.text)}</option>`).join('')}</select></label>`).join('')}</div><label class="field"><span>Marking context</span><textarea name="note" maxlength="500" placeholder="Who entered these answers, and any help or interruptions."></textarea></label>${errorOutput()}<button class="button" type="submit">Save answers for verification ${icon('check')}</button></form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        data = new FormData(f);
      busy(f, true);
      try {
        await ctx.rpc('record_offline_answers', {
          p_learner_id: data.get('learner'),
          p_manifest_id: manifest.id,
          p_answers: manifest.content_manifest.map(q => ({
            question_version_id: q.id,
            answer: data.get('answer-' + q.id) || null
          })),
          p_note: data.get('note') || ''
        });
        close();
        ctx.state.boot = null;
        toast('Question-level paper answers saved. Adult verification is the next step.');
        ctx.navigate(`adult/progress?learner=${data.get('learner')}&tab=history`);
      } catch (error) {
        formError(f, ctx.error(error));
        busy(f, false);
      }
    };
  });
}
async function adminView(ctx) {
  const data = await ctx.rpc('get_admin_overview');
  return {
    title: 'Administration',
    content: `<div class="page-head"><div><span class="eyebrow">Restricted administration</span><h1 class="mt">Accounts &amp; platform records</h1><p>Account, relationship and result visibility for authorised administrators. Sensitive actions are audited.</p></div></div><div class="grid4 mb">${Object.entries(data.counts || {}).map(([label, value]) => `<div class="stat"><strong>${esc(value)}</strong><span>${esc(label)}</span></div>`).join('')}</div><section class="card mb"><h2 class="mb">Accounts</h2><div class="data-table-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Created</th><th>Status</th><th>Action</th></tr></thead><tbody>${(data.accounts || []).map(a => `<tr><td>${esc(a.display_name)}</td><td>${esc(a.role)}</td><td>${date(a.created_at)}</td><td><span class="tag ${a.disabled_at ? 'red' : 'green'}">${a.disabled_at ? 'Disabled' : 'Active'}</span></td><td>${a.id !== ctx.state.boot.profile.id ? `<button class="button secondary small" data-action="set-account" data-id="${esc(a.id)}" data-disabled="${a.disabled_at ? 'false' : 'true'}">${a.disabled_at ? 'Restore' : 'Disable'}</button>` : 'Your account'}</td></tr>`).join('')}</tbody></table></div><p class="small mt">Staff role elevation is deliberately outside the browser interface. Use the controlled, documented provisioning procedure.</p></section><section class="card mb"><h2 class="mb">Relationships</h2><div class="data-table-wrap"><table><thead><tr><th>Learner</th><th>Adult</th><th>Relationship</th><th>Status</th></tr></thead><tbody>${[...(data.links || []), ...(data.grants || [])].map(l => `<tr><td>${esc((data.learners || []).find(x => x.id === l.learner_id)?.display_name || l.learner_id)}</td><td>${esc((data.accounts || []).find(x => x.id === (l.parent_id || l.tutor_id))?.display_name || l.parent_id || l.tutor_id)}</td><td>${esc(l.relationship || 'Tutor')}</td><td>${esc(l.status || 'Active')}</td></tr>`).join('') || '<tr><td colspan="4">No relationships recorded.</td></tr>'}</tbody></table></div></section><section class="card mb"><h2 class="mb">Recent results</h2>${activityRows(data.results || [], data.learners || [], false) || '<p class="small">No result records yet.</p>'}</section><section class="card mb"><h2 class="mb">Privacy requests</h2><div class="data-table-wrap"><table><thead><tr><th>Reference</th><th>Kind</th><th>Status</th><th>Requested</th></tr></thead><tbody>${(data.privacy_requests || []).map(r => `<tr><td>${esc(r.id)}</td><td>${esc(r.kind)}</td><td>${esc(r.status)}</td><td>${date(r.created_at)}</td></tr>`).join('') || '<tr><td colspan="4">No requests recorded.</td></tr>'}</tbody></table></div><p class="small mt">A request is not a completed erasure. Follow the controller’s identity checks, retention instructions and response procedure.</p></section><section class="card"><h2 class="mb">Audit events</h2><div class="data-table-wrap"><table><thead><tr><th>When</th><th>Action</th><th>Target</th></tr></thead><tbody>${(data.audit || []).map(a => `<tr><td>${date(a.occurred_at || a.created_at)}</td><td>${esc(a.action)}</td><td>${esc(a.target_id || a.target)}</td></tr>`).join('') || '<tr><td colspan="3">No audit events to display.</td></tr>'}</tbody></table></div></section>`,
    actions: {
      'set-account': button => {
        const disabled = button.dataset.disabled === 'true';
        modal(`${disabled ? 'Disable' : 'Restore'} this account?`, `<p>${disabled ? 'This account will lose platform access. Historical learning records remain available to authorised people.' : 'The account will regain its previously authorised access.'}</p><p class="form-error" role="alert" hidden></p><button class="button ${disabled ? 'danger' : ''} mt" id="confirm-account">${disabled ? 'Disable' : 'Restore'} account</button>`, (d, close) => {
          d.querySelector('#confirm-account').onclick = async e => {
            e.target.disabled = true;
            try {
              await ctx.rpc('set_account_disabled', {
                p_profile_id: button.dataset.id,
                p_disabled: disabled
              });
              close();
              toast('Account status updated.');
              await ctx.refresh();
            } catch (error) {
              d.querySelector('[role=alert]').hidden = false;
              d.querySelector('[role=alert]').textContent = ctx.error(error);
              e.target.disabled = false;
            }
          };
        });
      }
    }
  };
}
function helpContent(ctx, learner) {
  return `<div class="page-head"><div><span class="eyebrow">Understand the evidence</span><h1 class="mt">Help &amp; privacy</h1><p>A few practical answers for the grown-ups supporting each learner.</p></div></div><div class="grid2"><section class="help-grid"><details class="help-item" open><summary>What does a score mean?</summary><p>It is the raw mark from the saved answers in a particular activity. Question count, date, mode and help used provide context. It does not establish national standing, exam readiness or mastery.</p></details><details class="help-item"><summary>How does the child’s space stay separate?</summary><p>Opening a child’s space signs out the adult session in this tab. A separate limited token permits only that learner’s supported learning actions. Family settings require a new adult sign-in.</p></details><details class="help-item"><summary>Why are paper results separate?</summary><p>They are manually entered and explicitly verified by an authorised adult against an identifiable paper and matching key. They are labelled offline evidence; no automated scanning or online proctoring is implied.</p></details><details class="help-item"><summary>Are AI questions published automatically?</summary><p>No. The agreed text question type must go through draft, review, approval and a separate publication step. Provider availability does not change the human review requirement.</p></details><details class="help-item"><summary>What is the best next activity?</summary><p>Start with a manageable task in an appropriate subject. Review its actual answers and explanations. A fresh related question can provide new evidence; reading an explanation alone cannot.</p></details></section><section class="card"><h2 class="mb">Your learner’s data</h2><p class="small">TAGMATIX360 LTD is the controller. Contact <a href="mailto:Naresh@tagmatix360.com">Naresh@tagmatix360.com</a> for access, correction, deletion, technical help or privacy concerns. Read the <a href="/privacy.html">Privacy Notice</a> and <a href="/privacy-child.html">explanation for children</a>. Optional timing and visibility observations are off.</p>${learner && ctx.state.boot?.profile?.role === 'parent' ? `<p class="small mt">Selected learner: <strong>${esc(learner.display_name)}</strong></p><div class="stack mt"><button class="button secondary" data-action="export-data" data-id="${esc(learner.id)}">Download authorised learner records ${icon('arrow')}</button><button class="button secondary" data-action="privacy-request" data-kind="delete">Request deletion review</button>${ctx.settings.learningPilotEnabled && ctx.state.boot?.profile?.role === 'parent' ? `<button class="button ghost" data-action="pilot-participation" data-id="${esc(learner.id)}">Optional learning-model pilot</button>` : ''}</div><p class="small mt">Downloads may contain personal data. Store them securely and share only with authorised recipients. A deletion request begins a review; it does not immediately erase data.</p>` : notice(ctx.state.boot?.profile?.role === 'parent' ? 'Add or select a learner to access learner-specific data tools.' : 'Guardian-only learner exports and deletion requests are managed by the linked parent. Contact the controller for your own information or to report a correction.')}<hr class="divider"><h3>Need technical help?</h3><p class="small mt">Tell your service contact what you were doing and the time of the issue. Never send passwords, tokens or API keys.</p>${ctx.settings.supportEmail ? `<a class="button secondary mt" href="mailto:${esc(ctx.settings.supportEmail)}">Contact support ${icon('mail')}</a>` : '<p class="risk-note mt">The operator’s approved support address and final privacy wording must be configured before inviting real families.</p>'}<button class="button ghost mt" data-action="settings">Reading preferences ${icon('settings')}</button></section></div>`;
}
function privacyRequest(ctx, kind, learnerId) {
  modal('Request a privacy review', `<p>This records a ${esc(kind)} request for the operator to review under their identity checks, retention instructions and legal obligations. It does not immediately remove learning records or backups.</p><p class="form-error" role="alert" hidden></p><button class="button mt" id="confirm-privacy">Record request</button>`, (d, close) => {
    d.querySelector('#confirm-privacy').onclick = async e => {
      e.target.disabled = true;
      try {
        const result = await ctx.rpc('request_privacy_action', {
          p_kind: kind,
          p_learner_id: learnerId || null
        });
        close();
        toast(`Request recorded. Reference: ${result.id}`);
      } catch (error) {
        d.querySelector('[role=alert]').hidden = false;
        d.querySelector('[role=alert]').textContent = ctx.error(error);
        e.target.disabled = false;
      }
    };
  });
}
