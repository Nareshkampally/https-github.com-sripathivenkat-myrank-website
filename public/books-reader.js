import { esc, icon, empty, toast, subjectInfo } from './ui.js';
import { renderMathText } from './math-render.js';

const SUBJECTS = ['All', 'Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];

function bookStatus(book) {
  if (!book.lesson_count || book.completed_lessons === 0) return 'Not Started';
  if (book.completed_lessons >= book.lesson_count) return 'Completed';
  return 'In Progress';
}

function renderBlock(blk, idx) {
  const c = blk.content || {};
  switch (blk.block_type) {
    case 'heading':
      return `<h2 class="reader-heading" data-block-index="${idx}">${esc(c.text || '')}</h2>`;
    case 'list': {
      const items = Array.isArray(c.items) ? c.items : String(c.text || '').split('\n').filter(Boolean);
      return `<ul class="reader-list" data-block-index="${idx}">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    }
    case 'formula':
      return `<div class="reader-callout reader-formula" data-block-index="${idx}"><strong>Formula</strong><code>${esc(c.latex || c.text || '')}</code>${c.caption ? `<p class="small muted">${esc(c.caption)}</p>` : ''}</div>`;
    case 'worked_example':
    case 'step_by_step': {
      const steps = Array.isArray(c.steps) ? c.steps : [];
      return `<div class="reader-callout reader-example" data-block-index="${idx}"><strong>${esc(c.title || 'Worked Example')}</strong>${c.text ? `<p class="mt">${esc(c.text)}</p>` : ''}${steps.length ? `<ol class="mt">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}</div>`;
    }
    case 'tip':
      return `<div class="reader-callout reader-tip" data-block-index="${idx}"><strong>Learning Tip</strong><p>${esc(c.text || '')}</p></div>`;
    case 'warning':
      return `<div class="reader-callout reader-warning" data-block-index="${idx}"><strong>Watch Out</strong><p>${esc(c.text || '')}</p></div>`;
    case 'note':
    case 'revision_summary':
      return `<div class="reader-callout reader-summary" data-block-index="${idx}"><strong>${blk.block_type === 'revision_summary' ? 'Revision Summary' : 'Important Note'}</strong><p>${esc(c.text || '')}</p></div>`;
    case 'table': {
      const rows = Array.isArray(c.rows) ? c.rows : [];
      return `<div class="reader-table-wrap" data-block-index="${idx}"><table>${rows.map(r => `<tr>${r.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</table></div>`;
    }
    case 'diagram': {
      const svgs = {
        nvr_rotation: `<svg viewBox="0 0 280 76" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Rotation diagram')}"><rect x="8" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><polygon points="35,18 47,48 23,48" fill="#1d4ed8"/><text x="72" y="42" font-size="18" fill="#475569">→</text><rect x="96" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><polygon points="142,37 112,49 112,25" fill="#1d4ed8"/><text x="160" y="42" font-size="18" fill="#475569">→</text><rect x="184" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><polygon points="211,56 199,26 223,26" fill="#1d4ed8"/></svg>`,
        fraction_bar: `<svg viewBox="0 0 280 96" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Fraction bar diagram')}"><rect x="10" y="8" width="120" height="22" fill="#2563eb"/><rect x="130" y="8" width="120" height="22" fill="#e2e8f0"/><rect x="10" y="38" width="60" height="22" fill="#2563eb"/><rect x="70" y="38" width="60" height="22" fill="#2563eb"/><rect x="130" y="38" width="60" height="22" fill="#e2e8f0"/><rect x="190" y="38" width="60" height="22" fill="#e2e8f0"/><rect x="10" y="68" width="120" height="22" fill="#2563eb"/><rect x="130" y="68" width="120" height="22" fill="#e2e8f0"/></svg>`,
        geometry_rect: `<svg viewBox="0 0 240 86" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Geometry diagram')}"><rect x="30" y="18" width="150" height="52" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><text x="92" y="13" font-size="12" fill="#17243b">${esc(c.width_label || '9 cm')}</text><text x="188" y="48" font-size="12" fill="#17243b">${esc(c.height_label || '4 cm')}</text></svg>`,
        place_value: `<svg viewBox="0 0 300 72" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Place value chart')}"><rect x="10" y="10" width="280" height="24" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><rect x="10" y="34" width="280" height="28" fill="#ffffff" stroke="#1d4ed8" stroke-width="1.5"/><line x1="56" y1="10" x2="56" y2="62" stroke="#cbd5e1"/><line x1="103" y1="10" x2="103" y2="62" stroke="#cbd5e1"/><line x1="150" y1="10" x2="150" y2="62" stroke="#cbd5e1"/><line x1="196" y1="10" x2="196" y2="62" stroke="#cbd5e1"/><line x1="243" y1="10" x2="243" y2="62" stroke="#cbd5e1"/><text x="20" y="26" font-size="11" fill="#1d4ed8">HTh</text><text x="67" y="26" font-size="11" fill="#1d4ed8">TTh</text><text x="118" y="26" font-size="11" fill="#1d4ed8">Th</text><text x="168" y="26" font-size="11" fill="#1d4ed8">H</text><text x="215" y="26" font-size="11" fill="#1d4ed8">T</text><text x="261" y="26" font-size="11" fill="#1d4ed8">O</text><text x="28" y="53" font-size="14" font-weight="700" fill="#17243b">4</text><text x="75" y="53" font-size="14" font-weight="700" fill="#17243b">8</text><text x="122" y="53" font-size="14" font-weight="700" fill="#17243b">2</text><text x="168" y="53" font-size="14" font-weight="700" fill="#17243b">6</text><text x="215" y="53" font-size="14" font-weight="700" fill="#17243b">0</text><text x="261" y="53" font-size="14" font-weight="700" fill="#17243b">9</text></svg>`,
        bar_step: `<svg viewBox="0 0 300 78" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Two-step bar model')}"><rect x="10" y="10" width="280" height="24" rx="4" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="112" y="26" font-size="12" font-weight="700" fill="#17243b">Total: £20.00</text><rect x="10" y="42" width="63" height="24" fill="#2563eb"/><rect x="75" y="42" width="63" height="24" fill="#2563eb"/><rect x="140" y="42" width="63" height="24" fill="#2563eb"/><rect x="205" y="42" width="85" height="24" fill="#10b981"/><text x="22" y="58" font-size="11" fill="#ffffff">£4.50</text><text x="87" y="58" font-size="11" fill="#ffffff">£4.50</text><text x="152" y="58" font-size="11" fill="#ffffff">£4.50</text><text x="214" y="58" font-size="11" fill="#ffffff">Change £6.50</text></svg>`,
        vr_shift: `<svg viewBox="0 0 280 72" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Alphabet shift diagram')}"><rect x="10" y="10" width="260" height="24" rx="4" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="24" y="26" font-size="12" fill="#17243b">A   B   C   D   E   F   G   ...   T   U   V   W</text><rect x="10" y="40" width="260" height="22" rx="4" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><text x="24" y="55" font-size="12" font-weight="700" fill="#047857">+3 Shift:   C → F     A → D     T → W</text></svg>`,
        number_line: `<svg viewBox="0 0 320 68" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Number line diagram')}"><line x1="20" y1="30" x2="300" y2="30" stroke="#17243b" stroke-width="2"/><line x1="20" y1="22" x2="20" y2="38" stroke="#17243b" stroke-width="2"/><line x1="90" y1="24" x2="90" y2="36" stroke="#1d4ed8" stroke-width="2"/><line x1="160" y1="22" x2="160" y2="38" stroke="#1d4ed8" stroke-width="2"/><line x1="230" y1="24" x2="230" y2="36" stroke="#1d4ed8" stroke-width="2"/><line x1="300" y1="22" x2="300" y2="38" stroke="#17243b" stroke-width="2"/><text x="16" y="54" font-size="11" fill="#17243b">0</text><text x="72" y="54" font-size="11" fill="#1d4ed8">0.25 (25%)</text><text x="144" y="54" font-size="11" fill="#1d4ed8">0.5 (50%)</text><text x="212" y="54" font-size="11" fill="#1d4ed8">0.75 (75%)</text><text x="294" y="54" font-size="11" fill="#17243b">1</text></svg>`,
        geometry_angles: `<svg viewBox="0 0 260 88" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Angle diagram')}"><line x1="20" y1="68" x2="240" y2="68" stroke="#17243b" stroke-width="2"/><line x1="130" y1="68" x2="195" y2="20" stroke="#1d4ed8" stroke-width="2.5"/><path d="M 102 68 A 28 28 0 0 1 153 51" fill="none" stroke="#1d4ed8" stroke-width="1.5"/><text x="82" y="56" font-size="11" fill="#17243b">128°</text><text x="164" y="56" font-size="11" fill="#1d4ed8">?</text></svg>`,
        nvr_reflection: `<svg viewBox="0 0 220 82" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Reflection diagram')}"><line x1="110" y1="8" x2="110" y2="74" stroke="#dc2626" stroke-width="2" stroke-dasharray="4 3"/><polygon points="40,18 58,18 58,50 84,50 84,66 40,66" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><polygon points="180,18 162,18 162,50 136,50 136,66 180,66" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/></svg>`,
        nvr_matrix: `<svg viewBox="0 0 176 156" class="q-diagram-svg" role="img" aria-label="${esc(c.title || '3x3 Matrix diagram')}"><rect x="10" y="8" width="150" height="138" fill="#ffffff" stroke="#17243b" stroke-width="1.5"/><line x1="60" y1="8" x2="60" y2="146" stroke="#cbd5e1"/><line x1="110" y1="8" x2="110" y2="146" stroke="#cbd5e1"/><line x1="10" y1="54" x2="160" y2="54" stroke="#cbd5e1"/><line x1="10" y1="100" x2="160" y2="100" stroke="#cbd5e1"/><circle cx="35" cy="31" r="12" fill="none" stroke="#1d4ed8" stroke-width="2"/><rect x="73" y="19" width="24" height="24" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="2"/><polygon points="135,19 147,43 123,43" fill="#1d4ed8"/><rect x="23" y="65" width="24" height="24" fill="none" stroke="#1d4ed8" stroke-width="2"/><polygon points="85,65 97,89 73,89" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="2"/><circle cx="135" cy="77" r="12" fill="#1d4ed8"/><polygon points="35,111 47,135 23,135" fill="none" stroke="#1d4ed8" stroke-width="2"/><circle cx="85" cy="123" r="12" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="2"/><text x="129" y="130" font-size="20" font-weight="700" fill="#1d4ed8">?</text></svg>`,
        nvr_sequence: `<svg viewBox="0 0 280 76" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Shape sequence diagram')}"><rect x="8" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><circle cx="22" cy="24" r="5" fill="#1d4ed8"/><rect x="76" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><circle cx="116" cy="24" r="5" fill="#1d4ed8"/><circle cx="90" cy="50" r="4" fill="#475569"/><rect x="144" y="10" width="54" height="54" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/><circle cx="184" cy="50" r="5" fill="#1d4ed8"/><circle cx="158" cy="24" r="4" fill="#475569"/><circle cx="184" cy="24" r="4" fill="#475569"/><rect x="212" y="10" width="54" height="54" rx="6" fill="#f8fafc" stroke="#1d4ed8" stroke-width="2" stroke-dasharray="4 3"/><text x="234" y="44" font-size="20" font-weight="700" fill="#1d4ed8">?</text></svg>`,
        vr_cipher: `<svg viewBox="0 0 280 68" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Letter code diagram')}"><rect x="10" y="8" width="260" height="24" rx="4" fill="#eff6ff" stroke="#bfdbfe"/><text x="20" y="24" font-size="12" fill="#17243b">Word:   B   R   A   V   E</text><rect x="10" y="36" width="260" height="24" rx="4" fill="#f8fafc" stroke="#cbd5e1"/><text x="20" y="52" font-size="12" fill="#1d4ed8">Code:   E   U   D   Y   H   (+3 shift)</text></svg>`,
        ratio_bars: `<svg viewBox="0 0 280 76" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Ratio bar model')}"><text x="10" y="26" font-size="12" fill="#17243b">A (3):</text><rect x="58" y="12" width="44" height="20" fill="#2563eb"/><rect x="105" y="12" width="44" height="20" fill="#2563eb"/><rect x="152" y="12" width="44" height="20" fill="#2563eb"/><text x="10" y="56" font-size="12" fill="#17243b">B (5):</text><rect x="58" y="42" width="44" height="20" fill="#10b981"/><rect x="105" y="42" width="44" height="20" fill="#10b981"/><rect x="152" y="42" width="44" height="20" fill="#10b981"/><rect x="199" y="42" width="44" height="20" fill="#10b981"/><rect x="246" y="42" width="30" height="20" fill="#10b981"/></svg>`,
        balance_scale: `<svg viewBox="0 0 280 78" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Algebra balance model')}"><line x1="40" y1="54" x2="240" y2="54" stroke="#17243b" stroke-width="3"/><polygon points="140,54 128,72 152,72" fill="#475569"/><rect x="52" y="24" width="68" height="24" rx="4" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="64" y="40" font-size="12" fill="#17243b">3x + 7</text><rect x="160" y="24" width="68" height="24" rx="4" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><text x="184" y="40" font-size="12" fill="#17243b">28</text></svg>`,
        bar_chart: `<svg viewBox="0 0 280 86" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Data bar chart')}"><line x1="32" y1="10" x2="32" y2="68" stroke="#17243b" stroke-width="1.5"/><line x1="32" y1="68" x2="260" y2="68" stroke="#17243b" stroke-width="1.5"/><rect x="52" y="34" width="32" height="34" fill="#2563eb"/><rect x="104" y="18" width="32" height="50" fill="#10b981"/><rect x="156" y="44" width="32" height="24" fill="#f59e0b"/><rect x="208" y="26" width="32" height="42" fill="#6366f1"/><text x="56" y="80" font-size="10" fill="#475569">Mon</text><text x="108" y="80" font-size="10" fill="#475569">Tue</text><text x="158" y="80" font-size="10" fill="#475569">Wed</text><text x="210" y="80" font-size="10" fill="#475569">Thu</text></svg>`,
        nvr_net: `<svg viewBox="0 0 240 120" class="q-diagram-svg" role="img" aria-label="${esc(c.title || '2D cube net diagram')}"><rect x="76" y="10" width="30" height="30" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="87" y="29" font-size="12" fill="#17243b">1</text><rect x="46" y="40" width="30" height="30" fill="#ffffff" stroke="#1d4ed8" stroke-width="1.5"/><text x="57" y="59" font-size="12" fill="#17243b">2</text><rect x="76" y="40" width="30" height="30" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.5"/><text x="87" y="59" font-size="12" fill="#17243b">3</text><rect x="106" y="40" width="30" height="30" fill="#ffffff" stroke="#1d4ed8" stroke-width="1.5"/><text x="117" y="59" font-size="12" fill="#17243b">4</text><rect x="76" y="70" width="30" height="30" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="87" y="89" font-size="12" fill="#17243b">5</text><rect x="136" y="40" width="30" height="30" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.5"/><text x="147" y="59" font-size="12" fill="#17243b">6</text></svg>`,
        concept_map: `<svg viewBox="0 0 280 66" class="q-diagram-svg" role="img" aria-label="${esc(c.title || 'Concept diagram')}"><rect x="10" y="14" width="110" height="36" rx="8" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><text x="20" y="36" font-size="11" fill="#17243b">${esc((c.left_label || 'Main Clause').slice(0, 18))}</text><text x="128" y="36" font-size="16" fill="#1d4ed8">→</text><rect x="150" y="14" width="120" height="36" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/><text x="160" y="36" font-size="11" fill="#17243b">${esc((c.right_label || 'Subordinate Idea').slice(0, 18))}</text></svg>`
      };
      return `<figure class="reader-callout reader-diagram" data-block-index="${idx}"><strong>${esc(c.title || 'Visual Diagram')}</strong>${svgs[c.kind] ? `<div class="mt">${svgs[c.kind]}</div>` : ''}${c.caption ? `<figcaption class="small muted mt">${esc(c.caption)}</figcaption>` : ''}</figure>`;
    }
    case 'practice_question':
    case 'knowledge_check':
      if (!blk.question) {
        return `<div class="reader-callout reader-example" data-block-index="${idx}"><strong>Practice Check</strong><p>${esc(c.text || 'Complete the linked practice activity.')}</p></div>`;
      }
      return `<div class="reader-callout reader-question" data-block-index="${idx}"><strong>${blk.block_type === 'knowledge_check' ? 'Knowledge Check' : 'Practice Question'}</strong><p class="mt">${esc(blk.question.stem)}</p><div class="stack mt">${(blk.question.options || []).map((opt, i) => `<button type="button" class="button secondary reader-mcq-opt" data-action="reader-check-opt" data-choice="${String.fromCharCode(65 + i)}">${String.fromCharCode(65 + i)}. ${esc(opt)}</button>`).join('')}</div></div>`;
    default:
      return `<p class="reader-paragraph" data-block-index="${idx}">${renderMathText(c.text || '')}</p>`;
  }
}

const CATALOGUE_PREVIEW = [
  ['Mathematics', 'math', [
    [1, 'Foundation', 'Building number sense, place value, four operations and early fractions.'],
    [2, 'Core Skills', 'Fluency with larger numbers, equivalent fractions, decimals, percentages and geometry.'],
    [3, 'Advanced Problem Solving', 'Ratio, proportion, algebraic reasoning, multi-step word problems and data.'],
    [4, '11+ Examination Mastery', 'Mixed-topic examination problems, geometry, algebra and timed strategies.']
  ]],
  ['English', 'english', [
    [1, 'Foundation', 'Core comprehension, everyday vocabulary, grammar and sentence building.'],
    [2, 'Core Skills', 'Evidence-based inference, vocabulary in context, punctuation and cloze skills.'],
    [3, 'Advanced English', 'Deep inference, authorial intent, figurative language and complex syntax.'],
    [4, '11+ Examination Mastery', 'Extended comprehension, precision grammar and timed English strategies.']
  ]],
  ['Verbal Reasoning', 'vr', [
    [1, 'Foundation', 'Alphabet awareness, hidden words, simple codes and logical reading.'],
    [2, 'Core Skills', 'Letter sequences, number/letter codes, analogies, synonyms and classification.'],
    [3, 'Advanced Reasoning', 'Multi-stage codes, complex sequences, word transfers and conditional logic.'],
    [4, '11+ Examination Mastery', 'Combined code patterns, advanced deduction and timed VR strategies.']
  ]],
  ['Non-Verbal Reasoning', 'nvr', [
    [1, 'Foundation', 'Shapes, symmetry, simple rotations and visual odd-one-out puzzles.'],
    [2, 'Core Skills', 'Rotation, reflection, shape sequences, matrices and visual classification.'],
    [3, 'Advanced Reasoning', 'Multi-rule 3×3 matrices, 3D cube nets, folding and spatial counting.'],
    [4, '11+ Examination Mastery', 'Complex transformations, spatial visualisation and timed NVR strategies.']
  ]]
];

export async function booksLibraryView(ctx, query) {
  const books = await ctx.rpc('list_books_library', {});
  const subjectFilter = query.get('subject') || 'All';
  const statusFilter = query.get('status') || 'All';

  const catalogueFallback = books.length === 0
    ? CATALOGUE_PREVIEW.flatMap(([subject, slug, list]) =>
        list.map(([num, title, description]) => ({
          id: `${slug}-${num}`,
          subject,
          book_number: num,
          title,
          learning_level: title,
          description,
          chapter_count: 4,
          lesson_count: 4,
          completed_lessons: 0,
          thumbnail_path: `/art/books/${slug}-${num}-thumb.svg`,
          cover_path: `/art/books/${slug}-${num}.svg`,
          is_draft_preview: true
        }))
      )
    : [];

  const source = books.length ? books : catalogueFallback;
  const filtered = source.filter(bk => {
    if (subjectFilter !== 'All' && bk.subject !== subjectFilter) return false;
    if (bk.is_draft_preview) return true;
    const st = bookStatus(bk);
    if (statusFilter === 'Continue Reading') return !!bk.last_lesson_id && st !== 'Completed';
    if (statusFilter === 'Recommended') return bk.assigned || bk.book_number === 1;
    if (['Not Started', 'In Progress', 'Completed'].includes(statusFilter)) return st === statusFilter;
    return true;
  });

  const continueBook = books.find(bk => bk.last_lesson_id && bookStatus(bk) !== 'Completed') || books.find(bk => bk.last_lesson_id);

  const content = `
    <div class="page-head">
      <div>
        <span class="eyebrow">MyRank Digital Library</span>
        <h1 class="mt">My Books</h1>
        <p class="small">Explore your 11+ textbooks, track chapter progress and pick up right where you left off.</p>
      </div>
      ${continueBook ? `<a class="button" href="#child/reader/${esc(continueBook.last_lesson_id)}">Continue reading: ${esc(continueBook.title)} ${icon('arrow')}</a>` : ''}
    </div>

    <section class="card mt">
      <div class="row wrap">
        ${SUBJECTS.map(s => `<a class="tag ${subjectFilter === s ? 'blue' : ''}" href="#child/books?subject=${encodeURIComponent(s)}&status=${encodeURIComponent(statusFilter)}">${esc(s)}</a>`).join('')}
      </div>
      <div class="row wrap mt">
        ${['All', 'Not Started', 'In Progress', 'Completed', 'Continue Reading', 'Recommended'].map(st => `<a class="tag ${statusFilter === st ? 'green' : ''}" href="#child/books?subject=${encodeURIComponent(subjectFilter)}&status=${encodeURIComponent(st)}">${esc(st)}</a>`).join('')}
      </div>
    </section>

    ${books.length === 0 ? `<div class="card mt reader-example"><p class="small"><strong>16 MyRank Textbooks — In Academic Review</strong><br>All 16 branded digital textbooks (4 per subject, 64 lessons) are complete in draft and awaiting qualified human educator sign-off before publication. Browse the covers below, or jump straight into <a href="#child/learning">My Learning</a> and <a href="#child/practice">Practice</a>.</p></div>` : ''}

    <div class="book-grid mt">
      ${filtered.length ? filtered.map(bk => {
        const st = bk.is_draft_preview ? 'In review' : bookStatus(bk);
        const pct = bk.lesson_count ? Math.round((bk.completed_lessons / bk.lesson_count) * 100) : 0;
        const info = subjectInfo(bk.subject);
        return `
          <article class="card book-card">
            <img src="${esc(bk.thumbnail_path || bk.cover_path)}" alt="${esc(bk.subject)} Book ${bk.book_number}: ${esc(bk.title)}" loading="lazy" class="book-cover-thumb">
            <div class="mt">
              <div class="row spread">
                <span class="tag ${info.color}">${esc(bk.subject)}</span>
                <span class="tag ${bk.is_draft_preview ? 'amber' : ''}">${esc(st)}</span>
              </div>
              <h2 class="mt">Book ${bk.book_number}: ${esc(bk.title)}</h2>
              <p class="small muted">${esc(bk.learning_level)} · ${bk.chapter_count} chapters</p>
              <p class="small mt">${esc(bk.description)}</p>
              ${bk.is_draft_preview
                ? `<div class="row wrap mt"><a class="button secondary" href="#child/learning?subject=${encodeURIComponent(bk.subject)}">Practise ${esc(bk.subject)} ${icon('arrow')}</a></div>`
                : `<div class="progress-track mt" aria-label="Reading progress ${pct}%"><div class="progress-fill" style="width:${pct}%"></div></div>
              <p class="small muted mt">${bk.completed_lessons} of ${bk.lesson_count} lessons complete (${pct}%)</p>
              <div class="row wrap mt">
                <a class="button" href="#child/book/${esc(bk.id)}">Open book ${icon('arrow')}</a>
                ${bk.last_lesson_id ? `<a class="button secondary" href="#child/reader/${esc(bk.last_lesson_id)}">Resume</a>` : ''}
              </div>`}
            </div>
          </article>
        `;
      }).join('') : empty('No published books match this filter yet', 'Try another filter or ask your parent or tutor to assign a published textbook.')}
    </div>
  `;

  return { title: 'My Books', content, actions: {} };
}

export async function bookOverviewView(ctx, bookId) {
  const data = await ctx.rpc('get_book_overview', { p_book_id: bookId });
  const bk = data.book;
  const chapters = data.chapters || [];
  const bookmarks = data.bookmarks || [];
  const allLessons = chapters.flatMap(c => c.lessons || []);
  const completed = allLessons.filter(l => l.completed_at).length;
  const firstUnread = allLessons.find(l => !l.completed_at) || allLessons[0];

  const content = `
    <div class="page-head">
      <div>
        <a class="small" href="#child/books">← Back to My Books</a>
        <h1 class="mt">${esc(bk.subject)} · Book ${bk.book_number}: ${esc(bk.title)}</h1>
        <p class="small muted">${esc(bk.subtitle)} · ${completed} / ${allLessons.length} lessons completed</p>
      </div>
      ${firstUnread ? `<a class="button" href="#child/reader/${esc(firstUnread.id)}">${completed ? 'Continue reading' : 'Start reading'} ${icon('arrow')}</a>` : ''}
    </div>

    <section class="card mt">
      <div class="row wrap">
        <img src="${esc(bk.cover_path)}" alt="${esc(bk.title)}" class="book-cover-mini">
        <div>
          <span class="tag ${subjectInfo(bk.subject).color}">${esc(bk.learning_level)}</span>
          <p class="mt">${esc(bk.description)}</p>
        </div>
      </div>
    </section>

    ${bookmarks.length ? `
      <section class="card mt">
        <h2>Your bookmarks</h2>
        <div class="row wrap mt">
          ${bookmarks.map(bm => bm.lesson_id ? `<a class="tag blue" href="#child/reader/${esc(bm.lesson_id)}">${esc(bm.label || 'Bookmarked lesson')}</a>` : '').join('')}
        </div>
      </section>
    ` : ''}

    <div class="stack mt">
      ${chapters.map(ch => `
        <section class="card">
          <h2>Chapter ${ch.chapter_number}: ${esc(ch.title)}</h2>
          <p class="small muted">${esc(ch.description)}</p>
          <div class="stack mt">
            ${(ch.lessons || []).map(ls => `
              <div class="activity-row">
                <span class="tag ${ls.completed_at ? 'green' : ''}">${ls.completed_at ? 'Completed' : 'Ready'}</span>
                <div class="activity-info">
                  <strong>${esc(ls.title)}</strong>
                  <p class="small muted">${esc(ls.introduction || '')}</p>
                </div>
                <a class="button secondary" href="#child/reader/${esc(ls.id)}">Read ${icon('arrow')}</a>
              </div>
            `).join('')}
          </div>
        </section>
      `).join('')}
    </div>
  `;

  return { title: bk.title, content, actions: {} };
}

export async function interactiveReaderView(ctx, lessonId) {
  const data = await ctx.rpc('get_book_lesson', { p_lesson_id: lessonId });
  const { book, chapter, lesson, blocks, progress, bookmarks, notes } = data;
  const overview = await ctx.rpc('get_book_overview', { p_book_id: book.id });
  const chapters = overview.chapters || [];
  const flatLessons = chapters.flatMap(c => (c.lessons || []).map(l => ({ ...l, chapter_number: c.chapter_number })));
  const currentIdx = flatLessons.findIndex(l => l.id === lesson.id);
  const prevLesson = currentIdx > 0 ? flatLessons[currentIdx - 1] : null;
  const nextLesson = currentIdx >= 0 && currentIdx < flatLessons.length - 1 ? flatLessons[currentIdx + 1] : null;
  const isBookmarked = (bookmarks || []).length > 0;

  const content = `
    <div class="reader-layout">
      <aside class="reader-toc card" aria-label="Table of contents">
        <a class="small" href="#child/book/${esc(book.id)}">← ${esc(book.title)}</a>
        <h2 class="mt">Contents</h2>
        <nav class="stack mt">
          ${chapters.map(ch => `
            <div>
              <strong class="small">Ch. ${ch.chapter_number}: ${esc(ch.title)}</strong>
              <ul class="reader-toc-list">
                ${(ch.lessons || []).map(ls => `<li><a href="#child/reader/${esc(ls.id)}" class="${ls.id === lesson.id ? 'active' : ''}">${ls.completed_at ? '✓ ' : ''}${esc(ls.title)}</a></li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </nav>
      </aside>

      <article class="reader-main card">
        <div class="row spread wrap">
          <div>
            <span class="eyebrow">${esc(book.subject)} · Chapter ${chapter.chapter_number}</span>
            <h1 class="mt">${esc(lesson.title)}</h1>
          </div>
          <div class="row wrap">
            <a class="button secondary" href="#child/tutor?lesson=${esc(lesson.id)}">Ask AI Tutor</a>
            <button class="button secondary" type="button" data-action="reader-text-size">Text size</button>
            <button class="button secondary" type="button" data-action="reader-bookmark">${isBookmarked ? 'Bookmarked ★' : 'Bookmark ☆'}</button>
          </div>
        </div>

        ${lesson.introduction ? `<p class="reader-intro mt">${esc(lesson.introduction)}</p>` : ''}

        <div class="reader-blocks mt">
          ${(blocks || []).map((blk, idx) => renderBlock(blk, idx)).join('')}
        </div>

        ${lesson.summary ? `<div class="reader-callout reader-summary mt"><strong>Lesson Summary</strong><p>${esc(lesson.summary)}</p></div>` : ''}

        <div class="row spread wrap mt">
          <div>
            ${prevLesson ? `<a class="button secondary" href="#child/reader/${esc(prevLesson.id)}">← Previous</a>` : ''}
          </div>
          <div class="row wrap">
            <button class="button" type="button" data-action="reader-complete">${progress?.completed_at ? 'Completed ✓' : 'Mark lesson complete'}</button>
            ${nextLesson ? `<a class="button secondary" href="#child/reader/${esc(nextLesson.id)}">Next lesson →</a>` : ''}
          </div>
        </div>

        <section class="reader-notes mt">
          <h2>My Private Notes</h2>
          <p class="small muted">Only you can see your personal study notes.</p>
          <form id="reader-note-form" class="form mt">
            <textarea name="note_text" rows="2" required maxlength="2000" placeholder="Write a reminder or key tip for yourself…"></textarea>
            <button class="button secondary" type="submit">Save note</button>
          </form>
          <div class="stack mt">
            ${(notes || []).map(n => `
              <div class="activity-row">
                <div class="activity-info"><p>${esc(n.note_text)}</p></div>
                <button class="text-button" type="button" data-action="reader-delete-note" data-id="${esc(n.id)}">Delete</button>
              </div>
            `).join('')}
          </div>
        </section>
      </article>
    </div>
  `;

  const actions = {
    'reader-text-size': () => {
      document.documentElement.classList.toggle('text-large');
      toast('Reading text size updated.');
    },
    'reader-bookmark': async () => {
      const res = await ctx.rpc('toggle_book_bookmark', {
        p_book_id: book.id,
        p_chapter_id: chapter.id,
        p_lesson_id: lesson.id,
        p_label: lesson.title
      });
      toast(res.bookmarked ? 'Bookmark saved.' : 'Bookmark removed.');
      await ctx.render();
    },
    'reader-complete': async () => {
      await ctx.rpc('save_reading_progress', {
        p_lesson_id: lesson.id,
        p_last_block_index: Math.max(0, (blocks || []).length - 1),
        p_scroll_percent: 100,
        p_completed: true
      });
      toast('Lesson marked complete!');
      await ctx.render();
    },
    'reader-delete-note': async btn => {
      await ctx.rpc('delete_student_book_note', { p_note_id: btn.dataset.id });
      toast('Note deleted.');
      await ctx.render();
    },
    'reader-check-opt': btn => {
      btn.classList.add('selected');
      toast(`Selected option ${btn.dataset.choice}.`);
    }
  };

  const mount = root => {
    // Record initial reading visit automatically for "Continue Reading"
    void ctx.rpc('save_reading_progress', {
      p_lesson_id: lesson.id,
      p_last_block_index: progress?.last_block_index || 0,
      p_scroll_percent: progress?.scroll_percent || 10,
      p_completed: false
    }).catch(() => {});

    const form = root.querySelector('#reader-note-form');
    if (form) {
      form.onsubmit = async e => {
        e.preventDefault();
        const text = new FormData(form).get('note_text');
        await ctx.rpc('save_student_book_note', { p_lesson_id: lesson.id, p_note_text: text });
        toast('Private note saved.');
        await ctx.render();
      };
    }
  };

  return { title: `${lesson.title} · Reader`, content, actions, mount };
}
