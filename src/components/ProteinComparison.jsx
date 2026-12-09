import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  AF_API, AA_MASS, PROTEINS, RCSB_ENTITY, RCSB_PDB,
  SS_COLOR, UNIPROT_SEARCH, plddtColor,
} from "./proteinViewerData.js";
import {
  calcBioInfo, calcSSFraction, centroid, generateUnfolded, maxR, parsePDB,
} from "./proteinViewerUtils.js";

const averagePlddt = atoms => {
  const values = atoms.map(atom => atom[5]).filter(value => value > 0);
  return values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1) : null;
};

function ComparisonStructureCard({ pdb, label, onData }) {
  const canvasRef = useRef(null);
  const requestRef = useRef(0);
  const dragRef = useRef(null);
  const [mode, setMode] = useState("rcsb");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const rotationRef = useRef({ x: 0.3, y: 0.4, zoom: 1 });
  const [showCAlpha, setShowCAlpha] = useState(true);
  const [foldT, setFoldT] = useState(0);

  useEffect(() => {
    const request = ++requestRef.current;
    setLoading(true); setError(null); setData(null); onData(null);
    setFoldT(0);
    if (!pdb) { setLoading(false); setError("Choose a protein to compare."); return; }
    const load = async () => {
      try {
        let atoms, sequence;
        if (mode === "rcsb") {
          const [pdbRes, entityRes] = await Promise.all([fetch(RCSB_PDB(pdb)), fetch(RCSB_ENTITY(pdb))]);
          if (!pdbRes.ok) throw new Error("RCSB structure unavailable");
          atoms = parsePDB(await pdbRes.text());
          const entity = entityRes.ok ? await entityRes.json() : null;
          sequence = entity?.entity_poly?.pdbx_seq_one_letter_code_can || "";
        } else {
          const uniRes = await fetch(UNIPROT_SEARCH(pdb));
          const uniData = await uniRes.json();
          const accession = uniData.results?.[0]?.primaryAccession;
          if (!accession) throw new Error("No UniProt mapping for this PDB");
          const afRes = await fetch(AF_API(accession));
          const afData = await afRes.json();
          const url = (Array.isArray(afData) ? afData[0] : afData)?.pdbUrl;
          if (!url) throw new Error("AlphaFold structure unavailable");
          atoms = parsePDB(await (await fetch(url)).text());
          sequence = uniData.results?.[0]?.sequence?.value || "";
        }
        if (request !== requestRef.current) return;
        if (!atoms.length) throw new Error("No Cα atoms found");
        const result = { atoms, sequence, calc: calcBioInfo(sequence), ssFrac: calcSSFraction(atoms), plddt: mode === "af" ? averagePlddt(atoms) : null };
        setData(result); onData(result); setLoading(false);
      } catch (loadError) {
        if (request !== requestRef.current) return;
        setError(loadError.message || "Unable to load structure"); setLoading(false);
      }
    };
    load();
  }, [pdb, mode, onData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data?.atoms?.length) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xb9c7dc, 1.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(-1, 2, 3); scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x7198c8, 0.8);
    fillLight.position.set(2, -1, -2); scene.add(fillLight);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
    const group = new THREE.Group(); scene.add(group);
    const atoms = data.atoms;
    const center = centroid(atoms), radius = maxR(atoms, center);
    const unfolded = generateUnfolded(atoms);
    const displayAtoms = atoms.map((atom, index) => {
      const target = unfolded[index];
      return [atom[0] + (target[0] - atom[0]) * foldT, atom[1] + (target[1] - atom[1]) * foldT, atom[2] + (target[2] - atom[2]) * foldT, atom[3], atom[4], atom[5]];
    });
    const disposeGroup = () => {
      while (group.children.length) {
        const object = group.children.pop();
        object.geometry?.dispose(); object.material?.dispose();
      }
    };
    if (foldT < 0.995) {
      const segments = []; let chain = [];
      atoms.forEach((atom, index) => {
        const previous = atoms[index - 1];
        if (previous && Math.hypot(atom[0] - previous[0], atom[1] - previous[1], atom[2] - previous[2]) > 6) {
          if (chain.length > 1) segments.push(chain);
          chain = [];
        }
        chain.push(index);
      });
      if (chain.length > 1) segments.push(chain);
      const stride = Math.max(1, Math.ceil(atoms.length / (atoms.length > 8000 ? 6000 : atoms.length)));
      segments.forEach(indices => {
        const sampled = stride === 1 ? indices : indices.filter((_, index) => index % stride === 0 || index === indices.length - 1);
        if (sampled.length < 2) return;
        const points = sampled.map(index => new THREE.Vector3(displayAtoms[index][0] - center[0], displayAtoms[index][1] - center[1], displayAtoms[index][2] - center[2]));
        const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
        const divisions = Math.min(12000, Math.max(24, sampled.length * 5));
        const radialSegments = 8;
        const geometry = new THREE.TubeGeometry(curve, divisions, Math.max(0.65, Math.min(1.15, radius * 0.008)), radialSegments, false);
        const colors = [];
        for (let ring = 0; ring <= divisions; ring++) {
          const atom = displayAtoms[sampled[Math.min(sampled.length - 1, Math.round((ring / divisions) * (sampled.length - 1)))]];
          const color = new THREE.Color(mode === "af" ? plddtColor(atom[5] || 0) : SS_COLOR[atom[3] || 0]);
          for (let side = 0; side <= radialSegments; side++) colors.push(color.r, color.g, color.b);
        }
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        const material = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, shininess: 72, specular: 0x667788, transparent: true, opacity: 0.96 });
        group.add(new THREE.Mesh(geometry, material));
      });
      if (showCAlpha) {
        const sphereGeometry = new THREE.SphereGeometry(Math.max(0.75, Math.min(1.15, radius * 0.008)), 10, 8);
        const step = Math.max(1, Math.floor(displayAtoms.length / 220));
        displayAtoms.forEach((atom, index) => {
          if (index % step !== 0) return;
          const color = mode === "af" ? plddtColor(atom[5] || 0) : SS_COLOR[atom[3] || 0];
          const sphere = new THREE.Mesh(sphereGeometry, new THREE.MeshPhongMaterial({ color, shininess: 80, specular: 0x667788 }));
          sphere.position.set(atom[0] - center[0], atom[1] - center[1], atom[2] - center[2]);
          group.add(sphere);
        });
      }
    }
    const resize = () => {
      const width = canvas.clientWidth || 1, height = canvas.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize); observer.observe(canvas);
    let raf;
    const render = () => {
      if (!dragRef.current && foldT < 0.995) rotationRef.current.y += 0.005;
      group.rotation.x = rotationRef.current.x; group.rotation.y = rotationRef.current.y;
      camera.position.z = Math.max(40, radius * 3.2 / rotationRef.current.zoom);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf); observer.disconnect(); disposeGroup(); renderer.dispose();
    };
  }, [data, mode, showCAlpha, foldT]);

  const pointerDown = event => { dragRef.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); };
  const pointerMove = event => {
    if (!dragRef.current) return;
    const deltaX = event.clientX - dragRef.current.x;
    const deltaY = event.clientY - dragRef.current.y;
    rotationRef.current.y += deltaX * 0.01;
    rotationRef.current.x += deltaY * 0.01;
    dragRef.current = { x: event.clientX, y: event.clientY };
  };
  const pointerUp = () => { dragRef.current = null; };

  return (
    <article className="compare-card">
      <div className="compare-card-header"><div><span className="compare-card-label">{label}</span><h3>{PROTEINS[pdb]?.label || pdb} <span>{pdb}</span></h3></div><div className="compare-mode-toggle"><button className={mode === "rcsb" ? "active" : ""} onClick={() => setMode("rcsb")}>RCSB</button><button className={mode === "af" ? "active" : ""} onClick={() => setMode("af")}>AlphaFold</button></div></div>
      <div className="compare-view-tools">
        <button type="button" className={`compare-atom-toggle${showCAlpha ? " active" : ""}`} onClick={() => setShowCAlpha(value => !value)} aria-pressed={showCAlpha}>{showCAlpha ? "Hide" : "Show"} Cα atoms</button>
        <div className="compare-fold-controls"><label htmlFor={`fold-${pdb}-${label.replace(/\s/g, "-")}`}>Fold</label><input id={`fold-${pdb}-${label.replace(/\s/g, "-")}`} type="range" min="0" max="100" value={Math.round(foldT * 100)} onChange={event => setFoldT(Number(event.target.value) / 100)} /><span>{Math.round(foldT * 100)}%</span><button type="button" onClick={() => setFoldT(0)}>Fold</button><button type="button" onClick={() => setFoldT(1)}>Unfold</button></div>
      </div>
      <div className="compare-canvas-wrap">
        <canvas key={`${pdb}-${mode}-${Math.round(foldT * 100)}-${showCAlpha}`} ref={canvasRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={event => { rotationRef.current.zoom = Math.max(.5, Math.min(2.5, rotationRef.current.zoom - event.deltaY * .001)); }} />
        {foldT >= 0.995 && <div className="pv-primary-view compare-primary-view" aria-label={`Primary structure amino acid sequence, ${data?.sequence?.length || 0} residues`}>
          <div className="pv-primary-heading"><span className="pv-primary-kicker">PRIMARY STRUCTURE</span><strong>{pdb} · {(data?.sequence || "").replace(/\([^)]*\)/g, "").replace(/\s/g, "").length.toLocaleString()} residues</strong></div>
          {data?.sequence ? <div className="pv-primary-sequence">{(data.sequence.replace(/\([^)]*\)/g, "").replace(/\s/g, "").match(/.{1,50}/g) || []).map((row, rowIndex) => <div className="pv-primary-row" key={rowIndex}><span className="pv-primary-index">{String(rowIndex * 50 + 1).padStart(4, "0")}</span><span className="pv-primary-residues">{row.split("").map((residue, index) => <span key={index} title={`Residue ${rowIndex * 50 + index + 1}`}>{residue}</span>)}</span></div>)}</div> : <p className="pv-primary-loading">Sequence data is not available for this structure.</p>}
          <div className="pv-primary-termini"><span>N terminus</span><span>C terminus</span></div>
        </div>}
        {loading && <div className="compare-status">Loading {mode === "af" ? "AlphaFold" : "RCSB"}…</div>}{error && <div className="compare-status compare-status--error">{error}</div>}
      </div>
      {data?.calc && <div className="compare-stats"><div><span>Length</span><strong>{data.calc.len} aa</strong></div><div><span>Helix / Sheet</span><strong>{data.ssFrac.helix}% / {data.ssFrac.sheet}%</strong></div><div><span>Avg. pLDDT</span><strong>{data.plddt ? `${data.plddt}` : "—"}</strong></div><div><span>Charge at pH 7</span><strong>{data.calc.chargeAt7}</strong></div></div>}
    </article>
  );
}

