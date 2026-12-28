// Pictures for the primer and the results screen, drawn as SVG in a space
// 340 units wide. Sequences come from the real insulin data, not typed by hand.
// As in the game and in NCERT, the template strand runs 3' to 5' from left to right.

import { INS_CODING } from '../../data/insulin.js';
import { hydrogenBonds, isPurine, templateFromCoding } from '../logic/bases.js';
import { REGIONS } from '../logic/codons.js';

const TOTAL_AMINO_ACIDS = 110;

function svg(height, label, content) {
  const holder = document.createElement('div');
  holder.innerHTML = `<svg class="figure" viewBox="0 0 340 ${height}" role="img">
    <defs>
      <marker id="arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">
        <path d="M0 0 L8 4 L0 8 Z" class="arrow-head"/>
      </marker>
    </defs>${content}</svg>`;
  const el = holder.firstElementChild;
  el.setAttribute('aria-label', label);
  return el;
}

const text = (x, y, value, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${value}</text>`;

const tile = (x, y, w, h, base) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="fill-${base}"/>${text(x + w / 2, y + h / 2 + 5.5, base, 'letter')}`;

const end = (x, y, value) =>
  `<rect x="${x - 11}" y="${y - 10}" width="22" height="20" rx="3" class="end-box"/>${text(x, y + 4.5, value, 'end-text')}`;

const line = (x1, y1, x2, y2, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;

const row = (sequence, x, y, w, h, gap = 2) =>
  [...sequence].map((base, i) => tile(x + i * (w + gap), y, w, h, base)).join('');

// One base pair, drawn like the game: purines tall, pyrimidines short.
function pair(top, bottom, x, y, w) {
  const height = (base) => (isPurine(base) ? 50 : 34);
  const bonds = hydrogenBonds(top);
  let out = tile(x, y, w, height(top), top) + tile(x, y + 98 - height(bottom), w, height(bottom), bottom);
  for (let i = 0; i < bonds; i++) {
    const bondX = x + w / 2 + (i - (bonds - 1) / 2) * 9;
    out += line(bondX, y + height(top) + 1, bondX, y + 98 - height(bottom) - 1, 'bond');
  }
  return out;
}

const coding = INS_CODING.slice(0, 6);
const template = templateFromCoding(coding);
const toRna = (dna) => dna.replaceAll('T', 'U');

const FIGURES = {
  pairs: () =>
    svg(
      160,
      'Three base pairs. A and T are joined by 2 hydrogen bonds, G and C by 3. In RNA, U takes the place of T and pairs with A.',
      [
        pair('A', 'T', 32, 6, 48) + text(56, 122, 'A–T'),
        pair('G', 'C', 146, 6, 48) + text(170, 122, 'G–C'),
        pair('A', 'U', 260, 6, 48) + text(284, 122, 'A–U (RNA)'),
        text(170, 148, 'Dotted lines are hydrogen bonds: 2 or 3', 'small'),
      ].join(''),
    ),

  ends: () =>
    svg(
      160,
      'Two paired strands. The top one runs 3 prime to 5 prime from left to right, the bottom one 5 prime to 3 prime. An arrow shows the new strand growing from 5 prime to 3 prime.',
      [
        text(170, 14, 'Template strand', 'small'),
        [...template].map((base, i) => pair(base, coding[i], 47 + i * 42, 24, 37)).join(''),
        end(22, 41, '3′') + end(318, 41, '5′'),
        end(22, 105, '5′') + end(318, 105, '3′'),
        line(47, 136, 288, 136, 'flow') + text(170, 154, 'New strand grows this way', 'small'),
      ].join(''),
    ),

  fork: () =>
    svg(
      176,
      'A replication fork opening to the right. On the upper template one new strand is made continuously towards the fork. On the lower template the new strand is made in three fragments, each pointing away from the fork.',
      [
        '<path d="M34 26 H212 L252 82 H316" class="dna"/>',
        '<path d="M34 150 H212 L252 94 H316" class="dna"/>',
        end(20, 26, '3′') + end(328, 74, '5′') + end(20, 150, '5′') + end(328, 102, '3′'),
        line(36, 44, 206, 44, 'flow') + text(120, 63, 'Continuous', 'small'),
        line(206, 132, 158, 132, 'flow') + line(146, 132, 98, 132, 'flow') + line(86, 132, 38, 132, 'flow'),
        text(120, 120, 'In fragments', 'small'),
        text(284, 62, 'Fork', 'small'),
      ].join(''),
    ),

  strands: () =>
    svg(
      150,
      `Three strands from the start of the insulin gene. Coding strand 5 prime ${coding} 3 prime. Template strand 3 prime ${template} 5 prime. mRNA 5 prime ${toRna(coding)} 3 prime.`,
      [
        ['Coding', coding, '5′', '3′', 8],
        ['Template', template, '3′', '5′', 58],
        ['mRNA', toRna(coding), '5′', '3′', 108],
      ]
        .map(
          ([name, sequence, left, right, y]) =>
            text(4, y + 19, name, 'label') + end(116, y + 15, left) + row(sequence, 132, y, 28, 30) + end(326, y + 15, right),
        )
        .join('') +
        '<path d="M126 48 H314" class="divider"/>',
    ),

  unit: () =>
    svg(
      160,
      'A transcription unit. From left to right: promoter, structural gene, terminator. RNA polymerase starts at the promoter and moves right along the template strand, making RNA.',
      [
        line(34, 66, 306, 66, 'dna') + line(34, 88, 306, 88, 'dna coding'),
        end(20, 66, '3′') + end(320, 66, '5′') + end(20, 88, '5′') + end(320, 88, '3′'),
        '<rect x="40" y="54" width="62" height="46" rx="4" class="unit-box promoter"/>',
        '<rect x="106" y="54" width="126" height="46" rx="4" class="unit-box gene"/>',
        '<rect x="236" y="54" width="66" height="46" rx="4" class="unit-box terminator"/>',
        text(71, 116, 'Promoter', 'small') + text(169, 116, 'Structural gene', 'small') + text(269, 116, 'Terminator', 'small'),
        '<ellipse cx="71" cy="30" rx="58" ry="17" class="enzyme-shape"/>' + text(71, 34.5, 'RNA polymerase', 'small'),
        line(134, 30, 262, 30, 'flow'),
        '<path d="M108 138 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0" class="rna"/>' + text(248, 142, 'RNA', 'small start'),
      ].join(''),
    ),

  codons: () => {
    const mrna = toRna(INS_CODING);
    const codon = (start, x) => row(mrna.slice(start, start + 3), x, 30, 21, 32, 1);
    const bracket = (x, cls) => `<path d="M${x} 68 v8 h65 v-8" class="bracket ${cls}"/>`;
    return svg(
      112,
      'Codons of insulin mRNA. The first, AUG, is marked start. The last, UAG, is marked stop.',
      [
        text(170, 16, 'Insulin mRNA', 'small'),
        codon(0, 26) + codon(3, 98) + codon(6, 170) + text(254, 52, '…') + codon(330, 270),
        end(11, 46, '5′'),
        bracket(26, 'start') + bracket(98, '') + bracket(170, '') + bracket(270, 'stop'),
        text(58, 95, 'Start', 'tag-start') + text(130, 95, 'Codon 2', 'small') + text(202, 95, 'Codon 3', 'small') + text(302, 95, 'Stop', 'tag-stop'),
      ].join(''),
    );
  },

  insulin: () =>
    svg(
      172,
      'The insulin protein: signal peptide, B chain, C peptide and A chain. The signal peptide and C peptide are removed. The B and A chains, joined by two disulphide bridges, form mature insulin.',
      [
        proteinBar(4),
        '<path d="M110 48 V74" class="flow"/>' + text(124, 65, 'grey parts are removed', 'small start'),
        // Disulphide bridges join A7-B7 and A20-B19.
        '<rect x="85" y="90" width="150" height="24" rx="4" class="kept bchain"/>' + text(160, 106.5, 'B chain', 'on-dark'),
        '<rect x="85" y="136" width="105" height="24" rx="4" class="kept achain"/>' + text(137, 152.5, 'A chain', 'on-dark'),
        line(118, 114, 118, 136, 'bridge') + line(178, 114, 183, 136, 'bridge'),
        text(200, 130, 'disulphide bridges', 'small start') + text(244, 106, 'mature insulin', 'small start'),
      ].join(''),
    ),
};

const BAR_SCALE = 332 / TOTAL_AMINO_ACIDS;
const barStart = (aminoAcid) => 4 + (aminoAcid - 1) * BAR_SCALE;

// The 110 amino acids drawn to scale.
function proteinBar(y) {
  const names = { signal: 'Signal', bchain: 'B chain', cpeptide: 'C peptide', achain: 'A chain' };
  return REGIONS.filter((region) => region.id !== 'stop')
    .map(({ id, kept, codons: [first, last] }) => {
      const x = barStart(first);
      const width = barStart(last + 1) - x;
      const label = names[id] ? text(x + width / 2, y + 20, names[id], kept ? 'on-dark' : 'small') : '';
      return `<rect x="${x + 0.75}" y="${y}" width="${width - 1.5}" height="30" rx="3" class="${kept ? 'kept' : 'removed'} ${id}"/>${label}`;
    })
    .join('');
}

export function createFigure(id) {
  return FIGURES[id]?.() ?? null;
}

// The protein with a pointer to the part just built. `regionId` null means all of it.
export function createProteinMap(regionId) {
  const region = REGIONS.find(({ id }) => id === regionId);
  const [first, last] = region?.codons ?? [1, TOTAL_AMINO_ACIDS];
  const from = barStart(first) + 1;
  const to = barStart(last + 1) - 1;
  const labelX = Math.min(Math.max((from + to) / 2, 66), 274); // keeps the label inside the picture
  return svg(
    62,
    `Map of the insulin protein: signal peptide, B chain, C peptide and A chain. You built the code for ${region ? `the ${region.name}` : 'all of it'}.`,
    `${proteinBar(2)}<path d="M${from} 37 v6 H${to} v-6" class="bracket built"/>${text(labelX, 58, region ? 'You built this part' : 'You built all of this', 'small')}`,
  );
}
