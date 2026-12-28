import { esc, icon, modal, toast, field, errorOutput, formError, busy } from './ui.js';
import { QUESTION_TYPES } from './question-renderers.js';

const SUBJECTS = ['Mathematics', 'English', 'Verbal Reasoning', 'Non-Verbal Reasoning'];

export function advancedQuestionModal(ctx) {
  modal('Create advanced question', `<form class="form">
    <div class="grid2">
      <label class="field"><span>Subject</span><select name="subject">${SUBJECTS.map(s => `<option>${s}</option>`).join('')}</select></label>
      <label class="field"><span>Question type</span><select name="question_type">${QUESTION_TYPES.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Difficulty</span><select name="difficulty"><option value="foundation">Foundation</option><option value="developing">Developing</option><option value="stretch">Stretch</option></select></label>
      ${field('Skill / Topic', 'skill', 'text', 'required maxlength="100" placeholder="e.g. Fractions & Decimals"')}
    </div>
    ${field('Instructions (optional)', 'instructions', 'text', 'placeholder="e.g. Give your answer as a simplified fraction."')}
    <label class="field"><span>Question stem (supports $LaTeX$ notation)</span><textarea name="stem" rows="3" required minlength="3" placeholder="e.g. Calculate $\\frac{3}{4} + \\frac{1}{8}$"></textarea></label>
    <div class="grid2">
      ${field('Correct answer / key', 'correct_answer', 'text', 'required placeholder="e.g. 7/8 or A or JSON"')}
      ${field('Numeric value (if numeric)', 'numeric_value', 'text', 'placeholder="e.g. 0.875"')}
    </div>
    <div class="grid2">
      ${field('Tolerance (optional)', 'tolerance', 'number', 'step="0.001" min="0" value="0"')}
      ${field('Marks', 'marks', 'number', 'min="1" max="20" value="1"')}
    </div>
    ${field('Acceptable alternatives (comma-separated, optional)', 'alternatives', 'text', 'placeholder="e.g. 7/8, 0.875"')}
    <label class="field"><span>Options / items (one per line, for MCQ / multi-select / ordering)</span><textarea name="options_lines" rows="3" placeholder="Option 1\nOption 2\nOption 3\nOption 4"></textarea></label>
    <label class="field"><span>Worked explanation</span><textarea name="explanation" rows="3" required minlength="3" placeholder="Step-by-step explanation for the learner."></textarea></label>
    ${field('Rights & provenance', 'rights_metadata', 'text', 'required value="MyRank Original"')}
    ${errorOutput()}
    <button class="button" type="submit">Save advanced draft ${icon('check')}</button>
  </form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const fd = new FormData(f);
      busy(f, true);
      try {
        const qtype = fd.get('question_type');
        const lines = String(fd.get('options_lines') || '').split('\n').map(s => s.trim()).filter(Boolean);
        const options = qtype === 'text_mcq'
          ? lines.slice(0, 4).map((text, idx) => ({ id: String.fromCharCode(65 + idx), text }))
          : lines;
        const alts = String(fd.get('alternatives') || '').split(',').map(s => s.trim()).filter(Boolean);
        const rules = {};
        if (fd.get('numeric_value')) rules.numeric_value = Number(fd.get('numeric_value'));
        if (fd.get('tolerance')) rules.tolerance = Number(fd.get('tolerance'));
        if (alts.length) rules.acceptable_answers = alts;
        if (qtype === 'multi_select') rules.correct_choices = String(fd.get('correct_answer') || '').split(',').map(s => s.trim()).filter(Boolean);
        if (qtype === 'ordering') rules.correct_order = lines;

        const res = await ctx.rpc('admin_save_advanced_question', {
          p_subject: fd.get('subject'),
          p_skill: fd.get('skill'),
          p_stem: fd.get('stem'),
          p_question_type: qtype,
          p_difficulty: fd.get('difficulty'),
          p_instructions: fd.get('instructions'),
          p_options: options,
          p_answer_config: qtype === 'ordering' ? { items: lines } : {},
          p_correct_answer: fd.get('correct_answer'),
          p_marking_rules: rules,
          p_explanation: fd.get('explanation'),
          p_provenance: fd.get('rights_metadata'),
          p_marks: Number(fd.get('marks') || 1),
          p_rights_metadata: fd.get('rights_metadata')
        });
        close();
        toast('Advanced question draft saved.');
        ctx.navigate(`adult/editorial?question=${res.version.id}`);
      } catch (err) {
        formError(f, ctx.error(err));
        busy(f, false);
      }
    };
  });
}

function parseCsvRows(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const cols = line.split(',').map(c => c.trim());
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cols[i] || ''; });
    const opts = [obj.option_a, obj.option_b, obj.option_c, obj.option_d].filter(Boolean);
    return {
      subject: obj.subject,
      skill: obj.skill || obj.topic || 'General',
      question_type: obj.question_type || 'text_mcq',
      difficulty: obj.difficulty || 'foundation',
      stem: obj.stem,
      options: opts.length === 4 ? opts.map((t, i) => ({ id: String.fromCharCode(65 + i), text: t })) : [],
      correct_answer: obj.correct_answer,
      explanation: obj.explanation,
      marks: Number(obj.marks || 1),
      source: obj.source || 'CSV Import'
    };
  });
}

export function bulkImportModal(ctx) {
  const template = 'subject,skill,question_type,difficulty,stem,option_a,option_b,option_c,option_d,correct_answer,explanation,marks,source\nMathematics,Fractions,numeric,foundation,What is 3/4 as a decimal?,,,,,0.75,Divide 3 by 4 to get 0.75.,1,MyRank Original';
  modal('Bulk CSV / Excel Question Import', `<p class="small mb">Imported questions always enter <strong>draft</strong> status for editorial review. Duplicate stems and invalid rows are automatically rejected.</p>
    <a class="button secondary small mb" download="myrank-question-template.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(template)}">Download CSV template</a>
    <form class="form mt">
      <label class="field"><span>Paste CSV rows (or choose a .csv file)</span><textarea name="csv" rows="6" required placeholder="${esc(template)}"></textarea></label>
      <div id="import-report" class="small"></div>
      ${errorOutput()}
      <button class="button" type="submit">Validate & import drafts</button>
    </form>`, (d, close) => {
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const csv = new FormData(f).get('csv');
      busy(f, true);
      try {
        const rows = parseCsvRows(csv);
        if (!rows.length) throw new Error('Provide a header row and at least one question row.');
        const res = await ctx.rpc('admin_import_questions_batch', {
          p_filename: 'editorial-import.csv',
          p_rows: rows
        });
        const report = d.querySelector('#import-report');
        report.innerHTML = `<p><strong>Imported:</strong> ${res.imported_count} / ${res.row_count}</p>${res.rejected_rows?.length ? `<p class="mt"><strong>Rejected:</strong> ${res.rejected_rows.map(r => `Row ${r.row}: ${esc(r.error)}`).join('; ')}</p>` : ''}`;
        toast(`Imported ${res.imported_count} draft question(s).`);
        busy(f, false);
        if (res.imported_count > 0 && !res.rejected_rows?.length) {
          close();
          await ctx.refresh();
        }
      } catch (err) {
        formError(f, ctx.error(err));
        busy(f, false);
      }
    };
  });
}
