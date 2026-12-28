import { equal, ok, test } from './harness.js';
import { baseFromKey, explainWrong, KEY_ORDER, pairFor } from '../js/logic/bases.js';
import { createGame } from '../js/logic/game.js';
import { getSequence, LEVELS, randomCoding } from '../js/logic/levels.js';
import { createScore, mostConfused } from '../js/logic/scoring.js';
import { createTimer, formatTime } from '../js/logic/timer.js';

// A clock the tests can move by hand.
function fakeClock() {
  let time = 1000;
  return { now: () => time, advance: (ms) => (time += ms) };
}

// ---------- Pairing ----------

test('Pairing', 'Replicate: A-T, T-A, G-C, C-G', () => {
  equal([...'ATGC'].map((b) => pairFor('replicate', b)).join(''), 'TACG');
});

test('Pairing', 'Transcribe: A-U, T-A, G-C, C-G', () => {
  equal([...'ATGC'].map((b) => pairFor('transcribe', b)).join(''), 'UACG');
});

test('Pairing', 'every wrong key has a one-line reason that ends with the right rule', () => {
  for (const mode of ['replicate', 'transcribe']) {
    for (const template of 'ATGC') {
      const expected = pairFor(mode, template);
      for (const pressed of KEY_ORDER.filter((b) => b !== expected)) {
        const reason = explainWrong(mode, template, pressed);
        ok(reason.endsWith(`${template} pairs with ${expected}.`), `${mode} ${template}${pressed}: ${reason}`);
        ok(reason.length <= 80 && !reason.includes('\n'), `too long: ${reason}`);
      }
    }
  }
});

test('Pairing', 'T in Transcribe and U in Replicate get their own explanation', () => {
  ok(explainWrong('transcribe', 'A', 'T').startsWith('RNA has no thymine'), 'T in RNA');
  ok(explainWrong('replicate', 'A', 'U').startsWith('Uracil (U) is found in RNA'), 'U in DNA');
});

test('Pairing', 'keys A/1, T/2, G/3, C/4, U/5 work in upper and lower case', () => {
  equal(['a', 't', 'g', 'c', 'u'].map((key) => baseFromKey({ key })), KEY_ORDER);
  equal(['A', 'T', 'G', 'C', 'U'].map((key) => baseFromKey({ key })), KEY_ORDER);
  equal(['1', '2', '3', '4', '5'].map((key) => baseFromKey({ key })), KEY_ORDER);
});

test('Pairing', 'other keys are ignored, and Hindi layouts use the physical key', () => {
  for (const key of ['b', '6', '0', ' ', 'Enter', 'Tab', 'Backspace', 'F1']) {
    equal(baseFromKey({ key, code: key }), null, key);
  }
  equal(baseFromKey({ key: 'ो', code: 'KeyA' }), 'A');
  equal(baseFromKey({ key: '१', code: 'Digit1' }), 'A');
});

// ---------- Timer ----------

test('Timer', 'counts down and expires at the limit', () => {
  const clock = fakeClock();
  const timer = createTimer({ limitMs: 30000, now: clock.now });
  clock.advance(5000);
  equal(timer.remainingMs(), 30000, 'before start');
  timer.start();
  clock.advance(29999);
  equal([timer.remainingMs(), timer.isExpired()], [1, false]);
  clock.advance(5000);
  equal([timer.remainingMs(), timer.usedMs(), timer.isExpired()], [0, 30000, true]);
});

test('Timer', 'does not run while paused', () => {
  const clock = fakeClock();
  const timer = createTimer({ limitMs: 30000, now: clock.now });
  timer.start();
  clock.advance(4000);
  timer.pause();
  clock.advance(60000);
  equal(timer.usedMs(), 4000);
  timer.start();
  clock.advance(1000);
  equal(timer.usedMs(), 5000);
});

test('Timer', 'a penalty takes time away', () => {
  const clock = fakeClock();
  const timer = createTimer({ limitMs: 10000, now: clock.now });
  timer.start();
  clock.advance(2000);
  timer.addPenalty(3000);
  equal([timer.remainingMs(), timer.penaltyMs()], [5000, 3000]);
  timer.addPenalty(6000);
  equal([timer.remainingMs(), timer.isExpired()], [0, true]);
});

test('Timer', 'has no limit in Learn', () => {
  const clock = fakeClock();
  const timer = createTimer({ now: clock.now });
  timer.start();
  clock.advance(9999999);
  equal([timer.remainingMs(), timer.isExpired()], [null, false]);
});

