import React, { useMemo, useState } from "react";
import {
  AMINO_ACID_NAMES,
  MUTATION_EFFECTS,
  SAMPLE_CODING_SEQUENCE,
  SAMPLE_FASTA_VARIANTS,
  describeProteinImpact,
  normalizeCodingSequence,
  parseFasta,
  simulateIndel,
  simulateMotifVariant,
  simulateSubstitution,
} from "./mutationLabUtils.js";
import "./MutationLab.css";

const renderCodons = (sequence, changedCodon, changedPosition, isMutant = false) => {
  const normalized = normalizeCodingSequence(sequence);
  const codons = normalized.match(/.{1,3}/g) || [];
  return codons.map((codon, index) => {
    const codonIsChanged = index + 1 === changedCodon;
    const baseIndex = changedPosition - 1;
    const changedBaseOffset = baseIndex >= index * 3 && baseIndex < index * 3 + 3 ? baseIndex % 3 : -1;
    return (
      <span className={`mutation-codon${codonIsChanged ? " is-changed" : ""}`} key={index}>
        <small>{index * 3 + 1}</small>
        <code>{codon.split("").map((base, offset) => (
          <span className={codonIsChanged && offset === changedBaseOffset ? (isMutant ? "base-mutant" : "base-reference") : ""} key={offset}>{base}</span>
        ))}</code>
      </span>
    );
  });
};

const renderProtein = (protein, changedCodon) => protein.split("").map((aminoAcid, index) => (
  <span className={`mutation-amino-acid${index + 1 === changedCodon ? " is-changed" : ""}`} key={index} title={`${AMINO_ACID_NAMES[aminoAcid] || "Unknown"} · residue ${index + 1}`}>
    <small>{index + 1}</small><strong>{aminoAcid}</strong><em>{AMINO_ACID_NAMES[aminoAcid] || "?"}</em>
  </span>
));

const renderSequencePicker = (sequence, selectedPosition, onSelect) => {
  const normalized = normalizeCodingSequence(sequence);
  const codons = normalized.match(/.{1,3}/g) || [];
  return codons.map((codon, codonIndex) => (
    <div className="mutation-picker-codon" key={codonIndex}>
      <small>nt {codonIndex * 3 + 1}–{codonIndex * 3 + codon.length}</small>
      <div>{codon.split("").map((base, offset) => {
        const nucleotidePosition = codonIndex * 3 + offset + 1;
        return (
          <button
            type="button"
            className={Number(selectedPosition) === nucleotidePosition ? "selected" : ""}
            aria-pressed={Number(selectedPosition) === nucleotidePosition}
            aria-label={`Select ${base} at nucleotide ${nucleotidePosition}`}
            title={`Nucleotide ${nucleotidePosition}: ${base}`}
            key={offset}
            onClick={() => onSelect(String(nucleotidePosition))}
          >{base}</button>
        );
      })}</div>
    </div>
  ));
};

