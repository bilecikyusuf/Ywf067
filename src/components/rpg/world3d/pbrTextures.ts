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
  srgb = true,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, anisotropy);
  return tex;
}

export interface WorldPbrTextures {
  grassAlbedo: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  woodDeck: THREE.CanvasTexture;
  waterCaustics: THREE.CanvasTexture;
  voxelBlock: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates rich, crisp procedural PBR textures from scratch (zero external files).
 * Shared by both Sayı Krallığı 3D and Serbest Dünya 3D.
 */
export function createWorldPbrTextures(anisotropy = 4): WorldPbrTextures {
  // 1. Lush grass blade + clover + wildflower albedo & bump
  const gA = mkCanvas(512);
  gA.ctx.fillStyle = '#3f8f47';
  gA.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 28;
    gA.ctx.fillStyle = i % 3 === 0 ? '#4ea654' : i % 3 === 1 ? '#347d3d' : '#5bb55a';
    gA.ctx.globalAlpha = 0.16;
    gA.ctx.beginPath();
    gA.ctx.arc(x, y, r, 0, Math.PI * 2);
    gA.ctx.fill();
  }
  gA.ctx.globalAlpha = 0.45;
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const h = 4 + Math.random() * 8;
    gA.ctx.strokeStyle = i % 2 === 0 ? '#72c96b' : '#266130';
    gA.ctx.lineWidth = 1.4;
    gA.ctx.beginPath();
    gA.ctx.moveTo(x, y);
    gA.ctx.lineTo(x + (Math.random() - 0.5) * 4, y - h);
    gA.ctx.stroke();
  }
  // Tiny wildflowers
  gA.ctx.globalAlpha = 0.85;
  const flowerCols = ['#fef08a', '#f8fafc', '#f9a8d4', '#93c5fd'];
  for (let i = 0; i < 42; i++) {
    gA.ctx.fillStyle = flowerCols[i % flowerCols.length];
    gA.ctx.beginPath();
    gA.ctx.arc(Math.random() * 512, Math.random() * 512, 2.2, 0, Math.PI * 2);
    gA.ctx.fill();
  }
  const grassAlbedo = finalizeTex(gA.canvas, 8, 8, true, anisotropy);

  const gB = mkCanvas(256);
  gB.ctx.fillStyle = '#808080';
  gB.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 90 + Math.floor(Math.random() * 85);
    gB.ctx.fillStyle = `rgb(${v},${v},${v})`;
    gB.ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
  }
  const grassBump = finalizeTex(gB.canvas, 8, 8, false, anisotropy);

  // 2. Asphalt road with fine aggregate grain & subtle cracks
  const as = mkCanvas(512);
  as.ctx.fillStyle = '#363d48';
  as.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5500; i++) {
    const v = 42 + Math.floor(Math.random() * 44);
    as.ctx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.45)`;
    as.ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  as.ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 40; i++) {
    as.ctx.beginPath();
    as.ctx.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 20, 0, Math.PI * 2);
    as.ctx.fill();
  }
  // Subtle sidewalk curbing tint on edges
  as.ctx.fillStyle = '#64748b';
  as.ctx.fillRect(0, 0, 18, 512);
  as.ctx.fillRect(494, 0, 18, 512);
  // Dashed lane line
  as.ctx.fillStyle = '#e2e8f0';
  for (let y = 16; y < 512; y += 96) {
    as.ctx.fillRect(248, y, 16, 52);
  }
  const asphalt = finalizeTex(as.canvas, 1, 5, true, anisotropy);

  // 3. Cobblestone plaza / village path
  const cb = mkCanvas(512);
  cb.ctx.fillStyle = '#475569';
  cb.ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 6;
  const ch = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = 148 + Math.floor(Math.random() * 44);
      const warm = Math.floor(Math.random() * 14);
      cb.ctx.fillStyle = `rgb(${shade + warm},${shade + 4},${shade - 6})`;
      cb.ctx.beginPath();
      cb.ctx.roundRect(c * cw + offset + 4, r * ch + 4, cw - 8, ch - 8, 12);
      cb.ctx.fill();
      cb.ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      cb.ctx.lineWidth = 2;
      cb.ctx.stroke();
    }
  }
  const cobblestone = finalizeTex(cb.canvas, 3, 3, true, anisotropy);

  // 4. Warm architectural stucco wall texture (multiplied with material color)
  const st = mkCanvas(256);
  st.ctx.fillStyle = '#f1f5f9';
  st.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 220 + Math.floor(Math.random() * 35);
    st.ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.35)`;
    st.ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 6, 3);
  }
  const stuccoWall = finalizeTex(st.canvas, 2, 2, true, anisotropy);

  // 5. Shingled terracotta/slate roof tile pattern (multiplied with roof color)
  const rt = mkCanvas(256);
  rt.ctx.fillStyle = '#d4d4d8';
  rt.ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    const off = (r % 2) * 20;
    for (let c = -1; c < 8; c++) {
      const x = c * 40 + off;
      const v = 185 + Math.floor(Math.random() * 55);
      rt.ctx.fillStyle = `rgb(${v},${v},${v})`;
      rt.ctx.beginPath();
      rt.ctx.roundRect(x + 2, y + 2, 36, 28, [0, 0, 10, 10]);
      rt.ctx.fill();
      rt.ctx.fillStyle = 'rgba(0,0,0,0.16)';
      rt.ctx.fillRect(x + 2, y + 27, 36, 4);
    }
  }
  const roofTile = finalizeTex(rt.canvas, 3, 2, true, anisotropy);

  // 6. Gnarled tree bark
  const bk = mkCanvas(256);
  bk.ctx.fillStyle = '#5c3a24';
  bk.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    bk.ctx.fillStyle = i % 2 === 0 ? '#3e2515' : '#734b30';
    bk.ctx.fillRect(Math.random() * 256, 0, 3 + Math.random() * 6, 256);
  }
  for (let i = 0; i < 120; i++) {
    bk.ctx.fillStyle = 'rgba(20,10,5,0.28)';
    bk.ctx.fillRect(Math.random() * 256, Math.random() * 256, 12, 3);
  }
  const bark = finalizeTex(bk.canvas, 1, 2, true, anisotropy);

  // 7. Wooden pier planks
  const wd = mkCanvas(256);
  wd.ctx.fillStyle = '#8b5e3c';
  wd.ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const shade = 120 + Math.floor(Math.random() * 35);
    wd.ctx.fillStyle = `rgb(${shade},${Math.round(shade * 0.68)},${Math.round(shade * 0.42)})`;
    wd.ctx.fillRect(0, y + 2, 256, 28);
    wd.ctx.fillStyle = 'rgba(0,0,0,0.35)';
    wd.ctx.fillRect(0, y, 256, 2);
  }
  const woodDeck = finalizeTex(wd.canvas, 2, 6, true, anisotropy);

  // 8. Shimmering water caustics
  const wc = mkCanvas(256);
  wc.ctx.fillStyle = '#0ea5e9';
  wc.ctx.fillRect(0, 0, 256, 256);
  wc.ctx.strokeStyle = 'rgba(224,242,254,0.42)';
  wc.ctx.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    wc.ctx.beginPath();
    wc.ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      14 + Math.random() * 26,
      8 + Math.random() * 14,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    wc.ctx.stroke();
  }
  const waterCaustics = finalizeTex(wc.canvas, 16, 16, true, anisotropy);

  // 9. Crisp beveled voxel block texture (multiplied with block color)
  const vb = mkCanvas(256);
  vb.ctx.fillStyle = '#f8fafc';
  vb.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const v = 228 + Math.floor(Math.random() * 27);
    vb.ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    vb.ctx.fillRect(Math.random() * 256, Math.random() * 256, 8, 8);
  }
  vb.ctx.strokeStyle = 'rgba(15,23,42,0.22)';
  vb.ctx.lineWidth = 10;
  vb.ctx.strokeRect(5, 5, 246, 246);
  vb.ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  vb.ctx.lineWidth = 4;
  vb.ctx.strokeRect(14, 14, 228, 228);
  const voxelBlock = finalizeTex(vb.canvas, 1, 1, true, anisotropy);

  const all = [
    grassAlbedo,
    grassBump,
    asphalt,
    cobblestone,
    stuccoWall,
    roofTile,
    bark,
    woodDeck,
    waterCaustics,
    voxelBlock,
  ];
  return {
    grassAlbedo,
    grassBump,
    asphalt,
    cobblestone,
    stuccoWall,
    roofTile,
    bark,
    woodDeck,
    waterCaustics,
    voxelBlock,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
