// Decides which screen is showing.

import { getLevel, LEVELS } from './logic/levels.js';
import { levelRun, retryRun } from './logic/runs.js';
import { createStore } from './logic/store.js';
import { h } from './ui/dom.js';
import { createGameScreen } from './ui/game-screen.js';
import { createHome } from './ui/home.js';
import { createPrimer } from './ui/primer.js';
import { createResults } from './ui/results.js';
import { createSound } from './ui/sound.js';
import { load3D, loaded3D } from './view/load3d.js';

const LOAD_LIMIT_MS = 6000;

const app = document.getElementById('app');
const store = createStore();
const sound = createSound({ isOn: () => store.settings().sound });
let screen = null;

for (const type of ['pointerup', 'keydown']) window.addEventListener(type, sound.unlock);

// Adding ?view=2d to the address always uses 2D.
const linkWants2D = new URLSearchParams(location.search).get('view') === '2d';
const uses2D = () => linkWants2D || store.settings().graphics === '2d';

// Three.js loads in the background while the first screen is already usable.
const prepareGraphics = () => {
  if (!uses2D()) load3D();
};

function show(next) {
  screen?.destroy?.();
  screen = next;
  app.replaceChildren(next.el);
  window.scrollTo(0, 0);
  next.onShow?.();
}

function showHome() {
  show(
    createHome({
      store,
      sound,
      onStart: (levelId) => openFromHome(() => playLevel(getLevel(levelId))),
      onPrimer: (startAt) => openFromHome(() => show(createPrimer({ startAt, onExit: goHome }))),
      onSettings: prepareGraphics,
    }),
  );
}

const playLevel = (level) => showGame(level, levelRun(level));

// Only seen on a slow connection, when a level is opened before 3D is ready.
async function showGameWhenReady(level, run) {
  const waiting = { el: h('p', { class: 'loading', role: 'status' }, 'Loading the 3D view…') };
  show(waiting);
  await Promise.race([load3D(), new Promise((resolve) => setTimeout(resolve, LOAD_LIMIT_MS))]);
  if (screen === waiting) showGame(level, run, loaded3D() ?? null); // unless the player went back
}

// Practice on mistakes always uses Learn: no timer, with reasons.
function showGame(level, run, create3D = uses2D() ? null : loaded3D()) {
  if (create3D === undefined) {
    showGameWhenReady(level, run);
    return;
  }
  const choice = store.choice();
  const settings = store.settings();
  const style = run.isRetry ? 'learn' : choice.style;
  show(
    createGameScreen({
      mode: choice.mode,
      style,
      level,
      run,
      create3D,
      low: settings.graphics === 'low',
      sound,
      store,
      onSlow: () => {
        if (!store.settings().graphicsChosen) store.setSetting('graphics', 'low');
      },
      onRestart: () => (run.isRetry ? showGame(level, run) : playLevel(level)),
      onExit: goHome,
      onEnd: (results) => showResults(level, run, results),
    }),
  );
}

function showResults(level, run, results) {
  const { mode, style } = store.choice();
  const next = LEVELS[LEVELS.indexOf(level) + 1];
  const counts = results.completed && !run.isRetry;
  show(
    createResults({
      mode,
      style: run.isRetry ? 'learn' : style,
      level,
      run,
      results,
      record: counts ? store.record(mode, style, level.id, results) : null,
      next,
      onRetry: () => showGame(level, retryRun(run, results.mistakes)),
      onAgain: () => playLevel(level),
      onNext: () => playLevel(next),
      onExit: goHome,
    }),
  );
}

// Leaving the home screen adds one history entry, so the phone's Back button
// returns to the level list instead of leaving the site.
function openFromHome(open) {
  history.pushState({ awayFromHome: true }, '');
  open();
}

function goHome() {
  if (history.state?.awayFromHome) history.back();
  else showHome();
}
window.addEventListener('popstate', showHome);

if (history.state?.awayFromHome) history.replaceState(null, '');
prepareGraphics();
showHome();
