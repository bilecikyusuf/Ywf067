import {
  GRID_SIZE,
  NET_GRID,
  analyzeCubeNet,
  computeOrthoViews,
  type NetCell,
  type OrthoViewId,
  type Voxel,
} from './cubeMath';

export type GeometryGradeBand = 'all' | 'k' | 'p1_4' | 'm5_8' | 'h9_12';
export type GeometryUnitId = 'all' | 'views' | 'nets' | 'counting' | 'surface';

export const GRADE_BANDS: { id: GeometryGradeBand; label: string }[] = [
  { id: 'all', label: 'Tüm Sınıflar' },
  { id: 'k', label: 'Anaokulu' },
  { id: 'p1_4', label: 'İlkokul (1–4)' },
  { id: 'm5_8', label: 'Ortaokul (5–8)' },
  { id: 'h9_12', label: 'Lise (9–12)' },
];

export const GEOMETRY_UNITS: { id: GeometryUnitId; label: string }[] = [
  { id: 'all', label: 'Tüm Üniteler' },
  { id: 'views', label: 'Görünümler' },
  { id: 'nets', label: 'Açınım & Küp' },
  { id: 'counting', label: 'Küp & Hacim' },
  { id: 'surface', label: 'Yüzey & Katı Cisim' },
];

export type QuizQuestion =
  | {
      id: string;
      gradeLabel: string;
      unitLabel: string;
      kind: 'net_tf';
      prompt: string;
      cells: NetCell[];
      correct: boolean;
      explain: string;
    }
  | {
      id: string;
      gradeLabel: string;
      unitLabel: string;
      kind: 'voxel_mc';
      prompt: string;
      voxels: Voxel[];
      options: string[];
      correctLabel: string;
      explain: string;
      presetCam?: '3d' | 'front' | 'top' | 'right';
    }
  | {
      id: string;
      gradeLabel: string;
      unitLabel: string;
      kind: 'view_pick';
      prompt: string;
      voxels: Voxel[];
      targetView: OrthoViewId;
      optionGrids: { id: string; grid: number[][]; isCorrect: boolean }[];
      explain: string;
    }
  | {
      id: string;
      gradeLabel: string;
      unitLabel: string;
      kind: 'concept_mc';
      prompt: string;
      badge: string;
      options: string[];
      correctLabel: string;
      explain: string;
    };

// ======================================================
// ALL 11 VALID CUBE NETS + 11 INVALID CUBE NETS
// ======================================================
const VALID_NET_BASES: { name: string; cells: NetCell[] }[] = [
  { name: '1-4-1 Haç', cells: [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 1 }] },
  { name: '1-4-1 Köşe A', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 0 }] },
  { name: '1-4-1 Çapraz B', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 1 }] },
  { name: '1-4-1 Çapraz C', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 2 }] },
  { name: '1-4-1 Uzak Uç', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 3 }] },
  { name: '1-4-1 Z Orta', cells: [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 2 }] },
  { name: '2-3-1 A', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 1 }] },
  { name: '2-3-1 B', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 2 }] },
  { name: '2-3-1 C', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 2, c: 3 }] },
  { name: '2-2-2 Merdiven', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 2 }, { r: 2, c: 3 }] },
  { name: '3-3 Zikzak', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 1, c: 4 }] },
];

