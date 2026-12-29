import * as THREE from 'three';
import {
  applyBoxWorldUVs,
  applyCylWorldUVs,
  type WorldPbrTextures,
} from '../rpg/world3d/pbrTextures';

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
 * Procedural gradient sky dome so the horizon never looks like a flat pale sheet.
 */
export function buildSkyDome3D(): {
  mesh: THREE.Mesh;
  updatePalette: (topHex: string, midHex: string, horizonHex: string) => void;
} {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#1d6fd6') },
      midColor: { value: new THREE.Color('#5ca8f0') },
      horizonColor: { value: new THREE.Color('#cbe7ff') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t1 = smoothstep(-0.08, 0.24, h);
        float t2 = smoothstep(0.24, 0.85, h);
        vec3 col = mix(horizonColor, midColor, t1);
        col = mix(col, topColor, t2);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), mat);
  return {
    mesh,
    updatePalette: (topHex, midHex, horizonHex) => {
      mat.uniforms.topColor.value.set(topHex);
      mat.uniforms.midColor.value.set(midHex);
      mat.uniforms.horizonColor.value.set(horizonHex);
    },
  };
}

/**
 * Brand-new richly grounded PBR architectural villa/cottage/shop with recessed
 * daylight windows (warm glow activates smoothly at sunset/night).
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

  const plinthMat = mkStd('#78726a', 0.88, 0.04, {
    map: tex.cobblestone,
    normalMap: tex.cobblestoneNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const wallMat = mkStd(wallHex, 0.86, 0.02, {
    map: tex.stuccoWall,
    normalMap: tex.stuccoNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const trimMat = mkStd('#e7e2d7', 0.62, 0.03);
  const timberMat = mkStd('#633f26', 0.86, 0.03, {
    map: tex.bark,
    normalMap: tex.barkNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const roofMat = mkStd(roofHex, 0.68, 0.05, {
    map: tex.roofTile,
    normalMap: tex.roofNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
  });
  const doorMat = mkStd('#9c6b43', 0.68, 0.04, {
    map: tex.woodDeck,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
  });
  const brassMat = mkGloss('#d4a017', 0.24, 0.88, 0.4);
  const glassMat = mkStd('#254b6e', 0.14, 0.35, {
    emissive: '#fbbf24',
    emissiveIntensity: 0.08,
  });
  windowMats.push(glassMat);

  // Heavy stone foundation plinth (world-scaled UVs)
  const plinth = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(w + 0.46, 0.54, d + 0.46), 1.8),
    plinthMat
  );
  plinth.position.y = 0.27;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Main stucco facade (world-scaled UVs)
  const body = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(w, h, d), 2.8),
    wallMat
  );
  body.position.y = 0.54 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Horizontal wainscoting belt molding
  const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, d + 0.18), trimMat);
  belt.position.y = 0.54 + h * 0.34;
  g.add(belt);

  // Timber corner pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(0.28, h + 0.08, 0.28), 1.4),
        timberMat
      );
      col.position.set(sx * (w / 2 + 0.02), 0.54 + h / 2, sz * (d / 2 + 0.02));
      col.castShadow = true;
      g.add(col);
    }
  }

  // Upper cornice trim molding
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.22, d + 0.38), trimMat);
  cornice.position.y = 0.54 + h + 0.04;
  g.add(cornice);

  // Pitched gabled roof with deep shadow overhangs & world-scaled shingles
  const roofH = Math.max(1.85, h * 0.54);
  const over = 0.68;
  const halfSpan = d / 2 + over;
  const slopeLen = Math.hypot(halfSpan, roofH);
  const slopeAng = Math.atan2(roofH, halfSpan);
  const ridgeY = 0.54 + h + roofH;

  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(w + over * 2, 0.24, slopeLen), 1.8),
      roofMat
    );
    slab.position.set(0, 0.54 + h + roofH / 2, side * (halfSpan / 2));
    slab.rotation.x = side * slopeAng;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
  }
  const ridge = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(w + over * 2 + 0.14, 0.26, 0.3), 1.6),
    timberMat
  );
  ridge.position.y = ridgeY + 0.04;
  g.add(ridge);

  // Gable triangular fills
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-d / 2, 0);
  gableShape.lineTo(d / 2, 0);
  gableShape.lineTo(0, roofH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.2, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, wallMat);
    gable.position.set(sx * (w / 2 - 0.1), 0.54 + h, 0);
    g.add(gable);
  }

  // Stone chimney (world-scaled stone courses)
  if (opts?.hasChimney !== false) {
    const chim = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(0.76, roofH + 1.1, 0.76), 1.4),
      plinthMat
    );
    chim.position.set(w * 0.28, 0.54 + h + roofH * 0.45, -d * 0.22);
    chim.castShadow = true;
    g.add(chim);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.96), timberMat);
    cap.position.set(w * 0.28, 0.54 + h + roofH + 0.08, -d * 0.22);
    g.add(cap);
  }

  // Grounded stone front porch + dark timber columns + tiled porch overhang
  const step1 = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(2.8, 0.26, 1.55), 1.8),
    plinthMat
  );
  step1.position.set(0, 0.13, d / 2 + 0.78);
  step1.receiveShadow = true;
  g.add(step1);
  const step2 = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(2.2, 0.26, 0.95), 1.8),
    plinthMat
  );
  step2.position.set(0, 0.39, d / 2 + 0.48);
  step2.receiveShadow = true;
  g.add(step2);

  for (const sx of [-1.08, 1.08]) {
    const pCol = new THREE.Mesh(
      applyBoxWorldUVs(new THREE.BoxGeometry(0.2, 2.55, 0.2), 1.2),
      timberMat
    );
    pCol.position.set(sx, 1.62, d / 2 + 1.1);
    pCol.castShadow = true;
    g.add(pCol);
  }
  const awningColor = opts?.awningColor ?? roofHex;
  const porchRoof = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(2.96, 0.2, 1.5), 1.6),
    opts?.hasAwning
      ? mkStd(awningColor, 0.68, 0.05, {
          map: tex.roofTile,
          normalMap: tex.roofNormal,
          normalScale: new THREE.Vector2(0.85, 0.85),
        })
      : roofMat
  );
  porchRoof.position.set(0, 2.88, d / 2 + 0.74);
  porchRoof.rotation.x = 0.22;
  porchRoof.castShadow = true;
  g.add(porchRoof);

  // Recessed timber door + brass handle + warm subtle welcome mat
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.32, 0.2), trimMat);
  doorFrame.position.set(0, 1.64, d / 2 + 0.04);
  g.add(doorFrame);
  const door = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(1.2, 2.12, 0.14), 1.4),
    doorMat
  );
  door.position.set(0, 1.58, d / 2 + 0.09);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), brassMat);
  knob.position.set(0.4, 1.52, d / 2 + 0.19);
  g.add(knob);

  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.04, 0.68),
    mkStd('#9a3412', 0.94, 0)
  );
  welcomeMat.position.set(0, 0.28, d / 2 + 1.24);
  welcomeMat.receiveShadow = true;
  g.add(welcomeMat);

  // Warm iron porch lantern
  const lHolder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.28), timberMat);
  lHolder.position.set(0.95, 2.34, d / 2 + 0.14);
  g.add(lHolder);
  const lBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.26, 0.18),
    mkStd('#fef3c4', 0.2, 0, { emissive: '#f59e0b', emissiveIntensity: 0.95 })
  );
  lBulb.position.set(0.95, 2.16, d / 2 + 0.22);
  g.add(lBulb);

  // Multi-pane framed windows with shutters & lush flower boxes
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.26, 0.16), timberMat);
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.02, 0.18), glassMat);
    wg.add(glass);
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.04, 0.2), trimMat);
    const mH = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.2), trimMat);
    wg.add(mV, mH);
    for (const sx of [-0.74, 0.74]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.22, 0.08), roofMat);
      sh.position.set(sx, 0, 0.04);
      wg.add(sh);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.28), trimMat);
    sill.position.set(0, -0.66, 0.09);
    wg.add(sill);
    const fBox = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.22, 0.28), timberMat);
    fBox.position.set(0, -0.52, 0.15);
    wg.add(fBox);
    const bush = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.18, 0.22),
      mkStd('#166534', 0.88, 0)
    );
    bush.position.set(0, -0.36, 0.15);
    wg.add(bush);
    for (let f = -1; f <= 1; f++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        mkStd(f === 0 ? '#eab308' : f < 0 ? '#dc2626' : '#f472b6', 0.75)
      );
      fl.position.set(f * 0.28, -0.26, 0.16);
      wg.add(fl);
    }
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    g.add(wg);
  };

  if (w >= 5.2) {
    addWindow(-w * 0.32, 0.54 + h * 0.58, d / 2 + 0.04, 0);
    addWindow(w * 0.32, 0.54 + h * 0.58, d / 2 + 0.04, 0);
  } else {
    addWindow(-w * 0.34, 0.54 + h * 0.58, d / 2 + 0.04, 0);
  }
  addWindow(-w / 2 - 0.04, 0.54 + h * 0.56, 0, -Math.PI / 2);
  addWindow(w / 2 + 0.04, 0.54 + h * 0.56, 0, Math.PI / 2);

  return g;
}

/**
 * Brand-new sculpted PBR sports/hover/police car.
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
    emissiveIntensity: 1.2,
  });
  const tailMat = mkStd('#ef4444', 0.2, 0, { emissive: '#dc2626', emissiveIntensity: 1.2 });

  const baseY = isHover ? 0.92 : 0.62;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.46, 4.16), paintMat);
  lower.position.y = baseY - 0.06;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 3.88), paintMat);
  upper.position.set(0, baseY + 0.28, -0.02);
  upper.castShadow = true;
  g.add(upper);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.35), accentMat);
  hood.position.set(0, baseY + 0.4, 1.24);
  hood.rotation.x = 0.12;
  g.add(hood);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 1.98), accentMat);
  cabin.position.set(0, baseY + 0.66, -0.26);
  cabin.castShadow = true;
  g.add(cabin);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 1.72), paintMat);
  roofCap.position.set(0, baseY + 0.98, -0.28);
  g.add(roofCap);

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

  for (const sx of [-1.02, 1.02]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), paintMat);
    mir.position.set(sx, baseY + 0.56, 0.54);
    g.add(mir);
  }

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
      emissiveIntensity: 1.8,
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
 * Rich, natural, multi-tone oak & pine trees (deep forest greens, zero mint balloons!).
 */
