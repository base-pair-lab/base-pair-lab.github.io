// Saved scores and settings, blocked storage, slow-device check and sound.

import { equal, ok, test } from './harness.js';
import { createSpeedCheck } from '../js/logic/speed-check.js';
import { createStore, isBetter } from '../js/logic/store.js';
import { createSound } from '../js/ui/sound.js';

const fakeStorage = (text = null) => {
  const box = { text };
  return { box, getItem: () => box.text, setItem: (_, value) => (box.text = value) };
};
const result = (timeMs, accuracy) => ({ timeMs, accuracy });

test('Saved scores', 'Speed compares time first, then accuracy; Learn only accuracy', () => {
  equal(isBetter('speed', result(50, 0.8), null), true, 'first result');
  equal(isBetter('speed', result(40, 0.8), result(50, 1)), true, 'faster');
  equal(isBetter('speed', result(60, 1), result(50, 0.8)), false, 'slower');
  equal(isBetter('speed', result(50, 0.9), result(50, 0.8)), true, 'same time, more accurate');
  equal(isBetter('learn', result(90, 0.9), result(10, 0.8)), true, 'Learn ignores time');
  equal(isBetter('learn', result(1, 0.8), result(10, 0.8)), false, 'an equal score is not a new best');
});

test('Saved scores', 'come back after the page is reopened', () => {
  const storage = fakeStorage();
  const first = createStore(() => storage);
  equal(first.record('transcribe', 'speed', 'signal', result(60000, 0.9)), { previous: null, isBest: true });
  first.setSetting('sound', false);
  first.setChoice('mode', 'transcribe');

  const second = createStore(() => storage);
  equal(second.best('transcribe', 'speed', 'signal'), result(60000, 0.9));
  equal(second.best('replicate', 'speed', 'signal'), null, 'modes are separate');
  equal([second.settings().sound, second.choice().mode], [false, 'transcribe']);
  equal(second.record('transcribe', 'speed', 'signal', result(70000, 1)).isBest, false);
  second.clearScores();
  equal([createStore(() => storage).hasScores(), createStore(() => storage).settings().sound], [false, false]);
});

test('Saved scores', 'the game keeps working when storage is blocked', () => {
  const blocked = [
    () => { throw new Error('SecurityError'); },
    () => ({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } }),
    () => ({ getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }),
    () => null,
  ];
  for (const backend of blocked) {
    const store = createStore(backend);
    equal(store.record('replicate', 'learn', 'warmup', result(1000, 1)).isBest, true);
    equal(store.best('replicate', 'learn', 'warmup'), result(1000, 1), 'kept until the page closes');
    equal(store.canSave(), false);
  }
});

test('Saved scores', 'damaged or strange data is ignored', () => {
  for (const text of ['{broken', 'null', '[]', '5', '{"best":{"a":{"timeMs":"x","accuracy":9}},"settings":{"graphics":"ultra","sound":"yes"},"choice":7}']) {
    const store = createStore(() => fakeStorage(text));
    equal(store.settings(), { sound: true, graphics: 'full', graphicsChosen: false }, text);
    equal([store.choice(), store.hasScores(), store.canSave()], [{ mode: 'replicate', style: 'learn' }, false, true], text);
  }
});

test('Slow devices', 'are noticed once, but fast ones and short pauses are not', () => {
  const run = (gap, count = 60) => {
    const check = createSpeedCheck();
    return Array.from({ length: count }, (_, i) => check(gap(i))).filter(Boolean).length;
  };
  equal(run(() => 16.7, 300), 0, '60 frames per second');
  equal(run(() => 33.3, 300), 0, '30 frames per second');
  equal(run(() => 55, 300), 1, '18 frames per second');
  equal(run((i) => (i % 10 === 0 ? 120 : 17), 300), 0, 'a few slow frames');
  equal(run(() => 5000, 300), 0, 'app in the background');
});

test('Sound', 'does nothing when muted, and never fails without audio support', () => {
  let made = 0;
  const muted = createSound({ isOn: () => false, makeContext: () => (made += 1) });
  muted.play('correct', 'A');
  equal(made, 0, 'no audio is started while muted');
  for (const makeContext of [() => null, () => { throw new Error('no audio'); }]) {
    const sound = createSound({ isOn: () => true, makeContext });
    for (const name of ['correct', 'wrong', 'finished', 'timeup']) sound.play(name, 'G');
    sound.unlock();
  }
  ok(true, '');
});
