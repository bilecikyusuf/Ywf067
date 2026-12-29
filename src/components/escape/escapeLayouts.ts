import * as THREE from 'three';
import type { EscapeLayoutType } from './escapeRooms';

export interface WalkZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilH: number;
}

export interface WallSegment {
  x: number;
  z: number;
  len: number;
  rotY: number;
  h: number;
}

export interface PropPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface EscapeLayoutSpec {
  type: EscapeLayoutType;
  label: string;
  zones: WalkZone[];
  walls: WallSegment[];
  arches: PropPlacement[];
  spawn: { x: number; z: number; yaw: number };
  door: PropPlacement;
  doorPad: PropPlacement;
  safe: PropPlacement;
  chest: PropPlacement;
  center: PropPlacement;
  wallClue: PropPlacement;
  clock: PropPlacement;
  shelf: PropPlacement;
  chair: PropPlacement;
  window: PropPlacement;
  lanterns: { x: number; y: number; z: number }[];
  sconces: PropPlacement[];
  battery: { x: number; y: number; z: number };
  pillars?: { x: number; z: number; r: number; h: number }[];
  rug: { x: number; z: number; scaleX: number; scaleZ: number };
}

/**
 * Clamp a player XZ point smoothly into the union of walkable rectangular zones
 * so players can walk freely through long corridors, turn corners in L-halls,
 * and pass cleanly through arched doorways without clipping through walls.
 */
export function resolvePlayerPosition(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
  zones: WalkZone[],
  pillars: { x: number; z: number; r: number }[] = [],
  margin = 0.58
): { x: number; z: number } {
  const insideAny = (x: number, z: number) =>
    zones.some(
      (zn) =>
        x >= zn.minX + margin &&
        x <= zn.maxX - margin &&
        z >= zn.minZ + margin &&
        z <= zn.maxZ - margin
    );

  let rx = curX;
  let rz = curZ;

  if (insideAny(nextX, nextZ)) {
    rx = nextX;
    rz = nextZ;
  } else if (insideAny(nextX, curZ)) {
    rx = nextX;
  } else if (insideAny(curX, nextZ)) {
    rz = nextZ;
  }

  for (const p of pillars) {
    const dx = rx - p.x;
    const dz = rz - p.z;
    const d = Math.hypot(dx, dz);
    const minDist = p.r + margin;
    if (d < minDist && d > 0.0001) {
      rx = p.x + (dx / d) * minDist;
      rz = p.z + (dz / d) * minDist;
    }
  }

  return { x: rx, z: rz };
}

function makeRoomBoxWalls(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  h: number
): WallSegment[] {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  return [
    { x: cx, z: minZ, len: w, rotY: 0, h },
    { x: cx, z: maxZ, len: w, rotY: Math.PI, h },
    { x: minX, z: cz, len: d, rotY: Math.PI / 2, h },
    { x: maxX, z: cz, len: d, rotY: -Math.PI / 2, h },
  ];
}

