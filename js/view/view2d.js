// The flat view, built from ordinary page elements. It takes over when 3D is not
// available. Both views offer the same functions:
//   el, update(placed), showWrong(pressed), setHidden(hidden), destroy()
// `codons` is the list from getCodons(), or null to show no codons.

import { hydrogenBonds, isPurine } from '../logic/bases.js';
import { h } from '../ui/dom.js';
import { createLabels, keepRange } from './labels.js';

const MARGIN = 3; // extra columns kept beyond each edge while the strip slides

export function createView2D({ mode, template, codons = null, showNumbers = true }) {
  const strip = h('div', { class: 'strip' });
  const zone = h('div', { class: 'pair-zone' }, h('div', { class: 'enzyme' }), strip);
  const labels = createLabels({ mode, codons, showNumbers });
  const el = h('div', { class: 'view2d', 'aria-hidden': 'true' }, labels.topRow, zone, labels.codonRow, labels.bottomRow);

  const columns = new Map(); // base index -> element, only for visible bases
  let placed = '';
  let size = { width: 0, column: 60, active: 0 };

  const kind = (base) => (isPurine(base) ? 'purine' : 'pyrimidine');

  function tile(base, extra) {
    return h('span', { class: `tile base-${base} ${kind(base)} ${extra}` }, base);
  }

  function buildColumn(index) {
    const base = template[index];
    const column = h('div', { class: `column has-${kind(base)}` }, h('span', { class: 'backbone' }), tile(base, 'on-template'));
    column.style.left = `${index * size.column}px`;
    strip.append(column);
    return column;
  }

  function fillColumn(column, index, isNew) {
    const isDone = index < placed.length;
    column.classList.toggle('is-active', index === placed.length);
    if (isDone === column.classList.contains('is-done')) return;
    column.classList.toggle('is-done', isDone);
    if (isDone) {
      const bonds = h('span', { class: 'bonds' });
      for (let i = 0; i < hydrogenBonds(template[index]); i++) bonds.append(h('i'));
      column.append(bonds, tile(placed[index], isNew ? 'on-product is-new' : 'on-product'), h('span', { class: 'backbone product-backbone' }));
    }
  }

  // Only the base that was just placed is animated, not ones redrawn after a resize.
  function render(newIndex = -1) {
    if (!size.width) return;
    const index = placed.length;
    const before = Math.ceil(size.active / size.column) + MARGIN;
    const after = Math.ceil((size.width - size.active) / size.column) + MARGIN;
    const first = Math.max(0, index - before);
    const last = Math.min(template.length - 1, index + after);

    keepRange(columns, first, last, buildColumn);
    for (const [i, column] of columns) fillColumn(column, i, i === newIndex);
    labels.render(index, first, last, size.column);

    const x = size.active - (index + 0.5) * size.column;
    strip.style.transform = `translate3d(${x}px, 0, 0)`;
    labels.slide(x);
  }

  function layout() {
    const width = zone.clientWidth;
    const height = zone.clientHeight;
    if (!width || !height) return;
    const column = Math.round(Math.min(Math.max(width / 9, 46), 84, height * 0.5));
    size = { width, column, active: Math.round(width * 0.36) };
    el.style.setProperty('--column', `${column}px`);
    el.style.setProperty('--zone', `${height}px`);
    el.style.setProperty('--active', `${size.active}px`);
    keepRange(columns, 0, -1);
    // Do not slide after a resize or rotation.
    el.classList.add('no-motion');
    render();
    void el.offsetWidth;
    el.classList.remove('no-motion');
  }

  const observer = new ResizeObserver(layout);
  observer.observe(zone);

  return {
    el,
    update(nextPlaced) {
      const newIndex = nextPlaced.length > placed.length ? nextPlaced.length - 1 : -1;
      placed = nextPlaced;
      render(newIndex);
    },
    showWrong(pressed) {
      const column = columns.get(placed.length);
      if (!column) return;
      column.querySelector('.ghost')?.remove();
      const ghost = h('span', { class: `ghost base-${pressed}` }, pressed);
      ghost.addEventListener('animationend', () => ghost.remove());
      column.append(ghost);
      column.classList.remove('is-shaking');
      void column.offsetWidth; // restart the animation
      column.classList.add('is-shaking');
    },
    setHidden(hidden) {
      el.classList.toggle('is-hidden', hidden);
    },
    destroy: () => observer.disconnect(),
  };
}
