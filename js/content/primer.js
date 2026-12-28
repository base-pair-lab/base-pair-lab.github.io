// Text of the primer. Terms follow NCERT Class 12 Biology, Chapter 5 "Molecular
// Basis of Inheritance" and Chapter 10 "Biotechnology and its Applications"
// (reprint 2026-27). Keep it under 300 words so it stays a 2-minute read.

export const PRIMER = [
  {
    id: 'pairs',
    title: 'Bases pair up',
    text: [
      'DNA has four bases: adenine (A), thymine (T), guanine (G) and cytosine (C). A pairs with T, and G pairs with C.',
      'RNA has uracil (U) in place of thymine, so A in DNA pairs with U in RNA.',
    ],
  },
  {
    id: 'ends',
    title: 'Every strand has a 5′ end and a 3′ end',
    text: [
      'The two strands of DNA run in opposite directions.',
      'A new strand grows only from 5′ to 3′, so its template is used from 3′ to 5′.',
    ],
  },
  {
    id: 'fork',
    title: 'Replication copies DNA',
    text: [
      'The strands separate at the replication fork, and DNA polymerase adds matching bases to both.',
      'One new strand is made continuously. The other is made in fragments, which DNA ligase joins. You make the continuous one.',
    ],
  },
  {
    id: 'strands',
    title: 'Transcription copies one strand',
    text: [
      'Only the template strand (3′ → 5′) is copied into RNA. The other is the coding strand.',
      'The RNA matches the coding strand, with U in place of T.',
    ],
  },
  {
    id: 'unit',
    title: 'Where transcription starts and stops',
    text: [
      'RNA polymerase binds to the promoter, moves along the structural gene making RNA, and stops at the terminator.',
    ],
  },
  {
    id: 'codons',
    title: 'mRNA is read in threes',
    text: [
      'Three bases make a codon. AUG is the initiator (start) codon and also codes for methionine. UAA, UAG and UGA are stop codons.',
    ],
  },
  {
    id: 'insulin',
    title: 'The gene you will build: insulin',
    text: [
      'Its 333 coding bases give 110 amino acids and a stop codon.',
      'The signal peptide is removed, and later the C peptide is cut out. The A and B chains form mature insulin.',
    ],
  },
  {
    id: 'simplified',
    title: 'What this game simplifies',
    list: [
      'You see only the coding part, not the whole gene or the full mRNA.',
      'Introns are left out. Cells remove them by splicing.',
      'The primer that starts DNA polymerase, and other enzymes, are not shown.',
      'Bases lie flat near the enzyme only to be readable.',
      'Real enzymes are much faster and rarely make mistakes.',
    ],
  },
];
