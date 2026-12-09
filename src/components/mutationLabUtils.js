const CODON_TABLE = {
  TTT: "F", TTC: "F", TTA: "L", TTG: "L", TCT: "S", TCC: "S", TCA: "S", TCG: "S",
  TAT: "Y", TAC: "Y", TAA: "*", TAG: "*", TGT: "C", TGC: "C", TGA: "*", TGG: "W",
  CTT: "L", CTC: "L", CTA: "L", CTG: "L", CCT: "P", CCC: "P", CCA: "P", CCG: "P",
  CAT: "H", CAC: "H", CAA: "Q", CAG: "Q", CGT: "R", CGC: "R", CGA: "R", CGG: "R",
  ATT: "I", ATC: "I", ATA: "I", ATG: "M", ACT: "T", ACC: "T", ACA: "T", ACG: "T",
  AAT: "N", AAC: "N", AAA: "K", AAG: "K", AGT: "S", AGC: "S", AGA: "R", AGG: "R",
  GTT: "V", GTC: "V", GTA: "V", GTG: "V", GCT: "A", GCC: "A", GCA: "A", GCG: "A",
  GAT: "D", GAC: "D", GAA: "E", GAG: "E", GGT: "G", GGC: "G", GGA: "G", GGG: "G",
};

export const AMINO_ACID_NAMES = {
  A: "Ala", C: "Cys", D: "Asp", E: "Glu", F: "Phe", G: "Gly", H: "His",
  I: "Ile", K: "Lys", L: "Leu", M: "Met", N: "Asn", P: "Pro", Q: "Gln",
  R: "Arg", S: "Ser", T: "Thr", V: "Val", W: "Trp", Y: "Tyr", "*": "Stop",
};

export const SAMPLE_CODING_SEQUENCE = "ATGGCTTTTGAATAA";

export const SAMPLE_FASTA_VARIANTS = [
  { id: "missense", label: "Missense · Phe → Leu", file: "missense.fasta", position: 7, alternateBase: "C" },
  { id: "synonymous", label: "Synonymous · same amino acid", file: "synonymous.fasta", position: 9, alternateBase: "C" },
  { id: "nonsense", label: "Nonsense · premature stop", file: "nonsense.fasta", position: 9, alternateBase: "A" },
  { id: "start-loss", label: "Start-loss · ATG disrupted", file: "start-loss.fasta", position: 1, alternateBase: "G" },
  { id: "stop-loss", label: "Stop-loss · translation extends", file: "stop-loss.fasta", position: 13, alternateBase: "C" },
];

export const AMINO_ACID_PROPERTIES = {
  A: "small, nonpolar", C: "polarizable", D: "negatively charged", E: "negatively charged",
  F: "aromatic, nonpolar", G: "small, flexible", H: "aromatic, weakly basic", I: "aliphatic, nonpolar",
  K: "positively charged", L: "aliphatic, nonpolar", M: "sulfur-containing, nonpolar", N: "polar, uncharged",
  P: "cyclic, conformationally rigid", Q: "polar, uncharged", R: "positively charged", S: "polar, uncharged",
  T: "polar, uncharged", V: "aliphatic, nonpolar", W: "aromatic, nonpolar", Y: "aromatic, polar",
  "*": "translation stop",
};

export function normalizeCodingSequence(sequence) {
  return String(sequence || "").toUpperCase().replace(/\s/g, "");
}

export function parseFasta(text) {
  const records = [];
  let current = null;
  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith(">")) {
      if (current) records.push(current);
      current = { header: line.slice(1).trim(), sequence: "" };
    } else if (!current) {
      return { valid: false, message: "This file is not FASTA: sequence data must follow a header line that starts with >." };
    } else {
      current.sequence += line.replace(/\s/g, "");
    }
  }
  if (current) records.push(current);
  if (records.length !== 1) {
    return { valid: false, message: records.length ? "Choose a FASTA file with one sequence record at a time." : "No FASTA sequence was found in this file." };
  }
  const sequence = normalizeCodingSequence(records[0].sequence);
  if (!sequence || !/^[ACGT]+$/.test(sequence)) {
    return { valid: false, message: "The FASTA record must contain DNA bases A, C, G, and T only." };
  }
  if (sequence.length > 900) return { valid: false, message: "This lab supports FASTA sequences up to 900 bases." };
  return { valid: true, header: records[0].header || "FASTA sequence", sequence };
}

export function translateCodingSequence(sequence) {
  const normalized = normalizeCodingSequence(sequence);
  const protein = [];
  for (let index = 0; index + 2 < normalized.length; index += 3) {
    const aminoAcid = CODON_TABLE[normalized.slice(index, index + 3)] || "?";
    protein.push(aminoAcid);
    if (aminoAcid === "*") break;
  }
  return protein.join("");
}

