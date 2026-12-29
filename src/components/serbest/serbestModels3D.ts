import * as THREE from 'three';
import type { WorldPbrTextures } from '../rpg/world3d/pbrTextures';

function mkStd(
  color: string | number,
  roughness: number,
  metalness = 0,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function mkGloss(
  color: string | number,
  roughness = 0.22,
  metalness = 0.35,
  clearcoat = 0.9
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.14,
  });
}

/**
 * Brand-new multi-part PBR architectural villa/cottage/shop (replaces old flat boxes).
 */
export function buildDetailedHouse3D(
  w: number,
  h: number,
  d: number,
  wallHex: string,
  roofHex: string,
  windowMats: THREE.MeshStandardMaterial[],
  tex: WorldPbrTextures,
  opts?: { hasChimney?: boolean; hasAwning?: boolean; awningColor?: string }
): THREE.Group {
  const g = new THREE.Group();

  const plinthMat = mkStd('#475569', 0.88, 0.05, { map: tex.cobblestone });
  const wallMat = mkStd(wallHex, 0.78, 0.02, { map: tex.stuccoWall });
  const trimMat = mkStd('#f8fafc', 0.52, 0.04);
  const timberMat = mkStd('#4b2e1e', 0.76, 0.04, { map: tex.bark });
  const roofMat = mkStd(roofHex, 0.55, 0.08, { map: tex.roofTile });
  const doorMat = mkStd('#6b3820', 0.58, 0.05, { map: tex.woodDeck });
  const brassMat = mkGloss('#eab308', 0.22, 0.9, 0.4);
  const glassMat = mkStd('#fef08a', 0.15, 0.1, {
    emissive: '#fbbf24',
    emissiveIntensity: 0.65,
  });
  windowMats.push(glassMat);

  // Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.48, d + 0.42), plinthMat);
  plinth.position.y = 0.24;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Main stucco facade
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.48 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Timber corner pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.06, 0.24), timberMat);
      col.position.set(sx * (w / 2 + 0.02), 0.48 + h / 2, sz * (d / 2 + 0.02));
      col.castShadow = true;
      g.add(col);
    }
  }

  // Upper cornice trim molding
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.22, d + 0.34), trimMat);
  cornice.position.y = 0.48 + h + 0.04;
  g.add(cornice);

  // Pitched gabled roof (2 sloped tiled planes + triangular gables)
  const roofH = Math.max(1.8, h * 0.56);
  const over = 0.62;
  const halfSpan = d / 2 + over;
  const slopeLen = Math.hypot(halfSpan, roofH);
  const slopeAng = Math.atan2(roofH, halfSpan);
  const ridgeY = 0.48 + h + roofH;

  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + over * 2, 0.22, slopeLen), roofMat);
    slab.position.set(0, 0.48 + h + roofH / 2, side * (halfSpan / 2));
    slab.rotation.x = side * slopeAng;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + over * 2 + 0.12, 0.24, 0.28), trimMat);
  ridge.position.y = ridgeY + 0.04;
  g.add(ridge);

  // Gable triangular fills on left/right sides
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-d / 2, 0);
  gableShape.lineTo(d / 2, 0);
  gableShape.lineTo(0, roofH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.18, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, wallMat);
    gable.position.set(sx * (w / 2 - 0.09), 0.48 + h, 0);
    g.add(gable);
  }

  // Stone chimney with warm terracotta cap
  if (opts?.hasChimney !== false) {
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.76, roofH + 1.0, 0.76), plinthMat);
    chim.position.set(w * 0.28, 0.48 + h + roofH * 0.45, -d * 0.22);
    chim.castShadow = true;
    g.add(chim);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.2, 0.96), roofMat);
    cap.position.set(w * 0.28, 0.48 + h + roofH + 0.02, -d * 0.22);
    g.add(cap);
  }

  // Front porch steps + columns + porch roof
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.5), plinthMat);
  step1.position.set(0, 0.12, d / 2 + 0.72);
  step1.receiveShadow = true;
  g.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.9), plinthMat);
  step2.position.set(0, 0.36, d / 2 + 0.45);
  step2.receiveShadow = true;
  g.add(step2);

  for (const sx of [-1.05, 1.05]) {
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.55, 10), trimMat);
    pCol.position.set(sx, 1.58, d / 2 + 1.08);
    pCol.castShadow = true;
    g.add(pCol);
  }
  const awningColor = opts?.awningColor ?? roofHex;
  const porchRoof = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.18, 1.45),
    opts?.hasAwning ? mkStd(awningColor, 0.55, 0.05) : roofMat
  );
  porchRoof.position.set(0, 2.86, d / 2 + 0.72);
  porchRoof.rotation.x = 0.22;
  porchRoof.castShadow = true;
  g.add(porchRoof);

  // Recessed arched-trim wooden front door + brass knob
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.28, 0.18), trimMat);
  doorFrame.position.set(0, 1.58, d / 2 + 0.04);
  g.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.1, 0.14), doorMat);
  door.position.set(0, 1.54, d / 2 + 0.09);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), brassMat);
  knob.position.set(0.4, 1.48, d / 2 + 0.19);
  g.add(knob);

  // Warm porch lantern
  const lHolder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.28), timberMat);
  lHolder.position.set(0.95, 2.32, d / 2 + 0.14);
  g.add(lHolder);
  const lBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.26, 0.18),
    mkStd('#fef3c4', 0.2, 0, { emissive: '#f59e0b', emissiveIntensity: 1.6 })
  );
  lBulb.position.set(0.95, 2.15, d / 2 + 0.22);
  g.add(lBulb);

  // Glowing entry threshold marker (sleek subtle brass-blue ring)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.24, 28),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.08, d / 2 + 1.58);
  g.add(ring);

  // Multi-pane framed windows with sills + flower boxes
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.24, 0.14), trimMat);
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.0, 0.16), glassMat);
    wg.add(glass);
    // Cross mullions
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.18), trimMat);
    const mH = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.18), trimMat);
    wg.add(mV, mH);
    // Side shutters
    for (const sx of [-0.72, 0.72]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.22, 0.08), roofMat);
      sh.position.set(sx, 0, 0.03);
      wg.add(sh);
    }
    // Sill & flower box
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.28), trimMat);
    sill.position.set(0, -0.64, 0.09);
    wg.add(sill);
    const fBox = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.26), timberMat);
    fBox.position.set(0, -0.52, 0.14);
    wg.add(fBox);
    const bush = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.16, 0.2),
      mkStd('#16a34a', 0.85, 0)
    );
    bush.position.set(0, -0.37, 0.14);
    wg.add(bush);
    for (let f = -1; f <= 1; f++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        mkStd(f === 0 ? '#facc15' : f < 0 ? '#f43f5e' : '#38bdf8', 0.7)
      );
      fl.position.set(f * 0.28, -0.28, 0.15);
      wg.add(fl);
    }
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    g.add(wg);
  };

  if (w >= 5.2) {
    addWindow(-w * 0.32, 0.48 + h * 0.56, d / 2 + 0.04, 0);
    addWindow(w * 0.32, 0.48 + h * 0.56, d / 2 + 0.04, 0);
  } else {
    addWindow(-w * 0.34, 0.48 + h * 0.58, d / 2 + 0.04, 0);
  }
  addWindow(-w / 2 - 0.04, 0.48 + h * 0.54, 0, -Math.PI / 2);
  addWindow(w / 2 + 0.04, 0.48 + h * 0.54, 0, Math.PI / 2);

  return g;
}

