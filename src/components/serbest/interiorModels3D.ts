import * as THREE from 'three';
import type { FloorStyle } from '../../hooks/useSerbestState';
import { applyBoxWorldUVs, applyCylWorldUVs } from '../rpg/world3d/pbrTextures';

function mkStd(
  color: string | number,
  roughness: number,
  metalness = 0,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

/**
 * Generates a crisp, seamless PBR floor albedo + subtle normal map for each interior style.
 */
export function makeInteriorFloorTextures(
  style: FloorStyle,
  anisotropy = 4
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; dispose: () => void } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#d0d0d0';
  hctx.fillRect(0, 0, size, size);

  if (style === 'wood') {
    const planks = 8;
    const ph = size / planks;
    ctx.fillStyle = '#6e4524';
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < planks; r += 1) {
      const y = r * ph;
      const tone = 148 + ((r * 23) % 34) - 14;
      ctx.fillStyle = `rgb(${clampByte(tone + 26)},${clampByte(tone - 14)},${clampByte(tone - 56)})`;
      ctx.fillRect(0, y + 2, size, ph - 4);
      // Wood grain streaks (seamless x=0..size)
      for (let g = 0; g < 14; g += 1) {
        const gy = y + 6 + (g / 14) * (ph - 12);
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(65,36,14,0.16)' : 'rgba(255,220,175,0.12)';
        ctx.lineWidth = 1.4;
        const amp = ((g % 3) - 1) * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + amp, size * 0.66, gy - amp, size, gy);
        ctx.stroke();
      }
      // Cross plank joint
      const jx = ((r * 179 + 80) % (size - 80)) + 40;
      ctx.fillStyle = 'rgba(42,22,8,0.65)';
      ctx.fillRect(jx, y, 2.5, ph);
      hctx.fillStyle = '#282828';
      hctx.fillRect(0, y, size, 3);
      hctx.fillRect(jx, y, 3, ph);
    }
  } else if (style === 'marble') {
    const tiles = 4;
    const tw = size / tiles;
    ctx.fillStyle = '#e8e5de';
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < tiles; r += 1) {
      for (let col = 0; col < tiles; col += 1) {
        const x = col * tw;
        const y = r * tw;
        const lum = 228 + (((r * 7 + col * 13) % 14) - 6);
        ctx.fillStyle = `rgb(${lum},${lum - 2},${lum - 5})`;
        ctx.fillRect(x + 2, y + 2, tw - 4, tw - 4);
        // Subtle diagonal veins
        ctx.strokeStyle = 'rgba(130,142,158,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + ((r * 37 + col * 29) % (tw - 20)));
        ctx.bezierCurveTo(x + tw * 0.4, y + tw * 0.35, x + tw * 0.7, y + tw * 0.7, x + tw - 8, y + tw - 16);
        ctx.stroke();
      }
      hctx.fillStyle = '#383838';
      hctx.fillRect(0, r * tw, size, 3);
      hctx.fillRect(r * tw, 0, 3, size);
    }
  } else if (style === 'carpet') {
    ctx.fillStyle = '#7e3344';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 16) {
        const alt = ((x / 16 + y / 16) & 1) === 0;
        ctx.fillStyle = alt ? '#8e3d4f' : '#732c3d';
        ctx.fillRect(x, y, 16, 16);
        hctx.fillStyle = alt ? '#d8d8d8' : '#b8b8b8';
        hctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
  } else {
    const tiles = 8;
    const tw = size / tiles;
    for (let r = 0; r < tiles; r += 1) {
      for (let col = 0; col < tiles; col += 1) {
        const isLight = (r + col) % 2 === 0;
        ctx.fillStyle = isLight ? '#e5e7eb' : '#1e293b';
        ctx.fillRect(col * tw, r * tw, tw, tw);
        ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 2;
        ctx.strokeRect(col * tw + 2, r * tw + 2, tw - 4, tw - 4);
      }
      hctx.fillStyle = '#404040';
      hctx.fillRect(0, r * tw, size, 2.5);
      hctx.fillRect(r * tw, 0, 2.5, size);
    }
  }

  // Sobel normal map from height canvas
  const hData = hctx.getImageData(0, 0, size, size).data;
  const nCan = document.createElement('canvas');
  nCan.width = size;
  nCan.height = size;
  const nCtx = nCan.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const at = (x: number, y: number) => hData[((((y % size) + size) % size) * size + (((x % size) + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      nImg.data[i] = clampByte((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 1] = clampByte((dy * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 2] = clampByte((inv * 0.5 + 0.5) * 255);
      nImg.data[i + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = Math.min(8, anisotropy);

  const normalMap = new THREE.CanvasTexture(nCan);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 2.5);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.anisotropy = Math.min(8, anisotropy);

  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
    },
  };
}

/** Framed cozy landscape canvas painting for walls. */
export function buildFramedPainting3D(theme: 'coast' | 'sunset' | 'forest' = 'coast'): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 176);
  if (theme === 'sunset') {
    grad.addColorStop(0, '#4c1d95');
    grad.addColorStop(0.55, '#ea580c');
    grad.addColorStop(1, '#fbbf24');
  } else if (theme === 'forest') {
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.6, '#bae6fd');
    grad.addColorStop(1, '#15803d');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.52, '#bae6fd');
    grad.addColorStop(0.53, '#0284c7');
    grad.addColorStop(1, '#0c4a6e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 176);
  // Sun / Moon
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(theme === 'sunset' ? 128 : 192, 62, 20, 0, Math.PI * 2);
  ctx.fill();
  // Mountains/hills silhouette
  ctx.fillStyle = theme === 'forest' ? '#14532d' : theme === 'sunset' ? '#451a03' : '#d6b47a';
  ctx.beginPath();
  ctx.moveTo(0, 176);
  ctx.lineTo(0, 128);
  ctx.lineTo(72, 92);
  ctx.lineTo(148, 126);
  ctx.lineTo(212, 98);
  ctx.lineTo(256, 124);
  ctx.lineTo(256, 176);
  ctx.closePath();
  ctx.fill();

  const artTex = new THREE.CanvasTexture(c);
  artTex.colorSpace = THREE.SRGBColorSpace;

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 1.38, 0.12),
    mkStd('#5c3a1f', 0.6, 0.08)
  );
  frame.castShadow = true;
  g.add(frame);

  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(1.68, 1.12),
    mkStd('#ffffff', 0.72, 0, { map: artTex })
  );
  art.position.z = 0.07;
  g.add(art);
  return g;
}

