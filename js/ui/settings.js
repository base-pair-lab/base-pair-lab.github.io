// Settings box: sound, graphics and clearing the best scores.

import { h } from './dom.js';

const GRAPHICS_OPTIONS = [
  { value: 'full', title: 'Full 3D', detail: 'Best on laptops and newer phones.' },
  { value: 'low', title: 'Low graphics', detail: 'Simpler 3D for slower phones.' },
  { value: '2d', title: 'Flat 2D', detail: 'Lightest, and uses the least data.' },
];

export function createSettings({ store, sound, onChange }) {
  const { graphics, sound: soundOn } = store.settings();

  const soundSwitch = h('input', {
    type: 'checkbox',
    role: 'switch',
    checked: soundOn,
    onchange: () => {
      store.setSetting('sound', soundSwitch.checked);
      sound.unlock();
      sound.play('correct', 'G');
      onChange();
    },
  });

  // Asks a second time before clearing, because it cannot be undone.
  let isAsking = false;
  const clear = h(
    'button',
    {
      class: 'button',
      type: 'button',
      disabled: !store.hasScores(),
      onclick: () => {
        if (!isAsking) {
          isAsking = true;
          clear.textContent = 'Press again to clear all best scores';
          return;
        }
        store.clearScores();
        clear.textContent = 'Best scores cleared';
        clear.disabled = true;
        onChange();
      },
    },
    'Clear best scores',
  );

  const el = h(
    'dialog',
    { class: 'pause settings', 'aria-labelledby': 'settings-title' },
    h('h2', { id: 'settings-title' }, 'Settings'),
    h('label', { class: 'switch' }, h('span', {}, 'Sound'), soundSwitch),
    h(
      'fieldset',
      { class: 'graphics' },
      h('legend', {}, 'Graphics'),
      GRAPHICS_OPTIONS.map(({ value, title, detail }) =>
        h(
          'label',
          { class: `option tone-${value}` },
          h('input', {
            type: 'radio',
            name: 'graphics',
            value,
            checked: graphics === value,
            onchange: () => {
              store.setSetting('graphics', value);
              store.setSetting('graphicsChosen', true);
              onChange();
            },
          }),
          h('span', { class: 'option-frame' }),
          h('span', { class: 'option-title' }, title),
          h('span', { class: 'option-detail' }, detail),
          h('span', { class: 'option-tick', 'aria-hidden': 'true' }, '✓'),
        ),
      ),
    ),
    clear,
    h(
      'p',
      {},
      store.canSave()
        ? 'Scores and settings are saved only in this browser. Nothing is sent anywhere.'
        : 'This browser does not allow saving, so scores last only until you close the page.',
    ),
    h('button', { class: 'button primary', type: 'button', onclick: () => el.close() }, 'Done'),
  );

  return el;
}
