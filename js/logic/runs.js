// A run is the set of bases for one play-through: a whole level, or a short
// practice made from the codons where the player pressed a wrong key.

import { getSequence } from './levels.js';

export const MAX_RETRY_CODONS = 12;

export function levelRun(level, random = Math.random) {
  const { template } = getSequence(level, random);
  const firstCodon = level.cds ? (level.cds[0] - 1) / 3 + 1 : 1;
  return {
    title: level.title,
    template,
    codonNumbers: Array.from({ length: template.length / 3 }, (_, i) => firstCodon + i),
    isGene: Boolean(level.cds),
    isRetry: false,
    limitMs: level.limitSec * 1000,
  };
}

// Each codon with a mistake appears once, in its original order. If there are
// too many, the ones with the most mistakes are kept.
export function retryRun(run, mistakes) {
  const counts = new Map();
  for (const { index } of mistakes) {
    const codon = Math.floor(index / 3);
    counts.set(codon, (counts.get(codon) ?? 0) + 1);
  }
  const chosen = [...counts]
    .sort(([a, countA], [b, countB]) => countB - countA || a - b)
    .slice(0, MAX_RETRY_CODONS)
    .map(([codon]) => codon)
    .sort((a, b) => a - b);

  return {
    ...run,
    template: chosen.map((codon) => run.template.slice(codon * 3, codon * 3 + 3)).join(''),
    codonNumbers: chosen.map((codon) => run.codonNumbers[codon]),
    isRetry: true,
    limitMs: null,
  };
}
