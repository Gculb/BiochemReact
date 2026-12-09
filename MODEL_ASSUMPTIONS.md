# Scientific models: assumptions and limits

This document describes what the interactive models calculate and what they leave out. The simulations are for learning and exploration; they are not laboratory, diagnostic, or clinical tools.

## Michaelis–Menten Kinetics Lab

### What it calculates

The lab generates synthetic initial-rate observations from

`v = Vmax [S] / (Km + [S])`, with `Vmax = kcat × [E]`. Optional noise independently changes each nonzero rate by a uniformly sampled amount from −8% to +8%. The fitter minimizes unweighted sum of squared residuals over a bounded search (`Km` 1–500 µM, `Vmax` 1–1000 in the lab's rate units), first on a coarse grid and then in a small, finer neighborhood around the best coarse point. It reports the fitted values and RMSE.

### Assumptions and limits

- One substrate and one hyperbolic rate law; parameters are constant across the simulated assay.
- `kcat × [E]` is used as the limiting rate. The simulation does not model enzyme activation, inactivation, inhibitors, cooperativity, multiple substrates, product accumulation, reversibility, mass-transfer limits, or temperature and pH effects.
- Noise is a teaching device, not an experimentally calibrated error model. There are no replicate measurements, blank corrections, instrument effects, or heteroscedastic weighting.
- The fit is a bounded least-squares estimate for the generated data, not a statistical inference procedure for laboratory measurements. Grid bounds, substrate coverage, noise, and parameter correlation can affect the estimate; the returned fit is not guaranteed to recover true parameters.
- `Km` is not generally an equilibrium binding constant and should not automatically be described as substrate affinity.

The equation and half-rate definition follow the [IUPAC Gold Book entry for Michaelis–Menten kinetics](https://goldbook.iupac.org/terms/view/M03892). Assay guidance emphasizes measuring initial rates before appreciable substrate depletion or product accumulation; see the [NCBI Assay Guidance Manual](https://www.ncbi.nlm.nih.gov/books/NBK53196/).

## Mutation Lab

### Coding-sequence substitutions

- Accepts one DNA sequence record using only `A`, `C`, `G`, and `T`; FASTA uploads must have exactly one record and no more than 900 bases.
- Coding examples must have a length divisible by three. Bases are read 5′→3′ in the entered frame; translation starts at the first codon, uses the NCBI standard genetic code, and stops at the first in-frame stop codon or sequence end.
- Consequence labels (`missense`, `synonymous`, `nonsense`, start/stop changes) describe the sequence translation under that frame. The lab does not identify an organism-specific code, transcript, strand, exon, isoform, or biologically validated start site.
- A changed amino acid's chemical classes are descriptive properties. They do not calculate folding stability, activity, binding, pathogenicity, or clinical significance.

### Insertions and deletions

The current controls simulate one inserted or deleted base at a user-selected coding position. Because the length change is one nucleotide, the downstream reading frame shifts in the displayed translation. The simulation does not model DNA repair, alternative transcripts, nonsense-mediated decay, protein degradation, or functional rescue. In real coding sequences, indels of three bases or a multiple of three do not shift the reading frame, although they can still affect function.

### Splice-site motif example

The lab changes one base in a minimal 5′ donor `GT` or 3′ acceptor `AG` motif and reports that the motif was altered. It does not include a gene or exon model, intron sequence, branch point, polypyrimidine tract, nearby cryptic sites, transcript isoforms, or an RNA-seq / minigene assay. It does **not** predict exon skipping, intron retention, the resulting transcript, or clinical significance. Splicing interpretation requires more context and evidence; see the [ClinGen SVI splicing recommendations](https://pmc.ncbi.nlm.nih.gov/articles/PMC10357475/).

### Promoter motif example

The regulatory example changes a base in a toy `TATAAA` motif. It reports a motif difference and a possible transcription-factor-binding consequence, but does not calculate binding affinity, promoter strength, expression direction or magnitude, chromatin context, transcription start site, cell type, or transcript output. TATA boxes are one promoter element among many; see [NCBI Bookshelf: Differential Gene Transcription](https://www.ncbi.nlm.nih.gov/books/NBK10023/).

## Protein sequence analysis and structure views

### Sequence-derived properties

The protein viewer calculates sequence-based estimates including molecular weight, Kyte–Doolittle GRAVY, residue composition, charge at pH 7, a theoretical isoelectric point, extinction coefficient, aliphatic index, instability index, and N-terminal half-life labels. These are formula-based estimates, not measurements. The pI and charge calculations use fixed tabulated pKa values and a Henderson–Hasselbalch model; they omit sequence-specific pKa shifts, solvent accessibility, post-translational modifications, ligands, and environment. The instability index and half-life labels are empirical heuristics and must not be read as direct experimental stability or degradation measurements. See [ExPASy ProtParam documentation](https://web.expasy.org/protparam/protparam-doc.html) and the original [Kyte–Doolittle hydropathy scale](https://doi.org/10.1016/0022-2836(82)90515-0).

### RCSB PDB and AlphaFold structures

- The viewer fetches coordinate and annotation files from RCSB PDB and AlphaFold DB/UniProt services at runtime. Live results depend on network availability and upstream service responses. The RCSB REST API is documented [here](https://www.rcsb.org/docs/programmatic-access/web-apis-overview).
- The custom PDB parser uses Cα atom coordinates and `HELIX` / `SHEET` records. Residues without those records are drawn as coil; this is not a fresh secondary-structure assignment such as DSSP. Coordinates and metadata may have missing residues or chain-specific context; the comparison selects polymer entity 1 for the sequence while the coordinate parser can read Cα records from all chains in the downloaded PDB file.
- AlphaFold DB structures are predictions. pLDDT is a per-residue confidence estimate, not an experimental B-factor or a guarantee of accuracy. When interpreting predictions, confidence and biological context matter; AlphaFold predictions are hypotheses and do not replace experimental structure determination ([AlphaFold DB FAQ](https://alphafold.ebi.ac.uk/faq), [Akdel et al., 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC10776388/)).
- Structure comparison presents two independently viewed structures and sequence-derived summaries. It does not perform a structural superposition, calculate RMSD, or establish functional equivalence.
- In the main viewer, the “unfold” animation is an artificial, seeded Cα chain geometry with roughly 3.8 Å spacing, interpolated from the loaded coordinates for visualization. In protein comparison, a separate helper expands/disperses the loaded points from the native coordinates. Both are visual devices; the comparison helper does not enforce peptide-bond geometry. Neither is **molecular dynamics**, a thermodynamic unfolding pathway, a predicted denatured ensemble, or a claim about the protein's real unfolded state.
- If remote structures cannot be loaded, the viewer may show a schematic fallback geometry. A fallback is illustrative and must not be treated as a measured or predicted structure.

## 3D Molecule Viewer

The molecule viewer displays hand-authored atom-and-bond schematics as Three.js spheres and cylinders. Coordinates, atom sizes, and bond appearance are chosen for readable rotation and zoom; most views are not retrieved from experimental coordinate files and are not energy-minimized. Some bond orders, hydrogens, charges, solvent, conformational flexibility, stereochemistry, and bond lengths may be simplified. The viewer does not calculate molecular mechanics, quantum properties, or dynamics.

## Learning content

Topic cards, practice problems, and reference text are curated static educational content. Equations and diagrams are presentation aids; the content is not automatically personalized, checked against a live database, or a substitute for primary literature and course materials.

## Validation boundary

Automated tests verify selected deterministic calculations, input validation, variant classifications, structure parsing helpers, and UI behavior. They do not validate every scientific statement, compare every property against an independent reference implementation, test all upstream API responses, or establish experimental accuracy. See [`npm test -- --watchAll=false`](README.md#tests-and-validation) for the current suite.
