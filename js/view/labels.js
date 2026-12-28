// Text around the strands, shared by the 2D and 3D views: 5' and 3' ends, strand
// names, the enzyme's name and the codon brackets. Always ordinary page text, so
// it stays sharp at any size.

import { MODES } from '../logic/bases.js';
import { h } from '../ui/dom.js';

const CODON_LABELS = { start: 'Start codon', met: 'Methionine', stop: 'Stop codon' };

// Keeps only the elements from first to last, adding any that are missing.
export function keepRange(elements, first, last, build) {
  for (const [i, element] of elements) {
    if (i < first || i > last) {
      element.remove();
      elements.delete(i);
    }
  }
  for (let i = first; i <= last; i++) {
    if (!elements.has(i)) elements.set(i, build(i));
  }
}

export function createLabels({ mode, codons = null, showNumbers = true }) {
  const { enzyme, product, to } = MODES[mode];
  const growingEnd = h('span', { class: 'end growing-end' }, '3′');
  const growingStrip = h('div', { class: 'strip strip-ends' }, growingEnd);
  const codonStrip = h('div', { class: 'strip' });
  const brackets = new Map(); // codon index -> element, only for visible codons
  let column = 0;

  const topRow = h(
    'div',
    { class: 'strand-row' },
    h('span', { class: 'end' }, '3′'),
    h('span', { class: 'enzyme-name' }, enzyme),
    h('span', { class: 'strand-name' }, 'Template', h('span', { class: 'wide-1' }, ' strand'), h('span', { class: 'wide-2' }, ' (DNA)')),
    h('span', { class: 'end' }, '5′'),
  );
  const codonRow = codons && h('div', { class: 'codon-row' }, codonStrip);
  const bottomRow = h(
    'div',
    { class: 'strand-row' },
    h('span', { class: 'end' }, '5′'),
    growingStrip,
    h('span', { class: 'strand-name' }, product, product !== to && h('span', { class: 'wide-2' }, ` (${to}, made continuously)`), ' grows 5′ → 3′'),
  );

  function buildBracket(index) {
    const bracket = h('span');
    bracket.style.left = `${index * 3 * column}px`;
    codonStrip.append(bracket);
    return bracket;
  }

  // Each bracket spans three bases. A start or stop is named only once it is complete.
  function fillBracket(bracket, index, placedCount) {
    const { number, kind } = codons[index];
    const isDone = placedCount >= index * 3 + 3;
    const isCurrent = !isDone && placedCount >= index * 3;
    bracket.className = ['codon', isDone && 'is-done', isDone && kind, isCurrent && 'is-current'].filter(Boolean).join(' ');
    bracket.textContent = isDone && kind ? CODON_LABELS[kind] : showNumbers ? `Codon ${number}` : '';
  }

  return {
    topRow,
    codonRow,
    bottomRow,
    // Shows the codons between two base positions; `columnWidth` is one base in pixels.
    render(placedCount, firstBase, lastBase, columnWidth) {
      if (columnWidth !== column) keepRange(brackets, 0, -1);
      column = columnWidth;
      if (codons) {
        keepRange(brackets, Math.floor(firstBase / 3), Math.floor(lastBase / 3), buildBracket);
        for (const [i, bracket] of brackets) fillBracket(bracket, i, placedCount);
      }
      growingEnd.style.left = `${placedCount * column}px`;
      growingEnd.hidden = placedCount === 0;
    },
    slide(x) {
      growingStrip.style.transform = codonStrip.style.transform = `translate3d(${x}px, 0, 0)`;
    },
  };
}