const INVALID_NET_BASES: { name: string; reason: string; cells: NetCell[] }[] = [
  { name: 'Aynı Yöne Çift Kanat', reason: 'Üstteki iki kanat katlandığında aynı yüze biner.', cells: [{ r: 0, c: 0 }, { r: 0, c: 2 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }] },
  { name: 'C / U Çakışan', reason: 'İki yüz üst üste gelir, bir taraf açık kalır.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 0 }, { r: 1, c: 2 }, { r: 2, c: 1 }] },
  { name: '2×3 Dikdörtgen', reason: '2×3 blok halinde dizilen 6 kare küp oluşturmaz; yüzler çakışır.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }] },
  { name: 'Tek Sıra (6’lı)', reason: '6 kare düz sıra olursa 4’ten sonrası aynı yüzlerin üstüne dolanır.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 0, c: 3 }, { r: 0, c: 4 }, { r: 0, c: 5 }] },
  { name: 'L Çakışma', reason: '5’li şeridin iki karesi katlanırken aynı yere çarpar.', cells: [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 1, c: 4 }] },
  { name: 'İki Yan Üst Üste', reason: 'Sağdaki iki kare alt kapağın yerine yan duvara biner.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 1 }, { r: 2, c: 2 }] },
  { name: 'P Şekli', reason: 'Döngü oluşturan 4’lü kare grubu küp kapatamaz.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 0 }, { r: 3, c: 0 }] },
  { name: 'T Çakışan', reason: 'Alt koldaki kare yan duvara çarpar, üst açık kalır.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 3, c: 1 }] },
  { name: '5 Kare (Eksik)', reason: 'Kapalı küp için tam 6 yüz gerekir; burada 5 kare var.', cells: [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 1 }] },
  { name: 'Aynı Kolda 2 Kare', reason: 'İki yüz üst üste bindiği için bir kenar açık kalır.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 0 }] },
  { name: 'Kopuk Parça', reason: 'Karelerin tamamı kenardan bitişik değil.', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 3 }, { r: 2, c: 4 }] },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function transformNet(cells: NetCell[]): NetCell[] {
  const rot = randInt(0, 3);
  const mirror = Math.random() > 0.5;

  let transformed = cells.map(({ r, c }) => {
    let nr = r;
    let nc = mirror ? -c : c;
    for (let i = 0; i < rot; i++) {
      const tr = nr;
      nr = nc;
      nc = -tr;
    }
    return { r: nr, c: nc };
  });

  const minR = Math.min(...transformed.map((x) => x.r));
  const minC = Math.min(...transformed.map((x) => x.c));
  const maxR = Math.max(...transformed.map((x) => x.r));
  const maxC = Math.max(...transformed.map((x) => x.c));
  const h = maxR - minR + 1;
  const w = maxC - minC + 1;

  // Fallback safely if rotated shape exceeds 6x6
  if (h > NET_GRID || w > NET_GRID) {
    transformed = cells.map((x) => ({ ...x }));
  }

  const fMinR = Math.min(...transformed.map((x) => x.r));
  const fMinC = Math.min(...transformed.map((x) => x.c));
  const fMaxR = Math.max(...transformed.map((x) => x.r));
  const fMaxC = Math.max(...transformed.map((x) => x.c));
  const offsetR = Math.floor((NET_GRID - (fMaxR - fMinR + 1)) / 2) - fMinR;
  const offsetC = Math.floor((NET_GRID - (fMaxC - fMinC + 1)) / 2) - fMinC;

  return transformed.map((x) => ({ r: x.r + offsetR, c: x.c + offsetC }));
}

function generateRandomVoxels(
  minBaseCells: number,
  maxBaseCells: number,
  maxHeight: number,
  compact = true
): Voxel[] {
  const startX = compact ? 2 : randInt(1, 3);
  const startZ = compact ? 2 : randInt(1, 3);
  const footprint: [number, number][] = [[startX, startZ]];
  const fpSet = new Set<string>([`${startX},${startZ}`]);
  const targetBase = randInt(minBaseCells, maxBaseCells);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let safety = 0;
  while (footprint.length < targetBase && safety < 80) {
    safety += 1;
    const [bx, bz] = footprint[randInt(0, footprint.length - 1)];
    const [dx, dz] = dirs[randInt(0, 3)];
    const nx = bx + dx;
    const nz = bz + dz;
    const lo = compact ? 1 : 0;
    const hi = compact ? 3 : 4;
    if (nx < lo || nx > hi || nz < lo || nz > hi) continue;
    const k = `${nx},${nz}`;
    if (fpSet.has(k)) continue;
    fpSet.add(k);
    footprint.push([nx, nz]);
  }

  const voxels: Voxel[] = [];
  for (const [x, z] of footprint) {
    const h = randInt(1, maxHeight);
    for (let y = 0; y < h; y++) {
      voxels.push({ x, y, z });
    }
  }
  return voxels;
}

export function computeSurfaceArea(voxels: Voxel[]): number {
  const set = new Set(voxels.map((v) => `${v.x},${v.y},${v.z}`));
  let faces = 0;
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const v of voxels) {
    for (const [dx, dy, dz] of dirs) {
      if (!set.has(`${v.x + dx},${v.y + dy},${v.z + dz}`)) {
        faces += 1;
      }
    }
  }
  return faces;
}

function makeNumericOptions(correct: number, suffix: string, spread = 2, minVal = 1): string[] {
  const vals = new Set<number>([correct]);
  let tries = 0;
  while (vals.size < 4 && tries < 40) {
    tries += 1;
    const delta = randInt(-spread * 2, spread * 2);
    if (delta === 0) continue;
    const cand = correct + delta;
    if (cand >= minVal) vals.add(cand);
  }
  let bump = 1;
  while (vals.size < 4) {
    vals.add(correct + bump);
    bump += 1;
  }
  return shuffle([...vals]).map((v) => (suffix ? `${v} ${suffix}` : String(v)));
}

function mirrorGridH(grid: number[][]): number[][] {
  return grid.map((row) => [...row].reverse());
}

function mirrorGridV(grid: number[][]): number[][] {
  return [...grid].reverse().map((r) => [...r]);
}

function gridSignature(g: number[][]): string {
  return g.map((r) => r.map((v) => (v > 0 ? '1' : '0')).join('')).join('|');
}

// ======================================================
// CURRICULUM-ALIGNED CONCEPT QUESTION BANK (ALL GRADES)
// ======================================================
interface ConceptEntry {
  id: string;
  band: Exclude<GeometryGradeBand, 'all'>;
  gradeLabel: string;
  unit: Exclude<GeometryUnitId, 'all'>;
  unitLabel: string;
  badge: string;
  prompt: string;
  options: string[];
  correctLabel: string;
  explain: string;
}

const STATIC_CONCEPTS: ConceptEntry[] = [
  // --- ANAOKULU ---
  {
    id: 'k_cube_shape',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'surface',
    unitLabel: 'Temel Şekiller',
    badge: 'Oyun Zarı',
    prompt: 'Bir oyun zarı hangi geometrik cisme benzer?',
    options: ['Küp', 'Küre', 'Silindir', 'Koni'],
    correctLabel: 'Küp',
    explain: 'Oyun zarının bütün yüzleri eşit karedir; bu yüzden küptür.',
  },
  {
    id: 'k_ball_shape',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'surface',
    unitLabel: 'Temel Şekiller',
    badge: 'Futbol Topu',
    prompt: 'Yuvarlanabilen top hangi şekle benzer?',
    options: ['Küre', 'Küp', 'Kare', 'Prizma'],
    correctLabel: 'Küre',
    explain: 'Topun köşesi yoktur ve her yöne yuvarlanır: küre.',
  },
  {
    id: 'k_can_shape',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'surface',
    unitLabel: 'Temel Şekiller',
    badge: 'Konserve Kutusu',
    prompt: 'Altı ve üstü yuvarlak olan kutu hangisidir?',
    options: ['Silindir', 'Küp', 'Üçgen', 'Piramit'],
    correctLabel: 'Silindir',
    explain: 'Alt ve üst tabanı daire olan kutu silindirdir.',
  },
  {
    id: 'k_hat_shape',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'surface',
    unitLabel: 'Temel Şekiller',
    badge: 'Dondurma Külahı',
    prompt: 'Dondurma külahı ve doğum günü şapkası hangi cisme benzer?',
    options: ['Koni', 'Küp', 'Küre', 'Dikdörtgen'],
    correctLabel: 'Koni',
    explain: 'Altı yuvarlak, ucu sivri cisim konidir.',
  },
  {
    id: 'k_square_sides',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'surface',
    unitLabel: 'Temel Şekiller',
    badge: 'Kare',
    prompt: 'Bir karenin kaç tane eşit kenarı vardır?',
    options: ['2 kenar', '3 kenar', '4 kenar', '5 kenar'],
    correctLabel: '4 kenar',
    explain: 'Karenin 4 kenarı ve 4 köşesi vardır, hepsi eşittir.',
  },
  {
    id: 'k_cube_faces',
    band: 'k',
    gradeLabel: 'Anaokulu',
    unit: 'nets',
    unitLabel: 'Küp Yüzleri',
    badge: 'Küp',
    prompt: 'Bir küpün boyayabileceğimiz kaç tane yüzü vardır?',
    options: ['4 yüz', '5 yüz', '6 yüz', '8 yüz'],
    correctLabel: '6 yüz',
    explain: 'Ön, arka, sağ, sol, alt ve üst olmak üzere toplam 6 yüz vardır.',
  },

  // --- İLKOKUL (1–4. SINIF) ---
  {
    id: 'p_cube_edges',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Küp',
    prompt: 'Bir küpün toplam kaç tane ayrıtı (kenar çizgisi) vardır?',
    options: ['6 ayrıt', '8 ayrıt', '12 ayrıt', '16 ayrıt'],
    correctLabel: '12 ayrıt',
    explain: 'Altta 4, üstte 4 ve dikeyde 4 ayrıt: toplam 12 ayrıt.',
  },
  {
    id: 'p_cube_verts',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Küp',
    prompt: 'Bir küpün toplam kaç tane köşesi vardır?',
    options: ['4 köşe', '6 köşe', '8 köşe', '12 köşe'],
    correctLabel: '8 köşe',
    explain: 'Alt tabanda 4, üst tabanda 4 köşe: toplam 8 köşe.',
  },
  {
    id: 'p_tri_prism_faces',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Üçgen Prizma',
    prompt: 'Üçgen prizmanın toplam kaç yüzü vardır?',
    options: ['4 yüz', '5 yüz', '6 yüz', '7 yüz'],
    correctLabel: '5 yüz',
    explain: '2 üçgen taban + 3 dikdörtgen yan yüz = 5 yüz.',
  },
  {
    id: 'p_sq_pyramid_faces',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Kare Piramit',
    prompt: 'Kare piramidin kaç tane üçgen yan yüzü vardır?',
    options: ['3 tane', '4 tane', '5 tane', '6 tane'],
    correctLabel: '4 tane',
    explain: 'Taban kare olduğu için her kenarından 1 üçgen yükselir: 4 yan yüz.',
  },
  {
    id: 'p_cyl_flat_faces',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Silindir',
    prompt: 'Silindirin düz (daire) yüz sayısı kaçtır?',
    options: ['0', '1', '2', '3'],
    correctLabel: '2',
    explain: 'Silindirin alt ve üstte 2 daire tabanı ve 1 eğri yan yüzü vardır.',
  },
  {
    id: 'p_sphere_verts',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'surface',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Küre',
    prompt: 'Kürenin köşe sayısı ve ayrıt sayısı kaçtır?',
    options: ['0 köşe, 0 ayrıt', '1 köşe, 0 ayrıt', '2 köşe, 1 ayrıt', '4 köşe, 4 ayrıt'],
    correctLabel: '0 köşe, 0 ayrıt',
    explain: 'Küre tamamen yuvarlak olduğu için köşesi ve ayrıtı yoktur.',
  },
  {
    id: 'p_rect_prism_face_shape',
    band: 'p1_4',
    gradeLabel: '1–4. Sınıf',
    unit: 'nets',
    unitLabel: 'Açınımlar',
    badge: 'Dikdörtgenler Prizması',
    prompt: 'Dikdörtgenler prizmasının açınımında kaç adet yüz bulunur?',
    options: ['4 yüz', '5 yüz', '6 yüz', '8 yüz'],
    correctLabel: '6 yüz',
    explain: 'Küp gibi dikdörtgenler prizmasının da karşılıklı eşit 6 yüzü vardır.',
  },

  // --- ORTAOKUL (5–8. SINIF) ---
  {
    id: 'm_total_cube_nets',
    band: 'm5_8',
    gradeLabel: '5–8. Sınıf',
    unit: 'nets',
    unitLabel: 'Küp Açınımları',
    badge: 'Küp Açınımı',
    prompt: 'Bir küpün döndürme/yansıtma hariç toplam kaç farklı geçerli açınımı vardır?',
    options: ['6 tane', '8 tane', '11 tane', '12 tane'],
    correctLabel: '11 tane',
    explain: 'Matematikte bir küpü oluşturabilen tam 11 farklı hexomino açınımı vardır.',
  },
  {
    id: 'm_cone_net',
    band: 'm5_8',
    gradeLabel: '8. Sınıf',
    unit: 'nets',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Dik Koni',
    prompt: 'Dik dairesel koninin yan yüzey açınımı hangi geometrik şekildir?',
    options: ['Dikdörtgen', 'Daire dilimi', 'Üçgen', 'Paralelkenar'],
    correctLabel: 'Daire dilimi',
    explain: 'Koninin tabanı daire, yan yüzeyinin açınımı bir daire dilimidir.',
  },
  {
    id: 'm_cyl_net',
    band: 'm5_8',
    gradeLabel: '8. Sınıf',
    unit: 'nets',
    unitLabel: 'Geometrik Cisimler',
    badge: 'Dik Silindir',
    prompt: 'Dik silindirin açınımı hangi parçalardan oluşur?',
    options: ['2 daire + 1 dikdörtgen', '1 daire + 2 üçgen', '2 kare + 4 dikdörtgen', '1 daire + 1 daire dilimi'],
    correctLabel: '2 daire + 1 dikdörtgen',
    explain: 'Silindirin açınımı 2 eş daire taban ve 1 dikdörtgen yan yüzeydir.',
  },
  {
    id: 'm_mirror_views',
    band: 'm5_8',
    gradeLabel: '7. Sınıf',
    unit: 'views',
    unitLabel: 'Farklı Yönlerden Görünüm',
    badge: 'Ayna Kuralı',
    prompt: 'Bir yapının önden ve arkadan görünümleri birbirine göre nasıldır?',
    options: ['Aynıdır', 'Yatay ayna görüntüsüdür', 'Üst üste tersidir', 'İlişkisizdir'],
    correctLabel: 'Yatay ayna görüntüsüdür',
    explain: 'Arkadan bakarken sağ ile sol yer değiştirir (dikey eksene göre simetri).',
  },
  {
    id: 'm_prism_vol_5',
    band: 'm5_8',
    gradeLabel: '6. Sınıf',
    unit: 'counting',
    unitLabel: 'Hacim',
    badge: 'Hacim',
    prompt: 'Ayrıt uzunlukları 3 br, 4 br ve 5 br olan prizmanın hacmi kaç br³’tür?',
    options: ['12 br³', '45 br³', '60 br³', '94 br³'],
    correctLabel: '60 br³',
    explain: 'Hacim = 3 × 4 × 5 = 60 br³.',
  },
  {
    id: 'm_cube_vol_surface',
    band: 'm5_8',
    gradeLabel: '6. Sınıf',
    unit: 'surface',
    unitLabel: 'Yüzey Alanı',
    badge: 'Küp Alanı',
    prompt: 'Bir ayrıtı 3 cm olan küpün toplam yüzey alanı kaç cm²’dir?',
    options: ['27 cm²', '36 cm²', '54 cm²', '72 cm²'],
    correctLabel: '54 cm²',
    explain: 'Bir yüz 3 × 3 = 9 cm². 6 yüz olduğu için 6 × 9 = 54 cm².',
  },
  {
    id: 'm_cube_edges_sum',
    band: 'm5_8',
    gradeLabel: '5. Sınıf',
    unit: 'surface',
    unitLabel: 'Ayrıt Uzunluğu',
    badge: 'Küp Çerçeve',
    prompt: 'Bir ayrıtı 7 cm olan tel küp iskeleti için kaç cm tel gerekir?',
    options: ['42 cm', '56 cm', '84 cm', '96 cm'],
    correctLabel: '84 cm',
    explain: 'Küpün 12 eşit ayrıtı vardır: 12 × 7 = 84 cm.',
  },

  // --- LİSE (9–12. SINIF) ---
  {
    id: 'h_euler',
    band: 'h9_12',
    gradeLabel: '10. Sınıf',
    unit: 'surface',
    unitLabel: 'Katı Cisimler (Euler)',
    badge: 'Euler Formülü',
    prompt: 'Dışbükey bir çokyüzlüde 8 yüz ve 12 köşe varsa kaç ayrıtı vardır? (Y + K − A = 2)',
    options: ['16 ayrıt', '18 ayrıt', '20 ayrıt', '22 ayrıt'],
    correctLabel: '18 ayrıt',
    explain: '8 + 12 − A = 2 ⇒ A = 18 ayrıt.',
  },
  {
    id: 'h_cube_space_diag',
    band: 'h9_12',
    gradeLabel: '10. Sınıf',
    unit: 'counting',
    unitLabel: 'Katı Cisimler',
    badge: 'Cisim Köşegeni',
    prompt: 'Bir ayrıtı 4 cm olan küpün cisim köşegeni kaç cm’dir?',
    options: ['4√2 cm', '4√3 cm', '8 cm', '8√2 cm'],
    correctLabel: '4√3 cm',
    explain: 'Küpün cisim köşegeni a√3 formülüyle bulunur: 4√3 cm.',
  },
  {
    id: 'h_cube_face_diag',
    band: 'h9_12',
    gradeLabel: '10. Sınıf',
    unit: 'surface',
    unitLabel: 'Katı Cisimler',
    badge: 'Yüzey Köşegeni',
    prompt: 'Yüzey alanı 96 cm² olan küpün bir yüz köşegeni kaç cm’dir?',
    options: ['4 cm', '4√2 cm', '4√3 cm', '8 cm'],
    correctLabel: '4√2 cm',
    explain: '6a² = 96 ⇒ a² = 16 ⇒ a = 4 cm. Yüz köşegeni a√2 = 4√2 cm.',
  },
  {
    id: 'h_prism_diag',
    band: 'h9_12',
    gradeLabel: '10. Sınıf',
    unit: 'counting',
    unitLabel: 'Dikdörtgenler Prizması',
    badge: 'Cisim Köşegeni',
    prompt: 'Ayrıtları 3, 4 ve 12 cm olan prizmanın cisim köşegeni kaç cm’dir?',
    options: ['13 cm', '15 cm', '17 cm', '19 cm'],
    correctLabel: '13 cm',
    explain: '√(3² + 4² + 12²) = √(9 + 16 + 144) = √169 = 13 cm.',
  },
  {
    id: 'h_cyl_vol',
    band: 'h9_12',
    gradeLabel: '11. Sınıf',
    unit: 'counting',
    unitLabel: 'Silindir Hacmi',
    badge: 'Silindir',
    prompt: 'Taban yarıçapı r = 3 cm ve yüksekliği h = 5 cm olan silindirin hacmi nedir?',
    options: ['15π cm³', '30π cm³', '45π cm³', '75π cm³'],
    correctLabel: '45π cm³',
    explain: 'V = π · r² · h = π · 9 · 5 = 45π cm³.',
  },
  {
    id: 'h_cone_vol',
    band: 'h9_12',
    gradeLabel: '11. Sınıf',
    unit: 'counting',
    unitLabel: 'Koni Hacmi',
    badge: 'Dik Koni',
    prompt: 'Taban yarıçapı r = 3 cm, yüksekliği h = 4 cm olan koninin hacmi kaç cm³’tür?',
    options: ['12π cm³', '18π cm³', '24π cm³', '36π cm³'],
    correctLabel: '12π cm³',
    explain: 'V = (1/3) · π · r² · h = (1/3) · π · 9 · 4 = 12π cm³.',
  },
  {
    id: 'h_sphere_area',
    band: 'h9_12',
    gradeLabel: '11. Sınıf',
    unit: 'surface',
    unitLabel: 'Küre Alanı',
    badge: 'Küre',
    prompt: 'Yarıçapı r = 2 cm olan kürenin yüzey alanı kaç cm²’dir?',
    options: ['8π cm²', '12π cm²', '16π cm²', '32π cm²'],
    correctLabel: '16π cm²',
    explain: 'A = 4πr² = 4 · π · 4 = 16π cm².',
  },
  {
    id: 'h_scale_volume',
    band: 'h9_12',
    gradeLabel: '10. Sınıf',
    unit: 'surface',
    unitLabel: 'Benzerlik & Hacim',
    badge: 'Ölçekleme',
    prompt: 'Bir küpün her ayrıtı 2 katına çıkarılırsa hacmi kaç katına çıkar?',
    options: ['2 katına', '4 katına', '6 katına', '8 katına'],
    correctLabel: '8 katına',
    explain: 'Hacim küp oranında büyür: 2³ = 8 katına çıkar.',
  },
];

// ======================================================
// PROCEDURAL GENERATORS (UNLIMITED UNIQUE QUESTIONS)
// ======================================================
function buildNetQuestion(band: GeometryGradeBand): QuizQuestion {
  const wantValid = Math.random() > 0.45;
  if (wantValid) {
    const base = VALID_NET_BASES[randInt(0, VALID_NET_BASES.length - 1)];
    const cells = transformNet(base.cells);
    const verified = analyzeCubeNet(cells);
    return {
      id: `net_v_${base.name}_${cells.map((c) => `${c.r}${c.c}`).join('')}`,
      gradeLabel: band === 'k' ? 'Anaokulu' : band === 'p1_4' ? '1–4. Sınıf' : band === 'h9_12' ? '9–12. Sınıf' : '5–8. Sınıf',
      unitLabel: 'Açınım & Küp',
      kind: 'net_tf',
      prompt: 'Bu açınım katlanınca kapalı bir küp oluşturur mu?',
      cells,
      correct: verified.isValidCube,
      explain: verified.isValidCube
        ? `Evet! Bu "${base.name}" açınımıdır ve 6 yüz çakışmadan kapanır.`
        : verified.message,
    };
  }
  const base = INVALID_NET_BASES[randInt(0, INVALID_NET_BASES.length - 1)];
  const cells = transformNet(base.cells);
  const verified = analyzeCubeNet(cells);
  return {
    id: `net_i_${base.name}_${cells.map((c) => `${c.r}${c.c}`).join('')}`,
    gradeLabel: band === 'k' ? 'Anaokulu' : band === 'p1_4' ? '1–4. Sınıf' : band === 'h9_12' ? '9–12. Sınıf' : '5–8. Sınıf',
    unitLabel: 'Açınım & Küp',
    kind: 'net_tf',
    prompt: 'Bu açınım katlanınca kapalı bir küp oluşturur mu?',
    cells,
    correct: verified.isValidCube,
    explain: verified.isValidCube
      ? 'Evet, bu geçerli bir açınımdır.'
      : `Hayır (${base.name}). ${base.reason}`,
  };
}

function buildVoxelCountQuestion(band: GeometryGradeBand): QuizQuestion {
  const cfg =
    band === 'k'
      ? { minB: 2, maxB: 4, maxH: 2, gLabel: 'Anaokulu' }
      : band === 'p1_4'
      ? { minB: 3, maxB: 5, maxH: 2, gLabel: '1–4. Sınıf' }
      : band === 'h9_12'
      ? { minB: 4, maxB: 7, maxH: 4, gLabel: '9–12. Sınıf' }
      : { minB: 3, maxB: 6, maxH: 3, gLabel: '5–8. Sınıf' };

  const voxels = generateRandomVoxels(cfg.minB, cfg.maxB, cfg.maxH, band !== 'h9_12');
  const total = voxels.length;
  const maxH = Math.max(...voxels.map((v) => v.y + 1));
  const roll = Math.random();

  if ((band === 'h9_12' && roll > 0.45) || (band !== 'k' && roll > 0.68)) {
    const sa = computeSurfaceArea(voxels);
    return {
      id: `sa_${total}_${sa}_${voxels[0].x}${voxels[0].z}`,
      gradeLabel: cfg.gLabel,
      unitLabel: 'Yüzey Alanı',
      kind: 'voxel_mc',
      prompt: 'Bu 3B blok yapısının (taban dahil) dış yüzey alanı kaç birim karedir?',
      voxels,
      options: makeNumericOptions(sa, 'br²', 2, 6),
      correctLabel: `${sa} br²`,
      explain: `Dışarıya bakan tüm yüzleri saydığımızda toplam ${sa} br² bulunur.`,
    };
  }

  if (band !== 'k' && roll > 0.38) {
    // How many more cubes to fill its bounding rectangular prism?
    const xs = voxels.map((v) => v.x);
    const ys = voxels.map((v) => v.y);
    const zs = voxels.map((v) => v.z);
    const dx = Math.max(...xs) - Math.min(...xs) + 1;
    const dy = Math.max(...ys) - Math.min(...ys) + 1;
    const dz = Math.max(...zs) - Math.min(...zs) + 1;
    const boxVol = dx * dy * dz;
    const missing = boxVol - total;
    if (missing > 0 && missing <= 40) {
      return {
        id: `fill_${dx}${dy}${dz}_${total}`,
        gradeLabel: cfg.gLabel,
        unitLabel: 'Prizmaya Tamamlama',
        kind: 'voxel_mc',
        prompt: `Bu yapıyı tam bir ${dx}×${dz}×${dy} dikdörtgen prizmaya tamamlamak için kaç blok daha gerekir?`,
        voxels,
        options: makeNumericOptions(missing, 'blok', 2, 1),
        correctLabel: `${missing} blok`,
        explain: `Tam prizma ${dx}×${dz}×${dy} = ${boxVol} blok eder. Şu an ${total} blok var → ${boxVol} − ${total} = ${missing}.`,
      };
    }
  }

  if (band === 'k' && roll > 0.5) {
    return {
      id: `tall_${total}_${maxH}`,
      gradeLabel: cfg.gLabel,
      unitLabel: 'Kat & Yükseklik',
      kind: 'voxel_mc',
      prompt: 'Bu yapıdaki en yüksek kule kaç blok yüksekliğindedir?',
      voxels,
      options: makeNumericOptions(maxH, 'kat', 1, 1),
      correctLabel: `${maxH} kat`,
      explain: `Üst üste konulan en uzun kulede ${maxH} blok var.`,
    };
  }

  return {
    id: `cnt_${total}_${maxH}_${voxels.map((v) => `${v.x}${v.y}`).slice(0, 4).join('')}`,
    gradeLabel: cfg.gLabel,
    unitLabel: 'Küp & Hacim',
    kind: 'voxel_mc',
    prompt:
      band === 'm5_8' || band === 'h9_12'
        ? 'Bu yapının toplam hacmi kaç birim küptür (br³)?'
        : 'Bu 3B yapıda toplam kaç tane blok vardır?',
    voxels,
    options: makeNumericOptions(total, band === 'm5_8' || band === 'h9_12' ? 'br³' : 'blok', 1, 1),
    correctLabel: `${total} ${band === 'm5_8' || band === 'h9_12' ? 'br³' : 'blok'}`,
    explain: `Tüm katlardaki blokları topladığımızda ${total} birim küp eder.`,
  };
}

function buildViewPickQuestion(band: GeometryGradeBand): QuizQuestion {
  const voxels = generateRandomVoxels(
    band === 'k' ? 2 : 3,
    band === 'h9_12' ? 6 : 5,
    band === 'k' ? 2 : 3,
    true
  );
  const allViews = computeOrthoViews(voxels);
  const candidateIds: OrthoViewId[] =
    band === 'k' || band === 'p1_4'
      ? ['front', 'top', 'right']
      : ['front', 'right', 'left', 'back', 'top'];
  const targetId = candidateIds[randInt(0, candidateIds.length - 1)];
  const target = allViews[targetId];
  const correctSig = gridSignature(target.grid);

  const distractors: number[][][] = [];
  const usedSigs = new Set<string>([correctSig]);

  // 1) Other real angles of same structure
  for (const oid of shuffle(['front', 'right', 'left', 'back', 'top', 'bottom'] as OrthoViewId[])) {
    if (oid === targetId) continue;
    const g = allViews[oid].grid;
    const sig = gridSignature(g);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractors.push(g);
    }
    if (distractors.length >= 3) break;
  }

  // 2) Mirror transformations if still fewer than 3 distractors
  for (const variant of [mirrorGridH(target.grid), mirrorGridV(target.grid)]) {
    if (distractors.length >= 3) break;
    const sig = gridSignature(variant);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractors.push(variant);
    }
  }

  // 3) Guaranteed unique modified grids by toggling 1 cell
  let guard = 0;
  while (distractors.length < 3 && guard < 40) {
    guard += 1;
    const clone = target.grid.map((r) => [...r]);
    const rr = randInt(1, GRID_SIZE - 1);
    const cc = randInt(1, GRID_SIZE - 2);
    clone[rr][cc] = clone[rr][cc] > 0 ? 0 : 1;
    const sig = gridSignature(clone);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractors.push(clone);
    }
  }

  const labelMap: Record<OrthoViewId, string> = {
    front: 'Önden',
    back: 'Arkadan',
    right: 'Sağdan',
    left: 'Soldan',
    top: 'Üstten',
    bottom: 'Alttan',
  };

  const optionGrids = shuffle([
    { id: 'ok', grid: target.grid, isCorrect: true },
    ...distractors.slice(0, 3).map((g, i) => ({ id: `d_${i}`, grid: g, isCorrect: false })),
  ]);

  return {
    id: `vp_${targetId}_${correctSig.slice(0, 14)}_${voxels.length}`,
    gradeLabel: band === 'k' ? 'Anaokulu' : band === 'p1_4' ? '1–4. Sınıf' : band === 'h9_12' ? '9–12. Sınıf' : '5–8. Sınıf',
    unitLabel: `${labelMap[targetId]} Görünüm`,
    kind: 'view_pick',
    prompt: `Bu 3B yapının ${labelMap[targetId]} görünümü hangisidir? (Sürükleyip döndürebilirsin!)`,
    voxels,
    targetView: targetId,
    optionGrids,
    explain: `${labelMap[targetId]} bakıldığında ${target.squareCount} karelik siluet görünür.`,
  };
}

