// Short explanations shown during play and on the results screen.

// What each level's bases mean.
export const LEVEL_FACTS = {
  warmup: 'These bases are random, so they are not a real gene.',
  signal:
    'This part codes for the signal peptide (24 amino acids). It guides the new protein to the right place in the cell and is then removed.',
  bchain:
    'This part codes for the B chain (30 amino acids). Next in the gene comes the C peptide, which is cut out later. You build it in the Boss level.',
  achain:
    'This part codes for the A chain (21 amino acids). It is linked to the B chain by disulphide bridges to form mature insulin.',
  boss: 'The last three bases are a stop codon. After translation the signal peptide is removed. Later the C peptide is cut out with the short links beside it, and the A and B chains form mature insulin.',
};

export const MODE_FACTS = {
  replicate:
    'You made the continuous strand. The other new strand is made in fragments, which DNA ligase joins.',
  transcribe: 'This is only the coding part of the mRNA. The full mRNA also has parts before and after it.',
};

// Shown in Learn when a marked codon is completed.
export const CODON_NOTES = {
  start: 'AUG is the initiator (start) codon. It also codes for methionine.',
  met: 'AUG again. Inside the message it just codes for methionine.',
};

// Shown in Learn when a new part of the insulin sequence begins.
export const REGION_NOTES = {
  bchain: 'Now the B chain, a part of mature insulin.',
  link1: 'Now a short link, which is cut out later.',
  cpeptide: 'Now the C peptide, which is cut out later.',
  link2: 'Now a short link, which is cut out later.',
  achain: 'Now the A chain, a part of mature insulin.',
  stop: 'Now the last codon: a stop codon.',
};