/** Framed green school chalkboard with math formulas! */
export function buildChalkboard3D(): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f4c36';
  ctx.fillRect(0, 0, 512, 224);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 200);
  ctx.fillStyle = 'rgba(248,250,252,0.88)';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('12 × 8 = 96', 44, 72);
  ctx.fillText('a² + b² = c²', 284, 72);
  ctx.fillStyle = 'rgba(254,240,138,0.9)';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('3x + 5 = 20  ⇒  x = 5', 44, 134);
  ctx.fillStyle = 'rgba(186,230,253,0.9)';
  ctx.fillText('π ≈ 3,14', 320, 134);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Bugünkü Ders: Sayı Krallığı Olimpiyatı', 100, 188);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 2.55, 0.2),
    mkStd('#6e401e', 0.68, 0.04)
  );
  frame.castShadow = true;
  g.add(frame);

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(5.45, 2.25),
    mkStd('#ffffff', 0.9, 0, { map: tex })
  );
  board.position.z = 0.11;
  g.add(board);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.1, 0.26), mkStd('#5c3317', 0.65));
  tray.position.set(0, -1.24, 0.18);
  g.add(tray);

  return g;
}

/** Cozy woven patterned living room rug. */
export function buildPatternedRug3D(primary = '#2563eb', accent = '#fde68a', w = 4.6, d = 3.2): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 360);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 472, 320);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 428, 276);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(256, 72);
  ctx.lineTo(356, 180);
  ctx.lineTo(256, 288);
  ctx.lineTo(156, 180);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.045, d),
    mkStd('#ffffff', 0.96, 0, { map: tex })
  );
  rug.position.y = 0.022;
  rug.receiveShadow = true;
  g.add(rug);
  return g;
}

