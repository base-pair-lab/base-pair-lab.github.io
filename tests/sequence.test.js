// Checks the game's insulin sequence against the original NCBI and UniProt files.

import { equal, ok, test } from './harness.js';
import { INS_CODING, INS_SOURCE } from '../data/insulin.js';
import { buildProduct, templateFromCoding } from '../js/logic/bases.js';
import { getLevel, getSequence } from '../js/logic/levels.js';

const GROUP = 'Insulin sequence';

async function load(name) {
  const response = await fetch(new URL(`../data/source/${name}`, import.meta.url));
  if (!response.ok) throw new Error(`could not load ${name}`);
  return (await response.text()).replaceAll('\r', '');
}

// Standard genetic code, in the usual T, C, A, G order. * is a stop codon.
const AMINO = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
function translate(coding) {
  let protein = '';
  for (let i = 0; i + 2 < coding.length; i += 3) {
    const [a, b, c] = [...coding.slice(i, i + 3)].map((base) => 'TCAG'.indexOf(base));
    protein += AMINO[16 * a + 4 * b + c];
  }
  return protein;
}

const uniprotSequence = (text) =>
  /^SQ {3}.*\n([\s\S]*?)^\/\//m.exec(text)[1].replace(/\s/g, '');

test(GROUP, 'matches the NCBI coding-sequence file', async () => {
  const fasta = await load('INS_cds.fasta');
  ok(fasta.startsWith(`>lcl|${INS_SOURCE.accession}_cds`), 'wrong accession in FASTA header');
  equal(INS_CODING, fasta.split('\n').slice(1).join('').trim());
});

test(GROUP, 'matches bases 60..392 of the full GenBank record', async () => {
  const record = await load('NM_000207.gb');
  const origin = record.split('ORIGIN')[1].replace(/[^acgt]/g, '').toUpperCase();
  const [first, last] = INS_SOURCE.cdsLocation;
  ok(record.includes(`CDS             ${first}..${last}`), 'CDS location not found in record');
  equal(origin.length, 465, 'mRNA record length');
  equal(INS_CODING, origin.slice(first - 1, last));
});

test(GROUP, 'has 333 bases, starts with ATG and ends with TAG', () => {
  equal(INS_CODING.length, 333);
  equal(INS_CODING.slice(0, 3), 'ATG');
  equal(INS_CODING.slice(-3), 'TAG');
});

test(GROUP, 'translates to UniProt P01308 (110 amino acids, then stop)', async () => {
  const uniprot = uniprotSequence(await load('P01308.txt'));
  equal(uniprot.length, 110, 'UniProt length');
  equal(translate(INS_CODING), `${uniprot}*`);
});

test(GROUP, 'level ranges match the UniProt signal peptide, B chain and A chain', async () => {
  const text = await load('P01308.txt');
  const protein = uniprotSequence(text);
  const features = {
    signal: /^FT {3}SIGNAL +(\d+)\.\.(\d+)/m,
    bchain: /^FT {3}PEPTIDE +(\d+)\.\.(\d+)\nFT +\/note="Insulin B chain"/m,
    achain: /^FT {3}PEPTIDE +(\d+)\.\.(\d+)\nFT +\/note="Insulin A chain"/m,
  };
  for (const [id, pattern] of Object.entries(features)) {
    const [first, last] = pattern.exec(text).slice(1).map(Number);
    equal(getLevel(id).cds, [first * 3 - 2, last * 3], `${id} range`);
    equal(translate(getSequence(getLevel(id)).coding), protein.slice(first - 1, last), id);
  }
});

test(GROUP, 'template strand comes from the coding strand and rebuilds it', () => {
  const template = templateFromCoding(INS_CODING);
  equal(template.slice(0, 6), 'TACCGG');
  equal(buildProduct('replicate', template), INS_CODING);
  equal(buildProduct('transcribe', template), INS_CODING.replaceAll('T', 'U'));
});
