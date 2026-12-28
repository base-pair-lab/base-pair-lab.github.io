// The skippable 2-minute introduction, one card at a time.

import { PRIMER } from '../content/primer.js';
import { h } from './dom.js';
import { createFigure } from './figures.js';

export function createPrimer({ startAt = PRIMER[0].id, onExit }) {
  let index = PRIMER.findIndex((card) => card.id === startAt);

  const position = h('p', { class: 'primer-position' });
  const steps = h('div', { class: 'primer-steps', 'aria-hidden': 'true' }, PRIMER.map(() => h('span')));
  const heading = h('h1', { tabindex: '-1' });
  const body = h('div', { class: 'primer-body' });
  const picture = h('div', { class: 'primer-picture' });
  const back = h('button', { class: 'button', type: 'button', onclick: () => go(-1) }, 'Back');
  const next = h('button', { class: 'button primary', type: 'button', onclick: () => go(1) });
  const cardEl = h('div', { class: 'primer-card' }, heading, picture, body);

  function render() {
    const { id, title, text = [], list } = PRIMER[index];
    position.textContent = `The basics, ${index + 1} of ${PRIMER.length}`;
    [...steps.children].forEach((step, i) => step.classList.toggle('is-done', i <= index));
    cardEl.dataset.card = id; // sets the card's colour
    heading.textContent = title;
    body.replaceChildren(
      ...text.map((paragraph) => h('p', {}, paragraph)),
      ...(list ? [h('ul', {}, list.map((item) => h('li', {}, item)))] : []),
    );
    const figure = createFigure(id);
    picture.replaceChildren(...(figure ? [figure] : []));
    picture.hidden = !figure;
    back.disabled = index === 0;
    next.textContent = index === PRIMER.length - 1 ? 'Choose a level' : 'Next';
  }

  function go(step) {
    if (index + step >= PRIMER.length) {
      onExit();
      return;
    }
    if (index + step < 0) return;
    index += step;
    render();
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowRight') go(1);
    else if (event.key === 'ArrowLeft') go(-1);
    else if (event.key === 'Escape') onExit();
  }
  window.addEventListener('keydown', onKeyDown);

  render();

  return {
    el: h(
      'div',
      { class: 'screen primer' },
      h('header', { class: 'primer-head' }, position, h('button', { class: 'button small', type: 'button', onclick: onExit }, 'Skip')),
      steps,
      cardEl,
      h('div', { class: 'primer-actions' }, back, next),
    ),
    onShow: () => heading.focus({ preventScroll: true }),
    destroy: () => window.removeEventListener('keydown', onKeyDown),
  };
}