/** Lush indoor ceramic potted plant. */
export function buildPottedPlant3D(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.52, 14),
    mkStd('#d6cfc4', 0.72, 0.04)
  );
  pot.position.y = 0.26;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.06, 12),
    mkStd('#3b2314', 0.96)
  );
  soil.position.y = 0.5;
  g.add(soil);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.9, 8), mkStd('#4b2e1a', 0.9));
  stem.position.y = 0.9;
  stem.castShadow = true;
  g.add(stem);

  const leafShades = ['#14532d', '#166534', '#15803d', '#22c55e'];
  for (let i = 0; i < 6; i += 1) {
    const ang = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 - (i % 2) * 0.04, 1),
      mkStd(leafShades[i % leafShades.length], 0.8)
    );
    leaf.position.set(Math.cos(ang) * 0.24, 1.18 + (i % 3) * 0.18, Math.sin(ang) * 0.24);
    leaf.scale.set(1.1, 0.65, 1.1);
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Sculpted cozy wooden bed with headboard, duvet, folded blanket & dual fluffy pillows + nightstand lamp! */
export function buildCozyBed3D(bedColor = '#3b82f6'): THREE.Group {
  const g = new THREE.Group();
  const oak = mkStd('#6b3f1e', 0.68, 0.04);
  const darkOak = mkStd('#4a2a12', 0.72, 0.04);
  const duvetMat = mkStd(bedColor, 0.92, 0);
  const sheetMat = mkStd('#f8fafc', 0.9, 0);
  const pillowMat = mkStd('#fffbeb', 0.94, 0);

  // Carved frame + legs
  for (const sx of [-1.15, 1.15]) {
    for (const sz of [-1.45, 1.45]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), darkOak);
      leg.position.set(sx, 0.22, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.3, 3.15), oak);
  base.position.y = 0.42;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Tall paneled headboard
  const hb = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.25, 0.18), darkOak);
  hb.position.set(0, 1.02, -1.52);
  hb.castShadow = true;
  g.add(hb);
  const hbCap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.26), oak);
  hbCap.position.set(0, 1.66, -1.52);
  g.add(hbCap);

  // Footboard
  const fb = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.42, 0.14), darkOak);
  fb.position.set(0, 0.66, 1.54);
  fb.castShadow = true;
  g.add(fb);

  // Crisp sheet + plush duvet + folded throw blanket
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.32, 2.86), sheetMat);
  mattress.position.set(0, 0.72, 0);
  mattress.receiveShadow = true;
  g.add(mattress);

  const duvet = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.22, 2.08), duvetMat);
  duvet.position.set(0, 0.86, 0.42);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  g.add(duvet);

  const fold = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.56), mkStd('#f1f5f9', 0.94));
  fold.position.set(0, 0.96, -0.45);
  g.add(fold);

  // Dual plush pillows
  for (const px of [-0.56, 0.56]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.56), pillowMat);
    pil.position.set(px, 0.99, -1.04);
    pil.rotation.x = 0.22;
    pil.castShadow = true;
    g.add(pil);
  }

  // Nightstand + warm glowing bedside lamp
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.74, 0.72), darkOak);
  stand.position.set(1.85, 0.37, -1.16);
  stand.castShadow = true;
  stand.receiveShadow = true;
  g.add(stand);

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 0.22, 12),
    mkStd('#d4a017', 0.3, 0.8)
  );
  lampBase.position.set(1.85, 0.85, -1.16);
  g.add(lampBase);

  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 0.32, 14),
    mkStd('#fef3c7', 0.6, 0, { emissive: '#fbbf24', emissiveIntensity: 0.9 })
  );
  shade.position.set(1.85, 1.15, -1.16);
  g.add(shade);

  return g;
}

