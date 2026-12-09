import { useEffect } from "react";
import * as THREE from "three";
import { plddtColor, SITE_COLORS, SS_COLOR } from "./proteinViewerData.js";

export default function useProteinWebGL({ canvasRef, stateRef, activeSites, selectedSite, advancedPrompt, sizeWarning, comparisonOpen }) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
    } catch {
      stateRef.current.gpuMode = false;
      return undefined;
    }

    stateRef.current.gpuMode = true;
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xb9c7dc, 1.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(-1, 2, 3);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x7198c8, 0.8);
    fillLight.position.set(2, -1, -2);
    scene.add(fillLight);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
    camera.position.z = 180;
    const group = new THREE.Group();
    scene.add(group);
    let previousAtoms = null;
    let previousAlphaFoldMode = null;
    let previousPrimaryView = false;
    let siteObjects = [];
    let raf;

    const disposeObject = object => {
      object.children?.forEach(disposeObject);
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
      else object.material?.dispose();
    };
    const disposeGroup = () => {
      while (group.children.length) {
        disposeObject(group.children.pop());
      }
    };

    const rebuild = () => {
      const atoms = stateRef.current.atoms;
      const alphaFoldMode = stateRef.current.alphaFoldMode;
      const primaryView = stateRef.current.foldT >= 0.995;
      if (primaryView) {
        if (!previousPrimaryView) {
          disposeGroup();
          siteObjects = [];
        }
        previousPrimaryView = true;
        previousAtoms = null;
        return;
      }
      previousPrimaryView = false;
      if (!atoms.length || (atoms === previousAtoms && alphaFoldMode === previousAlphaFoldMode)) return;
      previousAtoms = atoms;
      previousAlphaFoldMode = alphaFoldMode;
      disposeGroup();
      siteObjects = [];
      const center = stateRef.current.center;
      // Build smoothly interpolated, lit Cα backbone tubes. Split at real chain
      // breaks before sampling so reduced detail never bridges missing residues.
      const budget = atoms.length > 8000 ? 6000 : atoms.length;
      const stride = Math.max(1, Math.ceil(atoms.length / budget));
      const segments = [];
      let segment = [];
      atoms.forEach((atom, index) => {
        const previous = atoms[index - 1];
        if (previous && Math.hypot(atom[0] - previous[0], atom[1] - previous[1], atom[2] - previous[2]) > 6) {
          if (segment.length > 1) segments.push(segment);
          segment = [];
        }
        segment.push(atom);
      });
      if (segment.length > 1) segments.push(segment);
      segments.forEach(chain => {
        const sampled = stride === 1 ? chain : chain.filter((_, index) => index % stride === 0 || index === chain.length - 1);
        if (sampled.length < 2) return;
        const points = sampled.map(atom => new THREE.Vector3(atom[0] - center[0], atom[1] - center[1], atom[2] - center[2]));
        const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
        const divisions = Math.min(12000, Math.max(24, sampled.length * 5));
        const radialSegments = 8;
        const geometry = new THREE.TubeGeometry(curve, divisions, Math.max(0.65, Math.min(1.15, stateRef.current.radius * 0.008)), radialSegments, false);
        const colors = [];
        for (let ring = 0; ring <= divisions; ring++) {
          const atom = sampled[Math.min(sampled.length - 1, Math.round((ring / divisions) * (sampled.length - 1)))];
          const color = new THREE.Color(alphaFoldMode ? plddtColor(atom[5] || 0) : SS_COLOR[atom[3] || 0]);
          for (let side = 0; side <= radialSegments; side++) colors.push(color.r, color.g, color.b);
        }
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        const material = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, shininess: 72, specular: 0x667788, transparent: true, opacity: 0.96 });
        group.add(new THREE.Mesh(geometry, material));
      });

      const residueMap = stateRef.current.residueMap || {};
      const markerRadius = THREE.MathUtils.clamp(stateRef.current.radius * 0.018, 0.55, 1.05);
      activeSites.forEach(site => {
        const atom = atoms[residueMap[site.position]];
        if (!atom) return;
        const color = SITE_COLORS[site.type] || SITE_COLORS.default;
        const marker = new THREE.Group();
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(markerRadius * 2.2, 12, 12),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14 }),
        );
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(markerRadius, 12, 12),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }),
        );
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(markerRadius * 1.9, markerRadius * 0.16, 8, 24),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }),
        );
        marker.add(halo, orb, ring);
        marker.renderOrder = 10;
        marker.position.set(atom[0] - center[0], atom[1] - center[1], atom[2] - center[2]);
        group.add(marker);
        siteObjects.push({ site, marker });
      });
    };

    const resize = () => {
      const width = canvas.clientWidth || canvas.width;
      const height = canvas.clientHeight || canvas.height;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const animate = () => {
      if (!advancedPrompt && !sizeWarning) {
        rebuild();
        const { rx, ry, zoom, radius } = stateRef.current;
        group.rotation.x = rx;
        group.rotation.y = ry;
        camera.position.z = Math.max(40, radius * 3.2 / zoom);
        camera.lookAt(0, 0, 0);
        stateRef.current.activeSiteProjections = [];
        siteObjects.forEach(({ site, marker }) => {
          const selected = selectedSite === site;
          marker.scale.setScalar(selected ? 1.45 : 1);
          marker.quaternion.copy(camera.quaternion);
          const position = marker.position.clone().applyEuler(group.rotation).project(camera);
          stateRef.current.activeSiteProjections.push({
            sx: (position.x + 1) * 0.5 * canvas.clientWidth,
            sy: (1 - position.y) * 0.5 * canvas.clientHeight,
            depth: position.z,
            site,
          });
        });
        renderer.render(scene, camera);
      }
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      observer.disconnect();
      disposeGroup();
      renderer.dispose();
      stateRef.current.gpuMode = false;
    };
  }, [canvasRef, stateRef, activeSites, selectedSite, advancedPrompt, sizeWarning, comparisonOpen]);
}