function MutationLab() {
  const [sequence, setSequence] = useState(() => SAMPLE_CODING_SEQUENCE.match(/.{1,3}/g).join(" "));
  const [mode, setMode] = useState("substitution");
  const [motifType, setMotifType] = useState("GT");
  const [position, setPosition] = useState("7");
  const [alternateBase, setAlternateBase] = useState("C");
  const [exampleActive, setExampleActive] = useState(true);
  const [sampleId, setSampleId] = useState("missense");
  const [sequenceSource, setSequenceSource] = useState("Missense sample");
  const [fastaMessage, setFastaMessage] = useState("");
  const motif = mode === "regulatory" ? "TATAAA" : motifType;
  const activeSequence = mode === "substitution" || mode === "insertion" || mode === "deletion" ? sequence : motif;
  const result = useMemo(() => {
    if (mode === "insertion" || mode === "deletion") return simulateIndel(sequence, position, mode, alternateBase);
    if (mode === "splice" || mode === "regulatory") return simulateMotifVariant(mode, motif, position, alternateBase);
    return simulateSubstitution(sequence, position, alternateBase);
  }, [mode, sequence, position, alternateBase, motif]);
  const sequenceLength = normalizeCodingSequence(sequence).length;
  const effect = result.valid ? MUTATION_EFFECTS[result.effect] : null;
  const selectedReferenceBase = normalizeCodingSequence(activeSequence)[Number(position) - 1];
  const impact = result.valid ? describeProteinImpact(result) : null;

  const loadSample = async id => {
    const sample = SAMPLE_FASTA_VARIANTS.find(item => item.id === id);
    if (!sample) return;
    try {
      const response = await fetch(`${process.env.PUBLIC_URL || ""}/samples/mutation-lab/${sample.file}`);
      if (!response.ok) throw new Error("Could not load the sample file.");
      const parsed = parseFasta(await response.text());
      if (!parsed.valid) throw new Error(parsed.message);
      setSequence(parsed.sequence.match(/.{1,3}/g).join(" "));
      setPosition(String(sample.position));
      setAlternateBase(sample.alternateBase);
      setSampleId(sample.id);
      setSequenceSource(sample.label);
      setExampleActive(true);
      setFastaMessage("");
    } catch (error) {
      setFastaMessage(error.message || "Could not load this sample.");
    }
  };

  const loadFastaFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const parsed = parseFasta(await file.text());
    if (!parsed.valid) {
      setFastaMessage(parsed.message);
      return;
    }
    setSequence(parsed.sequence.match(/.{1,3}/g).join(" "));
    setPosition("1");
    setAlternateBase(parsed.sequence[0] === "A" ? "C" : "A");
    setSampleId("");
    setSequenceSource(file.name || parsed.header);
    setExampleActive(false);
    setFastaMessage(`Loaded ${parsed.header} (${parsed.sequence.length} bases).`);
  };

  const loadExample = () => {
    setSequence(SAMPLE_CODING_SEQUENCE.match(/.{1,3}/g).join(" "));
    setPosition("7");
    setAlternateBase("C");
    setExampleActive(true);
    setSampleId("missense");
    setSequenceSource("Missense sample");
    setFastaMessage("");
  };

  return (
    <main className="mutation-lab">
      <header className="mutation-lab-header">
        <span className="mutation-lab-eyebrow">GENETICS · SEQUENCE ANALYSIS</span>
        <h1>Mutation Lab</h1>
        <p>Explore how DNA changes can affect coding sequences, splicing, and gene regulation.</p>
        <div className="mutation-workflow" aria-label="Three steps">
          <span><b>1</b> Enter DNA</span><i />
          <span><b>2</b> Pick a base</span><i />
          <span><b>3</b> Read the effect</span>
        </div>
      </header>

      <div className="mutation-lab-layout">
        <section className="mutation-editor lab-panel" aria-labelledby="mutation-editor-title">
          <div className="mutation-panel-heading">
            <div><span className="mutation-step">01</span><h2 id="mutation-editor-title">Reference DNA</h2></div>
            <button type="button" className="mutation-example-button" onClick={loadExample}>Use example</button>
          </div>

          <label className="mutation-field-label" htmlFor="mutation-mode">Variant type</label>
          <select className="mutation-mode-select" id="mutation-mode" value={mode} onChange={event => { setMode(event.target.value); setPosition("1"); setAlternateBase("A"); setFastaMessage(""); }}>
            <option value="substitution">Coding · substitution</option>
            <option value="insertion">Coding · one-base insertion</option>
            <option value="deletion">Coding · one-base deletion</option>
            <option value="splice">Splice-site motif</option>
            <option value="regulatory">Promoter motif</option>
          </select>

          {(mode === "splice" || mode === "regulatory") && <div className="mutation-mode-explainer">
            {mode === "splice" ? <><label className="mutation-field-label" htmlFor="splice-motif">Splice signal</label><select className="mutation-mode-select" id="splice-motif" value={motifType} onChange={event => { setMotifType(event.target.value); setPosition("1"); }}><option value="GT">5′ donor · GT</option><option value="AG">3′ acceptor · AG</option></select><p>Choose a base in the consensus signal to simulate a variant.</p></> : <><strong>Promoter example · TATAAA</strong><p>Select a base to see how changing a promoter motif could affect transcription-factor binding.</p></>}
          </div>}

          {(mode === "substitution" || mode === "insertion" || mode === "deletion") && <div className="mutation-fasta-loader">
            <label className="mutation-field-label" htmlFor="mutation-sample">Load a sample FASTA</label>
            <select id="mutation-sample" value={sampleId} onChange={event => loadSample(event.target.value)}>
              <option value="">Choose a mutation example…</option>
              {SAMPLE_FASTA_VARIANTS.map(sample => <option value={sample.id} key={sample.id}>{sample.label}</option>)}
            </select>
            <div className="mutation-fasta-upload"><span>or upload a .fasta / .fa file</span><label className="mutation-upload-button">Browse<input type="file" accept=".fa,.fasta,.fna,.fas,text/plain" onChange={loadFastaFile} /></label></div>
            <small>Sample files include a suggested base change. Uploaded FASTA starts at position 1.</small>
            {fastaMessage && <div className={`mutation-fasta-message${fastaMessage.startsWith("Loaded ") ? " success" : ""}`} role="status">{fastaMessage}</div>}
          </div>}

          {(mode === "substitution" || mode === "insertion" || mode === "deletion") && <><label className="mutation-field-label" htmlFor="coding-sequence">Coding DNA sequence</label>
          <div className={`mutation-example-status${exampleActive ? " is-example" : ""}`}>
            <span />{exampleActive ? sequenceSource : "Custom sequence"}
          </div>
          <textarea
            id="coding-sequence"
            className="mutation-sequence-input"
            value={sequence}
            onChange={event => { setSequence(event.target.value); setExampleActive(false); }}
            maxLength={900}
            rows={5}
            spellCheck={false}
            aria-describedby="sequence-help"
          />
          <div className="mutation-input-meta" id="sequence-help"><span>5′ → 3′ · spaces are okay</span><span>{sequenceLength} / 900 bases</span></div>
          </>}

          <div className="mutation-picker-heading"><strong>02 · {mode === "insertion" ? "Choose insertion site" : mode === "deletion" ? "Choose base to delete" : "Choose a base"}</strong><span>{mode === "insertion" ? "Insertion occurs after the selected nucleotide." : "Click a letter below, or enter its position."}</span></div>
          <div className="mutation-sequence-picker" aria-label="Select a DNA position">
            {activeSequence.length ? renderSequencePicker(activeSequence, position, value => { setPosition(value); setExampleActive(false); }) : <p>Enter a sequence to choose a base.</p>}
          </div>

          <div className="mutation-edit-grid">
            <div className="mutation-position-control">
              <label className="mutation-field-label" htmlFor="mutation-position">Selected position</label>
              <input id="mutation-position" type="number" min="1" max={(mode === "splice" || mode === "regulatory" ? activeSequence.length : sequenceLength) || 1} value={position} onChange={event => { setPosition(event.target.value); setExampleActive(false); }} />
              <small>{selectedReferenceBase ? `${mode === "insertion" ? "After " : ""}${selectedReferenceBase} at position ${position}` : "Positions count from the 5′ end."}</small>
            </div>
            <fieldset className="mutation-base-control">
                <legend className="mutation-field-label">{mode === "insertion" ? "Insert base" : "New base"}</legend>
              <div className="mutation-base-options" role="group" aria-label="Replacement DNA base">
                {["A", "C", "G", "T"].map(base => (
                  <button key={base} type="button" className={alternateBase === base ? "selected" : ""} aria-pressed={alternateBase === base} onClick={() => { setAlternateBase(base); setExampleActive(false); }}>{base}</button>
                ))}
              </div>
            </fieldset>
          </div>

          {!result.valid && <div className="mutation-validation" role="status">{result.message}</div>}
          <aside className="mutation-model-note" aria-labelledby="mutation-model-title">
            <span aria-hidden="true">i</span>
            <div><strong id="mutation-model-title">What this lab models</strong><p>Coding substitutions and one-base insertions/deletions, canonical GT/AG splice-site motif changes, and a TATA-box promoter example. Splice and expression outcomes are qualitative; real effects depend on transcript and cellular context.</p></div>
          </aside>
        </section>

        <section className={`mutation-result lab-panel${result.valid ? ` effect-${result.effect}` : " is-empty"}`} aria-labelledby="mutation-result-title" aria-live="polite">
          <div className="mutation-panel-heading">
            <div><span className="mutation-step">03</span><h2 id="mutation-result-title">See the effect</h2></div>
            {result.valid && <span className="mutation-effect-badge">{effect.label}</span>}
          </div>
          {result.valid ? (
            <>
              <p className="mutation-effect-description"><strong>{effect.description}</strong>{result.kind === "coding" && result.effect.startsWith("frameshift") ? " See the translated protein comparison below." : result.kind === "coding" ? (result.referenceAminoAcid === result.mutantAminoAcid ? ` Codon ${result.codonNumber} still encodes ${AMINO_ACID_NAMES[result.referenceAminoAcid]}.` : ` At codon ${result.codonNumber}, ${AMINO_ACID_NAMES[result.referenceAminoAcid]} (${result.referenceAminoAcid}) changes to ${AMINO_ACID_NAMES[result.mutantAminoAcid]} (${result.mutantAminoAcid}).`) : ` ${result.motif} → ${result.mutantSequence}.`}</p>
              {result.kind === "coding" ? <div className="mutation-summary-grid">
                <div><span>Base change</span><strong>{result.referenceBase}<i>{result.position}</i> → {result.alternateBase}</strong></div>
                <div><span>Codon {result.codonNumber}</span><strong>{result.referenceCodon} <b>→</b> {result.mutantCodon}</strong></div>
                <div><span>Amino acid</span><strong>{result.referenceAminoAcid} <b>→</b> {result.mutantAminoAcid}</strong><small>{AMINO_ACID_NAMES[result.referenceAminoAcid]} → {AMINO_ACID_NAMES[result.mutantAminoAcid]}</small></div>
              </div> : <div className="mutation-summary-grid mutation-motif-summary"><div><span>Motif position {result.position}</span><strong>{result.referenceBase} → {result.alternateBase}</strong></div><div><span>Reference motif</span><strong>{result.motif}</strong></div><div><span>Variant motif</span><strong>{result.mutantSequence}</strong></div></div>}

              <div className="mutation-protein-impact">
                <div><span aria-hidden="true">↳</span><strong>Predicted protein impact</strong></div>
                <h3>{impact.title}</h3>
                <p>{impact.detail}</p>
                <small>{result.kind === "coding" ? "Sequence-level consequence only; this lab does not predict protein structure, function, or clinical significance." : "Qualitative motif model only; confirm effects with transcript, expression, and cellular data."}</small>
              </div>

              {result.kind === "coding" && <>
              <div className="mutation-sequence-section">
                <div className="mutation-sequence-heading"><h3>DNA coding sequence</h3><span>Codons grouped · position labels show the first base</span></div>
                <div className="mutation-track-label"><span className="track-dot track-dot-reference" />Reference</div>
                <div className="mutation-codon-track" aria-label="Reference DNA codons">{renderCodons(result.sequence, result.codonNumber, result.position)}</div>
                <div className="mutation-track-label"><span className="track-dot track-dot-mutant" />Mutant</div>
                <div className="mutation-codon-track" aria-label="Mutant DNA codons">{renderCodons(result.mutantSequence, result.codonNumber, result.position, true)}</div>
              </div>

              <div className="mutation-protein-section">
                <div className="mutation-sequence-heading"><h3>Translated protein</h3><span>One-letter amino-acid code</span></div>
                <div className="mutation-protein-row"><span>Reference</span><div className="mutation-protein-track">{renderProtein(result.referenceProtein, result.codonNumber)}</div></div>
                <div className="mutation-protein-row"><span>Mutant</span><div className="mutation-protein-track">{renderProtein(result.mutantProtein, result.codonNumber)}</div></div>
              </div>
              </>}
            </>
          ) : (
            <div className="mutation-result-empty"><span aria-hidden="true">⌁</span><h3>Ready for a sequence</h3><p>Enter a complete coding sequence made of whole codons to see its translation and mutation effect.</p></div>
          )}
        </section>
      </div>
    </main>
  );
}

export default MutationLab;
