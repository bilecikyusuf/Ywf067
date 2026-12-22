export const GRID_SIZE = 5;
export const MAX_HEIGHT = 5;

export interface Voxel {
  x: number; // 0..4 (left -> right)
  y: number; // 0..4 (bottom -> top)
  z: number; // 0..4 (back -> front, z=4 is front/ÖN)
}

export function voxelKey(v: Voxel): string {
  return `${v.x},${v.y},${v.z}`;
}

export function parseVoxelKey(key: string): Voxel {
  const [x, y, z] = key.split(',').map(Number);
  return { x, y, z };
}

export interface PresetShape {
  id: string;
  label: string;
  voxels: Voxel[];
  taskPrompt: string;
}

export const PRESET_SHAPES: PresetShape[] = [
  {
    id: 'l_tower',
    label: 'L Kule (Örnek)',
    taskPrompt: 'Üstten görünümde kaç kare var? Bu sayı küp sayısını verir mi?',
    voxels: [
      { x: 1, y: 0, z: 1 },
      { x: 1, y: 0, z: 2 },
      { x: 1, y: 0, z: 3 },
      { x: 2, y: 0, z: 3 },
      { x: 3, y: 0, z: 3 },
      { x: 1, y: 1, z: 3 },
      { x: 1, y: 2, z: 3 },
    ],
  },
  {
    id: 'stairs',
    label: 'Merdiven',
    taskPrompt: 'Sağdan ve soldan görünümler birbirinin aynısı mı?',
    voxels: [
      { x: 1, y: 0, z: 1 },
      { x: 1, y: 0, z: 2 },
      { x: 1, y: 0, z: 3 },
      { x: 2, y: 0, z: 1 },
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 0, z: 3 },
      { x: 1, y: 1, z: 2 },
      { x: 1, y: 1, z: 3 },
      { x: 2, y: 1, z: 2 },
      { x: 2, y: 1, z: 3 },
      { x: 1, y: 2, z: 3 },
      { x: 2, y: 2, z: 3 },
    ],
  },
  {
    id: 't_block',
    label: 'T Blok',
    taskPrompt: 'Önden görünüm ile arkadan görünüm hangi yönüyle farklı?',
    voxels: [
      { x: 2, y: 0, z: 1 },
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 0, z: 3 },
      { x: 1, y: 0, z: 3 },
      { x: 3, y: 0, z: 3 },
      { x: 2, y: 1, z: 2 },
      { x: 2, y: 1, z: 3 },
    ],
  },
  {
    id: 'arch',
    label: 'Kemer',
    taskPrompt: 'Bu yapıyı bozmadan içine en fazla kaç küp daha saklanabilir?',
    voxels: [
      { x: 1, y: 0, z: 2 },
      { x: 1, y: 1, z: 2 },
      { x: 1, y: 2, z: 2 },
      { x: 2, y: 2, z: 2 },
      { x: 3, y: 2, z: 2 },
      { x: 3, y: 1, z: 2 },
      { x: 3, y: 0, z: 2 },
    ],
  },
  {
    id: 'pyramid',
    label: 'Piramit',
    taskPrompt: 'Tüm yan görünümler aynı şekli veriyor mu?',
    voxels: [
      { x: 1, y: 0, z: 1 }, { x: 2, y: 0, z: 1 }, { x: 3, y: 0, z: 1 },
      { x: 1, y: 0, z: 2 }, { x: 2, y: 0, z: 2 }, { x: 3, y: 0, z: 2 },
      { x: 1, y: 0, z: 3 }, { x: 2, y: 0, z: 3 }, { x: 3, y: 0, z: 3 },
      { x: 2, y: 1, z: 2 },
    ],
  },
];

export type OrthoViewId = 'top' | 'front' | 'right' | 'bottom' | 'back' | 'left';

export interface OrthoViewData {
  id: OrthoViewId;
  title: string;
  dotColor: string;
  note?: string;
  grid: number[][]; // 0 = empty, >0 = column count (for top/bottom) or 1 (for sides)
  squareCount: number;
}

