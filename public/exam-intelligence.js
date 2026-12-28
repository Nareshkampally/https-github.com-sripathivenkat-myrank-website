import { esc, icon, empty, modal, toast, field, errorOutput, formError, busy } from './ui.js';

const RIGHTS_OPTIONS = [
  ['original_myrank', 'Original MyRank content'],
  ['licensed_distribution', 'Licensed for student distribution'],
  ['licensed_internal', 'Licensed for internal processing only'],
  ['public_unassessed', 'Publicly accessible (rights unassessed)'],
  ['permission_required', 'Permission required'],
  ['restricted', 'Restricted'],
  ['rejected', 'Rejected']
];

export async function examIntelligenceView(ctx, query) {
  const b = ctx.state.boot;
  if (!['admin', 'editor'].includes(b?.profile?.role)) {
    return {
      title: 'Exam intelligence',
      content: empty('Editorial access required', 'Only authorised administrators and editors can access Examination Paper & Content Intelligence.'),
      actions: {}
    };
  }

  const tab = query.get('tab') || 'overview';
  const [inventory, docs, candidates, coverage, trends] = await Promise.all([
    ctx.rpc('admin_get_exam_content_inventory', {}),
    ctx.rpc('admin_list_exam_documents', {}),
    ctx.rpc('admin_list_extracted_candidates', {}),
    ctx.rpc('admin_get_curriculum_coverage', {}),
    ctx.rpc('get_exam_intelligence_trends', {})
  ]);

  const gaps = (coverage || []).filter(c => c.published_questions === 0);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">Examination Paper & Content Intelligence</span>
        <h1 class="mt">Exam Intelligence Engine</h1>
        <p class="small">Rights-governed document ingestion, question extraction, curriculum coverage and mock-paper generation.</p>
      </div>
      <div class="row wrap">
        <button class="button secondary" type="button" data-action="exam-ingest">Ingest document ${icon('plus')}</button>
        <button class="button" type="button" data-action="exam-gen-mock">Generate mock paper ${icon('check')}</button>
      </div>
    </div>

    <div class="row wrap mt">
      ${[['overview', 'Inventory & trends'], ['documents', `Documents (${docs.length})`], ['candidates', `Review queue (${candidates.filter(c => c.candidate.review_status === 'pending').length})`], ['coverage', `Curriculum gaps (${gaps.length})`]].map(([k, l]) => `<a class="tag ${tab === k ? 'blue' : ''}" href="#adult/exam-intel?tab=${k}">${esc(l)}</a>`).join('')}
    </div>

    ${tab === 'documents' ? `
      <section class="card mt">
        <h2>Ingested Examination Documents</h2>
        <div class="stack mt">
          ${docs.length ? docs.map(d => `
            <article class="card">
              <div class="row spread wrap">
                <div>
                  <span class="tag">${esc(d.subject)}</span>
                  <span class="tag ${d.rights_status === 'original_myrank' || d.rights_status === 'licensed_distribution' ? 'green' : 'amber'}">${esc(d.rights_status)}</span>
                  <span class="tag">${esc(d.processing_status)}</span>
                  <h3 class="mt">${esc(d.title)}</h3>
                  <p class="small muted">${esc(d.filename)} · ${Math.round(d.file_size_bytes / 1024)} KB${d.exam_year ? ` · ${d.exam_year}` : ''}</p>
                </div>
                <button class="button secondary" type="button" data-action="exam-extract" data-id="${esc(d.id)}">Extract questions</button>
              </div>
            </article>
          `).join('') : empty('No examination documents ingested yet', 'Upload or register an authorised document to start extraction.')}
        </div>
      </section>
    ` : tab === 'candidates' ? `
      <section class="card mt">
        <h2>Extracted Question Candidates</h2>
        <div class="stack mt">
          ${candidates.length ? candidates.map(({ candidate: c, document_title, rights_status }) => `
            <article class="card">
              <div class="row spread wrap">
                <div>
                  <span class="tag">${esc(c.detected_subject)} · ${esc(c.detected_question_type)}</span>
                  <span class="tag ${c.duplicate_status === 'unique' ? 'green' : 'amber'}">${esc(c.duplicate_status)}</span>
                  <span class="tag">Quality ${c.quality_score}/100</span>
                  <span class="tag">${esc(c.review_status)}</span>
                  <p class="mt"><strong>${esc(c.stem)}</strong></p>
                  <p class="small muted">Source: ${esc(document_title)} (Page ${c.page_number}, Rights: ${esc(rights_status)})</p>
                </div>
                ${c.review_status === 'pending' ? `
                  <div class="row wrap">
                    <button class="button" type="button" data-action="cand-promote" data-id="${esc(c.id)}">Promote to draft</button>
                    <button class="text-button" type="button" data-action="cand-reject" data-id="${esc(c.id)}">Reject</button>
                  </div>
                ` : ''}
              </div>
            </article>
          `).join('') : empty('Review queue is empty', 'Extract questions from an ingested document to review them here.')}
        </div>
      </section>
    ` : tab === 'coverage' ? `
      <section class="card mt">
        <h2>Curriculum Coverage Matrix (${coverage.length} objectives)</h2>
        <p class="small muted">${gaps.length} objective(s) currently have zero published questions.</p>
        <div class="data-table-wrap mt">
          <table>
            <thead><tr><th>Week</th><th>Subject</th><th>Objective</th><th>Published Qs</th><th>Lessons</th></tr></thead>
            <tbody>
              ${coverage.map(row => `<tr>
                <td>W${row.week_number}</td>
                <td>${esc(row.subject)}</td>
                <td>${esc(row.objective_title)}</td>
                <td><span class="tag ${row.published_questions > 0 ? 'green' : 'amber'}">${row.published_questions}</span></td>
                <td>${row.published_lessons}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    ` : `
      <div class="grid2 mt">
        <section class="card">
          <h2>Content Bank Inventory</h2>
          <ul class="stack small mt">
            <li>Published question versions: <strong>${inventory.question_versions_published}</strong> (Drafts: ${inventory.question_versions_draft})</li>
            <li>Reading passages: <strong>${inventory.passages_total}</strong> · Media assets: <strong>${inventory.media_assets_total}</strong></li>
            <li>Published papers: <strong>${inventory.papers_published}</strong></li>
            <li>Verified schools: <strong>${inventory.schools_verified}</strong> / ${inventory.schools_total}</li>
            <li>Ingested documents: <strong>${inventory.documents_ingested}</strong> · Pending candidates: <strong>${inventory.candidates_pending}</strong></li>
          </ul>
        </section>

        <section class="card">
          <h2>Observational Examination Trends</h2>
          <p class="small muted mt">${esc(trends.observation_disclaimer)}</p>
          <p class="small mt">Papers analysed: <strong>${trends.papers_analysed}</strong></p>
          <div class="stack mt small">
            ${(trends.published_question_distribution || []).map(d => `<div>${esc(d.subject)} (${esc(d.question_type)}): <strong>${d.count}</strong></div>`).join('')}
          </div>
        </section>
      </div>
    `}
  `;

  const actions = {
    'exam-ingest': () => {
      modal('Ingest examination document', `<form class="form">
        ${field('Document title', 'title', 'text', 'required placeholder="e.g. MyRank Sample Maths Paper 1"')}
        ${field('Filename', 'filename', 'text', 'required value="sample-paper.pdf"')}
        <label class="field"><span>Format</span><select name="mime_type"><option value="application/pdf">PDF</option><option value="application/vnd.openxmlformats-officedocument.wordprocessingml.document">DOCX</option><option value="text/csv">CSV</option><option value="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">XLSX</option><option value="image/png">PNG</option><option value="image/jpeg">JPG</option></select></label>
        <label class="field"><span>Subject</span><select name="subject"><option>Mathematics</option><option>English</option><option>Verbal Reasoning</option><option>Non-Verbal Reasoning</option><option>Mixed</option></select></label>
        <label class="field"><span>Rights status</span><select name="rights_status">${RIGHTS_OPTIONS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        ${field('Exam year (optional)', 'exam_year', 'number', 'min="1990" max="2100"')}
        ${errorOutput()}
        <button class="button" type="submit">Register & validate document</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fd.get('title') + fd.get('filename') + Date.now()));
            const sha256 = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
            await ctx.rpc('admin_ingest_exam_document', {
              p_title: fd.get('title'),
              p_filename: fd.get('filename'),
              p_mime_type: fd.get('mime_type'),
              p_file_size_bytes: 10240,
              p_sha256: sha256,
              p_subject: fd.get('subject'),
              p_rights_status: fd.get('rights_status'),
              p_exam_year: fd.get('exam_year') ? Number(fd.get('exam_year')) : null
            });
            close();
            toast('Document registered and validated.');
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'exam-extract': btn => {
      modal('Extract question candidates', `<form class="form">
        <label class="field"><span>Paste segmented questions (one stem per line)</span><textarea name="lines" rows="5" required placeholder="What is 15% of 200?\nFind the next number in the sequence: 3, 6, 12, 24, ..."></textarea></label>
        ${errorOutput()}
        <button class="button" type="submit">Extract & check duplicates</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const lines = String(new FormData(f).get('lines') || '').split('\n').map(s => s.trim()).filter(Boolean);
          busy(f, true);
          try {
            const res = await ctx.rpc('admin_extract_exam_candidates', {
              p_document_id: btn.dataset.id,
              p_candidates: lines.map((stem, idx) => ({ question_number: String(idx + 1), stem, page_number: 1 }))
            });
            close();
            toast(`Extracted ${res.extracted_count} candidate(s).`);
            ctx.navigate('adult/exam-intel?tab=candidates');
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    },
    'cand-promote': async btn => {
      try {
        await ctx.rpc('admin_review_extracted_candidate', { p_candidate_id: btn.dataset.id, p_action: 'promote_to_draft' });
        toast('Promoted to editorial draft.');
        await ctx.refresh();
      } catch (err) {
        toast(ctx.error(err));
      }
    },
    'cand-reject': async btn => {
      await ctx.rpc('admin_review_extracted_candidate', { p_candidate_id: btn.dataset.id, p_action: 'reject' });
      toast('Candidate rejected.');
      await ctx.refresh();
    },
    'exam-gen-mock': () => {
      modal('Generate mock paper from approved bank', `<form class="form">
        ${field('Paper title', 'title', 'text', 'required placeholder="e.g. 11+ Mathematics Timed Mock"')}
        <label class="field"><span>Subject</span><select name="subject"><option>Mathematics</option><option>English</option><option>Verbal Reasoning</option><option>Non-Verbal Reasoning</option><option>Mixed</option></select></label>
        ${field('Question count', 'count', 'number', 'min="1" max="40" value="5" required')}
        ${field('Duration (minutes)', 'duration', 'number', 'min="5" max="120" value="15" required')}
        ${errorOutput()}
        <button class="button" type="submit">Generate mock paper</button>
      </form>`, (d, close) => {
        d.querySelector('form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target;
          const fd = new FormData(f);
          busy(f, true);
          try {
            const res = await ctx.rpc('admin_generate_mock_paper', {
              p_title: fd.get('title'),
              p_subject: fd.get('subject'),
              p_question_count: Number(fd.get('count')),
              p_duration_minutes: Number(fd.get('duration'))
            });
            close();
            toast(`Generated "${res.paper.title}" (${res.question_count} questions, ${res.total_marks} marks).`);
            await ctx.refresh();
          } catch (err) {
            formError(f, ctx.error(err));
            busy(f, false);
          }
        };
      });
    }
  };

  return { title: 'Exam intelligence', content, actions };
}
