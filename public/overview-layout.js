// Measure closed copies without changing the user's open state or focus.
function closedHeight(card, parent) {
  const copy = card.cloneNode(true);
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  copy.querySelectorAll('details[open]').forEach(e => e.removeAttribute('open'));
  Object.assign(copy.style, {
    position: 'absolute',
    visibility: 'hidden',
    pointerEvents: 'none',
    inset: '0 auto auto 0',
    width: card.getBoundingClientRect().width + 'px',
    height: 'auto',
    minBlockSize: '0',
    marginBlockStart: '0'
  });
  parent.append(copy);
  const height = copy.getBoundingClientRect().height;
  copy.remove();
  return height;
}

// Match closed card rows, while allowing each column to expand independently.
// The real cards keep their natural height and never become scroll containers.
export function alignOverviewCards(grid) {
  const win = grid.ownerDocument.defaultView;
  const properties = ['--overview-top-height', '--overview-bottom-height', '--overview-support-extra', '--overview-subject-extra'];
  if (win.getComputedStyle(grid).gridTemplateColumns.split(' ').length < 2) {
    properties.forEach(name => grid.style.removeProperty(name));
    return;
  }
  const cards = ['.overview-support-card', '.overview-subject-card', '.overview-history', '.overview-plan-card'].map(s => grid.querySelector(s));
  const heights = cards.map(card => closedHeight(card, grid));
  const set = (name, value) => {
    const next = Math.ceil(value) + 'px';
    if (grid.style.getPropertyValue(name) !== next) grid.style.setProperty(name, next);
  };
  const top = Math.max(...heights.slice(0, 2));
  set(properties[0], top);
  set(properties[1], Math.max(...heights.slice(2)));
  set(properties[2], Math.max(0, cards[0].getBoundingClientRect().height - top));
  set(properties[3], Math.max(0, cards[1].getBoundingClientRect().height - top));
}
const peerGrids = '.grid2,.grid3,.grid4,.analysis-skill-grid,.school-readiness-grid';
export function alignPeerCards(root) {
  const win = root.ownerDocument.defaultView;
  for (const grid of root.querySelectorAll(peerGrids)) {
    const cards = [...grid.children].filter(e => e.matches('.card'));
    if (!cards.some(card => card.querySelector('details'))) continue;
    grid.classList.add('independent-card-grid');
    const columns = win.getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    for (let i = 0; i < cards.length; i += columns) {
      const row = cards.slice(i, i + columns);
      const height = columns > 1 ? Math.ceil(Math.max(...row.map(card => closedHeight(card, grid)))) : 0;
      for (const card of row) {
        const value = height + 'px';
        if (card.style.getPropertyValue('--peer-card-height') !== value) card.style.setProperty('--peer-card-height', value);
      }
    }
  }
}
export function mountPeerCardLayout(root) {
  const win = root.ownerDocument.defaultView;
  const grids = [...root.querySelectorAll(peerGrids)].filter(grid => grid.querySelector(':scope > .card details'));
  if (!grids.length) return () => {};
  let pending = 0,
    disposed = false;
  const schedule = () => {
    if (!disposed && !pending) pending = win.requestAnimationFrame(() => {
      pending = 0;
      alignPeerCards(root);
    });
  };
  alignPeerCards(root);
  const observer = new win.ResizeObserver(schedule);
  grids.forEach(grid => {
    observer.observe(grid);
    grid.querySelectorAll(':scope > .card').forEach(card => observer.observe(card));
  });
  root.addEventListener('toggle', schedule, true);
  root.ownerDocument.fonts.ready.then(schedule);
  return () => {
    disposed = true;
    observer.disconnect();
    root.removeEventListener('toggle', schedule, true);
    if (pending) win.cancelAnimationFrame(pending);
  };
}
export function mountOverviewLayout(root) {
  const grid = root.querySelector('.parent-overview .overview-main-grid');
  if (!grid) return () => {};
  const win = grid.ownerDocument.defaultView;
  let pending = 0,
    disposed = false;
  const schedule = () => {
    if (!disposed && !pending) pending = win.requestAnimationFrame(() => {
      pending = 0;
      alignOverviewCards(grid);
    });
  };
  alignOverviewCards(grid);
  const observer = new win.ResizeObserver(schedule);
  observer.observe(grid);
  grid.querySelectorAll(':scope > .card').forEach(card => observer.observe(card));
  grid.addEventListener('toggle', schedule, true);
  grid.ownerDocument.fonts.ready.then(schedule);
  return () => {
    disposed = true;
    observer.disconnect();
    grid.removeEventListener('toggle', schedule, true);
    if (pending) win.cancelAnimationFrame(pending);
  };
}