export function buildDetailedTree3D(
  kind: 'oak' | 'pine',
  tex: WorldPbrTextures,
  hueShift = 0
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = mkStd('#785236', 0.94, 0, {
    map: tex.bark,
    normalMap: tex.barkNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
  });

  const root = new THREE.Mesh(
    applyCylWorldUVs(new THREE.CylinderGeometry(0.3, 0.54, 0.45, 7), 1.4),
    trunkMat
  );
  root.position.y = 0.22;
  root.castShadow = true;
  g.add(root);

  if (kind === 'pine') {
    const trunk = new THREE.Mesh(
      applyCylWorldUVs(new THREE.CylinderGeometry(0.22, 0.34, 2.3, 8), 1.4),
      trunkMat
    );
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    g.add(trunk);

    const greens = ['#0f3d21', '#14532d', '#166534', '#1b5e36'];
    for (let i = 0; i < 4; i++) {
      const mat = mkStd(greens[(i + hueShift) % greens.length], 0.88, 0);
      const tier = new THREE.Mesh(
        new THREE.ConeGeometry(1.85 - i * 0.36, 1.9 - i * 0.22, 8),
        mat
      );
      tier.position.y = 2.0 + i * 1.04;
      tier.rotation.y = i * 0.42;
      tier.castShadow = true;
      tier.receiveShadow = true;
      g.add(tier);
    }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.6, 8), trunkMat);
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    g.add(trunk);

    const shades = ['#14532d', '#166534', '#1e733c', '#287d3f'];
    const blobs: [number, number, number, number][] = [
      [0, 3.35, 0, 1.48],
      [-0.95, 2.9, 0.35, 1.04],
      [0.92, 2.95, -0.32, 1.08],
      [0.2, 4.1, 0.2, 0.98],
      [-0.4, 2.85, -0.82, 0.95],
      [0.48, 2.78, 0.82, 0.92],
    ];
    blobs.forEach(([bx, by, bz, br], idx) => {
      const m = mkStd(shades[(idx + hueShift) % shades.length], 0.88, 0);
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), m);
      puff.position.set(bx, by, bz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    });
  }
  return g;
}

