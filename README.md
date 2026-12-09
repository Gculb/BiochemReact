# Biochem Guide

An interactive biochemistry learning platform for exploring molecular structures, enzyme kinetics, and sequence variants in the browser.

[**Open the live site**](https://gculb.github.io/BiochemReact) · [Scientific model assumptions](MODEL_ASSUMPTIONS.md) · [Source repository](https://github.com/gculb/BiochemReact)

## Portfolio overview

Biochemistry students often meet equations and molecular structures as static diagrams. This project makes several of those ideas explorable: adjust assay conditions and fit a rate curve, change a DNA sequence and trace codon consequences, or inspect real structure records alongside sequence-derived properties.

### What I built

- A React learning site with category pages, searchable protein records, practice problems, glossary, resources, and a degree roadmap.
- A protein structure viewer that loads RCSB PDB and AlphaFold models, renders interactive Cα traces, exposes sequence and structure summaries, and has a 2D fallback when WebGL is unavailable.
- A two-protein comparison workflow with independent structure controls, AlphaFold/RCSB source selection, sequence-derived statistics, and a primary-sequence view in the unfolded state.
- A Michaelis–Menten lab that generates synthetic data from editable parameters, adds optional bounded noise, plots the curve, and estimates `Km` and `Vmax` with a bounded least-squares grid search.
- A mutation lab with sample and uploaded FASTA sequences, substitutions, one-base insertions/deletions, canonical splice-site motif examples, and a TATA-box promoter example. Results distinguish predicted sequence consequences from biological interpretation.
- A Three.js molecule viewer with rotatable molecule schematics and saved views.

## Screenshots

### Mutation Lab: base-to-protein consequence

![Mutation Lab showing a sample FASTA sequence, missense substitution, and translated protein comparison](public/demos/mutation-lab.jpg)

### Interactive site tour

![Animated walkthrough of the Biochem Guide interface](public/demos/demo-gif.gif)

## Scientific labs

| Lab | Learning problem | Implementation | Validation |
| --- | --- | --- | --- |
| Kinetics | How do substrate concentration and enzyme conditions shape initial velocity, and how can parameters be estimated from observations? | Pure helpers implement the Michaelis–Menten equation, synthetic bounded noise, and a coarse-to-fine bounded least-squares fit. Chart.js renders the generated points. | Unit tests cover half-saturation, limits, deterministic noise, dataset generation, parameter recovery, and invalid input. |
| Mutation | How can a DNA change affect codons, translation, splicing signals, or promoter motifs? | FASTA validation, standard-code translation, substitution classification, one-base indels, and qualitative GT/AG and TATA-box examples. | Unit tests cover FASTA parsing, start/stop/missense/synonymous classes, frameshifts, motif changes, and invalid sequences/positions. |
| Protein sequence and structure | How can a sequence be connected to a structure record and a set of sequence-derived properties? | RCSB PDB and AlphaFold/UniProt lookups, custom Cα rendering, sequence statistics, confidence coloring, and side-by-side comparison. | Utility and UI tests cover selected parser, calculation, data-contract, and interaction behavior. External APIs are not mocked as scientific ground truth. |
| Molecule viewer | How do molecular components fit together in three-dimensional space? | Hand-authored atom/bond schematics rendered with Three.js, with mouse rotation, zoom, and saved views. | UI/build checks; the schematics are visual teaching aids, not computed molecular geometries. |

**Model limits:** these labs are educational simulations. The mutation lab does not predict protein structure, function, splicing outcomes, expression levels, or clinical significance. The splice and promoter modes alter short motifs and report qualitative possibilities only. The kinetics fitter works on the lab's synthetic or user-generated observations and is not a validated assay-analysis pipeline. See [MODEL_ASSUMPTIONS.md](MODEL_ASSUMPTIONS.md) for assumptions, formula boundaries, and sources.

## Screens and architecture

```text
src/
├── App.jsx, AppRouter.jsx       App shell and hash-based routes
├── components/
│   ├── proteinViewer.jsx        Protein viewer orchestration
│   ├── ProteinCanvas.jsx        Canvas presentation and view controls
│   ├── useProteinLoader.js      RCSB / UniProt / AlphaFold data loading
│   ├── useProteinWebGL.js       Three.js structure rendering
│   ├── proteinViewerUtils.js    Sequence and structure helpers
│   ├── ProteinComparison.jsx    Side-by-side structure and property view
│   ├── KineticsLab.jsx          Kinetics controls and Chart.js plot
│   ├── kineticsLabUtils.js      Pure rate, data, and fitting calculations
│   ├── MutationLab.jsx          Mutation workflow and result visualization
│   ├── mutationLabUtils.js      FASTA, translation, and consequence logic
│   └── MoleculeViewer.jsx       Three.js molecule schematics
├── data/                        Navigation, categories, and learning content
└── pages/                       Home, category, resource, and support pages
public/
├── proteinStructure.worker.js   PDB parsing and structure preparation worker
├── demos/                       Portfolio screenshots and walkthrough GIF
└── samples/mutation-lab/        Bundled FASTA teaching examples
```

The app is a client-side React application. Protein data comes from external RCSB PDB, UniProt, and AlphaFold endpoints; FASTA uploads are processed in the browser and are not sent to a project backend. The production site is hosted on GitHub Pages.

## Run locally

### Requirements

- Node.js 20 (the CI workflow uses Node 20)
- npm
- Network access for live protein database lookups

### Setup

```bash
git clone https://github.com/gculb/BiochemReact.git
cd BiochemReact
npm ci
npm start
```

The development server opens at `http://localhost:3000`. The app uses hash routes; useful examples are `/#/mutation-lab`, `/#/lab`, `/#/protein-viewer`, and `/#/viewer`.

## Tests and validation

Run the complete Jest suite once:

```bash
npm test -- --watchAll=false
```

Create the production bundle:

```bash
npm run build
```

GitHub Actions runs tests and a production build for pushes to `main` and pull requests using [`.github/workflows/ci.yml`](.github/workflows/ci.yml). Tests establish deterministic software behavior for selected inputs; they are not experimental validation of biological outcomes.

## Deployment

```bash
npm run deploy
```

The deployment script builds the app and publishes the `build/` directory to the configured GitHub Pages branch. The `homepage` in `package.json` sets the production base path.

## Technology

- React 19 and React Router 7
- Three.js for molecule rendering and larger protein structures
- Custom Canvas rendering for protein traces and fallback presentation
- Chart.js for kinetics plots
- KaTeX for rendered equations
- Jest and React Testing Library for calculation and interface tests
- GitHub Actions and GitHub Pages for CI and hosting

## References used for model documentation

- [IUPAC Gold Book: Michaelis–Menten kinetics](https://goldbook.iupac.org/terms/view/M03892)
- [NCBI: Standard genetic code tables](https://www.ncbi.nlm.nih.gov/datasets/docs/v2/data-processing/taxonomy-processing/genetic-codes/)
- [ClinGen Sequence Variant Interpretation: splice recommendations](https://pmc.ncbi.nlm.nih.gov/articles/PMC10357475/)
- [ExPASy ProtParam documentation](https://web.expasy.org/protparam/protparam-doc.html)
- [RCSB PDB web APIs](https://www.rcsb.org/docs/programmatic-access/web-apis-overview)
- [AlphaFold Database FAQ](https://alphafold.ebi.ac.uk/faq)

## License

ISC. See [`package.json`](package.json).