/**
 * Brand-new sculpted PBR sports/hover/police car (replaces old boxy car).
 */
export function buildSculptedCar3D(
  colorHex: string,
  accentHex: string,
  isHover?: boolean,
  isPolice?: boolean
): {
  group: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  sirenRed?: THREE.MeshBasicMaterial;
  sirenBlue?: THREE.MeshBasicMaterial;
} {
  const g = new THREE.Group();
  const paintMat = mkGloss(colorHex, 0.2, 0.48, 1.0);
  const accentMat = mkGloss(accentHex, 0.28, 0.35, 0.7);
  const chromeMat = mkGloss('#cbd5e1', 0.14, 0.96, 0.5);
  const rubberMat = mkStd('#111827', 0.92, 0.04);
  const glassMat = mkGloss('#0f172a', 0.06, 0.3, 1.0);
  const headlightMat = mkStd('#fffbeb', 0.12, 0, {
    emissive: '#fef08a',
    emissiveIntensity: 1.8,
  });
  const tailMat = mkStd('#ef4444', 0.2, 0, { emissive: '#dc2626', emissiveIntensity: 1.4 });

  const baseY = isHover ? 0.92 : 0.62;

  // Lower sculpted body skirt + fenders
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.46, 4.16), paintMat);
  lower.position.y = baseY - 0.06;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Tapered upper beltline
  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 3.88), paintMat);
  upper.position.set(0, baseY + 0.28, -0.02);
  upper.castShadow = true;
  g.add(upper);

  // Aerodynamic front hood slope
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.35), accentMat);
  hood.position.set(0, baseY + 0.4, 1.24);
  hood.rotation.x = 0.12;
  g.add(hood);

  // Racing cabin / greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 1.98), accentMat);
  cabin.position.set(0, baseY + 0.66, -0.26);
  cabin.castShadow = true;
  g.add(cabin);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 1.72), paintMat);
  roofCap.position.set(0, baseY + 0.98, -0.28);
  g.add(roofCap);

  // Angled dark tinted windshield & rear glass & side windows
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.56, 0.12), glassMat);
  ws.position.set(0, baseY + 0.68, 0.72);
  ws.rotation.x = -0.45;
  g.add(ws);
  const rw = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 0.12), glassMat);
  rw.position.set(0, baseY + 0.68, -1.24);
  rw.rotation.x = 0.48;
  g.add(rw);
  const sw = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.42, 1.5), glassMat);
  sw.position.set(0, baseY + 0.68, -0.26);
  g.add(sw);

  // Side mirrors
  for (const sx of [-1.02, 1.02]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), paintMat);
    mir.position.set(sx, baseY + 0.56, 0.54);
    g.add(mir);
  }

  // Front grille + chrome bumper + LED headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.12), rubberMat);
  grille.position.set(0, baseY - 0.04, 2.08);
  g.add(grille);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.16, 0.24), chromeMat);
  bumper.position.set(0, baseY - 0.24, 2.06);
  g.add(bumper);
  for (const sx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), headlightMat);
    hl.position.set(sx, baseY + 0.18, 2.06);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.12), tailMat);
    tl.position.set(sx, baseY + 0.18, -2.06);
    g.add(tl);
  }

  // Rear sporty spoiler + twin chrome exhaust
  for (const sx of [-0.58, 0.58]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.22), accentMat);
    strut.position.set(sx, baseY + 0.52, -1.82);
    g.add(strut);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx * 0.75, baseY - 0.22, -2.14);
    g.add(pipe);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 0.42), accentMat);
  wing.position.set(0, baseY + 0.68, -1.86);
  wing.rotation.x = -0.14;
  wing.castShadow = true;
  g.add(wing);

  if (!isHover) {
    const wheelCoords: [number, number][] = [
      [-1.12, 1.24],
      [1.12, 1.24],
      [-1.12, -1.24],
      [1.12, -1.24],
    ];
    for (const [wx, wz] of wheelCoords) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 18), rubberMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 12), chromeMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.38, 8), paintMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      wg.position.set(wx, 0.44, wz);
      g.add(wg);
    }
  } else {
    const thrusterMat = mkStd('#38bdf8', 0.15, 0, {
      emissive: '#0ea5e9',
      emissiveIntensity: 2.0,
    });
    for (const [wx, wz] of [
      [-0.9, 1.2],
      [0.9, 1.2],
      [-0.9, -1.2],
      [0.9, -1.2],
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.09, 8, 18), thrusterMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(wx, 0.36, wz);
      g.add(ring);
    }
  }

  let sirenRed: THREE.MeshBasicMaterial | undefined;
  let sirenBlue: THREE.MeshBasicMaterial | undefined;
  if (isPolice) {
    sirenRed = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    sirenBlue = new THREE.MeshBasicMaterial({ color: '#3b82f6' });
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.32), rubberMat);
    barBase.position.set(0, baseY + 1.06, -0.2);
    g.add(barBase);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.28), sirenRed);
    barL.position.set(-0.28, baseY + 1.15, -0.2);
    g.add(barL);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.28), sirenBlue);
    barR.position.set(0.28, baseY + 1.15, -0.2);
    g.add(barR);
  }

  return { group: g, headlightMat, sirenRed, sirenBlue };
}

