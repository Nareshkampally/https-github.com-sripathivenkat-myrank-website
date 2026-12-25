import { esc, icon, avatar, date, notice } from './ui.js';
const report = l => `#adult/progress?learner=${encodeURIComponent(l.id)}`;
const link = (href, symbol, title, description) => `<a class="staff-link" href="${href}">${icon(symbol)}<div><strong>${title}</strong><p>${description}</p></div>${icon('arrow')}</a>`;
const stat = (value, label) => `<div class="stat"><strong>${esc(value)}</strong><span>${label}</span></div>`;
export async function staffOverview(ctx, b) {
  const admin = b.profile?.role === 'admin',
    editor = b.profile?.role === 'editor';
  const name = esc((b.profile?.display_name || 'there').split(' ')[0]);
  const learners = b.learners || [],
    assignments = (b.assignments || []).filter(a => !a.completed_at);
  if (admin) {
    const data = await ctx.rpc('get_admin_overview');
    const requests = (data.privacy_requests || []).filter(r => !['completed', 'closed', 'rejected', 'resolved'].includes(r.status));
    return `<div class="page-head"><div><span class="eyebrow">Administration</span><h1 class="mt">Your platform overview</h1><p>Welcome back, ${name}. Manage content, people and recorded activity.</p></div><a class="button" href="#adult/editorial">${icon('edit')}Open question studio</a></div>
      <section class="staff-banner admin"><div><h2>Good content. Clear oversight.</h2><p>Review question versions before publication, manage account access and follow up on recorded requests.</p></div>${icon('shield')}</section>
      <section class="grid4" aria-label="Platform totals">${stat(data.counts?.accounts ?? 0, 'Adult accounts')}${stat(data.counts?.learners ?? 0, 'Learner profiles')}${stat(data.counts?.questions ?? 0, 'Question versions')}${stat(data.counts?.attempts ?? 0, 'Started activities')}</section>
      <div class="staff-grid"><section class="card"><div class="card-title"><h2>Your workspaces</h2></div>${link('#adult/editorial', 'edit', 'Question studio', 'Create, review and publish approved question versions.')}${link('#adult/admin', 'users', 'People & platform records', 'Review accounts, learner links and results.')}${link('#adult/admin', 'shield', 'Requests & audit history', 'Review ' + requests.length + ' open privacy ' + (requests.length === 1 ? 'request' : 'requests') + ' and recorded operations.')}</section>
      <section class="card"><div class="card-title"><h2>Recent accounts</h2><a class="small" href="#adult/admin">View all</a></div>${(data.accounts || []).slice(0, 5).map(p => `<div class="staff-account-row"><span class="account-avatar" aria-hidden="true">${esc(p.display_name?.slice(0, 1) || '?')}</span><div><h3>${esc(p.display_name)}</h3><p>${date(p.created_at)}</p></div><span class="tag">${esc(p.role)}</span></div>`).join('') || '<p class="small">No accounts recorded yet.</p>'}</section></div>`;
  }
  if (editor) {
    return `<div class="page-head"><div><span class="eyebrow">Content workspace</span><h1 class="mt">Your editorial desk</h1><p>Welcome back, ${name}. Keep every question clear, accurate and ready for review.</p></div><a class="button" href="#adult/editorial">Open question studio ${icon('arrow')}</a></div><section class="staff-banner admin"><div><h2>From first draft to approved activity.</h2><p>Create a question, inspect the exact version and complete the review before publishing.</p></div>${icon('edit')}</section><section class="card">${link('#adult/editorial', 'book', 'Question library', 'Inspect drafts, review records and published content.')}${link('#adult/printing', 'print', 'Paper workspace', 'Prepare the approved print template and answer pack.')}</section>`;
  }
  return `<div class="page-head"><div><span class="eyebrow">Tutor workspace</span><h1 class="mt">Your teaching desk</h1><p>Welcome back, ${name}. A focused view of the learners you support.</p></div>${learners.length ? `<button class="button" data-action="assign" data-id="${esc(learners[0].id)}">${icon('plus')}Assign an activity</button>` : ''}</div>
    <section class="staff-banner"><div><h2>The right support, one learner at a time.</h2><p>Review saved answers, choose a manageable next activity and share encouragement.</p></div>${icon('book')}</section>
    <section class="stats-grid" aria-label="Teaching summary">${stat(learners.length, 'Linked learners')}${stat(assignments.length, 'Activities waiting')}${stat((b.recent_attempts || []).length, 'Recent results available')}</section>
    <div class="staff-grid"><section class="card"><div class="card-title"><h2>Your learners</h2><span class="tag blue">Authorised access</span></div>${learners.length ? learners.map(l => `<article class="staff-learner-row">${avatar(l.avatar)}<div class="staff-learner-info"><h3>${esc(l.display_name)}</h3><p>Year ${esc(l.year_group)} &middot; ${esc(l.stats?.completed_attempts || 0)} activities completed</p></div><div class="row"><a class="button secondary small" href="${report(l)}">View report ${icon('arrow')}</a><button class="button small" data-action="assign" data-id="${esc(l.id)}">Assign</button></div></article>`).join('') : notice('A parent or guardian needs to grant access before a learner appears here.')}</section>
    <section class="card"><div class="card-title"><h2>Teaching tools</h2></div>${link('#adult/assignments', 'book', 'Learning plan', 'Review assigned work, due dates and learner notes.')}${link('#adult/printing', 'print', 'Printable papers', 'Prepare a paper and the matching answer pack.')}${link('#adult/access', 'shield', 'People & access', 'Check your active learner relationships.')}</section></div>`;
}
