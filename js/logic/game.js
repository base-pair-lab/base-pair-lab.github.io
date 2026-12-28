// One run of one level. Knows the rules, the clock and the score, but not the screen.
//
// status: 'ready' -> 'playing' <-> 'paused' -> 'finished' or 'timeup'
// The clock starts with the first key, so reading the screen costs no time.

import { explainWrong, pairFor, ruleText } from './bases.js';
import { createScore } from './scoring.js';
import { createTimer } from './timer.js';

export const PENALTY_MS = 3000;

export function createGame({ mode, style, template, limitMs, now }) {
  const isSpeed = style === 'speed';
  const timer = createTimer({ limitMs: isSpeed ? limitMs : null, now });
  const score = createScore();
  let status = 'ready';
  let placed = '';

  function checkTime() {
    if (status === 'playing' && timer.isExpired()) {
      timer.pause();
      status = 'timeup';
    }
    return status === 'timeup';
  }

  function press(base) {
    if (status === 'ready') {
      timer.start();
      status = 'playing';
    }
    if (status !== 'playing' || checkTime()) return { type: 'ignored' };

    const index = placed.length;
    const templateBase = template[index];
    const expected = pairFor(mode, templateBase);

    if (base === expected) {
      placed += base;
      score.addCorrect();
      if (placed.length === template.length) {
        timer.pause();
        status = 'finished';
      }
      return { type: 'correct', index, base, template: templateBase };
    }

    score.addMistake({ index, template: templateBase, pressed: base, expected });
    if (isSpeed) {
      timer.addPenalty(PENALTY_MS);
      checkTime();
    }
    return {
      type: 'wrong',
      index,
      pressed: base,
      expected,
      template: templateBase,
      reason: explainWrong(mode, templateBase, base),
      rule: ruleText(mode, templateBase),
    };
  }

  return {
    press,
    checkTime,
    pause() {
      if (status !== 'playing' || checkTime()) return;
      timer.pause();
      status = 'paused';
    },
    resume() {
      if (status !== 'paused') return;
      timer.start();
      status = 'playing';
    },
    get status() {
      return status;
    },
    get placed() {
      return placed;
    },
    remainingMs: timer.remainingMs,
    results: () => ({
      completed: status === 'finished',
      placed: placed.length,
      total: template.length,
      timeMs: timer.usedMs(),
      penaltyMs: Math.min(timer.penaltyMs(), timer.usedMs()), // never more than the time used
      ...score.summary(),
    }),
  };
}
