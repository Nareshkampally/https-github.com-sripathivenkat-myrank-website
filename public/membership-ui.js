import { esc, date } from './ui.js';

const FEATURE_LABELS = [
  ['practice_questions', 'Practice questions'],
  ['homework', 'Homework & planner'],
  ['ai_tutor', 'AI Tutor access'],
  ['progress_reports', 'Parent progress reports'],
  ['digital_textbooks', '16 Digital textbooks'],
  ['mock_exams', 'Timed mock examinations'],
  ['parent_intelligence', 'Parent intelligence insights']
];

export function renderPlanComparison(plans = [], currentPlanId = 'starter') {
  return `<section class="card" aria-labelledby="plan-comparison-heading">
    <div class="row between wrap">
      <div>
        <span class="eyebrow">MyRank Memberships</span>
        <h2 id="plan-comparison-heading" class="mt">Compare Plans</h2>
      </div>
      <span class="tag amber">Live payments disabled</span>
    </div>
    <p class="small muted mt">Only implemented platform features are listed. No live Stripe charges are active.</p>
    <div class="grid3 mt">
      ${plans.map(p => {
        const ent = p.entitlements || {};
        const isCurrent = p.id === currentPlanId;
        const price = p.plan_type === 'trial'
          ? `${p.trial_days || 7}-day trial (no payment)`
          : `£${Number(p.monthly_price_gbp).toFixed(2)}/mo · £${Number(p.annual_price_gbp || 0).toFixed(2)}/yr`;
        return `<article class="card${isCurrent ? ' reader-example' : ''}">
          <div class="row between wrap">
            <h3>${esc(p.display_name)}</h3>
            ${isCurrent ? '<span class="tag green">Current plan</span>' : ''}
          </div>
          <p class="mt"><strong>${esc(price)}</strong></p>
          <p class="small muted mt">${esc(p.description)}</p>
          <p class="small mt"><strong>Up to ${esc(p.max_learners)} learner${Number(p.max_learners) === 1 ? '' : 's'}</strong> · ${esc(p.ai_daily_requests)} AI requests/day (${esc(p.ai_monthly_requests)}/month)</p>
          <ul class="mt">
            ${FEATURE_LABELS.map(([key, label]) => `<li class="small">${ent[key] ? '✓' : '—'} ${esc(label)}</li>`).join('')}
          </ul>
        </article>`;
      }).join('')}
    </div>
  </section>`;
}

export function renderParentSubscriptionCard(summary) {
  const sub = summary?.subscription || {};
  const plan = summary?.plan || {};
  const statusNotes = [];
  if (sub.status === 'trialing' && sub.trial_end) statusNotes.push(`Trial expires ${date(sub.trial_end)}.`);
  if (sub.cancel_at_period_end && sub.current_period_end) statusNotes.push(`Cancellation effective ${date(sub.current_period_end)} — access retained until paid-through date.`);
  if (sub.status === 'past_due') statusNotes.push('Payment failed — please review billing status.');
  if (sub.status === 'grace_period' && sub.grace_period_end) statusNotes.push(`Grace period ends ${date(sub.grace_period_end)}.`);
  return `<section class="card" aria-labelledby="my-membership-heading">
    <div class="row between wrap">
      <div>
        <span class="eyebrow">Membership &amp; Billing</span>
        <h2 id="my-membership-heading" class="mt">${esc(plan.display_name || 'Starter')} Plan</h2>
      </div>
      <span class="tag ${sub.status === 'active' || sub.status === 'trialing' ? 'green' : 'amber'}">${esc(sub.status || 'trialing')}</span>
    </div>
    <div class="grid3 mt">
      <div class="stat"><strong>${esc(summary?.linked_learners ?? 0)} / ${esc(summary?.max_learners ?? 1)}</strong><span>Linked learners</span></div>
      <div class="stat"><strong>${esc(summary?.ai_limits?.daily_requests ?? 0)} / day</strong><span>AI Tutor limit</span></div>
      <div class="stat"><strong>${sub.current_period_end ? date(sub.current_period_end) : (sub.trial_end ? date(sub.trial_end) : 'No renewal')}</strong><span>${sub.current_period_end ? 'Paid-through date' : 'Trial expiry'}</span></div>
    </div>
    ${statusNotes.map(n => `<p class="small mt">${esc(n)}</p>`).join('')}
    <p class="small muted mt">Live payments are currently disabled. Billing changes run safely without charging any card.</p>
  </section>`;
}

export function renderAdminCommercialPanel(dashboard) {
  const s = dashboard?.subscriptions_by_status || {};
  return `<section class="card" aria-labelledby="admin-commercial-heading">
    <div class="row between wrap">
      <div>
        <span class="eyebrow">Commercial Platform · Synthetic Mode</span>
        <h2 id="admin-commercial-heading" class="mt">Subscriptions &amp; Entitlements</h2>
      </div>
      <span class="tag amber">Stripe not connected</span>
    </div>
    <div class="grid4 mt">
      <div class="stat"><strong>${esc(s.active ?? 0)}</strong><span>Active</span></div>
      <div class="stat"><strong>${esc(s.trialing ?? 0)}</strong><span>Trialing</span></div>
      <div class="stat"><strong>${esc(s.past_due ?? 0)}</strong><span>Past due</span></div>
      <div class="stat"><strong>${esc(s.cancelled ?? 0)}</strong><span>Cancelled</span></div>
    </div>
  </section>`;
}
