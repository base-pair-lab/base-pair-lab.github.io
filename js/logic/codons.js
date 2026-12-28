// Codons and the parts of the insulin coding sequence. Codons are numbered from
// 1 at the first AUG, so codon number = amino acid number in UniProt P01308.

import { buildProduct } from './bases.js';

const STOP_CODONS = ['UAA', 'UAG', 'UGA'];

export const REGIONS = [
  { id: 'signal', name: 'signal peptide', codons: [1, 24], kept: false },
  { id: 'bchain', name: 'B chain', codons: [25, 54], kept: true },
  { id: 'link1', name: 'link', codons: [55, 56], kept: false },
  { id: 'cpeptide', name: 'C peptide', codons: [57, 87], kept: false },
  { id: 'link2', name: 'link', codons: [88, 89], kept: false },
  { id: 'achain', name: 'A chain', codons: [90, 110], kept: true },
  { id: 'stop', name: 'stop codon', codons: [111, 111], kept: false },
];

export const regionOf = (codonNumber) =>
  REGIONS.find(({ codons: [first, last] }) => codonNumber >= first && codonNumber <= last);

// 'start' only for the first AUG. A later AUG simply codes for methionine.
export function codonKind(codon, number) {
  if (codon === 'AUG') return number === 1 ? 'start' : 'met';
  if (STOP_CODONS.includes(codon)) return 'stop';
  return null;
}

// The codons of a run, in order: { number, codon, kind }.
// Random practice bases are not a gene, so they get no start or stop marks.
export function getCodons({ template, codonNumbers, isGene }) {
  const mrna = buildProduct('transcribe', template);
  return codonNumbers.map((number, i) => {
    const codon = mrna.slice(i * 3, i * 3 + 3);
    return { number, codon, kind: isGene ? codonKind(codon, number) : null };
  });
}
