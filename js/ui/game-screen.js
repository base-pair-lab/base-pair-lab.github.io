import { CODON_NOTES, REGION_NOTES } from '../content/facts.js';
import { hydrogenBonds, MODES } from '../logic/bases.js';
import { getCodons, regionOf } from '../logic/codons.js';
import { createGame, PENALTY_MS } from '../logic/game.js';
import { formatTime } from '../logic/timer.js';
import { createView } from '../view/index.js';
import { createControls } from './controls.js';
import { h } from './dom.js';

const LOW_TIME_MS = 10000;
const SPEED_MESSAGE_MS = 1500;
const END_DELAY_MS = 700;
const MISSES_BEFORE_HINT = 2;

export function createGameScreen({ mode, style, level, run, create3D, low, sound, store, onSlow, onRestart, onExit, onEnd }) {
  const isSpeed = style === 'speed';
  const { template } = run;
  const { pairs, name, from, to } = MODES[mode];
  // Codons belong to mRNA, so they are marked only in Transcribe.
  const codons = mode === 'transcribe' ? getCodons(run) : null;
  const showsParts = level.id === 'boss' && !run.isRetry;
  const game = createGame({ mode, style, template, limitMs: run.limitMs, now: () => performance.now() });
  const view = createView({ mode, template, codons, showNumbers: run.isGene, low, onSlow }, create3D);
  const controls = createControls({ onBase, onPause: togglePause, onMute: toggleSound });
  const timeouts = new Set();
  let messageTimeout = null;
  let missesHere = 0; // wrong keys at the current base
  let ended = false;

  // ---------- Elements ----------

  const levelName = `${level.label === 'Boss' ? 'Boss' : `Level ${level.label}`}: ${level.title}`;
  const count = h('span', { class: 'count' });
  const partName = h('span', { class: 'part-name' });
  const clock = isSpeed && h('span', { class: 'clock', role: 'timer' });
  const bar = h('span', { class: 'progress-fill' });
  const message = h('p', { class: 'message', 'aria-live': 'polite' });
  const rules =
    !isSpeed &&
    h(
      'ul',
      { class: 'rules', 'aria-label': 'Pairing rules' },
      Object.entries(pairs).map(([a, b]) =>
        h(
          'li',
          { 'data-rule': a },
          h('span', { class: `chip base-${a}` }, a),
          h('span', { class: 'rule-arrow' }, '→'),
          h('span', { class: `chip base-${b}` }, b),
        ),
      ),
    );

  const soundButton = h('button', { class: 'button', type: 'button', onclick: toggleSound });
  function toggleSound() {
    store.setSetting('sound', !store.settings().sound);
    renderSoundButton();
    sound.unlock();
    sound.play('correct', 'G');
  }
  function renderSoundButton() {
    soundButton.textContent = store.settings().sound ? 'Turn sound off' : 'Turn sound on';
  }
  renderSoundButton();

  const pauseDialog = h(
    'dialog',
    { class: 'pause', 'aria-labelledby': 'pause-title', onclose: closePause },
    h('h2', { id: 'pause-title' }, 'Paused'),
    h('p', {}, isSpeed ? 'The clock has stopped and the bases are hidden.' : 'The bases are hidden until you return.'),
    h('button', { class: 'button primary', type: 'button', onclick: () => pauseDialog.close() }, 'Resume'),
    h('button', { class: 'button', type: 'button', onclick: onRestart }, 'Restart'),
    soundButton,
    h('button', { class: 'button', type: 'button', onclick: onExit }, 'All levels'),
  );

  const el = h(
    'div',
    { class: `screen game is-${style} is-${mode}` },
    h(
      'header',
      { class: 'game-head' },
      h(
        'div',
        { class: 'game-title' },
        h('h1', { tabindex: '-1' }, run.isRetry ? 'Your mistakes' : levelName),
        run.isRetry ? h('p', {}, levelName) : h('p', {}, h('span', { class: 'wide-2' }, `${name}, `), `${from} → ${to}`),
      ),
      h('div', { class: 'game-status' }, clock, showsParts && partName, count),
      h('button', { class: 'button small', type: 'button', onclick: onRestart }, 'Restart'),
      h('button', { class: 'button small', type: 'button', onclick: openPause }, 'Pause'),
      h('div', { class: 'progress' }, bar),
    ),
    h('div', { class: 'stage' }, view.el),
    h('div', { class: 'guide' }, message, rules),
    controls.el,
    pauseDialog,
  );

  // ---------- Messages ----------

  function later(action, ms) {
    const id = setTimeout(() => {
      timeouts.delete(id);
      action();
    }, ms);
    timeouts.add(id);
    return id;
  }

  function setMessage(text, kind = '') {
    message.textContent = text;
    message.className = `message ${kind}`;
  }

  function prompt() {
    const base = template[game.placed.length];
    const isStart = game.status === 'ready';
    if (isSpeed) setMessage(isStart ? 'The clock starts with your first key.' : '');
    else if (isStart && run.isRetry) setMessage(`Only the groups of three you missed. Which base pairs with ${base}?`);
    else if (isStart && mode === 'replicate') setMessage(`You are making the continuous strand. Which base pairs with ${base}?`);
    else setMessage(`Template base ${base}. Which base pairs with it?`);
  }

  // Learn only: what to say after a correct base. New parts of the gene and
  // marked codons are pointed out; otherwise the hydrogen bonds are.
  function learnNote({ index, template: templateBase, base }) {
    const next = `Next: ${template[index + 1]}.`;
    if (index % 3 === 2) {
      const codon = (index - 2) / 3;
      const region = regionOf(run.codonNumbers[codon]);
      const nextRegion = regionOf(run.codonNumbers[codon + 1]);
      if (showsParts && nextRegion !== region) return `${REGION_NOTES[nextRegion.id]} ${next}`;
      const note = codons && CODON_NOTES[codons[codon].kind];
      if (note) return `${note} ${next}`;
    }
    return `${templateBase}–${base} joined by ${hydrogenBonds(base)} hydrogen bonds. ${next}`;
  }

  function markRule(base) {
    if (!rules) return;
    for (const item of rules.children) item.classList.toggle('is-marked', item.dataset.rule === base);
  }

  function updateStatus() {
    const done = game.placed.length;
    count.textContent = `${done} / ${template.length}`;
    bar.style.transform = `scaleX(${done / template.length})`;
    if (showsParts) {
      const codon = Math.floor(Math.min(done, template.length - 1) / 3);
      partName.textContent = regionOf(run.codonNumbers[codon]).name;
    }
    if (!clock) return;
    const left = game.remainingMs();
    clock.textContent = formatTime(left, { roundUp: true });
    clock.classList.toggle('is-low', left <= LOW_TIME_MS);
  }

  // ---------- Playing ----------

  function onBase(base) {
    if (pauseDialog.open || ended) return;
    const result = game.press(base);
    clearTimeout(messageTimeout);

    if (result.type === 'correct') {
      view.update(game.placed);
      sound.play('correct', base);
      missesHere = 0;
      markRule(null);
      controls.hint(null);
      if (game.status === 'finished') setMessage('Strand complete.', 'is-right');
      else if (isSpeed) setMessage('');
      else setMessage(learnNote(result), 'is-right');
    } else if (result.type === 'wrong') {
      view.showWrong(base);
      sound.play('wrong');
      if (isSpeed) {
        setMessage(`−${PENALTY_MS / 1000} s. ${result.rule}`, 'is-wrong');
        messageTimeout = later(prompt, SPEED_MESSAGE_MS);
      } else {
        setMessage(result.reason, 'is-wrong');
        markRule(result.template);
        missesHere += 1;
        if (missesHere >= MISSES_BEFORE_HINT) controls.hint(result.expected);
      }
    }
    updateStatus();
    endIfOver();
  }

  function endIfOver() {
    if (ended || (game.status !== 'finished' && game.status !== 'timeup')) return;
    ended = true;
    sound.play(game.status);
    if (game.status === 'timeup') setMessage('Time is up.', 'is-wrong');
    later(() => onEnd(game.results()), END_DELAY_MS);
  }

  const ticker = setInterval(() => {
    if (!isSpeed || ended) return;
    game.checkTime();
    updateStatus();
    endIfOver();
  }, 100);

  // ---------- Pause ----------

  function openPause() {
    if (pauseDialog.open || ended) return;
    game.pause();
    if (game.status === 'timeup') return;
    view.setHidden(true);
    pauseDialog.showModal();
  }

  function togglePause() {
    if (pauseDialog.open) pauseDialog.close();
    else openPause();
  }

  // Runs whenever the dialog closes.
  function closePause() {
    view.setHidden(false);
    game.resume();
  }

  const onVisibility = () => {
    if (document.hidden && game.status === 'playing') openPause();
  };
  document.addEventListener('visibilitychange', onVisibility);

  prompt();
  updateStatus();

  return {
    el,
    onShow() {
      el.querySelector('h1').focus({ preventScroll: true });
      view.update(game.placed);
    },
    destroy() {
      clearInterval(ticker);
      for (const id of timeouts) clearTimeout(id);
      document.removeEventListener('visibilitychange', onVisibility);
      controls.destroy();
      view.destroy();
    },
  };
}