export function simulateSubstitution(rawSequence, rawPosition, alternateBase) {
  const sequence = normalizeCodingSequence(rawSequence);
  if (!sequence) return { valid: false, message: "Enter a coding DNA sequence to begin." };
  if (!/^[ACGT]+$/.test(sequence)) return { valid: false, message: "Use only the DNA bases A, C, G, and T." };
  if (sequence.length > 900) return { valid: false, message: "Keep the sequence to 900 bases or fewer for this lab." };
  if (sequence.length % 3 !== 0) return { valid: false, message: "The sequence must contain complete codons (a multiple of three bases)." };

  const position = Number(rawPosition);
  if (!Number.isInteger(position) || position < 1 || position > sequence.length) {
    return { valid: false, message: `Choose a nucleotide position from 1 to ${sequence.length}.` };
  }
  if (!/^[ACGT]$/.test(alternateBase || "")) {
    return { valid: false, message: "Choose a replacement base: A, C, G, or T." };
  }

  const index = position - 1;
  const referenceBase = sequence[index];
  const mutantSequence = `${sequence.slice(0, index)}${alternateBase}${sequence.slice(index + 1)}`;
  const codonIndex = Math.floor(index / 3);
  const codonStart = codonIndex * 3;
  const referenceCodon = sequence.slice(codonStart, codonStart + 3);
  const mutantCodon = mutantSequence.slice(codonStart, codonStart + 3);
  const referenceAminoAcid = CODON_TABLE[referenceCodon];
  const mutantAminoAcid = CODON_TABLE[mutantCodon];
  const referenceProtein = translateCodingSequence(sequence);
  const mutantProtein = translateCodingSequence(mutantSequence);

  let effect;
  if (referenceBase === alternateBase) effect = "no-change";
  else if (codonIndex === 0 && referenceCodon === "ATG" && mutantCodon !== "ATG") effect = "start-loss";
  else if (codonIndex === 0 && referenceCodon !== "ATG" && mutantCodon === "ATG") effect = "start-gain";
  else if (referenceAminoAcid === "*" && mutantAminoAcid === "*") effect = "stop-retained";
  else if (referenceAminoAcid !== "*" && mutantAminoAcid === "*") effect = "nonsense";
  else if (referenceAminoAcid === "*" && mutantAminoAcid !== "*") effect = "stop-loss";
  else if (referenceAminoAcid === mutantAminoAcid) effect = "synonymous";
  else effect = "missense";

  return {
    valid: true,
    kind: "coding",
    sequence,
    mutantSequence,
    position,
    referenceBase,
    alternateBase,
    codonNumber: codonIndex + 1,
    referenceCodon,
    mutantCodon,
    referenceAminoAcid,
    mutantAminoAcid,
    referenceProtein,
    mutantProtein,
    effect,
  };
}

export function simulateIndel(rawSequence, rawPosition, type, insertedBase = "A") {
  if (type !== "insertion" && type !== "deletion") return { valid: false, message: "Choose an insertion or deletion." };
  const sequence = normalizeCodingSequence(rawSequence);
  if (!sequence || !/^[ACGT]+$/.test(sequence)) return { valid: false, message: "Enter a coding DNA sequence using A, C, G, and T." };
  if (sequence.length > 900) return { valid: false, message: "Keep the sequence to 900 bases or fewer for this lab." };
  if (sequence.length % 3 !== 0) return { valid: false, message: "The reference coding sequence must contain complete codons (a multiple of three bases)." };
  const position = Number(rawPosition);
  if (!Number.isInteger(position) || position < 1 || position > sequence.length) return { valid: false, message: `Choose a nucleotide position from 1 to ${sequence.length}.` };
  if (type === "insertion" && !/^[ACGT]$/.test(insertedBase)) return { valid: false, message: "Choose an inserted DNA base: A, C, G, or T." };
  const index = position;
  const mutantSequence = type === "insertion" ? `${sequence.slice(0, index)}${insertedBase}${sequence.slice(index)}` : `${sequence.slice(0, position - 1)}${sequence.slice(position)}`;
  const referenceProtein = translateCodingSequence(sequence);
  const mutantProtein = translateCodingSequence(mutantSequence);
  const effect = `frameshift-${type}`;
  const codonStart = Math.floor((position - 1) / 3) * 3;
  const referenceCodon = sequence.slice(codonStart, codonStart + 3);
  const mutantCodon = mutantSequence.slice(codonStart, codonStart + 3);
  return { valid: true, kind: "coding", effect, sequence, mutantSequence, position, referenceBase: type === "insertion" ? "∅" : sequence[position - 1], alternateBase: type === "insertion" ? insertedBase : "∅", referenceProtein, mutantProtein, codonNumber: Math.ceil(position / 3), referenceCodon, mutantCodon, referenceAminoAcid: CODON_TABLE[referenceCodon], mutantAminoAcid: CODON_TABLE[mutantCodon] };
}

