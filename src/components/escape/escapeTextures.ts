import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export interface EscapeTexturePack {
  woodFloor: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  darkPlaster: THREE.CanvasTexture;
  marbleChecker: THREE.CanvasTexture;
  oakDoor: THREE.CanvasTexture;
  mahogany: THREE.CanvasTexture;
  rugPattern: THREE.CanvasTexture;
  paintingClue: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  keypadFace: THREE.CanvasTexture;
  windowMoon: THREE.CanvasTexture;
  dispose: () => void;
}

export function createEscapeTextures(maxAnisotropy: number): EscapeTexturePack {
  // 1. Aged Oak Plank Floor
  const [wfC, wf] = makeCanvas(512, 512);
  wf.fillStyle = '#3b281c';
  wf.fillRect(0, 0, 512, 512);
  const planks = 8;
  const ph = 512 / planks;
  for (let i = 0; i < planks; i += 1) {
    const shade = 48 + ((i * 17) % 24);
    wf.fillStyle = `rgb(${shade + 22}, ${shade + 2}, ${shade - 14})`;
    wf.fillRect(0, i * ph + 2, 512, ph - 4);
    // Seamless periodic grain streaks (start & end Y match exactly!)
    for (let g = 0; g < 22; g += 1) {
      wf.strokeStyle = g % 2 === 0 ? 'rgba(20,10,5,0.22)' : 'rgba(130,90,55,0.16)';
      wf.lineWidth = 1 + (g % 2);
      const y = i * ph + 4 + ((g * 9.7) % (ph - 8));
      const amp = ((g % 5) - 2) * 1.4;
      wf.beginPath();
      wf.moveTo(0, y);
      wf.bezierCurveTo(170, y + amp, 340, y - amp, 512, y);
      wf.stroke();
    }
    const seamX = ((i * 173 + 90) % 420) + 45;
    wf.fillStyle = '#1f140d';
    wf.fillRect(seamX, i * ph, 3, ph);
    wf.fillRect(0, i * ph, 512, 2);
  }
  const woodFloor = finalizeColorTex(wfC, 4, 4, maxAnisotropy);

  // 2. Cut Stone Wall
  const [swC, sw] = makeCanvas(512, 512);
  sw.fillStyle = '#20242d';
  sw.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : 48;
    const cols = 4;
    const cw = 512 / cols;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + offset;
      const base = 52 + (((r * 31 + c * 19) & 15) * 2);
      sw.fillStyle = `rgb(${base}, ${base + 4}, ${base + 11})`;
      sw.fillRect(x + 3, r * rh + 3, cw - 6, rh - 6);
      sw.fillStyle = 'rgba(255,255,255,0.04)';
      sw.fillRect(x + 3, r * rh + 3, cw - 6, 4);
      sw.fillStyle = 'rgba(0,0,0,0.22)';
      sw.fillRect(x + 3, r * rh + rh - 8, cw - 6, 5);
    }
  }
  const stoneWall = finalizeColorTex(swC, 3, 1.8, maxAnisotropy);

  // 3. Dark Venetian Plaster Ceiling/Wall
  const [dpC, dp] = makeCanvas(512, 512);
  const dg = dp.createLinearGradient(0, 0, 0, 512);
  dg.addColorStop(0, '#1f2833');
  dg.addColorStop(0.5, '#2b3440');
  dg.addColorStop(1, '#1a2028');
  dp.fillStyle = dg;
  dp.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 89) % 512;
    const y = (i * 53) % 512;
    const rad = 12 + (i % 24);
    dp.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.03)';
    for (const ox of [-512, 0, 512]) {
      const wx = x + ox;
      if (wx + rad < 0 || wx - rad > 512) continue;
      dp.beginPath();
      dp.arc(wx, y, rad, 0, Math.PI * 2);
      dp.fill();
    }
  }
  // Subtle wainscoting panel lines
  dp.strokeStyle = 'rgba(255,230,190,0.08)';
  dp.lineWidth = 4;
  dp.strokeRect(24, 300, 210, 185);
  dp.strokeRect(278, 300, 210, 185);
  const darkPlaster = finalizeColorTex(dpC, 2, 1, maxAnisotropy);

  // 4. Polished Marble Checkerboard (Vault Room)
  const [mcC, mc] = makeCanvas(512, 512);
  const tile = 128;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const light = (r + c) % 2 === 0;
      mc.fillStyle = light ? '#cfd4db' : '#181c24';
      mc.fillRect(c * tile, r * tile, tile, tile);
      // Marble veins
      mc.strokeStyle = light ? 'rgba(110,120,135,0.22)' : 'rgba(180,195,220,0.12)';
      mc.lineWidth = 2;
      mc.beginPath();
      mc.moveTo(c * tile + 10, r * tile + ((r * 37) % 80));
      mc.bezierCurveTo(
        c * tile + 50,
        r * tile + 60,
        c * tile + 80,
        r * tile + 25,
        c * tile + 120,
        r * tile + 105
      );
      mc.stroke();
    }
  }
  const marbleChecker = finalizeColorTex(mcC, 4, 4, maxAnisotropy);

  // 5. Carved Oak Door
  const [odC, od] = makeCanvas(256, 512);
  od.fillStyle = '#3d2415';
  od.fillRect(0, 0, 256, 512);
  od.strokeStyle = '#1e1008';
  od.lineWidth = 8;
  od.strokeRect(18, 22, 220, 468);
  od.fillStyle = '#4c2f1c';
  od.fillRect(36, 42, 184, 190);
  od.fillRect(36, 268, 184, 200);
  od.strokeStyle = '#2a170c';
  od.lineWidth = 5;
  od.strokeRect(48, 54, 160, 166);
  od.strokeRect(48, 280, 160, 176);
  // Rivets
  od.fillStyle = '#b48a48';
  for (const ry of [44, 250, 466]) {
    od.beginPath();
    od.arc(32, ry, 5, 0, Math.PI * 2);
    od.arc(224, ry, 5, 0, Math.PI * 2);
    od.fill();
  }
  const oakDoor = finalizeColorTex(odC, 1, 1, maxAnisotropy);

  // 6. Mahogany wood
  const [mhC, mh] = makeCanvas(256, 256);
  mh.fillStyle = '#4a2016';
  mh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 48; i += 1) {
    mh.strokeStyle = i % 2 === 0 ? 'rgba(28,8,4,0.28)' : 'rgba(130,62,40,0.18)';
    mh.lineWidth = 2;
    const y = (i / 48) * 256;
    mh.beginPath();
    mh.moveTo(0, y);
    mh.lineTo(256, y + ((i % 3) - 1) * 4);
    mh.stroke();
  }
  const mahogany = finalizeColorTex(mhC, 1, 1, maxAnisotropy);

  // 7. Persian Velvet Rug
  const [rgC, rg] = makeCanvas(512, 320);
  rg.fillStyle = '#5c1820';
  rg.fillRect(0, 0, 512, 320);
  rg.strokeStyle = '#c89e52';
  rg.lineWidth = 10;
  rg.strokeRect(18, 18, 476, 284);
  rg.strokeStyle = '#2b1318';
  rg.lineWidth = 6;
  rg.strokeRect(38, 38, 436, 244);
  rg.fillStyle = '#75202a';
  rg.fillRect(58, 58, 396, 204);
  // Central medallion
  rg.fillStyle = '#c89e52';
  rg.beginPath();
  rg.moveTo(256, 86);
  rg.lineTo(322, 160);
  rg.lineTo(256, 234);
  rg.lineTo(190, 160);
  rg.closePath();
  rg.fill();
  rg.fillStyle = '#3b1522';
  rg.beginPath();
  rg.moveTo(256, 114);
  rg.lineTo(298, 160);
  rg.lineTo(256, 206);
  rg.lineTo(214, 160);
  rg.closePath();
  rg.fill();
  const rugPattern = finalizeColorTex(rgC, 1, 1, maxAnisotropy);

  // 8. Oil Painting with subtle clue number
  const [ptC, pt] = makeCanvas(512, 360);
  const pg = pt.createLinearGradient(0, 0, 0, 360);
  pg.addColorStop(0, '#121d33');
  pg.addColorStop(0.55, '#2b3e59');
  pg.addColorStop(1, '#10141c');
  pt.fillStyle = pg;
  pt.fillRect(0, 0, 512, 360);
  // Moon & mountains
  pt.fillStyle = '#ead8a6';
  pt.beginPath();
  pt.arc(385, 88, 38, 0, Math.PI * 2);
  pt.fill();
  pt.fillStyle = '#18212f';
  pt.beginPath();
  pt.moveTo(0, 290);
  pt.lineTo(140, 150);
  pt.lineTo(280, 240);
  pt.lineTo(410, 170);
  pt.lineTo(512, 270);
  pt.lineTo(512, 360);
  pt.lineTo(0, 360);
  pt.closePath();
  pt.fill();
  // Engraved faint gold numeral "I = 4"
  pt.fillStyle = 'rgba(244, 198, 108, 0.85)';
  pt.font = 'bold 46px Georgia, serif';
  pt.textAlign = 'center';
  pt.fillText('I = 4', 150, 120);
  const paintingClue = finalizeColorTex(ptC, 1, 1, maxAnisotropy);

  // 9. Clock Face with hint numeral
  const [cfC, cf] = makeCanvas(256, 256);
  cf.fillStyle = '#efe5cf';
  cf.beginPath();
  cf.arc(128, 128, 124, 0, Math.PI * 2);
  cf.fill();
  cf.strokeStyle = '#3b281c';
  cf.lineWidth = 8;
  cf.stroke();
  cf.fillStyle = '#1f1610';
  cf.font = 'bold 26px Georgia, serif';
  cf.textAlign = 'center';
  cf.textBaseline = 'middle';
  for (let n = 1; n <= 12; n += 1) {
    const a = (n / 12) * Math.PI * 2 - Math.PI / 2;
    cf.fillText(String(n), 128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
  }
  cf.fillStyle = '#b45309';
  cf.font = 'bold 18px Georgia, serif';
  cf.fillText('III = 2', 128, 178);
  const clockFace = finalizeColorTex(cfC, 1, 1, maxAnisotropy);

  // 10. Keypad display
  const [kpC, kp] = makeCanvas(256, 320);
  kp.fillStyle = '#181f2a';
  kp.fillRect(0, 0, 256, 320);
  kp.fillStyle = '#09241f';
  kp.fillRect(22, 22, 212, 64);
  kp.strokeStyle = '#10b981';
  kp.lineWidth = 3;
  kp.strokeRect(22, 22, 212, 64);
  kp.fillStyle = '#34d399';
  kp.font = 'bold 34px monospace';
  kp.textAlign = 'center';
  kp.textBaseline = 'middle';
  kp.fillText('----', 128, 54);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  for (let i = 0; i < keys.length; i += 1) {
    const r = Math.floor(i / 3);
    const c = i % 3;
    const kx = 28 + c * 68;
    const ky = 108 + r * 48;
    kp.fillStyle = '#2d3748';
    kp.fillRect(kx, ky, 56, 38);
    kp.fillStyle = '#f59e0b';
    kp.font = 'bold 20px monospace';
    kp.fillText(keys[i], kx + 28, ky + 19);
  }
  const keypadFace = finalizeColorTex(kpC, 1, 1, maxAnisotropy);

  // 11. Arched Moonlight Window
  const [wmC, wm] = makeCanvas(256, 384);
  const wg = wm.createLinearGradient(0, 0, 0, 384);
  wg.addColorStop(0, '#1e3a5f');
  wg.addColorStop(0.6, '#4f7cac');
  wg.addColorStop(1, '#1f2937');
  wm.fillStyle = wg;
  wm.fillRect(0, 0, 256, 384);
  wm.fillStyle = '#fef3c7';
  wm.beginPath();
  wm.arc(178, 92, 34, 0, Math.PI * 2);
  wm.fill();
  wm.strokeStyle = '#141923';
  wm.lineWidth = 10;
  wm.beginPath();
  wm.moveTo(128, 0);
  wm.lineTo(128, 384);
  wm.moveTo(0, 128);
  wm.lineTo(256, 128);
  wm.moveTo(0, 256);
  wm.lineTo(256, 256);
  wm.stroke();
  const windowMoon = finalizeColorTex(wmC, 1, 1, maxAnisotropy);

  const all = [
    woodFloor,
    stoneWall,
    darkPlaster,
    marbleChecker,
    oakDoor,
    mahogany,
    rugPattern,
    paintingClue,
    clockFace,
    keypadFace,
    windowMoon,
  ];

  return {
    woodFloor,
    stoneWall,
    darkPlaster,
    marbleChecker,
    oakDoor,
    mahogany,
    rugPattern,
    paintingClue,
    clockFace,
    keypadFace,
    windowMoon,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
