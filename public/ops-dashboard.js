import { esc, empty } from './ui.js';

export async function opsDashboardView(ctx) {
  if (ctx.state.boot?.profile?.role !== 'admin') {
    return {
      title: 'Operations',
      content: empty('Administrator access required', 'Only platform administrators can view operational health metrics.'),
      actions: {}
    };
  }

  const ops = await ctx.rpc('admin_get_operations_dashboard', {});
  const ai = ops.ai_usage || {};
  const flags = ops.feature_flags || [];

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Production Readiness & Observability</span>
        <h1 class="mt">Operations dashboard</h1>
        <p class="small">Live database, AI usage, privacy queue and feature-flag telemetry (no private student transcripts).</p>
      </div>
    </div>

    <div class="grid4 mt">
      <div class="stat"><strong>${ops.accounts_total}</strong><span>Accounts</span></div>
      <div class="stat"><strong>${ops.learners_total}</strong><span>Learners</span></div>
      <div class="stat"><strong>${ops.attempts_submitted}</strong><span>Submitted attempts</span></div>
      <div class="stat"><strong>${ops.privacy_requests_open}</strong><span>Open privacy requests</span></div>
    </div>

    <div class="grid2 mt">
      <section class="card">
        <h2>AI Usage & Cost Controls</h2>
        <ul class="stack small mt">
          <li>Total AI events: <strong>${ai.total_events || 0}</strong></li>
          <li>Input tokens: <strong>${ai.input_tokens || 0}</strong> · Output tokens: <strong>${ai.output_tokens || 0}</strong></li>
          <li>Estimated provider cost: <strong>\$${Number(ai.estimated_cost_usd || 0).toFixed(4)}</strong></li>
          <li>Safety / injection blocks: <strong>${ai.safety_events || 0}</strong></li>
        </ul>
      </section>

      <section class="card">
        <h2>Security & Feature Flags</h2>
        <p class="small muted">Active child sessions: ${ops.active_child_sessions} · Audit events (24h): ${ops.recent_audit_count_24h}</p>
        <div class="stack mt small">
          ${flags.map(f => `<div class="row spread"><span>${esc(f.name)}</span><span class="tag ${f.enabled ? 'green' : 'amber'}">${f.enabled ? 'Enabled' : 'Disabled'}</span></div>`).join('')}
        </div>
      </section>
    </div>
  `;

  return { title: 'Operations dashboard', content, actions: {} };
}