/**
 * Ornate warm limestone & sapphire-water tiered plaza fountain (no blown-out white glare!).
 */
export function buildPlazaFountain3D(tex: WorldPbrTextures): {
  group: THREE.Group;
  waterJet: THREE.Mesh;
} {
  const g = new THREE.Group();
  const stoneMat = mkStd('#a69f93', 0.76, 0.04, {
    map: tex.cobblestone,
    normalMap: tex.cobblestoneNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
  });
  const trimStone = mkStd('#c4bdb0', 0.68, 0.04, {
    map: tex.stuccoWall,
    normalMap: tex.stuccoNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
  const waterMat = mkGloss('#0284c7', 0.08, 0.22, 1.0);
  const foamMat = mkStd('#bae6fd', 0.22, 0, {
    emissive: '#38bdf8',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.8,
  });

  const baseStep = new THREE.Mesh(
    applyCylWorldUVs(new THREE.CylinderGeometry(3.1, 3.35, 0.24, 28), 2.0),
    stoneMat
  );
  baseStep.position.y = 0.12;
  baseStep.receiveShadow = true;
  baseStep.castShadow = true;
  g.add(baseStep);

  const basin = new THREE.Mesh(
    applyCylWorldUVs(new THREE.CylinderGeometry(2.55, 2.75, 0.68, 28), 2.2),
    trimStone
  );
  basin.position.y = 0.56;
  basin.castShadow = true;
  basin.receiveShadow = true;
  g.add(basin);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.22, 10, 28), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.9;
  rim.castShadow = true;
  g.add(rim);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.34, 24), waterMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.84;
  g.add(pool);

  // Subtle ripple ring inside basin (cleanly separated above pool!)
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 24), foamMat);
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.875;
  g.add(ripple);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 1.85, 16), trimStone);
  ped.position.y = 1.4;
  ped.castShadow = true;
  g.add(ped);

  const midBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.42, 0.36, 20), trimStone);
  midBowl.position.y = 2.02;
  midBowl.castShadow = true;
  g.add(midBowl);
  const midWater = new THREE.Mesh(new THREE.CircleGeometry(1.06, 20), waterMat);
  midWater.rotation.x = -Math.PI / 2;
  midWater.position.y = 2.21;
  g.add(midWater);

  const topSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.68, 12), stoneMat);
  topSpire.position.y = 2.48;
  topSpire.castShadow = true;
  g.add(topSpire);

  const waterJet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.48, 0.95, 10, 1, true),
    foamMat
  );
  waterJet.position.y = 2.95;
  g.add(waterJet);

  return { group: g, waterJet };
}

