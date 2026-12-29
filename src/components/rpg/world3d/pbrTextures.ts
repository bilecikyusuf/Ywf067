import * as THREE from 'three';

function mkCanvas(size = 512): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic integer lattice hash in [0, 1]. */
function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Seamless tileable 2D value noise over [0, 1) x [0, 1) with integer period. */
function periodicNoise(u: number, v: number, periodX: number, periodY: number, seed: number): number {
  const x = u * periodX;
  const y = v * periodY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const x0 = ((ix % periodX) + periodX) % periodX;
  const y0 = ((iy % periodY) + periodY) % periodY;
  const x1 = (x0 + 1) % periodX;
  const y1 = (y0 + 1) % periodY;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

/** Multi-octave seamless periodic FBM in [0, 1]. */
function periodicFbm(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
  periodYScale = 1
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = basePeriod;
  let py = Math.max(1, Math.round(basePeriod * periodYScale));
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * periodicNoise(u, v, px, py, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return sum / norm;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

/**
 * Generates a tileable tangent-space Normal Map canvas from a seamless Float32Array heightfield.
 */
function heightFieldToNormalCanvas(
  height: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const at = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // Seamless Sobel filter
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const i = (y * size + x) * 4;
      data[i] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      data[i + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      data[i + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Draws an operation wrapped around canvas edges so strokes/shapes never clip at borders.
 */
function drawWrapped(
  size: number,
  x: number,
  y: number,
  fn: (wx: number, wy: number) => void
): void {
  for (let ox = -1; ox <= 1; ox += 1) {
    for (let oy = -1; oy <= 1; oy += 1) {
      fn(x + ox * size, y + oy * size);
    }
  }
}

/**
 * Rewrites BoxGeometry UVs so texel density matches physical world meters on ALL 6 faces.
 * Eliminates stretched sidewalks, squished bricks, and smeared plinths forever!
 */
export function applyBoxWorldUVs(
  geo: THREE.BoxGeometry,
  tileMetersU: number,
  tileMetersV = tileMetersU
): THREE.BoxGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const p = geo.parameters;
  const hx = p.width * 0.5;
  const hy = p.height * 0.5;
  const hz = p.depth * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));

    let u = 0;
    let v = 0;
    if (ny > 0.5) {
      u = (x + hx) / tileMetersU;
      v = (z + hz) / tileMetersV;
    } else if (nx > 0.5) {
      u = (z + hz) / tileMetersU;
      v = (y + hy) / tileMetersV;
    } else {
      u = (x + hx) / tileMetersU;
      v = (y + hy) / tileMetersV;
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Rewrites CylinderGeometry cap & side UVs to physical world meters (no polar pinching!).
 */
export function applyCylWorldUVs(
  geo: THREE.CylinderGeometry,
  tileMeters: number
): THREE.CylinderGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const p = geo.parameters;
  const rTop = Math.max(p.radiusTop, p.radiusBottom, 0.5);
  const circum = 2 * Math.PI * rTop;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, x / tileMeters, z / tileMeters);
    } else {
      const ang = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2);
      uv.setXY(i, (ang * circum) / tileMeters, (y + p.height * 0.5) / tileMeters);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export interface WorldPbrTextures {
  grassAlbedo: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  sandAlbedo: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  cobblestoneNormal: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  stuccoNormal: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  roofNormal: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  woodDeck: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  waterCaustics: THREE.CanvasTexture;
  voxelBlock: THREE.CanvasTexture;
  voxelNormal: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Mathematically seamless, tileable, normal-mapped procedural PBR texture pack.
 * All textures default to repeat (1, 1) and pair with applyBoxWorldUVs / applyCylWorldUVs
 * so every surface keeps crisp 1:1 physical-meter density with zero seams or stretching.
 */
export function createWorldPbrTextures(anisotropy = 4): WorldPbrTextures {
  // 1. Lush Seamless Meadow Grass (Albedo + Sobel Normal Map — zero moiré noise!)
  const gSize = 512;
  const gCan = mkCanvas(gSize);
  const gImg = gCan.ctx.createImageData(gSize, gSize);
  const gHeight = new Float32Array(gSize * gSize);
  for (let y = 0; y < gSize; y += 1) {
    const v = y / gSize;
    for (let x = 0; x < gSize; x += 1) {
      const u = x / gSize;
      const macro = periodicFbm(u, v, 4, 3, 11);
      const mid = periodicFbm(u, v, 10, 3, 29);
      const fine = periodicNoise(u, v, 32, 32, 47);
      const h = macro * 0.4 + mid * 0.35 + fine * 0.25;
      const idx = y * gSize + x;
      gHeight[idx] = h;

      // Rich natural emerald turf tones (balanced for ACES Filmic, no chalky glare)
      const r = 42 + macro * 28 + mid * 18 + (fine - 0.5) * 14;
      const g = 98 + macro * 38 + mid * 24 + (fine - 0.5) * 16;
      const b = 38 + macro * 14 + mid * 10 + (fine - 0.5) * 10;

      const p = idx * 4;
      gImg.data[p] = clampByte(r);
      gImg.data[p + 1] = clampByte(g);
      gImg.data[p + 2] = clampByte(b);
      gImg.data[p + 3] = 255;
    }
  }
  gCan.ctx.putImageData(gImg, 0, 0);
  // Subtle seamlessly-wrapped grass blade strokes
  gCan.ctx.lineCap = 'round';
  for (let i = 0; i < 1600; i += 1) {
    const bx = hash2(i, 1, 101) * gSize;
    const by = hash2(i, 2, 103) * gSize;
    const len = 4 + hash2(i, 3, 107) * 8;
    const lean = (hash2(i, 4, 109) - 0.5) * 4;
    gCan.ctx.strokeStyle = i % 3 === 0 ? 'rgba(98,170,74,0.34)' : i % 3 === 1 ? 'rgba(30,74,32,0.30)' : 'rgba(132,196,86,0.22)';
    gCan.ctx.lineWidth = 1.15;
    drawWrapped(gSize, bx, by, (wx, wy) => {
      gCan.ctx.beginPath();
      gCan.ctx.moveTo(wx, wy);
      gCan.ctx.lineTo(wx + lean, wy - len);
      gCan.ctx.stroke();
    });
  }
  const grassAlbedo = finalizeTex(gCan.canvas, 1, 1, true, anisotropy);
  const grassNormal = finalizeTex(heightFieldToNormalCanvas(gHeight, gSize, 1.35), 1, 1, false, anisotropy);

  // 2. Warm Seamless Golden Coastal Sand with gentle wind ripples
  const sSize = 256;
  const sCan = mkCanvas(sSize);
  const sImg = sCan.ctx.createImageData(sSize, sSize);
  const sHeight = new Float32Array(sSize * sSize);
  for (let y = 0; y < sSize; y += 1) {
    const v = y / sSize;
    for (let x = 0; x < sSize; x += 1) {
      const u = x / sSize;
      const macro = periodicFbm(u, v, 4, 3, 211);
      const ripple = 0.5 + 0.5 * Math.sin((v * 8 + macro * 1.4) * Math.PI * 2);
      const grit = periodicNoise(u, v, 48, 48, 223);
      const h = ripple * 0.55 + macro * 0.25 + grit * 0.2;
      const idx = y * sSize + x;
      sHeight[idx] = h;
      const p = idx * 4;
      sImg.data[p] = clampByte(192 + ripple * 22 + (grit - 0.5) * 18);
      sImg.data[p + 1] = clampByte(160 + ripple * 20 + (grit - 0.5) * 15);
      sImg.data[p + 2] = clampByte(106 + ripple * 16 + (grit - 0.5) * 12);
      sImg.data[p + 3] = 255;
    }
  }
  sCan.ctx.putImageData(sImg, 0, 0);
  const sandAlbedo = finalizeTex(sCan.canvas, 1, 1, true, anisotropy);
  const sandNormal = finalizeTex(heightFieldToNormalCanvas(sHeight, sSize, 1.15), 1, 1, false, anisotropy);

  // 3. Clean Seamless Mineral Asphalt (NO baked dashes or polka dots — stripes are 3D geometry!)
  const aSize = 512;
  const aCan = mkCanvas(aSize);
  const aImg = aCan.ctx.createImageData(aSize, aSize);
  const aHeight = new Float32Array(aSize * aSize);
  for (let y = 0; y < aSize; y += 1) {
    const v = y / aSize;
    for (let x = 0; x < aSize; x += 1) {
      const u = x / aSize;
      const patch = periodicFbm(u, v, 6, 3, 307);
      const grain = periodicNoise(u, v, 96, 96, 311);
      const sparkle = periodicNoise(u, v, 192, 192, 313);
      const h = patch * 0.35 + grain * 0.45 + sparkle * 0.2;
      const idx = y * aSize + x;
      aHeight[idx] = h;
      const base = 46 + (patch - 0.5) * 14 + (grain - 0.5) * 18 + (sparkle > 0.88 ? 14 : 0);
      const p = idx * 4;
      aImg.data[p] = clampByte(base);
      aImg.data[p + 1] = clampByte(base + 3);
      aImg.data[p + 2] = clampByte(base + 8);
      aImg.data[p + 3] = 255;
    }
  }
  aCan.ctx.putImageData(aImg, 0, 0);
  const asphalt = finalizeTex(aCan.canvas, 1, 1, true, anisotropy);
  const asphaltNormal = finalizeTex(heightFieldToNormalCanvas(aHeight, aSize, 1.4), 1, 1, false, anisotropy);

  // 4. Seamless European Sandstone Cobblestone Pavers (true wrapped height + albedo!)
  const cSize = 512;
  const cCan = mkCanvas(cSize);
  const cHCan = mkCanvas(cSize);
  cCan.ctx.fillStyle = '#4e4b45';
  cCan.ctx.fillRect(0, 0, cSize, cSize);
  cHCan.ctx.fillStyle = '#181818';
  cHCan.ctx.fillRect(0, 0, cSize, cSize);

  const cRows = 8;
  const cCols = 4;
  const ch = cSize / cRows;
  const cw = cSize / cCols;
  for (let r = 0; r < cRows; r += 1) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = 0; c < cCols; c += 1) {
      const seedVal = hash2(c, r, 409);
      const base = 136 + Math.floor((seedVal - 0.5) * 34);
      const warm = Math.floor(hash2(c, r, 419) * 14);
      const rx = (c * cw + offset) % cSize;
      const ry = r * ch;

      drawWrapped(cSize, rx, ry, (wx, wy) => {
        // Skip far outside draws for speed
        if (wx > cSize || wx + cw < 0 || wy > cSize || wy + ch < 0) return;
        const grad = cCan.ctx.createLinearGradient(wx, wy, wx, wy + ch);
        grad.addColorStop(0, `rgb(${clampByte(base + warm + 12)},${clampByte(base + 8)},${clampByte(base - 2)})`);
        grad.addColorStop(1, `rgb(${clampByte(base + warm - 10)},${clampByte(base - 12)},${clampByte(base - 18)})`);
        cCan.ctx.fillStyle = grad;
        cCan.ctx.beginPath();
        cCan.ctx.roundRect(wx + 3.5, wy + 3.5, cw - 7, ch - 7, 9);
        cCan.ctx.fill();

        cCan.ctx.strokeStyle = 'rgba(255,250,240,0.16)';
        cCan.ctx.lineWidth = 1.6;
        cCan.ctx.stroke();

        // Height bevel for normal map
        cHCan.ctx.fillStyle = '#e0e0e0';
        cHCan.ctx.beginPath();
        cHCan.ctx.roundRect(wx + 5, wy + 5, cw - 10, ch - 10, 7);
        cHCan.ctx.fill();
        cHCan.ctx.strokeStyle = '#909090';
        cHCan.ctx.lineWidth = 3;
        cHCan.ctx.stroke();
      });
    }
  }
  // Overlay subtle mineral speckle for stone realism
  const cImg = cCan.ctx.getImageData(0, 0, cSize, cSize);
  const cHImg = cHCan.ctx.getImageData(0, 0, cSize, cSize);
  const cHeight = new Float32Array(cSize * cSize);
  for (let y = 0; y < cSize; y += 1) {
    const v = y / cSize;
    for (let x = 0; x < cSize; x += 1) {
      const u = x / cSize;
      const n = periodicNoise(u, v, 64, 64, 431) - 0.5;
      const idx = y * cSize + x;
      const p = idx * 4;
      cImg.data[p] = clampByte(cImg.data[p] + n * 22);
      cImg.data[p + 1] = clampByte(cImg.data[p + 1] + n * 20);
      cImg.data[p + 2] = clampByte(cImg.data[p + 2] + n * 18);
      cHeight[idx] = cHImg.data[p] / 255 + n * 0.08;
    }
  }
  cCan.ctx.putImageData(cImg, 0, 0);
  const cobblestone = finalizeTex(cCan.canvas, 1, 1, true, anisotropy);
  const cobblestoneNormal = finalizeTex(heightFieldToNormalCanvas(cHeight, cSize, 2.2), 1, 1, false, anisotropy);

  // 5. Seamless Warm Mediterranean Troweled Stucco Plaster
  const stSize = 256;
  const stCan = mkCanvas(stSize);
  const stImg = stCan.ctx.createImageData(stSize, stSize);
  const stHeight = new Float32Array(stSize * stSize);
  for (let y = 0; y < stSize; y += 1) {
    const v = y / stSize;
    for (let x = 0; x < stSize; x += 1) {
      const u = x / stSize;
      const macro = periodicFbm(u, v, 6, 3, 509);
      const trowel = periodicNoise(u, v, 24, 16, 521);
      const grain = periodicNoise(u, v, 72, 72, 523);
      const h = macro * 0.35 + trowel * 0.4 + grain * 0.25;
      const idx = y * stSize + x;
      stHeight[idx] = h;
      const base = 224 + (macro - 0.5) * 16 + (trowel - 0.5) * 12 + (grain - 0.5) * 10;
      const p = idx * 4;
      stImg.data[p] = clampByte(base);
      stImg.data[p + 1] = clampByte(base - 3);
      stImg.data[p + 2] = clampByte(base - 9);
      stImg.data[p + 3] = 255;
    }
  }
  stCan.ctx.putImageData(stImg, 0, 0);
  const stuccoWall = finalizeTex(stCan.canvas, 1, 1, true, anisotropy);
  const stuccoNormal = finalizeTex(heightFieldToNormalCanvas(stHeight, stSize, 0.9), 1, 1, false, anisotropy);

  // 6. Seamless Overlapping Barrel Roof Shingles (neutral grey so material color tints cleanly!)
  const rSize = 256;
  const rCan = mkCanvas(rSize);
  const rHCan = mkCanvas(rSize);
  rCan.ctx.fillStyle = '#707076';
  rCan.ctx.fillRect(0, 0, rSize, rSize);
  rHCan.ctx.fillStyle = '#202020';
  rHCan.ctx.fillRect(0, 0, rSize, rSize);

  const rRows = 8;
  const rCols = 6;
  const rh = rSize / rRows;
  const rw = rSize / rCols;
  for (let r = 0; r < rRows; r += 1) {
    const off = (r % 2) * (rw * 0.5);
    for (let c = 0; c < rCols; c += 1) {
      const shade = 192 + Math.floor((hash2(c, r, 607) - 0.5) * 38);
      const rx = (c * rw + off) % rSize;
      const ry = r * rh;
      drawWrapped(rSize, rx, ry, (wx, wy) => {
        if (wx > rSize || wx + rw < 0 || wy > rSize || wy + rh < 0) return;
        const g = rCan.ctx.createLinearGradient(wx, wy, wx, wy + rh);
        g.addColorStop(0, `rgb(${shade + 18},${shade + 18},${shade + 18})`);
        g.addColorStop(0.75, `rgb(${shade - 8},${shade - 8},${shade - 8})`);
        g.addColorStop(1, `rgb(${shade - 46},${shade - 46},${shade - 46})`);
        rCan.ctx.fillStyle = g;
        rCan.ctx.beginPath();
        rCan.ctx.roundRect(wx + 1.5, wy + 1, rw - 3, rh - 1.5, [0, 0, 8, 8]);
        rCan.ctx.fill();

        const hg = rHCan.ctx.createLinearGradient(wx, wy, wx, wy + rh);
        hg.addColorStop(0, '#555555');
        hg.addColorStop(0.85, '#eaeaea');
        hg.addColorStop(1, '#303030');
        rHCan.ctx.fillStyle = hg;
        rHCan.ctx.beginPath();
        rHCan.ctx.roundRect(wx + 1.5, wy + 1, rw - 3, rh - 1.5, [0, 0, 8, 8]);
        rHCan.ctx.fill();
      });
    }
  }
  const rHImg = rHCan.ctx.getImageData(0, 0, rSize, rSize);
  const rHeight = new Float32Array(rSize * rSize);
  for (let i = 0; i < rHeight.length; i += 1) rHeight[i] = rHImg.data[i * 4] / 255;
  const roofTile = finalizeTex(rCan.canvas, 1, 1, true, anisotropy);
  const roofNormal = finalizeTex(heightFieldToNormalCanvas(rHeight, rSize, 2.5), 1, 1, false, anisotropy);

  // 7. Seamless Organic Tree Bark (anisotropic vertical ridges)
  const bSize = 256;
  const bCan = mkCanvas(bSize);
  const bImg = bCan.ctx.createImageData(bSize, bSize);
  const bHeight = new Float32Array(bSize * bSize);
  for (let y = 0; y < bSize; y += 1) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x += 1) {
      const u = x / bSize;
      const ridge = periodicFbm(u, v, 14, 3, 701, 0.25);
      const fiber = periodicNoise(u, v, 48, 8, 709);
      const h = ridge * 0.72 + fiber * 0.28;
      const idx = y * bSize + x;
      bHeight[idx] = h;
      const p = idx * 4;
      bImg.data[p] = clampByte(72 + ridge * 58 + (fiber - 0.5) * 18);
      bImg.data[p + 1] = clampByte(44 + ridge * 38 + (fiber - 0.5) * 12);
      bImg.data[p + 2] = clampByte(26 + ridge * 22 + (fiber - 0.5) * 8);
      bImg.data[p + 3] = 255;
    }
  }
  bCan.ctx.putImageData(bImg, 0, 0);
  const bark = finalizeTex(bCan.canvas, 1, 1, true, anisotropy);
  const barkNormal = finalizeTex(heightFieldToNormalCanvas(bHeight, bSize, 2.4), 1, 1, false, anisotropy);

  // 8. Seamless Warm Oiled Cedar Planks (piers, bridges, doors)
  const wSize = 256;
  const wCan = mkCanvas(wSize);
  const wImg = wCan.ctx.createImageData(wSize, wSize);
  const wHeight = new Float32Array(wSize * wSize);
  const plankCount = 8;
  for (let y = 0; y < wSize; y += 1) {
    const v = y / wSize;
    const pIdx = Math.floor(v * plankCount);
    const localV = (v * plankCount) % 1;
    const seam = localV < 0.06 || localV > 0.94;
    const plankTint = hash2(pIdx, 3, 811);
    for (let x = 0; x < wSize; x += 1) {
      const u = x / wSize;
      const grain = periodicFbm(u, v, 4, 3, 821 + pIdx * 13, 3.0);
      const streak = 0.5 + 0.5 * Math.sin((localV * 14 + grain * 2.2) * Math.PI * 2);
      const idx = y * wSize + x;
      const h = seam ? 0.12 : 0.72 + streak * 0.18 + (grain - 0.5) * 0.1;
      wHeight[idx] = h;
      const p = idx * 4;
      if (seam) {
        wImg.data[p] = 38;
        wImg.data[p + 1] = 24;
        wImg.data[p + 2] = 14;
      } else {
        const lum = 0.78 + plankTint * 0.34 + (streak - 0.5) * 0.18;
        wImg.data[p] = clampByte(142 * lum);
        wImg.data[p + 1] = clampByte(96 * lum);
        wImg.data[p + 2] = clampByte(58 * lum);
      }
      wImg.data[p + 3] = 255;
    }
  }
  wCan.ctx.putImageData(wImg, 0, 0);
  const woodDeck = finalizeTex(wCan.canvas, 1, 1, true, anisotropy);
  const woodNormal = finalizeTex(heightFieldToNormalCanvas(wHeight, wSize, 2.0), 1, 1, false, anisotropy);

  // 9. Seamless Deep Mediterranean Water Caustics
  const wcSize = 256;
  const wcCan = mkCanvas(wcSize);
  const wcImg = wcCan.ctx.createImageData(wcSize, wcSize);
  for (let y = 0; y < wcSize; y += 1) {
    const v = y / wcSize;
    for (let x = 0; x < wcSize; x += 1) {
      const u = x / wcSize;
      const n1 = periodicFbm(u, v, 5, 3, 907);
      const n2 = periodicFbm(u + 0.31, v + 0.19, 6, 3, 919);
      const ridge = Math.pow(1 - Math.abs(n1 - n2) * 2.2, 4);
      const caustic = Math.max(0, Math.min(1, ridge));
      const p = (y * wcSize + x) * 4;
      wcImg.data[p] = clampByte(8 + caustic * 120);
      wcImg.data[p + 1] = clampByte(104 + caustic * 116);
      wcImg.data[p + 2] = clampByte(168 + caustic * 78);
      wcImg.data[p + 3] = 255;
    }
  }
  wcCan.ctx.putImageData(wcImg, 0, 0);
  const waterCaustics = finalizeTex(wcCan.canvas, 28, 28, true, anisotropy);

  // 10. Crisp Beveled Craft Voxel Block
  const vSize = 256;
  const vCan = mkCanvas(vSize);
  const vHCan = mkCanvas(vSize);
  vCan.ctx.fillStyle = '#e5e7eb';
  vCan.ctx.fillRect(0, 0, vSize, vSize);
  vHCan.ctx.fillStyle = '#d8d8d8';
  vHCan.ctx.fillRect(0, 0, vSize, vSize);
  const vImg = vCan.ctx.getImageData(0, 0, vSize, vSize);
  const vHeight = new Float32Array(vSize * vSize);
  for (let y = 0; y < vSize; y += 1) {
    const v = y / vSize;
    for (let x = 0; x < vSize; x += 1) {
      const u = x / vSize;
      const n = (periodicFbm(u, v, 8, 2, 991) - 0.5) * 18;
      const borderDist = Math.min(x, y, vSize - 1 - x, vSize - 1 - y);
      const bevel = Math.min(1, borderDist / 16);
      const idx = y * vSize + x;
      vHeight[idx] = 0.25 + bevel * 0.72 + n * 0.004;
      const p = idx * 4;
      const shade = borderDist < 6 ? -26 : borderDist < 14 ? 12 : 0;
      vImg.data[p] = clampByte(228 + n + shade);
      vImg.data[p + 1] = clampByte(228 + n + shade);
      vImg.data[p + 2] = clampByte(232 + n + shade);
      vImg.data[p + 3] = 255;
    }
  }
  vCan.ctx.putImageData(vImg, 0, 0);
  const voxelBlock = finalizeTex(vCan.canvas, 1, 1, true, anisotropy);
  const voxelNormal = finalizeTex(heightFieldToNormalCanvas(vHeight, vSize, 2.2), 1, 1, false, anisotropy);

  const all = [
    grassAlbedo,
    grassNormal,
    sandAlbedo,
    sandNormal,
    asphalt,
    asphaltNormal,
    cobblestone,
    cobblestoneNormal,
    stuccoWall,
    stuccoNormal,
    roofTile,
    roofNormal,
    bark,
    barkNormal,
    woodDeck,
    woodNormal,
    waterCaustics,
    voxelBlock,
    voxelNormal,
  ];
  return {
    grassAlbedo,
    grassNormal,
    sandAlbedo,
    sandNormal,
    asphalt,
    asphaltNormal,
    cobblestone,
    cobblestoneNormal,
    stuccoWall,
    stuccoNormal,
    roofTile,
    roofNormal,
    bark,
    barkNormal,
    woodDeck,
    woodNormal,
    waterCaustics,
    voxelBlock,
    voxelNormal,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