export function simulateMotifVariant(kind, motif, rawPosition, alternateBase) {
  if (kind !== "splice" && kind !== "regulatory") return { valid: false, message: "Choose a splice-site or regulatory motif." };
  const sequence = normalizeCodingSequence(motif);
  const position = Number(rawPosition);
  if (!sequence || !/^[ACGT]+$/.test(sequence) || !Number.isInteger(position) || position < 1 || position > sequence.length || !/^[ACGT]$/.test(alternateBase || "")) return { valid: false, message: "Choose a motif position and a replacement DNA base." };
  const referenceBase = sequence[position - 1];
  const mutantSequence = `${sequence.slice(0, position - 1)}${alternateBase}${sequence.slice(position)}`;
  const disrupted = sequence !== mutantSequence;
  const splice = kind === "splice";
  return {
    valid: true,
    kind,
    effect: disrupted ? (splice ? "splice-site-variant" : "regulatory-variant") : "no-change",
    motif: sequence,
    mutantSequence,
    position,
    referenceBase,
    alternateBase,
    impact: disrupted
      ? splice
        ? { title: "Splice signal changed", detail: `The ${motif === "GT" ? "donor" : "acceptor"} consensus motif changes from ${sequence} to ${mutantSequence}. This may alter exon joining; the exact transcript outcome needs RNA-level analysis.` }
        : { title: "Promoter motif changed", detail: `The TATA-box example changes from ${sequence} to ${mutantSequence}. This may alter transcription-factor binding and expression, but the direction and size cannot be inferred from this motif alone.` }
      : { title: "Motif unchanged", detail: "The selected base matches the reference, so this motif is unchanged." },
  };
}

export const MUTATION_EFFECTS = {
  "no-change": { label: "No change", description: "The selected base matches the reference, so the sequence is unchanged." },
  synonymous: { label: "Synonymous", description: "The codon changes, but it still encodes the same amino acid." },
  missense: { label: "Missense", description: "The substitution changes one amino acid in the translated sequence." },
  nonsense: { label: "Nonsense", description: "The substitution creates a premature stop codon." },
  "stop-loss": { label: "Stop-loss", description: "The substitution removes this stop signal, so translation may continue into following sequence." },
  "stop-retained": { label: "Stop retained", description: "The stop codon changes sequence but still encodes a stop signal." },
  "start-loss": { label: "Start-loss", description: "The first ATG start codon is disrupted in this coding-sequence model." },
  "start-gain": { label: "Start-gain", description: "The first codon becomes ATG in this coding-sequence model." },
  "frameshift-insertion": { label: "Frameshift insertion", description: "A one-base insertion shifts the reading frame downstream." },
  "frameshift-deletion": { label: "Frameshift deletion", description: "A one-base deletion shifts the reading frame downstream." },
  "splice-site-variant": { label: "Splice-site variant", description: "A canonical splice-site motif is altered." },
  "regulatory-variant": { label: "Regulatory variant", description: "A promoter motif is altered." },
};

export function describeProteinImpact(result) {
  if (result.kind === "splice" || result.kind === "regulatory") return result.impact;
  if (result.kind === "coding" && result.effect.startsWith("frameshift")) return { title: "Reading frame shifts", detail: `The one-base ${result.effect.endsWith("insertion") ? "insertion" : "deletion"} changes every downstream codon. The example translation changes from ${result.referenceProtein.length} to ${result.mutantProtein.length} amino acids before a stop or sequence end.` };
  if (result.effect === "missense") {
    const referenceProperty = AMINO_ACID_PROPERTIES[result.referenceAminoAcid];
    const mutantProperty = AMINO_ACID_PROPERTIES[result.mutantAminoAcid];
    return {
      title: "One amino acid is substituted",
      detail: `${AMINO_ACID_NAMES[result.referenceAminoAcid]} (${referenceProperty}) becomes ${AMINO_ACID_NAMES[result.mutantAminoAcid]} (${mutantProperty}). A chemistry change may affect local packing or interactions, depending on the protein site.`,
    };
  }
  if (result.effect === "synonymous") return { title: "Protein sequence unchanged", detail: "The codon changes, but the translated amino acid stays the same. RNA-level effects are not modeled here." };
  if (result.effect === "nonsense") return { title: "Protein translation stops early", detail: `The new stop codon appears at amino-acid position ${result.codonNumber}; the displayed protein ends there.` };
  if (result.effect === "stop-loss") return { title: "The stop signal is removed", detail: "Translation continues through the remaining coding sequence until another stop codon or the end of the sequence." };
  if (result.effect === "start-loss") return { title: "The first start codon is disrupted", detail: "The first ATG becomes a different codon. This sequence-only model does not assess alternative initiation sites." };
  if (result.effect === "start-gain") return { title: "The first codon becomes ATG", detail: "The first triplet now encodes methionine; this model does not assess surrounding initiation signals." };
  if (result.effect === "stop-retained") return { title: "Translation still stops here", detail: "The stop codon changes, but the mutant codon remains a stop signal." };
  return { title: "No sequence change", detail: "The selected replacement matches the reference base, so the DNA and protein sequence stay the same." };
}
