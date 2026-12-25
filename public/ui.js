import { avatarDrawing } from './avatar-art.js';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export const date = value => value ? new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
}).format(new Date(value)) : 'Not yet';
export const time = value => value ? new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit'
}).format(new Date(value)) : '';
export const avatars = {
  fox: '🦊',
  owl: '🦉',
  bear: '🐻',
  cat: '🐱',
  rocket: '🚀',
  star: '⭐'
};
export const avatar = (name = 'fox', size = '') => `<span class="avatar ${size}" aria-hidden="true">${avatarDrawing(name)}</span>`;
export const subjectInfo = subject => {
  const s = String(subject || '').toLowerCase();
  if (/math|number/.test(s)) return {
    name: 'Mathematics',
    symbol: subjectIcon('Mathematics'),
    color: 'peach',
    hint: 'Numbers, patterns & little discoveries',
    code: 'Mathematics'
  };
  if (/non.verbal|spatial|shape/.test(s)) return {
    name: 'Non-Verbal Reasoning',
    symbol: subjectIcon('Non-Verbal Reasoning'),
    color: 'lilac',
    hint: 'Spot what comes next',
    code: 'Non-Verbal Reasoning'
  };
  if (/verbal|reason/.test(s)) return {
    name: 'Verbal Reasoning',
    symbol: subjectIcon('Verbal Reasoning'),
    color: 'yellow',
    hint: 'Find connections between words',
    code: 'Verbal Reasoning'
  };
  return {
    name: 'English',
    symbol: subjectIcon(s === 'english' ? 'English' : subject),
    color: 'blue',
    hint: 'Read, imagine & understand',
    code: 'English'
  };
};
const paths = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  book: 'M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v15h-6a4 4 0 0 0-3 2 4 4 0 0 0-3-2H3z M12 6v15',
  calculator: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M8 7h8 M9 12h.01 M15 12h.01 M9 16h.01 M15 16h.01',
  reading: 'M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v15h-6a4 4 0 0 0-3 2 4 4 0 0 0-3-2H3z M12 6v15 M6 9h3 M6 13h3 M15 9h3 M15 13h3',
  conversation: 'M4 3h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3v-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M6 8h7 M20 8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2v3l-4-3h-5a2 2 0 0 1-2-2',
  shapes: 'M4 4h6v6H4z M17 3l4 4-4 4-4-4z M10 17a3 3 0 1 0-6 0 3 3 0 1 0 6 0Z M17 13l4 7h-8z',
  activity: 'M8 4H5v17h14V4h-3 M8 3h8v4H8z M8 11h8 M8 15h8',
  progress: 'M4 20V12h4v8 M10 20V7h4v13 M16 20V3h4v17',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  back: 'M19 12H5 M11 6l-6 6 6 6',
  check: 'M5 12l4 4L19 6',
  close: 'M6 6l12 12 M18 6 6 18',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87',
  print: 'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z',
  shield: 'M12 3l9 4v5c0 5-9 9-9 9s-9-4-9-9V7z M8 12l3 3 5-6',
  plus: 'M12 5v14 M5 12h14',
  logout: 'M9 4H4v16h5 M10 12h11 M16 7l5 5-5 5',
  help: 'M9.1 8a3 3 0 0 1 5.8 1c0 2-3 3-3 3v2 M12 17h.01 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  clock: 'M12 6v6l4 2 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L2 9.6l6.2-.9z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z',
  edit: 'M12 20H4v-8 M16 3l5 5-11 11-6 1 1-6z',
  flag: 'M4 22V3c5-4 11 4 16 0v10c-5 4-11-4-16 0',
  mail: 'M3 5h18v14H3z M3 5l9 8 9-8',
  rank: 'M5 20V14h4v6 M10 20V9h4v11 M15 20V4h4v16',
  leaf: 'M20 3C7 1 2 7 5 15s17 8 15-12z M4 21 16 8'
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.book}"/></svg>`;
const subjectIcons = new Map([['Mathematics', 'calculator'], ['English', 'reading'], ['Verbal Reasoning', 'conversation'], ['Non-Verbal Reasoning', 'shapes']]);
export const subjectIcon = subject => icon(subjectIcons.get(subject) || 'activity', 'subject-icon');
export const logo = (route = sessionStorage.getItem('myrank.child.v2') ? 'child/home' : 'adult/home') => `<a class="logo" href="#${esc(route)}" aria-label="MyRank home"><span class="logo-mark">${icon('rank')}</span><span class="logo-word">My<span>Rank</span></span></a>`;
export const mascot = (cls = '') => `<svg class="mascot ${cls}" viewBox="0 0 250 240" role="img" aria-label="A friendly fox with a book"><ellipse cx="125" cy="218" rx="76" ry="10" fill="#344e3e" opacity=".08"/><path d="M179 169c59-40 70 28 23 35-18 3-31-6-23-35" fill="#cf7643"/><path d="M208 181c18-2 21 8 8 17-7 6-19 5-23 0" fill="#fff7e8"/><path d="M77 154c0-23 95-23 95 0l8 52H68z" fill="#d9844a"/><path d="m65 58 1-39 42 25 M144 42l41-26 1 48" fill="#d9844a" stroke="#b55e32" stroke-width="3" stroke-linejoin="round"/><path d="m73 43 1-12 19 15 M159 44l18-14 1 17" fill="#754c3d"/><path d="M57 85c0-64 137-67 137 0 0 56-40 76-68 76S57 140 57 85" fill="#e7a164"/><path d="M60 94c30-13 57 22 66 37 11-16 34-50 65-36-4 46-42 65-65 65S64 142 60 94" fill="#fff8e9"/><path d="M91 91c4-5 9-5 13 0 M148 91c4-5 9-5 13 0" stroke="#443b33" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="125" cy="120" rx="8" ry="6" fill="#443b33"/><path d="M125 126v5m-10 1c6 7 15 7 21 0" stroke="#443b33" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="81" cy="108" rx="10" ry="5" fill="#d3784c" opacity=".4"/><ellipse cx="170" cy="108" rx="10" ry="5" fill="#d3784c" opacity=".4"/><path d="m77 159 48 11 48-11v53l-48 10-48-10z" fill="#45664c"/><path d="m84 157 41 10 41-10v46l-41 10-41-10z" fill="#fffdf1"/><path d="m125 167 1 45 M92 171l24 6m-24 5 24 6m19-11 23-6m-23 17 23-6" stroke="#d6dfcb" stroke-width="2"/><ellipse cx="74" cy="180" rx="10" ry="15" fill="#d9844a"/><ellipse cx="177" cy="180" rx="10" ry="15" fill="#d9844a"/><path d="m32 89 4-7 4 7 8 3-8 3-4 8-4-8-8-3z M211 63l3-6 3 6 7 3-7 3-3 7-3-7-7-3z" fill="#e3bb5b"/></svg>`;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.hidden = true, 5000);
}
export function modal(title, content, mount) {
  const host = document.getElementById('modal-root');
  const prior = document.activeElement;
  host.innerHTML = `<dialog aria-labelledby="dialog-title"><div class="modal-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-button" aria-label="Close dialog" data-close-modal>${icon('close')}</button></div>${content}</dialog>`;
  const d = host.querySelector('dialog');
  d.showModal();
  const close = () => {
    d.close();
    host.innerHTML = '';
    prior?.focus();
  };
  d.querySelector('[data-close-modal]').onclick = close;
  d.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  mount?.(d, close);
}
export const empty = (title, text, action = '') => `<div class="empty-state"><span class="empty-symbol">${icon('leaf')}</span><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
export const notice = (text, type = 'info') => `<div class="notice ${type}" role="${type === 'error' ? 'alert' : 'note'}">${esc(text)}</div>`;
export const button = (label, action, cls = '', attrs = '') => `<button class="button ${cls}" data-action="${action}" ${attrs}>${label}</button>`;
export const field = (label, name, type = 'text', attributes = '') => `<label class="field"><span>${esc(label)}</span><input name="${name}" type="${type}" ${attributes}></label>`;
export function formError(form, error) {
  const output = form.querySelector('[data-form-error]');
  if (output) {
    output.textContent = error;
    output.hidden = false;
    output.focus();
  }
}
export function busy(form, value) {
  form.querySelectorAll('button[type="submit"]').forEach(b => b.disabled = value);
  form.setAttribute('aria-busy', String(value));
}
export const errorOutput = () => '<p class="form-error" data-form-error role="alert" tabindex="-1" hidden></p>';
