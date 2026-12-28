import { esc, empty, toast, subjectInfo } from './ui.js';

export async function contentCompletionView(ctx) {
  const role = ctx.state.boot?.profile?.role;
  if (!['admin', 'editor'].includes(role)) {
    return {
      title: 'Content completion',
      content: empty('Editorial access required', 'Only authorised administrators and editors can view curriculum and textbook completion.'),
      actions: {}
    };
  }

  const data = await ctx.rpc('admin_get_content_completion_dashboard', {});
  const curr = data.curriculum || {};
  const books = data.books || [];

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Phase 9 · Curriculum & Textbook Completion</span>
        <h1 class="mt">Content Completion & Quality Control</h1>
        <p class="small">Track 36-week 4-subject coverage, 16-book readiness and automated quality checks.</p>
      </div>
      <div class="row wrap">
        <a class="button secondary" href="#adult/curriculum">Curriculum editor</a>
        <a class="button secondary" href="#adult/books">Book management</a>
      </div>
    </div>

    <div class="grid4 mt">
      <div class="stat"><strong>${curr.total_weeks || 0}</strong><span>Weeks configured</span></div>
      <div class="stat"><strong>${curr.weeks_with_all_4_subjects || 0} / 36</strong><span>4-subject weeks</span></div>
      <div class="stat"><strong>${curr.total_objectives || 0}</strong><span>Learning objectives</span></div>
      <div class="stat"><strong>${curr.objectives_with_lessons || 0}</strong><span>Objectives with lessons</span></div>
    </div>

    <section class="card mt">
      <h2>16 Textbooks Completion Status</h2>
      <div class="data-table-wrap mt">
        <table>
          <thead><tr><th>Subject</th><th>Book</th><th>Chapters</th><th>Lessons</th><th>Blocks</th><th>Mapped Objs</th><th>Status</th><th>Quality Check</th><th>Action</th></tr></thead>
          <tbody>
            ${books.map(bk => {
              const qc = bk.quality_check;
              return `<tr>
                <td><span class="tag ${subjectInfo(bk.subject).color}">${esc(bk.subject)}</span></td>
                <td><a href="#adult/books?book=${esc(bk.id)}"><strong>Book ${bk.book_number}: ${esc(bk.title)}</strong></a></td>
                <td>${bk.chapters}</td>
                <td>${bk.lessons}</td>
                <td>${bk.blocks}</td>
                <td>${bk.mapped_objectives}</td>
                <td><span class="tag ${bk.status === 'published' ? 'green' : 'amber'}">${esc(bk.status)}</span></td>
                <td>${qc ? `<span class="tag ${qc.passed ? 'green' : 'amber'}">${qc.score}/100</span>` : '<span class="small muted">Not checked</span>'}</td>
                <td><button class="button secondary small" type="button" data-action="qc-book" data-id="${esc(bk.id)}">Run check</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  const actions = {
    'qc-book': async btn => {
      const res = await ctx.rpc('admin_run_content_quality_check', { p_target_kind: 'book', p_target_id: btn.dataset.id });
      toast(`Quality check: ${res.score}/100 (${res.passed ? 'Passed' : 'Needs attention'}).`);
      await ctx.refresh();
    }
  };

  return { title: 'Content completion', content, actions };
}