/**
 * Wooden slatted park bench with wrought-iron legs.
 */
export function buildParkBench3D(): THREE.Group {
  const g = new THREE.Group();
  const wood = mkStd('#6b3f23', 0.82, 0.04);
  const iron = mkStd('#1f2937', 0.45, 0.8);

  for (const sx of [-0.88, 0.88]) {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), iron);
    legF.position.set(sx, 0.23, 0.2);
    legF.castShadow = true;
    g.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.1), iron);
    legB.position.set(sx, 0.46, -0.22);
    legB.castShadow = true;
    g.add(legB);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.56), wood);
  seat.position.set(0, 0.48, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.44, 0.09), wood);
  back.position.set(0, 0.78, -0.22);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);

  return g;
}

/**
 * Stone flower planter box bursting with dark foliage & vibrant blossoms.
 */
export function buildFlowerBed3D(tex: WorldPbrTextures): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    applyBoxWorldUVs(new THREE.BoxGeometry(2.2, 0.42, 0.95), 1.4),
    mkStd('#9a9288', 0.88, 0.04, {
      map: tex.cobblestone,
      normalMap: tex.cobblestoneNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
    })
  );
  box.position.y = 0.21;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.1, 0.72), mkStd('#3b2314', 0.96, 0));
  soil.position.y = 0.4;
  g.add(soil);

  const leafMat = mkStd('#166534', 0.88, 0);
  const cols = ['#dc2626', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444'];
  for (let i = 0; i < 5; i++) {
    const x = -0.72 + i * 0.36;
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), leafMat);
    tuft.position.set(x, 0.52, (i % 2 === 0 ? -0.1 : 0.1));
    tuft.castShadow = true;
    g.add(tuft);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      mkStd(cols[i % cols.length], 0.7)
    );
    bloom.position.set(x, 0.68, (i % 2 === 0 ? -0.08 : 0.12));
    g.add(bloom);
  }
  return g;
}