export function computeOrthoViews(voxels: Voxel[]): Record<OrthoViewId, OrthoViewData> {
  const emptyGrid = () => Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
  const top = emptyGrid();
  const bottom = emptyGrid();
  const front = emptyGrid();
  const back = emptyGrid();
  const right = emptyGrid();
  const left = emptyGrid();

  for (const v of voxels) {
    if (v.x < 0 || v.x >= GRID_SIZE || v.y < 0 || v.y >= MAX_HEIGHT || v.z < 0 || v.z >= GRID_SIZE) {
      continue;
    }
    // Top view: row = z (back z=0 at top, front z=4 at bottom), col = x
    top[v.z][v.x] += 1;
    // Bottom view: vertical mirror of top (front z=4 at top, back z=0 at bottom)
    bottom[GRID_SIZE - 1 - v.z][v.x] += 1;
    // Front view (looking from +z): row = 4-y (top y=4 at row 0), col = x
    front[GRID_SIZE - 1 - v.y][v.x] = 1;
    // Back view (looking from -z): row = 4-y, col = 4-x
    back[GRID_SIZE - 1 - v.y][GRID_SIZE - 1 - v.x] = 1;
    // Right view (looking from +x): row = 4-y, col = 4-z (front z=4 on left)
    right[GRID_SIZE - 1 - v.y][GRID_SIZE - 1 - v.z] = 1;
    // Left view (looking from -x): row = 4-y, col = z (back z=0 on left)
    left[GRID_SIZE - 1 - v.y][v.z] = 1;
  }

  const countFilled = (g: number[][]) =>
    g.reduce((acc, row) => acc + row.filter((c) => c > 0).length, 0);

  return {
    top: {
      id: 'top',
      title: 'Üstten',
      dotColor: '#10b981',
      note: 'alt kenar: ön',
      grid: top,
      squareCount: countFilled(top),
    },
    front: {
      id: 'front',
      title: 'Önden',
      dotColor: '#7c3aed',
      grid: front,
      squareCount: countFilled(front),
    },
    right: {
      id: 'right',
      title: 'Sağdan',
      dotColor: '#d97706',
      grid: right,
      squareCount: countFilled(right),
    },
    bottom: {
      id: 'bottom',
      title: 'Alttan',
      dotColor: '#ec4899',
      note: 'üst kenar: ön',
      grid: bottom,
      squareCount: countFilled(bottom),
    },
    back: {
      id: 'back',
      title: 'Arkadan',
      dotColor: '#0f766e',
      grid: back,
      squareCount: countFilled(back),
    },
    left: {
      id: 'left',
      title: 'Soldan',
      dotColor: '#2563eb',
      grid: left,
      squareCount: countFilled(left),
    },
  };
}

// ======================================================
// CUBE NET (AÇINIM / KAPANAN KÜP) VALIDATION & HINGE TREE
// ======================================================
export const NET_GRID = 6;

export interface NetCell {
  r: number;
  c: number;
}

export function netKey(r: number, c: number): string {
  return `${r},${c}`;
}

export interface NetPreset {
  id: string;
  label: string;
  cells: NetCell[];
  valid: boolean;
}

export const NET_PRESETS: NetPreset[] = [
  {
    id: 'cross',
    label: 'Haç Açınımı',
    valid: true,
    cells: [
      { r: 1, c: 2 },
      { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 }, { r: 2, c: 4 },
      { r: 3, c: 2 },
    ],
  },
  {
    id: 't_net',
    label: 'T Açınımı',
    valid: true,
    cells: [
      { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 },
      { r: 2, c: 2 },
      { r: 3, c: 2 }, { r: 3, c: 1 },
    ],
  },
  {
    id: 'stairs_net',
    label: 'Merdiven',
    valid: true,
    cells: [
      { r: 1, c: 1 }, { r: 1, c: 2 },
      { r: 2, c: 2 }, { r: 2, c: 3 },
      { r: 3, c: 3 }, { r: 3, c: 4 },
    ],
  },
  {
    id: 'z_net',
    label: 'Z Açınımı',
    valid: true,
    cells: [
      { r: 1, c: 1 }, { r: 1, c: 2 },
      { r: 2, c: 2 },
      { r: 3, c: 2 },
      { r: 4, c: 2 }, { r: 4, c: 3 },
    ],
  },
  {
    id: 'invalid_u',
    label: 'Hatalı (Çakışan)',
    valid: false,
    cells: [
      { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 },
      { r: 2, c: 1 }, { r: 2, c: 3 },
      { r: 3, c: 2 },
    ],
  },
];

export type Dir2D = 'N' | 'S' | 'E' | 'W';

export interface NetTreeNode {
  key: string;
  r: number;
  c: number;
  dirFromParent: Dir2D | null;
  normalKey: string;
  collides: boolean;
  children: NetTreeNode[];
}

export interface NetAnalysis {
  connected: boolean;
  count: number;
  isValidCube: boolean;
  hasCollision: boolean;
  message: string;
  root: NetTreeNode | null;
}

type Vec3 = [number, number, number];

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function neg(a: Vec3): Vec3 {
  return [-a[0] || 0, -a[1] || 0, -a[2] || 0];
}

function vKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

interface Orientation {
  n: Vec3; // face outward normal (starts as [0, 1, 0])
  e: Vec3; // direction of +col
  s: Vec3; // direction of +row
}

function rollOrientation(o: Orientation, dir: Dir2D): Orientation {
  // Fold neighbor UP by 90 degrees around the shared edge
  if (dir === 'E') {
    // Old +col becomes +normal, old +normal becomes -col
    return { n: neg(o.e), e: o.n, s: o.s };
  }
  if (dir === 'W') {
    return { n: o.e, e: neg(o.n), s: o.s };
  }
  if (dir === 'S') {
    return { n: neg(o.s), e: o.e, s: o.n };
  }
  // dir === 'N'
  return { n: o.s, e: o.e, s: neg(o.n) };
}

export function analyzeCubeNet(cells: NetCell[]): NetAnalysis {
  const count = cells.length;
  if (count === 0) {
    return {
      connected: false,
      count: 0,
      isValidCube: false,
      hasCollision: false,
      message: 'Karelere dokunarak birbirine yapışık 6 yüz yerleştir.',
      root: null,
    };
  }

  const cellMap = new Map<string, NetCell>();
  cells.forEach((cell) => cellMap.set(netKey(cell.r, cell.c), cell));

  // Pick central-most cell as base face
  const sorted = [...cells].sort((a, b) => {
    const da = Math.abs(a.r - 2.5) + Math.abs(a.c - 2.5);
    const db = Math.abs(b.r - 2.5) + Math.abs(b.c - 2.5);
    return da - db;
  });
  const start = sorted[0];
  const startKey = netKey(start.r, start.c);

  const visited = new Set<string>([startKey]);
  const usedNormals = new Set<string>();
  let hasCollision = false;

  const startOrient: Orientation = { n: [0, 1, 0], e: [1, 0, 0], s: [0, 0, 1] };
  usedNormals.add(vKey(startOrient.n));

  const root: NetTreeNode = {
    key: startKey,
    r: start.r,
    c: start.c,
    dirFromParent: null,
    normalKey: vKey(startOrient.n),
    collides: false,
    children: [],
  };

  const queue: { node: NetTreeNode; orient: Orientation }[] = [{ node: root, orient: startOrient }];
  const DIRS: { dir: Dir2D; dr: number; dc: number }[] = [
    { dir: 'E', dr: 0, dc: 1 },
    { dir: 'W', dr: 0, dc: -1 },
    { dir: 'S', dr: 1, dc: 0 },
    { dir: 'N', dr: -1, dc: 0 },
  ];

  // Keep cross helper used for sanity check if ever extended
  void cross;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of DIRS) {
      const nr = cur.node.r + d.dr;
      const nc = cur.node.c + d.dc;
      const k = netKey(nr, nc);
      if (!cellMap.has(k) || visited.has(k)) continue;
      visited.add(k);
      const nextOrient = rollOrientation(cur.orient, d.dir);
      const nk = vKey(nextOrient.n);
      const collides = usedNormals.has(nk);
      if (collides) hasCollision = true;
      usedNormals.add(nk);

      const child: NetTreeNode = {
        key: k,
        r: nr,
        c: nc,
        dirFromParent: d.dir,
        normalKey: nk,
        collides,
        children: [],
      };
      cur.node.children.push(child);
      queue.push({ node: child, orient: nextOrient });
    }
  }

  const connected = visited.size === count;

  if (!connected) {
    return {
      connected: false,
      count,
      isValidCube: false,
      hasCollision,
      message: 'Tüm kareler kenarlarından birbirine yapışık olmalı!',
      root,
    };
  }
  if (count < 6) {
    return {
      connected: true,
      count,
      isValidCube: false,
      hasCollision,
      message: `Küp için ${6 - count} kare daha eklemelisin.`,
      root,
    };
  }
  if (count > 6) {
    return {
      connected: true,
      count,
      isValidCube: false,
      hasCollision: true,
      message: `Fazla kare var! Küp için tam 6 kare gerekir (şu an ${count}).`,
      root,
    };
  }
  if (hasCollision) {
    return {
      connected: true,
      count,
      isValidCube: false,
      hasCollision: true,
      message: 'Katlandığında bazı yüzler üst üste biniyor. Bir kareyi başka yere taşı!',
      root,
    };
  }

  return {
    connected: true,
    count: 6,
    isValidCube: true,
    hasCollision: false,
    message: 'Harika! Bu açınım katlanınca kusursuz bir kapalı küp oluşturuyor.',
    root,
  };
}
