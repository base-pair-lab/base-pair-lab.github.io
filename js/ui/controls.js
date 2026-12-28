// Turns key presses and taps into bases. Both go through the same `onBase`.

import { baseFromKey, BASES, KEY_ORDER } from '../logic/bases.js';
import { h } from './dom.js';

export function createControls({ onBase, onPause, onMute }) {
  const buttons = KEY_ORDER.map((base, i) => {
    let handledByPointer = false;
    return h(
      'button',
      {
        class: `key base-${base}`,
        type: 'button',
        'data-base': base,
        'aria-label': `${BASES[base].name}, ${base}`,
        // React when the finger lands, not when it lifts, so fast typing feels right.
        onpointerdown: (event) => {
          if (event.button !== 0) return;
          handledByPointer = true;
          onBase(base);
        },
        onpointercancel: () => (handledByPointer = false),
        // Clicks without a pointer come from Enter, Space or a screen reader.
        onclick: () => {
          if (!handledByPointer) onBase(base);
          handledByPointer = false;
        },
      },
      h('span', { class: 'key-number' }, String(i + 1)),
      h('span', { class: 'key-letter' }, base),
      h('span', { class: 'key-name' }, BASES[base].name),
    );
  });

  function onKeyDown(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      event.preventDefault();
      onPause();
      return;
    }
    if (event.key.toLowerCase() === 'm') {
      onMute();
      return;
    }
    const base = baseFromKey(event);
    if (!base) return;
    event.preventDefault();
    const button = buttons[KEY_ORDER.indexOf(base)];
    button.classList.add('is-pressed');
    setTimeout(() => button.classList.remove('is-pressed'), 110);
    onBase(base);
  }

  window.addEventListener('keydown', onKeyDown);

  const el = h('div', { class: 'keys', role: 'group', 'aria-label': 'Bases' }, buttons);

  return {
    el,
    // Makes the right button stand out, or removes the hint with null.
    hint(base) {
      el.classList.toggle('has-hint', Boolean(base));
      for (const button of buttons) button.classList.toggle('is-hint', button.dataset.base === base);
    },
    destroy: () => window.removeEventListener('keydown', onKeyDown),
  };
}