/**
 * Manicured dark-green garden hedge segment.
 */
export function buildHedgeRow3D(length = 4.2): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.22, 0.76),
    mkStd('#57534e', 0.9, 0.04)
  );
  base.position.y = 0.11;
  base.receiveShadow = true;
  g.add(base);

  const hedge = new THREE.Mesh(
    new THREE.BoxGeometry(length - 0.12, 0.86, 0.66),
    mkStd('#165a31', 0.9, 0)
  );
  hedge.position.y = 0.62;
  hedge.castShadow = true;
  hedge.receiveShadow = true;
  g.add(hedge);
  return g;
}

/**
 * Coastal mossy granite boulder for natural island shoreline framing.
 */
export function buildCoastalRock3D(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.0, 1),
    mkStd('#64748b', 0.92, 0.05)
  );
  rock.scale.set(1.3 * scale, 0.72 * scale, 1.05 * scale);
  rock.position.y = 0.22 * scale;
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);
  return g;
}

/**
 * Detailed wrought-iron street lamp post with warm lantern.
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
 * Armored elemental district guardian.
 */
export function buildGuardianMonster3D(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const armorMat = mkGloss(colorHex, 0.34, 0.45, 0.7);
  const coreMat = mkStd('#ffffff', 0.15, 0.2, {
    emissive: colorHex,
    emissiveIntensity: 1.4,
  });
  const hornMat = mkStd('#1e293b', 0.4, 0.6);

  const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), armorMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  g.add(torso);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.1, 8, 20), coreMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.45;
  g.add(ring);

  for (const sx of [-0.6, 0.6]) {
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 6), hornMat);
    sh.position.set(sx, 2.38, 0);
    sh.rotation.z = sx < 0 ? 0.45 : -0.45;
    sh.castShadow = true;
    g.add(sh);

    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), armorMat);
    fist.position.set(sx * 2.15, 1.35, 0.35);
    fist.castShadow = true;
    g.add(fist);
  }

  for (const sx of [-0.32, 0.32]) {
    const eye = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.12, 0.14),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    eye.position.set(sx, 1.62, 0.85);
    g.add(eye);
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 18),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  return g;
}
