import { LEVELS } from '../logic/levels.js';
import { formatTime } from '../logic/timer.js';
import { h } from './dom.js';
import { createSettings } from './settings.js';

const MODE_OPTIONS = [
  { value: 'replicate', title: 'Replicate', detail: 'DNA → DNA. A pairs with T.' },
  { value: 'transcribe', title: 'Transcribe', detail: 'DNA → mRNA. A pairs with U.' },
];

const STYLE_OPTIONS = [
  { value: 'learn', title: 'Learn', detail: 'No timer. Every wrong key is explained.' },
  { value: 'speed', title: 'Speed', detail: 'Beat the clock. A wrong key costs 3 seconds.' },
];

export function createHome({ store, sound, onStart, onPrimer, onSettings }) {
  const levelList = h('ol', { class: 'levels' });

  function bestText(level) {
    const { mode, style } = store.choice();
    const best = store.best(mode, style, level.id);
    if (!best) return null;
    return `Best ${style === 'speed' ? formatTime(best.timeMs) : `${Math.floor(best.accuracy * 100)}%`}`;
  }

  function renderLevels() {
    const isSpeed = store.choice().style === 'speed';
    levelList.replaceChildren(
      ...LEVELS.map((level) => {
        const best = bestText(level);
        return h(
          'li',
          {},
          h(
            'button',
            { class: 'level', type: 'button', 'data-level': level.id, onclick: () => onStart(level.id) },
            h('span', { class: 'level-no' }, level.label),
            h(
              'span',
              { class: 'level-text' },
              h('span', { class: 'level-title' }, level.title),
              h('span', { class: 'level-about' }, level.about),
            ),
            h(
              'span',
              { class: 'level-size' },
              h('span', {}, `${level.bases} bases`),
              isSpeed && h('span', {}, `${formatTime(level.limitSec * 1000)} limit`),
              best && h('span', { class: 'level-best' }, best),
            ),
          ),
        );
      }),
    );
  }

  function picker(legend, name, options) {
    return h(
      'fieldset',
      { class: 'picker' },
      h('legend', {}, legend),
      h(
        'div',
        { class: 'picker-options' },
        options.map(({ value, title, detail }) =>
          h(
            'label',
            { class: `option tone-${value}` },
            h('input', {
              type: 'radio',
              name,
              value,
              checked: store.choice()[name] === value,
              onchange: () => {
                store.setChoice(name, value);
                renderLevels();
              },
            }),
            h('span', { class: 'option-frame' }),
            h('span', { class: 'option-title' }, title),
            h('span', { class: 'option-detail' }, detail),
            h('span', { class: 'option-tick', 'aria-hidden': 'true' }, '✓'),
          ),
        ),
      ),
    );
  }

  const slowNote = h(
    'p',
    { class: 'note' },
    'Low graphics is on, because 3D ran slowly on this device. You can change this in Settings.',
  );

  function renderSlowNote() {
    const { graphics, graphicsChosen } = store.settings();
    slowNote.hidden = graphicsChosen || graphics !== 'low';
  }

  // The box is made fresh each time, so it always shows the current settings.
  function openSettings() {
    const dialog = createSettings({
      store,
      sound,
      onChange: () => {
        renderLevels();
        renderSlowNote();
        onSettings();
      },
    });
    dialog.addEventListener('close', () => dialog.remove());
    el.append(dialog);
    dialog.showModal();
  }

  const el = h(
    'div',
    { class: 'screen home' },
    h(
      'header',
      { class: 'home-head' },
      h('h1', {}, 'Base Pair Lab'),
      h('button', { class: 'button small', type: 'button', onclick: openSettings }, 'Settings'),
      h('p', {}, 'Build DNA and mRNA one base at a time, using the human insulin gene.'),
    ),
    h(
      'button',
      { class: 'primer-link', type: 'button', onclick: () => onPrimer() },
      h('span', { class: 'primer-link-title' }, 'New here? Read the basics first'),
      h('span', {}, 'Base pairing, strands, enzymes and codons in 2 minutes. You can skip it.'),
    ),
    slowNote,
    picker('What will you make?', 'mode', MODE_OPTIONS),
    picker('How will you play?', 'style', STYLE_OPTIONS),
    h('h2', { class: 'levels-head' }, 'Choose a level'),
    levelList,
    h(
      'p',
      { class: 'note' },
      'The game uses only the coding part of the insulin gene (333 bases). It is not the whole gene or the full mRNA, and introns are left out. ',
      h('button', { class: 'text-link', type: 'button', onclick: () => onPrimer('simplified') }, 'See what the game simplifies'),
    ),
  );

  renderLevels();
  renderSlowNote();

  return { el };
}
