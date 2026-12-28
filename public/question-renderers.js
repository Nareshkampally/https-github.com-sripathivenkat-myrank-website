import { esc } from './ui.js';
import { renderMathText, renderDiagramSpec } from './math-render.js';

export const QUESTION_TYPES = [
  ['text_mcq', 'Text Multiple Choice (A–D)'],
  ['numeric', 'Numeric / Fraction / Decimal'],
  ['short_text', 'Short Written Answer'],
  ['math_expression', 'Mathematical Expression'],
  ['image_question', 'Image-Based Question'],
  ['diagram_question', 'Diagram / Geometry Question'],
  ['passage_question', 'Reading Passage Question'],
  ['matching', 'Matching Pairs'],
  ['ordering', 'Sentence / Item Ordering'],
  ['sequence', 'Sequence Completion'],
  ['matrix', 'NVR Matrix Question'],
  ['multi_select', 'Multi-Select Checkboxes'],
  ['table_question', 'Table Data Question'],
  ['chart_question', 'Chart Interpretation'],
  ['multi_step', 'Multi-Step Problem']
];

function parsePayload(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function renderPromptExtras(q) {
  const blocks = Array.isArray(q.prompt_blocks) ? q.prompt_blocks : [];
  const passage = q.passage ? `<aside class="q-passage card mb"><h3>${esc(q.passage.title || 'Reading Passage')}</h3>${(q.passage.body_blocks || []).map(b => `<p class="mt">${renderMathText(b.text || b)}</p>`).join('')}</aside>` : '';
  const instructions = q.instructions ? `<p class="small muted mb">${esc(q.instructions)}</p>` : '';
  const extras = blocks.map(blk => {
    if (blk.type === 'diagram') return `<div class="q-diagram mt mb">${renderDiagramSpec(blk)}</div>`;
    if (blk.type === 'image' && blk.src) return `<figure class="q-figure mt mb"><img src="${esc(blk.src)}" alt="${esc(blk.alt || 'Question illustration')}" loading="lazy"></figure>`;
    if (blk.type === 'table' && Array.isArray(blk.rows)) {
      return `<div class="data-table-wrap mt mb"><table>${blk.rows.map(r => `<tr>${r.map(c => `<td>${renderMathText(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
    }
    if (blk.text) return `<p class="mt">${renderMathText(blk.text)}</p>`;
    return '';
  }).join('');
  return passage + instructions + extras;
}

const optText = opt => (opt && typeof opt === 'object' ? String(opt.text ?? opt.label ?? opt.id ?? '') : String(opt ?? ''));

export function renderQuestionInput(q, currentAnswer = '', disabled = false) {
  const qtype = q.question_type || 'text_mcq';
  const cfg = q.answer_config || {};
  const dis = disabled ? 'disabled' : '';

  if (qtype === 'text_mcq' || (Array.isArray(q.options) && q.options.length === 4 && !['multi_select', 'matching', 'ordering'].includes(qtype))) {
    return `<div class="answers">${(q.options || []).map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const checked = currentAnswer === letter ? 'checked' : '';
      return `<label class="answer-option"><input type="radio" name="choice" value="${letter}" ${checked} ${dis}><span><strong>${letter}.</strong> ${renderMathText(optText(opt))}</span></label>`;
    }).join('')}</div>`;
  }

  if (qtype === 'numeric' || qtype === 'short_text' || qtype === 'math_expression' || qtype === 'sequence') {
    const placeholder = qtype === 'numeric' ? 'Enter a number, decimal or fraction (e.g. 3/4)' : 'Type your answer…';
    return `<label class="field"><span>Your answer${cfg.unit ? ` (${esc(cfg.unit)})` : ''}</span><input type="text" class="q-text-input" name="text_answer" value="${esc(currentAnswer || '')}" placeholder="${placeholder}" autocomplete="off" ${dis}></label>`;
  }

  if (qtype === 'multi_select') {
    const payload = parsePayload(currentAnswer);
    const chosen = new Set(Array.isArray(payload.choices) ? payload.choices : []);
    return `<div class="answers">${(q.options || []).map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      return `<label class="answer-option"><input type="checkbox" name="multi_choice" value="${letter}" ${chosen.has(letter) ? 'checked' : ''} ${dis}><span><strong>${letter}.</strong> ${renderMathText(optText(opt))}</span></label>`;
    }).join('')}</div>`;
  }

  if (qtype === 'ordering') {
    const rawItems = Array.isArray(cfg.items) ? cfg.items : (q.options || []);
    const items = rawItems.map(optText);
    const payload = parsePayload(currentAnswer);
    const order = Array.isArray(payload.order) ? payload.order : [];
    return `<div class="stack">${items.map((item, idx) => `
      <label class="row spread card">
        <span>${renderMathText(item)}</span>
        <input type="number" class="q-order-input" data-item="${esc(item)}" min="1" max="${items.length}" value="${esc(order[idx] || idx + 1)}" ${dis}>
      </label>
    `).join('')}</div>`;
  }

  if (qtype === 'matching' || qtype === 'multi_step') {
    const fallbackPrompts = Array.isArray(cfg.prompts) && cfg.prompts.length
      ? cfg.prompts
      : (q.options && q.options.length ? q.options.map(optText) : Object.keys(cfg.pairs || cfg.steps || {}));
    const prompts = fallbackPrompts.map(optText);
    const choices = Array.isArray(cfg.choices) ? cfg.choices.map(optText) : [];
    const payload = parsePayload(currentAnswer);
    const map = payload.pairs || payload.steps || {};
    return `<div class="stack">${prompts.map(p => `
      <label class="field">
        <span>${renderMathText(p)}</span>
        ${choices.length ? `<select class="q-match-select" data-key="${esc(p)}" ${dis}><option value="">Select…</option>${choices.map(c => `<option value="${esc(c)}" ${map[p] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`
          : `<input type="text" class="q-match-input" data-key="${esc(p)}" value="${esc(map[p] || '')}" ${dis}>`}
      </label>
    `).join('')}</div>`;
  }

  return `<label class="field"><span>Your answer</span><input type="text" class="q-text-input" name="text_answer" value="${esc(currentAnswer || '')}" ${dis}></label>`;
}

export function bindQuestionInput(container, q, onAnswer) {
  const qtype = q.question_type || 'text_mcq';
  if (qtype === 'text_mcq' || (Array.isArray(q.options) && q.options.length === 4 && !['multi_select', 'matching', 'ordering'].includes(qtype))) {
    container.querySelectorAll('input[name="choice"]').forEach(input => {
      input.onchange = () => onAnswer(input.value);
    });
    return;
  }
  const textInput = container.querySelector('input[name="text_answer"]');
  if (textInput) {
    textInput.onchange = () => onAnswer(textInput.value.trim());
    return;
  }
  if (qtype === 'multi_select') {
    const boxes = [...container.querySelectorAll('input[name="multi_choice"]')];
    boxes.forEach(b => {
      b.onchange = () => onAnswer(JSON.stringify({ choices: boxes.filter(x => x.checked).map(x => x.value) }));
    });
    return;
  }
  if (qtype === 'ordering') {
    const inputs = [...container.querySelectorAll('.q-order-input')];
    inputs.forEach(inp => {
      inp.onchange = () => {
        const sorted = inputs
          .map(i => ({ item: i.dataset.item, pos: Number(i.value || 99) }))
          .sort((a, b) => a.pos - b.pos)
          .map(x => x.item);
        onAnswer(JSON.stringify({ order: sorted }));
      };
    });
    return;
  }
  if (qtype === 'matching' || qtype === 'multi_step') {
    const fields = [...container.querySelectorAll('.q-match-select, .q-match-input')];
    const keyName = qtype === 'matching' ? 'pairs' : 'steps';
    fields.forEach(el => {
      el.onchange = () => {
        const obj = {};
        fields.forEach(f => { obj[f.dataset.key] = f.value; });
        onAnswer(JSON.stringify({ [keyName]: obj }));
      };
    });
  }
}