/** Paneled oak double wardrobe with brass handles and inset mirror. */
export function buildWardrobe3D(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = mkStd('#6f4222', 0.68, 0.05);
  const trimMat = mkStd('#472712', 0.72, 0.05);
  const brass = mkStd('#eab308', 0.22, 0.9);
  const mirror = new THREE.MeshPhysicalMaterial({
    color: '#dbeafe',
    roughness: 0.05,
    metalness: 0.85,
    clearcoat: 1.0,
  });

  const body = new THREE.Mesh(applyBoxWorldUVs(new THREE.BoxGeometry(2.35, 3.05, 1.15), 2.0), bodyMat);
  body.position.y = 1.525;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.22, 1.3), trimMat);
  crown.position.y = 3.12;
  crown.castShadow = true;
  g.add(crown);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.2, 1.22), trimMat);
  plinth.position.y = 0.1;
  g.add(plinth);

  // Double doors with mirror panel
  for (const sx of [-0.56, 0.56]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.6, 0.08), mkStd('#85512b', 0.62, 0.04));
    door.position.set(sx, 1.55, 0.59);
    g.add(door);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brass);
    knob.position.set(sx < 0 ? -0.14 : 0.14, 1.48, 0.66);
    g.add(knob);
  }
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.9, 0.04), mirror);
  glass.position.set(-0.56, 1.62, 0.64);
  g.add(glass);

  return g;
}

/** Plush L-style sofa with cushions + oak coffee table + ceramic mug. */
export function buildSofaAndTable3D(): THREE.Group {
  const g = new THREE.Group();
  const fabric = mkStd('#d97706', 0.94, 0);
  const fabricDark = mkStd('#b45309', 0.95, 0);
  const cushion = mkStd('#fef3c7', 0.95, 0);
  const wood = mkStd('#5c3317', 0.68, 0.04);

  // Main sofa seat & backrest
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.34, 1.15), wood);
  base.position.y = 0.17;
  base.castShadow = true;
  g.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.32, 0.98), fabric);
  seat.position.set(0, 0.48, 0.06);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.85, 0.28), fabricDark);
  back.position.set(0, 0.72, -0.46);
  back.castShadow = true;
  g.add(back);

  for (const sx of [-1.34, 1.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 1.16), fabricDark);
    arm.position.set(sx, 0.52, 0);
    arm.castShadow = true;
    g.add(arm);
  }
  for (const px of [-0.92, 0.92]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.18), cushion);
    pil.position.set(px, 0.86, -0.22);
    pil.rotation.z = px < 0 ? 0.18 : -0.18;
    g.add(pil);
  }

  // Oak coffee table in front of sofa
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.92), wood);
  top.position.set(0, 0.48, 1.48);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  for (const lx of [-0.68, 0.68]) {
    for (const lz of [1.14, 1.82]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.46, 8), wood);
      leg.position.set(lx, 0.23, lz);
      g.add(leg);
    }
  }
  // Tiny books & mug on table
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.3), mkStd('#1d4ed8', 0.82));
  book.position.set(-0.34, 0.57, 1.46);
  book.rotation.y = 0.2;
  g.add(book);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 10), mkStd('#f8fafc', 0.28));
  mug.position.set(0.35, 0.59, 1.5);
  g.add(mug);

  return g;
}

