import { INS_CODING } from '../../data/insulin.js';
import { templateFromCoding } from './bases.js';

// `cds` is the first and last base in the insulin coding sequence, counted from 1.
export const LEVELS = [
  {
    id: 'warmup',
    label: '1',
    title: 'Warm-up',
    about: 'Random bases, for practice',
    cds: null,
    bases: 15,
    limitSec: 30,
  },
  {
    id: 'signal',
    label: '2',
    title: 'Signal peptide',
    about: 'Insulin coding bases 1–72',
    cds: [1, 72],
    bases: 72,
    limitSec: 110,
  },
  {
    id: 'bchain',
    label: '3',
    title: 'B chain',
    about: 'Insulin coding bases 73–162',
    cds: [73, 162],
    bases: 90,
    limitSec: 120,
  },
  {
    id: 'achain',
    label: '4',
    title: 'A chain',
    about: 'Insulin coding bases 268–330',
    cds: [268, 330],
    bases: 63,
    limitSec: 80,
  },
  {
    id: 'boss',
    label: 'Boss',
    title: 'Full coding sequence',
    about: 'Insulin coding bases 1–333',
    cds: [1, 333],
    bases: 333,
    limitSec: 480,
  },
];

export const getLevel = (id) => LEVELS.find((level) => level.id === id);

// Random DNA with every base used at least twice and no base three times in a row.
export function randomCoding(length, random = Math.random) {
  const pick = () => 'ATGC'[Math.floor(random() * 4)];
  for (;;) {
    let coding = '';
    while (coding.length < length) {
      const base = pick();
      if (!coding.endsWith(base + base)) coding += base;
    }
    if ([...'ATGC'].every((base) => coding.split(base).length > 2)) return coding;
  }
}

export function getSequence(level, random = Math.random) {
  const coding = level.cds
    ? INS_CODING.slice(level.cds[0] - 1, level.cds[1])
    : randomCoding(level.bases, random);
  return { coding, template: templateFromCoding(coding) };
}