function ProteinComparison({ primaryPdb, onClose }) {
  const availablePdbs = Object.keys(PROTEINS);
  const effectivePrimaryPdb = primaryPdb || availablePdbs[0];
  const [secondaryPdb, setSecondaryPdb] = useState(availablePdbs.find(pdb => pdb !== effectivePrimaryPdb) || availablePdbs[0]);
  const effectiveSecondaryPdb = secondaryPdb === effectivePrimaryPdb ? availablePdbs.find(pdb => pdb !== effectivePrimaryPdb) || availablePdbs[0] : secondaryPdb;
  const [primaryData, setPrimaryData] = useState(null);
  const [secondaryData, setSecondaryData] = useState(null);
  const primaryInfo = primaryData?.calc, secondaryInfo = secondaryData?.calc;
  const compositionDelta = primaryInfo && secondaryInfo
    ? Object.keys(AA_MASS).map(aa => ({ aa, delta: (secondaryInfo.composition.find(item => item.aa === aa)?.pct || 0) - (primaryInfo.composition.find(item => item.aa === aa)?.pct || 0) })).filter(item => item.delta !== 0).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 8)
    : [];

  return (
    <section className="protein-comparison">
      <div className="comparison-heading"><div><span className="compare-card-label">STRUCTURE COMPARISON</span><h2>Two proteins, one view</h2><p>Inspect geometry and statistics side by side. Drag either structure to rotate it.</p></div><button className="mv-btn mv-btn-secondary" onClick={onClose}>Disable comparison</button></div>
      <div className="comparison-picker"><label htmlFor="comparison-protein">Compare {effectivePrimaryPdb} with</label><select id="comparison-protein" value={effectiveSecondaryPdb} onChange={event => setSecondaryPdb(event.target.value)}>{Object.entries(PROTEINS).map(([pdb, protein]) => <option key={pdb} value={pdb} disabled={pdb === effectivePrimaryPdb}>{protein.label} ({pdb})</option>)}</select></div>
      <div className="comparison-cards"><ComparisonStructureCard pdb={effectivePrimaryPdb} label="Primary structure" onData={setPrimaryData} /><ComparisonStructureCard pdb={effectiveSecondaryPdb} label="Comparison structure" onData={setSecondaryData} /></div>
      {primaryInfo && secondaryInfo && <div className="comparison-deltas"><h3>Differences</h3><div className="comparison-delta-grid"><div><span>Length difference</span><strong>{secondaryInfo.len - primaryInfo.len > 0 ? "+" : ""}{secondaryInfo.len - primaryInfo.len} aa</strong></div><div><span>Charge difference</span><strong>{(parseFloat(secondaryInfo.chargeAt7) - parseFloat(primaryInfo.chargeAt7)).toFixed(2)}</strong></div><div><span>Helix difference</span><strong>{(parseFloat(secondaryData.ssFrac.helix) - parseFloat(primaryData.ssFrac.helix)).toFixed(1)}%</strong></div><div><span>Sheet difference</span><strong>{(parseFloat(secondaryData.ssFrac.sheet) - parseFloat(primaryData.ssFrac.sheet)).toFixed(1)}%</strong></div></div><div className="comparison-composition"><span>Largest composition shifts</span>{compositionDelta.map(({ aa, delta }) => <span key={aa} className={delta > 0 ? "delta-positive" : "delta-negative"}>{aa} {delta > 0 ? "+" : ""}{delta.toFixed(1)}%</span>)}</div></div>}
    </section>
  );
}

export { ProteinComparison, ComparisonStructureCard, averagePlddt };
export default ProteinComparison;
