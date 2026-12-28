import { esc } from './ui.js';

const SYMBOLS = {
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\pi': 'π',
  '\\le': '≤',
  '\\ge': '≥',
  '\\neq': '≠',
  '\\approx': '≈',
  '\\angle': '∠',
  '\\degree': '°',
  '\\cdot': '·'
};

function formatMathSegment(expr) {
  let out = esc(expr);
  for (const [cmd, sym] of Object.entries(SYMBOLS)) {
    out = out.replaceAll(cmd, sym);
  }
  out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '<span class="math-frac"><span class="math-num">$1</span><span class="math-den">$2</span></span>');
  out = out.replace(/\\sqrt\{([^{}]+)\}/g, '<span class="math-sqrt">√<span class="math-rad">$1</span></span>');
  out = out.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  out = out.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  return `<span class="math-expr">${out}</span>`;
}

export function renderMathText(raw) {
  const str = String(raw ?? '');
  if (!str.includes('$') && !str.includes('\\')) return esc(str);
  try {
    const parts = str.split(/(\$[^$]+\$)/g);
    return parts.map(part => {
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return formatMathSegment(part.slice(1, -1));
      }
      return esc(part);
    }).join('');
  } catch {
    return esc(str);
  }
}

export function sanitizeSvg(markup) {
  const raw = String(markup || '');
  if (!raw.trim().startsWith('<svg')) return '';
  if (/<script|on\w+\s*=|javascript:|<foreignObject/i.test(raw)) return '';
  return raw;
}

export function renderDiagramSpec(spec) {
  if (!spec || typeof spec !== 'object') return '';
  if (spec.svg_markup) return sanitizeSvg(spec.svg_markup);
  if (spec.kind === 'number_line') {
    const min = Number(spec.min ?? 0);
    const max = Number(spec.max ?? 10);
    const step = Number(spec.step ?? 1);
    const ticks = [];
    for (let v = min; v <= max; v += step) ticks.push(v);
    return `<svg viewBox="0 0 360 70" class="q-diagram-svg" role="img" aria-label="${esc(spec.alt || 'Number line')}">
      <line x1="20" y1="36" x2="340" y2="36" stroke="#1e293b" stroke-width="2.5"/>
      ${ticks.map((v, i) => {
        const x = 20 + (i / Math.max(1, ticks.length - 1)) * 320;
        return `<line x1="${x}" y1="28" x2="${x}" y2="44" stroke="#1e293b" stroke-width="2"/><text x="${x}" y="60" text-anchor="middle" font-size="12" fill="#334155">${esc(v)}</text>`;
      }).join('')}
    </svg>`;
  }
  if (spec.kind === 'nvr_matrix') {
    const cells = Array.isArray(spec.cells) ? spec.cells : [];
    return `<svg viewBox="0 0 240 240" class="q-diagram-svg" role="img" aria-label="${esc(spec.alt || 'Non-verbal reasoning matrix')}">
      ${cells.slice(0, 9).map((cell, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = 12 + col * 74;
        const y = 12 + row * 74;
        const cx = x + 34;
        const cy = y + 34;
        const fill = cell.fill || '#2563eb';
        const rot = Number(cell.rotate || 0);
        let shape = `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">?</text>`;
        if (cell.shape === 'circle') shape = `<circle cx="${cx}" cy="${cy}" r="16" fill="${fill}" fill-opacity="0.75"/>`;
        else if (cell.shape === 'square') shape = `<rect x="${cx - 14}" y="${cy - 14}" width="28" height="28" fill="${fill}" fill-opacity="0.75" transform="rotate(${rot} ${cx} ${cy})"/>`;
        else if (cell.shape === 'triangle') shape = `<polygon points="${cx},${cy - 16} ${cx + 16},${cy + 14} ${cx - 16},${cy + 14}" fill="${fill}" fill-opacity="0.75" transform="rotate(${rot} ${cx} ${cy})"/>`;
        return `<rect x="${x}" y="${y}" width="68" height="68" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>${shape}`;
      }).join('')}
    </svg>`;
  }
  return '';
}