function buildConceptQuestion(band: GeometryGradeBand, unit: GeometryUnitId): QuizQuestion | null {
  let pool = STATIC_CONCEPTS;
  if (band !== 'all') pool = pool.filter((q) => q.band === band);
  if (unit !== 'all') pool = pool.filter((q) => q.unit === unit);
  if (pool.length === 0) return null;
  const pick = pool[randInt(0, pool.length - 1)];
  return {
    id: pick.id,
    gradeLabel: pick.gradeLabel,
    unitLabel: pick.unitLabel,
    kind: 'concept_mc',
    badge: pick.badge,
    prompt: pick.prompt,
    options: shuffle(pick.options),
    correctLabel: pick.correctLabel,
    explain: pick.explain,
  };
}

// Dynamic random cube/prism volume & surface-area generator for infinite practice
function buildDynamicFormulaQuestion(band: GeometryGradeBand): QuizQuestion {
  const effective = band === 'all' ? (['p1_4', 'm5_8', 'h9_12'][randInt(0, 2)] as GeometryGradeBand) : band;

  if (effective === 'k') {
    const cubes = randInt(2, 6);
    const faces = cubes === 1 ? 6 : cubes * 6;
    return {
      id: `dyn_k_${cubes}`,
      gradeLabel: 'Anaokulu',
      unitLabel: 'Küp Sayma',
      kind: 'concept_mc',
      badge: `${cubes} Adet Küp`,
      prompt: `Masada ${cubes} ayrı küp varsa toplam kaç tane kare yüz görürüz (tüm yüzler sayılırsa)?`,
      options: makeNumericOptions(faces, 'yüz', 3, 6),
      correctLabel: `${faces} yüz`,
      explain: `Her küpün 6 yüzü var: ${cubes} × 6 = ${faces} yüz.`,
    };
  }

  if (effective === 'p1_4') {
    const a = randInt(2, 6);
    const b = randInt(2, 5);
    const usePerim = Math.random() > 0.5;
    if (usePerim) {
      const p = 2 * (a + b);
      return {
        id: `dyn_p_perim_${a}_${b}`,
        gradeLabel: '1–4. Sınıf',
        unitLabel: 'Çevre',
        kind: 'concept_mc',
        badge: `${a} cm × ${b} cm`,
        prompt: `Kenarları ${a} cm ve ${b} cm olan dikdörtgenin çevresi kaç cm’dir?`,
        options: makeNumericOptions(p, 'cm', 2, 4),
        correctLabel: `${p} cm`,
        explain: `Çevre = 2 × (${a} + ${b}) = ${p} cm.`,
      };
    }
    const area = a * b;
    return {
      id: `dyn_p_area_${a}_${b}`,
      gradeLabel: '1–4. Sınıf',
      unitLabel: 'Alan',
      kind: 'concept_mc',
      badge: `${a} br × ${b} br`,
      prompt: `Tabanında ${a}×${b} tane birim kare olan dikdörtgenin alanı kaç br²’dir?`,
      options: makeNumericOptions(area, 'br²', 2, 4),
      correctLabel: `${area} br²`,
      explain: `Alan = ${a} × ${b} = ${area} br².`,
    };
  }

  if (effective === 'h9_12') {
    const a = randInt(2, 7);
    const b = randInt(2, 6);
    const c = randInt(2, 5);
    if (Math.random() > 0.5) {
      const sa = 2 * (a * b + a * c + b * c);
      return {
        id: `dyn_h_sa_${a}_${b}_${c}`,
        gradeLabel: '9–12. Sınıf',
        unitLabel: 'Yüzey Alanı',
        kind: 'concept_mc',
        badge: `${a} × ${b} × ${c} Prizma`,
        prompt: `Ayrıtları ${a}, ${b} ve ${c} cm olan dikdörtgenler prizmasının toplam yüzey alanı kaç cm²’dir?`,
        options: makeNumericOptions(sa, 'cm²', 6, 12),
        correctLabel: `${sa} cm²`,
        explain: `A = 2(${a}·${b} + ${a}·${c} + ${b}·${c}) = 2(${a * b + a * c + b * c}) = ${sa} cm².`,
      };
    }
    const vol = a * b * c;
    return {
      id: `dyn_h_vol_${a}_${b}_${c}`,
      gradeLabel: '9–12. Sınıf',
      unitLabel: 'Hacim',
      kind: 'concept_mc',
      badge: `${a} × ${b} × ${c} Prizma`,
      prompt: `Ayrıtları ${a}, ${b} ve ${c} cm olan dikdörtgenler prizmasının hacmi kaç cm³’tür?`,
      options: makeNumericOptions(vol, 'cm³', 6, 8),
      correctLabel: `${vol} cm³`,
      explain: `V = ${a} × ${b} × ${c} = ${vol} cm³.`,
    };
  }

  // Ortaokul 5–8
  const a = randInt(2, 6);
  const b = randInt(2, 5);
  const c = randInt(2, 4);
  if (Math.random() > 0.45) {
    const vol = a * b * c;
    return {
      id: `dyn_m_vol_${a}_${b}_${c}`,
      gradeLabel: '5–8. Sınıf',
      unitLabel: 'Hacim',
      kind: 'concept_mc',
      badge: `${a} × ${b} × ${c} br`,
      prompt: `Ayrıtları ${a} br, ${b} br ve ${c} br olan dikdörtgenler prizması kaç birim küp alır?`,
      options: makeNumericOptions(vol, 'br³', 4, 6),
      correctLabel: `${vol} br³`,
      explain: `Hacim = ${a} × ${b} × ${c} = ${vol} br³.`,
    };
  }
  const edge = randInt(2, 8);
  const sa = 6 * edge * edge;
  return {
    id: `dyn_m_csa_${edge}`,
    gradeLabel: '5–8. Sınıf',
    unitLabel: 'Yüzey Alanı',
    kind: 'concept_mc',
    badge: `Küp (a = ${edge} cm)`,
    prompt: `Bir ayrıtı ${edge} cm olan küpün toplam yüzey alanı kaç cm²’dir?`,
    options: makeNumericOptions(sa, 'cm²', 6, 24),
    correctLabel: `${sa} cm²`,
    explain: `6 × ${edge}² = 6 × ${edge * edge} = ${sa} cm².`,
  };
}