/** Wooden bookshelf stocked with colorful book spines. */
export function buildBookshelf3D(): THREE.Group {
  const g = new THREE.Group();
  const wood = mkStd('#5c3317', 0.72, 0.04);
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.7, 0.12), wood);
  frameBack.position.set(0, 1.35, -0.26);
  frameBack.castShadow = true;
  g.add(frameBack);
  for (const sx of [-0.88, 0.88]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.58), wood);
    side.position.set(sx, 1.35, 0);
    side.castShadow = true;
    g.add(side);
  }
  const bookColors = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2'];
  for (let row = 0; row < 4; row += 1) {
    const sy = 0.2 + row * 0.65;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.56), wood);
    shelf.position.set(0, sy, 0);
    g.add(shelf);
    if (row < 3) {
      for (let b = 0; b < 7; b += 1) {
        const bh = 0.36 + ((b * 7 + row * 3) % 5) * 0.035;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.17, bh, 0.34),
          mkStd(bookColors[(b + row * 2) % bookColors.length], 0.82)
        );
        book.position.set(-0.66 + b * 0.21, sy + 0.04 + bh / 2, 0.02);
        g.add(book);
      }
    }
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.64), wood);
  top.position.set(0, 2.72, 0);
  g.add(top);
  return g;
}

/** Sleek wooden study/decor desk with monitor, keyboard & swivel chair. */
export function buildStudyDesk3D(): THREE.Group {
  const g = new THREE.Group();
  const wood = mkStd('#9c6639', 0.62, 0.04);
  const darkMetal = mkStd('#1f2937', 0.4, 0.78);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.15), wood);
  top.position.y = 0.86;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  for (const sx of [-1.06, 1.06]) {
    for (const sz of [-0.46, 0.46]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.1), darkMetal);
      leg.position.set(sx, 0.42, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  // Monitor & keyboard
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.14), darkMetal);
  stand.position.set(0, 1.06, -0.28);
  g.add(stand);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.8, 0.09), darkMetal);
  bezel.position.set(0, 1.5, -0.26);
  bezel.castShadow = true;
  g.add(bezel);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.68),
    mkStd('#38bdf8', 0.2, 0, { emissive: '#0ea5e9', emissiveIntensity: 0.75 })
  );
  screen.position.set(0, 1.5, -0.21);
  g.add(screen);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.28), darkMetal);
  kb.position.set(0, 0.94, 0.18);
  g.add(kb);

  // Desk chair
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.62), mkStd('#334155', 0.8));
  cSeat.position.set(0, 0.52, 0.88);
  cSeat.castShadow = true;
  g.add(cSeat);
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.64, 0.1), mkStd('#1e293b', 0.78));
  cBack.position.set(0, 0.88, 1.16);
  cBack.castShadow = true;
  g.add(cBack);
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.48, 8), darkMetal);
  cStem.position.set(0, 0.26, 0.88);
  g.add(cStem);

  return g;
}

/** Framed interior room window with deep mullions, sill & draped side curtains! */
export function buildInteriorWindow3D(isNight: boolean): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  if (isNight) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e3a8a');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.7, '#bae6fd');
    grad.addColorStop(1, '#fef9c3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);
  if (isNight) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(190, 52, 20, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(72, 64, 22, 0, Math.PI * 2);
    ctx.arc(96, 58, 26, 0, Math.PI * 2);
    ctx.arc(124, 66, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  const skyTex = new THREE.CanvasTexture(c);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const frameMat = mkStd('#f1ece2', 0.56, 0.04);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.0, 0.18), frameMat);
  g.add(frame);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 1.66),
    new THREE.MeshBasicMaterial({ map: skyTex })
  );
  glass.position.z = 0.1;
  g.add(glass);

  const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.72, 0.22), frameMat);
  const mH = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.22), frameMat);
  mV.position.z = 0.03;
  mH.position.z = 0.03;
  g.add(mV, mH);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 0.36), frameMat);
  sill.position.set(0, -1.02, 0.12);
  g.add(sill);

  // Draped linen side curtains
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 8), mkStd('#374151', 0.35, 0.8));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 1.18, 0.18);
  g.add(rod);
  const curtainMat = mkStd(isNight ? '#334155' : '#e2e8f0', 0.96, 0);
  for (const sx of [-1.26, 1.26]) {
    const drape = new THREE.Mesh(
      applyCylWorldUVs(new THREE.CylinderGeometry(0.22, 0.28, 2.38, 10), 1.2),
      curtainMat
    );
    drape.scale.set(1.0, 1, 0.45);
    drape.position.set(sx, 0, 0.2);
    drape.castShadow = true;
    g.add(drape);
  }

  return g;
}