/**
 * Lush multi-tier stylized PBR oak / pine tree with gnarled bark trunk & root flare.
 */
export function buildDetailedTree3D(
  kind: 'oak' | 'pine',
  tex: WorldPbrTextures,
  hueShift = 0
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = mkStd('#5c3a24', 0.92, 0, { map: tex.bark });

  // Root flare
  const root = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 0.45, 7), trunkMat);
  root.position.y = 0.22;
  root.castShadow = true;
  g.add(root);

  if (kind === 'pine') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const greens = ['#14532d', '#166534', '#15803d', '#22c55e'];
    for (let i = 0; i < 4; i++) {
      const mat = mkStd(greens[(i + hueShift) % greens.length], 0.85, 0);
      const tier = new THREE.Mesh(
        new THREE.ConeGeometry(1.75 - i * 0.34, 1.85 - i * 0.22, 9),
        mat
      );
      tier.position.y = 2.0 + i * 1.02;
      tier.rotation.y = i * 0.4;
      tier.castShadow = true;
      tier.receiveShadow = true;
      g.add(tier);
    }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.5, 8), trunkMat);
    trunk.position.y = 1.25;
    trunk.castShadow = true;
    g.add(trunk);

    const shades = ['#15803d', '#16a34a', '#22c55e', '#4ade80'];
    const blobs: [number, number, number, number][] = [
      [0, 3.2, 0, 1.38],
      [-0.88, 2.8, 0.35, 0.98],
      [0.86, 2.85, -0.32, 1.02],
      [0.2, 3.95, 0.25, 0.95],
      [-0.35, 2.75, -0.78, 0.9],
      [0.45, 2.7, 0.78, 0.88],
    ];
    blobs.forEach(([bx, by, bz, br], idx) => {
      const m = mkStd(shades[(idx + hueShift) % shades.length], 0.84, 0);
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), m);
      puff.position.set(bx, by, bz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    });
  }
  return g;
}