export function buildEscapeLayout(type: EscapeLayoutType, flipX: number): EscapeLayoutSpec {
  if (type === 'corridor') {
    const h = 3.95;
    const zones: WalkZone[] = [
      // Long main hallway (5.6m x 21m)
      { minX: -2.8, maxX: 2.8, minZ: -11.4, maxZ: 9.6, ceilH: h },
      // Side study alcove connected on the west side
      { minX: -6.2, maxX: -2.8, minZ: -1.6, maxZ: 3.4, ceilH: 3.55 },
    ];
    const walls: WallSegment[] = [
      // North & South ends of corridor
      { x: 0, z: -11.4, len: 5.6, rotY: 0, h },
      { x: 0, z: 9.6, len: 5.6, rotY: Math.PI, h },
      // East full wall
      { x: 2.8, z: -0.9, len: 21.0, rotY: -Math.PI / 2, h },
      // West wall split cleanly around alcove opening [-1.6, 3.4]
      { x: -2.8, z: -6.5, len: 9.8, rotY: Math.PI / 2, h },
      { x: -2.8, z: 6.5, len: 6.2, rotY: Math.PI / 2, h },
      // Alcove interior walls
      { x: -4.5, z: -1.6, len: 3.4, rotY: 0, h: 3.55 },
      { x: -4.5, z: 3.4, len: 3.4, rotY: Math.PI, h: 3.55 },
      { x: -6.2, z: 0.9, len: 5.0, rotY: Math.PI / 2, h: 3.55 },
      // Header lintel above alcove entrance
      { x: -2.8, z: 0.9, len: 5.0, rotY: Math.PI / 2, h: 0.4 },
    ];
    return {
      type,
      label: 'Uzun Koridor',
      zones,
      walls,
      arches: [
        { x: 0, y: 0, z: 4.8, rotY: 0 },
        { x: 0, y: 0, z: -3.2, rotY: 0 },
        { x: 0, y: 0, z: -7.8, rotY: 0 },
      ],
      spawn: { x: 0, z: 8.2, yaw: 0 },
      door: { x: 0, y: 0, z: -11.3, rotY: 0 },
      doorPad: { x: 1.55, y: 1.55, z: -11.28, rotY: 0 },
      safe: { x: -1.85, y: 1.45, z: -11.24, rotY: 0 },
      chest: { x: 1.75, y: 0, z: -8.6, rotY: -0.35 },
      center: { x: -4.6, y: 0, z: 0.9, rotY: Math.PI / 2 },
      wallClue: { x: -6.12, y: 2.05, z: 0.9, rotY: Math.PI / 2 },
      clock: { x: 2.38, y: 0, z: -5.4, rotY: -Math.PI / 2 },
      shelf: { x: 2.48, y: 0, z: 2.2, rotY: -Math.PI / 2 },
      chair: { x: -1.75, y: 0, z: 6.2, rotY: 2.2 },
      window: { x: 2.72, y: 2.15, z: -1.2, rotY: -Math.PI / 2 },
      lanterns: [
        { x: 0, y: 3.45, z: 5.5 },
        { x: 0, y: 3.45, z: -4.5 },
      ],
      sconces: [
        { x: 2.72, y: 2.05, z: 5.8, rotY: -Math.PI / 2 },
        { x: -2.72, y: 2.05, z: -5.6, rotY: Math.PI / 2 },
        { x: -2.72, y: 2.05, z: -9.8, rotY: Math.PI / 2 },
      ],
      battery: { x: 1.7, y: 0, z: 0.6 },
      rug: { x: 0, z: 1.0, scaleX: 0.72, scaleZ: 2.6 },
    };
  }

  if (type === 'l-hall') {
    const h = 3.9;
    const zones: WalkZone[] = [
      // South entry wing going North
      { minX: 4.0, maxX: 9.6, minZ: 0.4, maxZ: 9.2, ceilH: h },
      // East-West long upper hallway
      { minX: -5.6, maxX: 9.6, minZ: -5.2, maxZ: 0.4, ceilH: h },
    ];
    const walls: WallSegment[] = [
      // Upper hallway North wall
      { x: 2.0, z: -5.2, len: 15.2, rotY: 0, h },
      // Upper hallway West end wall
      { x: -5.6, z: -2.4, len: 5.6, rotY: Math.PI / 2, h },
      // Upper hallway South wall (stopping at corner x=4.0)
      { x: -0.8, z: 0.4, len: 9.6, rotY: Math.PI, h },
      // Entry wing East wall (continuous with upper hall East end!)
      { x: 9.6, z: 2.0, len: 14.4, rotY: -Math.PI / 2, h },
      // Entry wing West wall
      { x: 4.0, z: 4.8, len: 8.8, rotY: Math.PI / 2, h },
      // Entry wing South wall
      { x: 6.8, z: 9.2, len: 5.6, rotY: Math.PI, h },
    ];
    return {
      type,
      label: 'L-Koridor',
      zones,
      walls,
      arches: [
        { x: 6.8, y: 0, z: 4.0, rotY: 0 },
        { x: 0.2, y: 0, z: -2.4, rotY: Math.PI / 2 },
      ],
      spawn: { x: 6.8, z: 7.8, yaw: 0 },
      door: { x: -2.8, y: 0, z: -5.1, rotY: 0 },
      doorPad: { x: -1.25, y: 1.55, z: -5.08, rotY: 0 },
      safe: { x: -4.45, y: 1.45, z: -5.04, rotY: 0 },
      chest: { x: -4.3, y: 0, z: -0.9, rotY: 2.4 },
      center: { x: 2.2, y: 0, z: -2.4, rotY: 0 },
      wallClue: { x: 6.8, y: 2.05, z: -5.12, rotY: 0 },
      clock: { x: 9.16, y: 0, z: 2.8, rotY: -Math.PI / 2 },
      shelf: { x: 4.32, y: 0, z: 5.2, rotY: Math.PI / 2 },
      chair: { x: 8.2, y: 0, z: -1.6, rotY: -2.2 },
      window: { x: 9.52, y: 2.15, z: 5.8, rotY: -Math.PI / 2 },
      lanterns: [
        { x: 6.8, y: 3.4, z: 2.0 },
        { x: -1.2, y: 3.4, z: -2.4 },
      ],
      sconces: [
        { x: 9.52, y: 2.05, z: -2.4, rotY: -Math.PI / 2 },
        { x: -5.52, y: 2.05, z: -2.4, rotY: Math.PI / 2 },
        { x: 1.8, y: 2.05, z: 0.32, rotY: Math.PI },
      ],
      battery: { x: 8.2, y: 0, z: 4.2 },
      rug: { x: 6.8, z: 4.8, scaleX: 0.72, scaleZ: 1.2 },
    };
  }

  if (type === 'suite') {
    const hFront = 3.95;
    const hBack = 4.35;
    const zones: WalkZone[] = [
      // Front study chamber
      { minX: -5.2, maxX: 5.2, minZ: 1.4, maxZ: 9.0, ceilH: hFront },
      // Connecting doorway threshold
      { minX: -1.5, maxX: 1.5, minZ: 0.0, maxZ: 1.4, ceilH: 3.2 },
      // Back ritual/vault chamber
      { minX: -5.8, maxX: 5.8, minZ: -8.4, maxZ: 0.0, ceilH: hBack },
    ];
    const walls: WallSegment[] = [
      // Front room walls
      { x: 0, z: 9.0, len: 10.4, rotY: Math.PI, h: hFront },
      { x: -5.2, z: 5.2, len: 7.6, rotY: Math.PI / 2, h: hFront },
      { x: 5.2, z: 5.2, len: 7.6, rotY: -Math.PI / 2, h: hFront },
      // Partition wall on front side (leaving doorway x: [-1.5, 1.5])
      { x: -3.35, z: 1.4, len: 3.7, rotY: 0, h: hFront },
      { x: 3.35, z: 1.4, len: 3.7, rotY: 0, h: hFront },
      // Doorway side jambs
      { x: -1.5, z: 0.7, len: 1.4, rotY: Math.PI / 2, h: hBack },
      { x: 1.5, z: 0.7, len: 1.4, rotY: -Math.PI / 2, h: hBack },
      // Back room walls
      { x: 0, z: -8.4, len: 11.6, rotY: 0, h: hBack },
      { x: -5.8, z: -4.2, len: 8.4, rotY: Math.PI / 2, h: hBack },
      { x: 5.8, z: -4.2, len: 8.4, rotY: -Math.PI / 2, h: hBack },
      // Partition wall on back side
      { x: -3.65, z: 0.0, len: 4.3, rotY: Math.PI, h: hBack },
      { x: 3.65, z: 0.0, len: 4.3, rotY: Math.PI, h: hBack },
    ];
    return {
      type,
      label: 'Çift Odalı Suit',
      zones,
      walls,
      arches: [{ x: 0, y: 0, z: 0.7, rotY: 0 }],
      spawn: { x: 0, z: 7.4, yaw: 0 },
      door: { x: 0, y: 0, z: -8.3, rotY: 0 },
      doorPad: { x: 1.6, y: 1.55, z: -8.28, rotY: 0 },
      safe: { x: -3.1 * flipX, y: 1.45, z: -8.24, rotY: 0 },
      chest: { x: 3.3 * flipX, y: 0, z: -4.5, rotY: flipX > 0 ? -0.45 : 0.45 },
      center: { x: 0, y: 0, z: 4.6, rotY: 0 },
      wallClue: { x: -5.12, y: 2.08, z: 5.2, rotY: Math.PI / 2 },
      clock: { x: 4.4, y: 0, z: -7.95, rotY: 0 },
      shelf: { x: 4.9, y: 0, z: 5.2, rotY: -Math.PI / 2 },
      chair: { x: -3.5, y: 0, z: -3.6, rotY: 1.6 },
      window: { x: -5.72, y: 2.25, z: -4.0, rotY: Math.PI / 2 },
      lanterns: [
        { x: 0, y: 3.45, z: 5.2 },
        { x: 0, y: 3.85, z: -4.2 },
      ],
      sconces: [
        { x: -2.2, y: 2.05, z: 1.48, rotY: 0 },
        { x: 2.2, y: 2.05, z: 1.48, rotY: 0 },
        { x: 5.72, y: 2.15, z: -4.2, rotY: -Math.PI / 2 },
      ],
      battery: { x: -3.2, y: 0, z: 7.1 },
      rug: { x: 0, z: -4.2, scaleX: 1.35, scaleZ: 1.1 },
    };
  }

  if (type === 'atrium') {
    const h = 5.6;
    const zones: WalkZone[] = [{ minX: -7.0, maxX: 7.0, minZ: -7.8, maxZ: 7.8, ceilH: h }];
    const walls = makeRoomBoxWalls(-7.0, 7.0, -7.8, 7.8, h);
    return {
      type,
      label: 'Yüksek Salon',
      zones,
      walls,
      arches: [],
      spawn: { x: 0, z: 6.1, yaw: 0 },
      door: { x: 0, y: 0, z: -7.7, rotY: 0 },
      doorPad: { x: 1.7, y: 1.55, z: -7.68, rotY: 0 },
      safe: { x: -3.8 * flipX, y: 1.45, z: -7.64, rotY: 0 },
      chest: { x: 4.1 * flipX, y: 0, z: -3.2, rotY: flipX > 0 ? -0.5 : 0.5 },
      center: { x: 0, y: 0, z: -1.1, rotY: 0 },
      wallClue: { x: -6.92, y: 2.3, z: -0.8, rotY: Math.PI / 2 },
      clock: { x: 5.3, y: 0, z: -7.35, rotY: 0 },
      shelf: { x: 6.68, y: 0, z: -0.2, rotY: -Math.PI / 2 },
      chair: { x: -4.6, y: 0, z: 3.4, rotY: 2.1 },
      window: { x: 6.92, y: 2.8, z: 2.8, rotY: -Math.PI / 2 },
      lanterns: [
        { x: 0, y: 4.85, z: -2.2 },
        { x: 0, y: 4.85, z: 3.2 },
      ],
      sconces: [
        { x: -6.92, y: 2.25, z: 3.2, rotY: Math.PI / 2 },
        { x: 6.92, y: 2.25, z: -4.0, rotY: -Math.PI / 2 },
        { x: 2.8, y: 2.25, z: -7.72, rotY: 0 },
      ],
      battery: { x: 4.8, y: 0, z: 4.6 },
      pillars: [
        { x: -3.4, z: -2.6, r: 0.48, h },
        { x: 3.4, z: -2.6, r: 0.48, h },
        { x: -3.4, z: 2.6, r: 0.48, h },
        { x: 3.4, z: 2.6, r: 0.48, h },
      ],
      rug: { x: 0, z: 0.5, scaleX: 1.05, scaleZ: 2.15 },
    };
  }

  // 'chamber' — asymmetric room with low-ceiling east side alcove
  const hMain = 4.2;
  const hAlc = 3.4;
  const zones: WalkZone[] = [
    { minX: -5.4, maxX: 5.4, minZ: -6.2, maxZ: 5.6, ceilH: hMain },
    { minX: 5.4, maxX: 9.6, minZ: -3.2, maxZ: 2.2, ceilH: hAlc },
  ];
  const walls: WallSegment[] = [
    { x: 0, z: -6.2, len: 10.8, rotY: 0, h: hMain },
    { x: 0, z: 5.6, len: 10.8, rotY: Math.PI, h: hMain },
    { x: -5.4, z: -0.3, len: 11.8, rotY: Math.PI / 2, h: hMain },
    // East wall split around alcove opening [-3.2, 2.2]
    { x: 5.4, z: -4.7, len: 3.0, rotY: -Math.PI / 2, h: hMain },
    { x: 5.4, z: 3.9, len: 3.4, rotY: -Math.PI / 2, h: hMain },
    // Alcove walls
    { x: 7.5, z: -3.2, len: 4.2, rotY: 0, h: hAlc },
    { x: 7.5, z: 2.2, len: 4.2, rotY: Math.PI, h: hAlc },
    { x: 9.6, z: -0.5, len: 5.4, rotY: -Math.PI / 2, h: hAlc },
  ];
  return {
    type: 'chamber',
    label: 'Yan Oyalı Oda',
    zones,
    walls,
    arches: [{ x: 5.4, y: 0, z: -0.5, rotY: Math.PI / 2 }],
    spawn: { x: 0, z: 4.0, yaw: 0 },
    door: { x: 0, y: 0, z: -6.1, rotY: 0 },
    doorPad: { x: 1.55, y: 1.55, z: -6.08, rotY: 0 },
    safe: { x: -3.0 * flipX, y: 1.45, z: -6.04, rotY: 0 },
    chest: { x: 8.1, y: 0, z: -0.5, rotY: -Math.PI / 2 },
    center: { x: -0.4, y: 0, z: -1.4, rotY: 0 },
    wallClue: { x: -5.32, y: 2.08, z: -1.1, rotY: Math.PI / 2 },
    clock: { x: 3.85, y: 0, z: -5.75, rotY: 0 },
    shelf: { x: 7.5, y: 0, z: -2.92, rotY: 0 },
    chair: { x: -3.4, y: 0, z: 2.5, rotY: -2.1 },
    window: { x: -5.32, y: 2.2, z: 2.2, rotY: Math.PI / 2 },
    lanterns: [{ x: 0, y: 3.65, z: -0.5 }],
    sconces: [
      { x: 9.52, y: 1.95, z: -0.5, rotY: -Math.PI / 2 },
      { x: -5.32, y: 2.05, z: -3.8, rotY: Math.PI / 2 },
    ],
    battery: { x: 6.8, y: 0, z: 1.2 },
    rug: { x: 0, z: 0.4, scaleX: 1.1, scaleZ: 1.15 },
  };
}

export function buildZoneFloorAndCeiling(
  zone: WalkZone,
  floorMat: THREE.Material,
  ceilMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const w = zone.maxX - zone.minX;
  const d = zone.maxZ - zone.minZ;
  const cx = (zone.minX + zone.maxX) / 2;
  const cz = (zone.minZ + zone.maxZ) / 2;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  g.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, zone.ceilH, cz);
  g.add(ceil);

  return g;
}