/** Ringed spring trampoline with safety foam pad. */
export function buildTrampoline3D(): THREE.Group {
  const g = new THREE.Group();
  const metal = mkStd('#334155', 0.38, 0.82);
  const pad = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.16, 10, 28),
    mkStd('#059669', 0.72, 0.05)
  );
  pad.rotation.x = Math.PI / 2;
  pad.position.y = 0.38;
  pad.castShadow = true;
  g.add(pad);

  const mat = new THREE.Mesh(
    new THREE.CylinderGeometry(1.14, 1.14, 0.08, 24),
    mkStd('#111827', 0.92)
  );
  mat.position.y = 0.38;
  mat.receiveShadow = true;
  g.add(mat);

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), metal);
    leg.position.set(Math.cos(a) * 1.16, 0.18, Math.sin(a) * 1.16);
    g.add(leg);
  }
  return g;
}

/** Cozy oak dining table with two chairs, plates, and warm fruit bowl. */
export function buildDiningSet3D(): THREE.Group {
  const g = new THREE.Group();
  const oak = mkStd('#8a5a32', 0.62, 0.04);
  const darkOak = mkStd('#5a391e', 0.68, 0.04);
  const plateMat = mkStd('#f8fafc', 0.25, 0.06);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 1.25), oak);
  top.position.y = 0.82;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const lx of [-0.88, 0.88]) {
    for (const lz of [-0.48, 0.48]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), darkOak);
      leg.position.set(lx, 0.4, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  for (const px of [-0.52, 0.52]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.04, 16), plateMat);
    plate.position.set(px, 0.9, 0);
    g.add(plate);
    const food = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      mkStd(px < 0 ? '#ef4444' : '#f59e0b', 0.5)
    );
    food.scale.y = 0.65;
    food.position.set(px, 0.95, 0);
    g.add(food);
  }

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.11, 14), mkStd('#38bdf8', 0.3));
  bowl.position.set(0, 0.93, 0);
  g.add(bowl);

  for (const sx of [-1.25, 1.25]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), oak);
    seat.position.set(sx, 0.48, 0);
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.46), darkOak);
    back.position.set(sx + (sx < 0 ? -0.2 : 0.2), 0.76, 0);
    back.castShadow = true;
    g.add(back);
    for (const cx of [-0.18, 0.18]) {
      for (const cz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), darkOak);
        leg.position.set(sx + cx, 0.23, cz);
        g.add(leg);
      }
    }
  }
  return g;
}

/** Modern lowboard TV console with widescreen gaming display & console box. */
export function buildTvUnit3D(): THREE.Group {
  const g = new THREE.Group();
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.56, 0.54), mkStd('#334155', 0.52, 0.12));
  cabinet.position.y = 0.28;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  g.add(cabinet);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.06, 0.08), mkStd('#0f172a', 0.35, 0.4));
  bezel.position.set(0, 1.24, -0.05);
  bezel.castShadow = true;
  g.add(bezel);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 0.92),
    new THREE.MeshStandardMaterial({
      color: '#1e3a8a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.72,
      roughness: 0.2,
    })
  );
  screen.position.set(0, 1.24, -0.004);
  g.add(screen);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.22), mkStd('#1e293b', 0.4, 0.6));
  stand.position.set(0, 0.64, -0.05);
  g.add(stand);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.3), mkStd('#e2e8f0', 0.32, 0.25));
  consoleBox.position.set(-0.68, 0.61, 0.08);
  g.add(consoleBox);

  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.03, 0.04),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  led.position.set(-0.68, 0.62, 0.23);
  g.add(led);

  return g;
}

