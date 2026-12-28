// Codons, insulin regions, "retry my mistakes" and the primer.

import { equal, ok, test } from './harness.js';
import { CODON_NOTES, LEVEL_FACTS, MODE_FACTS, REGION_NOTES } from '../js/content/facts.js';
import { PRIMER } from '../js/content/primer.js';
import { pairFor } from '../js/logic/bases.js';
import { codonKind, getCodons, REGIONS, regionOf } from '../js/logic/codons.js';
import { createGame } from '../js/logic/game.js';
import { getLevel, LEVELS } from '../js/logic/levels.js';
import { levelRun, MAX_RETRY_CODONS, retryRun } from '../js/logic/runs.js';
import { groupMistakes } from '../js/logic/scoring.js';
import { createFigure } from '../js/ui/figures.js';

// ---------- Codons and regions ----------

test('Codons', 'insulin has one start (codon 1), one inner AUG (codon 5) and one stop (codon 111)', () => {
  const codons = getCodons(levelRun(getLevel('boss')));
  equal(codons.length, 111);
  equal(
    codons.filter((c) => c.kind).map((c) => [c.number, c.codon, c.kind]),
    [[1, 'AUG', 'start'], [5, 'AUG', 'met'], [111, 'UAG', 'stop']],
  );
});

test('Codons', 'all three stop codons are recognised', () => {
  equal(['UAA', 'UAG', 'UGA', 'UGG'].map((codon) => codonKind(codon, 9)), ['stop', 'stop', 'stop', null]);
});

test('Codons', 'levels 3 and 4 have no start or stop, and keep their real codon numbers', () => {
  for (const [id, first, last] of [['bchain', 25, 54], ['achain', 90, 110]]) {
    const codons = getCodons(levelRun(getLevel(id)));
    equal([codons[0].number, codons.at(-1).number], [first, last], id);
    equal(codons.filter((c) => c.kind), [], id);
  }
});

test('Codons', 'random warm-up bases never get start or stop marks', () => {
  for (let i = 0; i < 100; i++) equal(getCodons(levelRun(getLevel('warmup'))).filter((c) => c.kind), []);
});

test('Codons', 'regions cover codons 1 to 111 and match UniProt P01308', async () => {
  let next = 1;
  for (const { codons: [first, last] } of REGIONS) {
    equal(first, next, 'gap or overlap');
    next = last + 1;
  }
  equal(next, 112);
  const text = (await (await fetch(new URL('../data/source/P01308.txt', import.meta.url))).text()).replaceAll('\r', '');
  const range = (pattern) => pattern.exec(text).slice(1).map(Number);
  equal(REGIONS.find((r) => r.id === 'signal').codons, range(/^FT {3}SIGNAL +(\d+)\.\.(\d+)/m));
  equal(REGIONS.find((r) => r.id === 'bchain').codons, range(/^FT {3}PEPTIDE +(\d+)\.\.(\d+)\nFT +\/note="Insulin B chain"/m));
  equal(REGIONS.find((r) => r.id === 'cpeptide').codons, range(/^FT {3}PROPEP +(\d+)\.\.(\d+)\nFT +\/note="C peptide"/m));
  equal(REGIONS.find((r) => r.id === 'achain').codons, range(/^FT {3}PEPTIDE +(\d+)\.\.(\d+)\nFT +\/note="Insulin A chain"/m));
  equal([24, 25, 56, 57, 111].map((n) => regionOf(n).id), ['signal', 'bchain', 'link1', 'cpeptide', 'stop']);
});

// ---------- Retry my mistakes ----------

const mistakesAt = (...indexes) => indexes.map((index) => ({ index }));

test('Retry', 'uses the codons with mistakes once each, in order, with their real numbers', () => {
  const run = levelRun(getLevel('signal'));
  const retry = retryRun(run, mistakesAt(13, 0, 12, 2, 71));
  equal(retry.codonNumbers, [1, 5, 24]);
  equal(retry.template, run.template.slice(0, 3) + run.template.slice(12, 15) + run.template.slice(69, 72));
  equal([retry.isRetry, retry.limitMs], [true, null]);
  equal(getCodons(retry).map((c) => c.kind), ['start', 'met', null]);
});

test('Retry', 'keeps the most-missed codons when there are too many', () => {
  const run = levelRun(getLevel('boss'));
  const everyCodon = Array.from({ length: 111 }, (_, i) => i * 3);
  const retry = retryRun(run, mistakesAt(...everyCodon, 330, 331, 300));
  equal(retry.codonNumbers.length, MAX_RETRY_CODONS);
  equal(retry.codonNumbers.slice(-2), [101, 111]);
});

test('Retry', 'can be played to the end, also after a retry of a retry', () => {
  let run = levelRun(getLevel('achain'));
  for (let round = 0; round < 3; round++) {
    const game = createGame({ mode: 'transcribe', style: 'learn', template: run.template, limitMs: run.limitMs, now: () => 0 });
    for (const base of run.template) {
      game.press('T'); // always wrong in Transcribe
      game.press(pairFor('transcribe', base));
    }
    equal(game.status, 'finished', `round ${round}`);
    run = retryRun(run, game.results().mistakes);
    equal(run.template.length, MAX_RETRY_CODONS * 3, `round ${round}`);
  }
});

test('Retry', 'groups mistakes with the most frequent first', () => {
  const m = (template, pressed) => ({ template, pressed, expected: 'x' });
  const groups = groupMistakes([m('A', 'G'), m('C', 'C'), m('C', 'C'), m('A', 'T')]);
  equal(groups.map((g) => [g.template + g.pressed, g.count]), [['CC', 2], ['AG', 1], ['AT', 1]]);
});

// ---------- Learning text ----------

const primerText = PRIMER.map(({ title, text = [], list = [] }) => [title, ...text, ...list].join(' ')).join(' ');

test('Primer', 'covers every required idea', () => {
  for (const term of [
    'pairs with', 'template strand', 'coding strand', 'promoter', 'terminator', 'RNA polymerase', 'DNA polymerase',
    '5′', '3′', 'fragments', 'codon', 'AUG', 'stop codon', 'C peptide', 'mature insulin', 'not the whole gene', 'Introns',
  ]) {
    ok(primerText.includes(term), `missing: ${term}`);
  }
});

test('Primer', 'can be read in 2 minutes (at most 300 words)', () => {
  const words = primerText.split(/\s+/).length;
  ok(words <= 300, `${words} words`);
});

test('Primer', 'has a labelled picture for every card except the closing list', () => {
  for (const { id, list } of PRIMER) {
    if (list) continue;
    const figure = createFigure(id);
    equal(figure.getAttribute('role'), 'img', id);
    ok(figure.getAttribute('aria-label').length > 20, `${id} needs a description`);
  }
});

test('Primer', 'uses NCERT spelling, and every level and mode has a fact', () => {
  const all = [primerText, ...[LEVEL_FACTS, MODE_FACTS, CODON_NOTES, REGION_NOTES].flatMap(Object.values)].join(' ');
  ok(!/C-peptide|disulfide|start codon codes/i.test(all), 'use "C peptide" and "disulphide"');
  for (const { id } of LEVELS) ok(LEVEL_FACTS[id], `no fact for ${id}`);
  for (const { id } of REGIONS.slice(1)) ok(REGION_NOTES[id], `no note for ${id}`);
});