test('Timer', 'formats minutes and seconds', () => {
  equal([0, 999, 65000, 480000].map((ms) => formatTime(ms)), ['0:00', '0:00', '1:05', '8:00']);
  equal([1, 1000, 1001].map((ms) => formatTime(ms, { roundUp: true })), ['0:01', '0:01', '0:02']);
});

// ---------- Scoring ----------

test('Scoring', 'accuracy is correct keys divided by all keys', () => {
  const score = createScore();
  equal(score.summary().accuracy, null, 'no keys yet');
  for (let i = 0; i < 9; i++) score.addCorrect();
  score.addMistake({ index: 0, template: 'A', pressed: 'T', expected: 'U' });
  const { correct, wrong, accuracy } = score.summary();
  equal([correct, wrong, accuracy], [9, 1, 0.9]);
});

test('Scoring', 'finds the most confused pair', () => {
  const mistake = (template, pressed) => ({ template, pressed, expected: 'U' });
  equal(mostConfused([]), null);
  const top = mostConfused([mistake('G', 'A'), mistake('A', 'T'), mistake('A', 'G'), mistake('A', 'T')]);
  equal([top.template, top.pressed, top.count], ['A', 'T', 2]);
  equal(mostConfused([mistake('G', 'A'), mistake('A', 'T')]).template, 'G', 'tie keeps the first');
});

// ---------- Levels ----------

test('Levels', 'have the planned number of bases and time limits', () => {
  equal(
    LEVELS.map((level) => [getSequence(level).template.length, level.bases, level.limitSec]),
    [[15, 15, 30], [72, 72, 110], [90, 90, 120], [63, 63, 80], [333, 333, 480]],
  );
});

test('Levels', 'warm-up uses every base and never repeats one three times in a row', () => {
  for (let i = 0; i < 200; i++) {
    const coding = randomCoding(15);
    ok(/^[ATGC]{15}$/.test(coding), coding);
    ok(!/(.)\1\1/.test(coding), `three in a row: ${coding}`);
    ok([...'ATGC'].every((base) => coding.split(base).length > 2), `missing bases: ${coding}`);
  }
});

// ---------- Full game ----------

const newGame = (options) => {
  const clock = fakeClock();
  const game = createGame({ mode: 'transcribe', style: 'speed', template: 'ATGC', limitMs: 10000, now: clock.now, ...options });
  return { clock, game };
};

test('Game', 'every level can be finished in both modes, in Learn and Speed', () => {
  for (const level of LEVELS) {
    const { coding, template } = getSequence(level);
    for (const mode of ['replicate', 'transcribe']) {
      for (const style of ['learn', 'speed']) {
        const { clock, game } = newGame({ mode, style, template, limitMs: level.limitSec * 1000 });
        for (const base of template) {
          game.press(pairFor(mode, base));
          clock.advance(200);
        }
        const name = `${level.id} ${mode} ${style}`;
        equal(game.status, 'finished', name);
        equal(game.placed, mode === 'replicate' ? coding : coding.replaceAll('T', 'U'), name);
        equal(game.results().accuracy, 1, name);
      }
    }
  }
});

test('Game', 'the clock starts with the first key', () => {
  const { clock, game } = newGame();
  clock.advance(60000);
  equal([game.status, game.remainingMs()], ['ready', 10000]);
  game.press('U');
  clock.advance(1000);
  equal([game.status, game.remainingMs()], ['playing', 9000]);
});

test('Game', 'a wrong key is not placed; Speed takes 3 seconds, Learn takes none', () => {
  const speed = newGame().game;
  equal(speed.press('T').type, 'wrong');
  equal([speed.placed, speed.remainingMs()], ['', 7000]);
  const learn = newGame({ style: 'learn' }).game;
  const result = learn.press('T');
  equal([result.type, result.expected, learn.remainingMs()], ['wrong', 'U', null]);
  equal(learn.press('U').type, 'correct');
});

test('Game', 'ends when the time runs out, also through penalties', () => {
  const { clock, game } = newGame();
  game.press('U');
  clock.advance(10000);
  equal([game.checkTime(), game.status, game.press('A').type], [true, 'timeup', 'ignored']);

  const second = newGame().game;
  for (let i = 0; i < 4; i++) second.press('T');
  const { timeMs, penaltyMs, completed } = second.results();
  equal([second.status, timeMs, penaltyMs, completed], ['timeup', 10000, 10000, false]);
});

test('Game', 'ignores keys while paused and keeps the time', () => {
  const { clock, game } = newGame();
  game.press('U');
  game.pause();
  clock.advance(60000);
  equal([game.press('A').type, game.placed, game.remainingMs()], ['ignored', 'U', 10000]);
  game.resume();
  equal(game.press('A').type, 'correct');
});
