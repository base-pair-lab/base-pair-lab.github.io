// Base-pairing rules. No graphics and no browser APIs in this file.

export const BASES = {
  A: { name: 'Adenine', rings: 2 },
  T: { name: 'Thymine', rings: 1 },
  G: { name: 'Guanine', rings: 2 },
  C: { name: 'Cytosine', rings: 1 },
  U: { name: 'Uracil', rings: 1 },
};

// Order of the on-screen buttons, and of number keys 1 to 5.
export const KEY_ORDER = ['A', 'T', 'G', 'C', 'U'];

export const MODES = {
  replicate: {
    id: 'replicate',
    name: 'Replicate',
    from: 'DNA',
    to: 'DNA',
    enzyme: 'DNA polymerase',
    product: 'New strand',
    pairs: { A: 'T', T: 'A', G: 'C', C: 'G' },
  },
  transcribe: {
    id: 'transcribe',
    name: 'Transcribe',
    from: 'DNA',
    to: 'mRNA',
    enzyme: 'RNA polymerase',
    product: 'mRNA',
    pairs: { A: 'U', T: 'A', G: 'C', C: 'G' },
  },
};

export function pairFor(mode, templateBase) {
  const expected = MODES[mode]?.pairs[templateBase];
  if (!expected) throw new Error(`No pair for "${templateBase}" in mode "${mode}"`);
  return expected;
}

// The coding strand is written 5'->3'. Complementing it position by position,
// without reversing, gives the template strand written 3'->5' from left to right.
export function templateFromCoding(coding) {
  return [...coding].map((base) => pairFor('replicate', base)).join('');
}

// The strand the player builds, written 5'->3' from left to right.
export function buildProduct(mode, template) {
  return [...template].map((base) => pairFor(mode, base)).join('');
}

export const isPurine = (base) => BASES[base].rings === 2;

// G and C are joined by 3 hydrogen bonds; A and T (or A and U) by 2.
export const hydrogenBonds = (base) => (base === 'G' || base === 'C' ? 3 : 2);

export function ruleText(mode, templateBase) {
  return `${templateBase} pairs with ${pairFor(mode, templateBase)}.`;
}

// One line: why the pressed base is wrong, then the correct rule.
export function explainWrong(mode, templateBase, pressed) {
  const rule = ruleText(mode, templateBase);
  if (mode === 'transcribe' && pressed === 'T') {
    return `RNA has no thymine (T); it uses uracil (U). ${rule}`;
  }
  if (mode === 'replicate' && pressed === 'U') {
    return `Uracil (U) is found in RNA, not DNA. ${rule}`;
  }
  if (isPurine(templateBase) && isPurine(pressed)) {
    return `${templateBase} and ${pressed} are both purines, too wide to pair. ${rule}`;
  }
  if (!isPurine(templateBase) && !isPurine(pressed)) {
    return `${templateBase} and ${pressed} are both pyrimidines, too narrow to pair. ${rule}`;
  }
  return `${templateBase} forms ${hydrogenBonds(templateBase)} hydrogen bonds, ${pressed} forms ${hydrogenBonds(pressed)}. ${rule}`;
}

// Turns a keyboard event into a base, or null if the key is not a base key.
// Falls back to the physical key so Hindi and other non-Latin layouts work.
export function baseFromKey({ key = '', code = '' }) {
  const digit = /^[1-5]$/.exec(key) || /^(?:Digit|Numpad)([1-5])$/.exec(code);
  if (digit) return KEY_ORDER[Number(digit[1] ?? digit[0]) - 1];
  const letter = /^[a-z]$/i.test(key) ? key : /^Key([A-Z])$/.exec(code)?.[1] ?? '';
  const base = letter.toUpperCase();
  return KEY_ORDER.includes(base) ? base : null;
}