/**
 * Ornate central marble plaza fountain with shimmering water basin & animated jet.
 */
export function buildPlazaFountain3D(tex: WorldPbrTextures): {
  group: THREE.Group;
  waterJet: THREE.Mesh;
} {
  const g = new THREE.Group();
  const stoneMat = mkStd('#e2e8f0', 0.45, 0.08, { map: tex.cobblestone });
  const rimMat = mkStd('#f8fafc', 0.38, 0.12);
  const waterMat = mkGloss('#38bdf8', 0.08, 0.15, 1.0);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.72, 24), stoneMat);
  basin.position.y = 0.36;
  basin.castShadow = true;
  basin.receiveShadow = true;
  g.add(basin);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.2, 10, 28), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.72;
  g.add(rim);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.38, 24), waterMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.66;
  g.add(pool);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.85, 16), rimMat);
  ped.position.y = 1.2;
  ped.castShadow = true;
  g.add(ped);

  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.42, 0.4, 20), rimMat);
  topBowl.position.y = 2.05;
  topBowl.castShadow = true;
  g.add(topBowl);

  const waterJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.15, 12),
    mkStd('#bae6fd', 0.05, 0, {
      emissive: '#38bdf8',
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.85,
    })
  );
  waterJet.position.y = 2.75;
  g.add(waterJet);

  return { group: g, waterJet };
}

/**
 * Detailed wrought-iron street lamp post with warm glowing glass lantern.
 */
export function buildStreetLamp3D(glowMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const iron = mkStd('#1e293b', 0.42, 0.82);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.55, 10), iron);
  base.position.y = 0.27;
  base.castShadow = true;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 3.6, 10), iron);
  pole.position.y = 2.15;
  pole.castShadow = true;
  g.add(pole);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.16, 10), iron);
  collar.position.y = 3.92;
  g.add(collar);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.48, 6), glowMat);
  glass.position.y = 4.22;
  g.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), iron);
  cap.position.y = 4.56;
  g.add(cap);

  return g;
}

/**
 * Armored elemental district guardian (replaces plain dodecahedron monster).
 */
export function buildGuardianMonster3D(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const armorMat = mkGloss(colorHex, 0.34, 0.45, 0.7);
  const coreMat = mkStd('#ffffff', 0.15, 0.2, {
    emissive: colorHex,
    emissiveIntensity: 1.5,
  });
  const hornMat = mkStd('#1e293b', 0.4, 0.6);

  // Floating torso armor plates
  const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), armorMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  g.add(torso);

  // Glowing chest crystal core
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
  core.position.set(0, 1.45, 0.62);
  g.add(core);

  // Shoulder pauldrons
  for (const sx of [-1.05, 1.05]) {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), armorMat);
    p.position.set(sx, 1.75, 0);
    p.castShadow = true;
    g.add(p);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.55, 6, 8), hornMat);
    arm.position.set(sx * 1.12, 1.12, 0.15);
    arm.rotation.z = sx * -0.18;
    g.add(arm);
  }

  // Crowned horns
  for (const sx of [-0.42, 0.42]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 6), hornMat);
    horn.position.set(sx, 2.38, 0);
    horn.rotation.z = sx * -0.45;
    g.add(horn);
  }

  // Glowing eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  for (const sx of [-0.28, 0.28]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.1), eyeMat);
    eye.position.set(sx, 1.68, 0.88);
    g.add(eye);
  }

  // Hover energy ring underneath
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.08, 8, 20),
    coreMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.28;
  g.add(ring);

  return g;
}