export function generateGeometryQuestion(
  band: GeometryGradeBand,
  unit: GeometryUnitId,
  recentIds: string[]
): QuizQuestion {
  const recentSet = new Set(recentIds);

  for (let attempt = 0; attempt < 18; attempt++) {
    let q: QuizQuestion;

    if (unit === 'nets') {
      q = Math.random() > 0.22 ? buildNetQuestion(band) : buildConceptQuestion(band, 'nets') ?? buildNetQuestion(band);
    } else if (unit === 'views') {
      q = Math.random() > 0.15 ? buildViewPickQuestion(band) : buildConceptQuestion(band, 'views') ?? buildViewPickQuestion(band);
    } else if (unit === 'counting') {
      q = Math.random() > 0.3 ? buildVoxelCountQuestion(band) : buildDynamicFormulaQuestion(band);
    } else if (unit === 'surface') {
      const r = Math.random();
      if (r < 0.45) q = buildConceptQuestion(band, 'surface') ?? buildDynamicFormulaQuestion(band);
      else if (r < 0.78) q = buildDynamicFormulaQuestion(band);
      else q = buildVoxelCountQuestion(band);
    } else {
      // ALL UNITS: balanced variety!
      const r = Math.random();
      if (r < 0.26) q = buildNetQuestion(band);
      else if (r < 0.52) q = buildViewPickQuestion(band);
      else if (r < 0.76) q = buildVoxelCountQuestion(band);
      else if (r < 0.90) q = buildConceptQuestion(band, 'all') ?? buildDynamicFormulaQuestion(band);
      else q = buildDynamicFormulaQuestion(band);
    }

    if (!recentSet.has(q.id) || attempt === 17) {
      return q;
    }
  }

  return buildVoxelCountQuestion(band);
}
