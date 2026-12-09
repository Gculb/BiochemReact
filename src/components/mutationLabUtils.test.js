import {
  describeProteinImpact,
  normalizeCodingSequence,
  parseFasta,
  simulateIndel,
  simulateMotifVariant,
  simulateSubstitution,
  translateCodingSequence,
} from "./mutationLabUtils.js";

const codingSequence = "ATGGCTTTTGAATAA";

describe("mutation lab sequence utilities", () => {
  test("normalizes whitespace and translates with the standard code until the first stop", () => {
    expect(normalizeCodingSequence(" atg\n gct ")).toBe("ATGGCT");
    expect(translateCodingSequence(codingSequence)).toBe("MAFE*");
    expect(translateCodingSequence("ATGGCTT")).toBe("MA");
  });

  test("parses one multiline DNA FASTA record and rejects malformed inputs", () => {
    expect(parseFasta(">demo\nATGGCT\nTTT\n")).toMatchObject({ valid: true, header: "demo", sequence: codingSequence.slice(0, 9) });
    expect(parseFasta("ATGGCT").valid).toBe(false);
    expect(parseFasta(">one\nATG\n>two\nGCT").message).toMatch(/one sequence record/);
    expect(parseFasta(">rna\nAUG").message).toMatch(/A, C, G, and T/);
    expect(parseFasta(`>long\n${"A".repeat(901)}`).message).toMatch(/900 bases/);
  });

  test.each([
    [7, "C", "missense", "L"],
    [9, "C", "synonymous", "F"],
    [9, "A", "nonsense", "*", "ATGGCTTGGGAATAA"],
    [1, "G", "start-loss", "V"],
    [13, "C", "stop-loss", "Q"],
    [15, "G", "stop-retained", "*"],
    [7, "T", "no-change", "F"],
  ])("classifies nucleotide %s → %s as %s", (position, base, effect, aminoAcid, reference = codingSequence) => {
    const result = simulateSubstitution(reference, position, base);
    expect(result).toMatchObject({ valid: true, effect, mutantAminoAcid: aminoAcid });
  });

  test("detects a start-gain and explains a conservative or disruptive protein result", () => {
    expect(simulateSubstitution("CTGGCTTTTGAATAA", 1, "A").effect).toBe("start-gain");
    expect(describeProteinImpact(simulateSubstitution(codingSequence, 7, "C")).title).toBe("One amino acid is substituted");
    expect(describeProteinImpact(simulateSubstitution(codingSequence, 9, "C")).title).toBe("Protein sequence unchanged");
  });

  test("rejects incomplete coding frames, ambiguous bases, and out-of-range positions", () => {
    expect(simulateSubstitution("ATGG", 1, "C").valid).toBe(false);
    expect(simulateSubstitution("ATGNAA", 1, "C").valid).toBe(false);
    expect(simulateSubstitution(codingSequence, 0, "C").valid).toBe(false);
    expect(simulateSubstitution(codingSequence, 1, "N").valid).toBe(false);
  });

  test("one-base insertions and deletions shift the downstream coding frame", () => {
    const insertion = simulateIndel(codingSequence, 6, "insertion", "A");
    const deletion = simulateIndel(codingSequence, 6, "deletion");
    expect(insertion).toMatchObject({ valid: true, effect: "frameshift-insertion", mutantSequence: "ATGGCTATTTGAATAA" });
    expect(deletion).toMatchObject({ valid: true, effect: "frameshift-deletion", mutantSequence: "ATGGCTTTGAATAA" });
    expect(describeProteinImpact(insertion).title).toBe("Reading frame shifts");
    expect(simulateIndel("ATGG", 1, "deletion").valid).toBe(false);
    expect(simulateIndel(codingSequence, 1, "inversion").valid).toBe(false);
  });

  test("reports splice and promoter motif changes as qualitative sequence effects", () => {
    expect(simulateMotifVariant("splice", "GT", 1, "A").impact.detail).toMatch(/RNA-level analysis/);
    expect(simulateMotifVariant("splice", "AG", 2, "C").impact.detail).toMatch(/acceptor/);
    expect(simulateMotifVariant("regulatory", "TATAAA", 1, "C").impact.detail).toMatch(/direction and size cannot be inferred/);
    expect(simulateMotifVariant("splice", "GT", 1, "G").effect).toBe("no-change");
    expect(simulateMotifVariant("regulatory", "TATAAA", 7, "C").valid).toBe(false);
    expect(simulateMotifVariant("enhancer", "GT", 1, "A").valid).toBe(false);
  });
});
