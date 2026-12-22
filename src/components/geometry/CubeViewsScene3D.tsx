import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GRID_SIZE, MAX_HEIGHT, type Voxel } from './cubeMath';

export type CameraPreset = '3d' | 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';
export type CubeColorTheme = 'layer' | 'ocean' | 'wood';

const LAYER_COLORS = ['#0ea5e9', '#f59e0b', '#f43f5e', '#10b981', '#8b5cf6'];
const LAYER_EDGES = ['#075985', '#92400e', '#9f1239', '#065f46', '#4c1d95'];

export function getCubeFaceColor(heightLevel: number, theme: CubeColorTheme): string {
  if (theme === 'ocean') return '#0284c7';
  if (theme === 'wood') return '#c9884c';
  return LAYER_COLORS[Math.max(0, Math.min(LAYER_COLORS.length - 1, heightLevel))];
}

export function getCubeEdgeColor(heightLevel: number, theme: CubeColorTheme): string {
  if (theme === 'ocean') return '#0c4a6e';
  if (theme === 'wood') return '#6b3f19';
  return LAYER_EDGES[Math.max(0, Math.min(LAYER_EDGES.length - 1, heightLevel))];
}

interface CubeViewsScene3DProps {
  voxels: Voxel[];
  tool: 'add' | 'remove';
  preset: CameraPreset;
  zoom: number;
  isometricDots: boolean;
  cubeTheme?: CubeColorTheme;
  onAddVoxel: (v: Voxel) => void;
  onRemoveVoxel: (v: Voxel) => void;
}

function makeDirectionBadge(
  dirX: number,
  dirZ: number,
  bgHex: string,
  label: string
): THREE.Group {
  const g = new THREE.Group();

  // Flat painted directional plate seated on the studio rim
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 72, 36);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();

  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.55, 0.58, 1);
  sprite.position.set(dirX * 3.85, 0.28, dirZ * 3.85);
  g.add(sprite);

  // Sleek triangular chevron resting flush on the base edge pointing inward
  const triMat = new THREE.MeshStandardMaterial({ color: bgHex, roughness: 0.35, metalness: 0.1 });
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.26, 0.42, 3), triMat);
  tri.rotation.x = Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(tri);
  wrap.rotation.y = Math.atan2(-dirX, -dirZ);
  wrap.position.set(dirX * 3.02, 0.08, dirZ * 3.02);
  g.add(wrap);

  return g;
}

function getPresetAngles(preset: CameraPreset): { yaw: number; pitch: number } {
  switch (preset) {
    case 'front':
      return { yaw: 0, pitch: 0.05 };
    case 'back':
      return { yaw: Math.PI, pitch: 0.05 };
    case 'right':
      return { yaw: Math.PI / 2, pitch: 0.05 };
    case 'left':
      return { yaw: -Math.PI / 2, pitch: 0.05 };
    case 'top':
      return { yaw: 0, pitch: Math.PI / 2 - 0.04 };
    case 'bottom':
      return { yaw: 0, pitch: -Math.PI / 2 + 0.08 };
    default:
      return { yaw: 0.64, pitch: 0.52 };
  }
}

export function CubeViewsScene3D({
  voxels,
  tool,
  preset,
  zoom,
  isometricDots,
  cubeTheme = 'layer',
  onAddVoxel,
  onRemoveVoxel,
}: CubeViewsScene3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const toolRef = useRef(tool);
  const themeRef = useRef<CubeColorTheme>(cubeTheme);
  const voxelsRef = useRef<Voxel[]>(voxels);
  const onAddRef = useRef(onAddVoxel);
  const onRemoveRef = useRef(onRemoveVoxel);
  toolRef.current = tool;
  themeRef.current = cubeTheme;
  voxelsRef.current = voxels;
  onAddRef.current = onAddVoxel;
  onRemoveRef.current = onRemoveVoxel;

  const targetAnglesRef = useRef(getPresetAngles(preset));
  const curAnglesRef = useRef(getPresetAngles(preset));
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const rebuildCubesRef = useRef<((vs: Voxel[], th: CubeColorTheme) => void) | null>(null);
  const updateFloorRef = useRef<((iso: boolean) => void) | null>(null);

  useEffect(() => {
    targetAnglesRef.current = getPresetAngles(preset);
  }, [preset]);

  useEffect(() => {
    rebuildCubesRef.current?.(voxels, cubeTheme);
  }, [voxels, cubeTheme]);

  useEffect(() => {
    updateFloorRef.current?.(isometricDots);
  }, [isometricDots]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 560, container.clientHeight || 420);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 560) / Math.max(1, container.clientHeight || 420),
      0.1,
      100
    );

    const hemi = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.25);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#fffbeb', 1.05);
    keyLight.position.set(10, 16, 8);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.5);
    fillLight.position.set(-9, 6, -9);
    scene.add(fillLight);

    // Distinct dark-rimmed studio pedestal board
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.12 });
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(GRID_SIZE + 0.5, 0.22, GRID_SIZE + 0.5), frameMat);
    frameMesh.position.y = -0.14;
    scene.add(frameMesh);

    const surfaceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.92 });
    const surfaceMesh = new THREE.Mesh(new THREE.BoxGeometry(GRID_SIZE + 0.08, 0.05, GRID_SIZE + 0.08), surfaceMat);
    surfaceMesh.position.y = -0.025;
    scene.add(surfaceMesh);

    const gridHelper = new THREE.GridHelper(GRID_SIZE, GRID_SIZE, '#94a3b8', '#cbd5e1');
    gridHelper.position.y = 0.004;
    scene.add(gridHelper);

    // Floor hit targets
    const floorTilesGroup = new THREE.Group();
    const hitMeshes: THREE.Object3D[] = [];
    const tileGeo = new THREE.PlaneGeometry(1, 1);
    const tileMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let z = 0; z < GRID_SIZE; z++) {
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(x - 2, 0.01, z - 2);
        tile.userData = { kind: 'floor', x, z };
        floorTilesGroup.add(tile);
        hitMeshes.push(tile);
      }
    }
    scene.add(floorTilesGroup);

    // Original Sayı Arenası directional badges
    const badgesGroup = new THREE.Group();
    badgesGroup.add(makeDirectionBadge(0, 1, '#e11d48', 'ÖN'));
    badgesGroup.add(makeDirectionBadge(0, -1, '#475569', 'ARKA'));
    badgesGroup.add(makeDirectionBadge(1, 0, '#0d9488', 'SAĞ'));
    badgesGroup.add(makeDirectionBadge(-1, 0, '#f59e0b', 'SOL'));
    scene.add(badgesGroup);

    // Dotted pegboard floor option
    const dotGroup = new THREE.Group();
    const dotMat = new THREE.MeshBasicMaterial({ color: '#64748b' });
    const dotGeo = new THREE.CircleGeometry(0.065, 10);
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let z = 0; z < GRID_SIZE; z++) {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(x - 2, 0.012, z - 2);
        dotGroup.add(dot);
      }
    }
    dotGroup.visible = isometricDots;
    scene.add(dotGroup);

    updateFloorRef.current = (iso: boolean) => {
      dotGroup.visible = iso;
      gridHelper.visible = !iso;
    };

    // Cached materials for fast rebuilding across color themes
    const cubeGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const bevelEdgeGeo = new THREE.EdgesGeometry(cubeGeo);
    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const edgeCache = new Map<string, THREE.LineBasicMaterial>();

    const getMat = (color: string) => {
      let m = matCache.get(color);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.38,
          metalness: 0.06,
        });
        matCache.set(color, m);
      }
      return m;
    };

    const getEdge = (color: string) => {
      let e = edgeCache.get(color);
      if (!e) {
        e = new THREE.LineBasicMaterial({ color });
        edgeCache.set(color, e);
      }
      return e;
    };

    // Subtle toy-block stud on top of each cube for tactile originality
    const studGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.08, 16);

    const cubesGroup = new THREE.Group();
    scene.add(cubesGroup);
    let cubeHitMeshes: THREE.Mesh[] = [];

    const rebuildCubes = (vs: Voxel[], th: CubeColorTheme) => {
      while (cubesGroup.children.length > 0) {
        cubesGroup.remove(cubesGroup.children[0]);
      }
      cubeHitMeshes = [];
      const occupied = new Set(vs.map((v) => `${v.x}_${v.y}_${v.z}`));

      for (const v of vs) {
        const faceColor = getCubeFaceColor(v.y, th);
        const edgeColor = getCubeEdgeColor(v.y, th);
        const mat = getMat(faceColor);
        const mesh = new THREE.Mesh(cubeGeo, mat);
        mesh.position.set(v.x - 2, v.y + 0.5, v.z - 2);
        mesh.userData = { kind: 'cube', v };
        mesh.add(new THREE.LineSegments(bevelEdgeGeo, getEdge(edgeColor)));

        // Show subtle toy stud only on exposed top face
        if (!occupied.has(`${v.x}_${v.y + 1}_${v.z}`)) {
          const stud = new THREE.Mesh(studGeo, mat);
          stud.position.y = 0.49;
          mesh.add(stud);
        }

        cubesGroup.add(mesh);
        cubeHitMeshes.push(mesh);
      }
    };
    rebuildCubes(voxelsRef.current, themeRef.current);
    rebuildCubesRef.current = rebuildCubes;

    // Orbit + tap raycast
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 4) moved = true;
      if (moved) {
        targetAnglesRef.current = {
          yaw: targetAnglesRef.current.yaw - dx * 0.0085,
          pitch: THREE.MathUtils.clamp(targetAnglesRef.current.pitch + dy * 0.0075, -1.42, 1.5),
        };
        startX = e.clientX;
        startY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;

      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const hits = raycaster.intersectObjects([...cubeHitMeshes, ...hitMeshes], false);
      if (hits.length === 0) return;
      const hit = hits[0];

      if (toolRef.current === 'remove') {
        if (hit.object.userData.kind === 'cube') {
          onRemoveRef.current(hit.object.userData.v as Voxel);
        }
        return;
      }

      if (hit.object.userData.kind === 'floor') {
        onAddRef.current({ x: hit.object.userData.x, y: 0, z: hit.object.userData.z });
      } else if (hit.object.userData.kind === 'cube' && hit.face) {
        const base = hit.object.userData.v as Voxel;
        const n = hit.face.normal;
        const next: Voxel = {
          x: base.x + Math.round(n.x),
          y: base.y + Math.round(n.y),
          z: base.z + Math.round(n.z),
        };
        if (
          next.x >= 0 &&
          next.x < GRID_SIZE &&
          next.y >= 0 &&
          next.y < MAX_HEIGHT &&
          next.z >= 0 &&
          next.z < GRID_SIZE
        ) {
          onAddRef.current(next);
        }
      }
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = Math.max(1, container.clientHeight || 420);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const lookTarget = new THREE.Vector3(0, 0.9, 0);

    const tick = () => {
      if (disposed) return;
      curAnglesRef.current.yaw = THREE.MathUtils.lerp(
        curAnglesRef.current.yaw,
        targetAnglesRef.current.yaw,
        0.16
      );
      curAnglesRef.current.pitch = THREE.MathUtils.lerp(
        curAnglesRef.current.pitch,
        targetAnglesRef.current.pitch,
        0.16
      );
      const r = 13.0 / Math.max(0.65, zoomRef.current);
      const cy = Math.cos(curAnglesRef.current.pitch);
      camera.position.set(
        Math.sin(curAnglesRef.current.yaw) * cy * r,
        Math.sin(curAnglesRef.current.pitch) * r + 0.9,
        Math.cos(curAnglesRef.current.yaw) * cy * r
      );
      camera.lookAt(lookTarget);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      cubeGeo.dispose();
      bevelEdgeGeo.dispose();
      studGeo.dispose();
      matCache.forEach((m) => m.dispose());
      edgeCache.forEach((e) => e.dispose());
      frameMesh.geometry.dispose();
      frameMat.dispose();
      surfaceMesh.geometry.dispose();
      surfaceMat.dispose();
      tileGeo.dispose();
      tileMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full min-h-[340px] cursor-grab active:cursor-grabbing" />;
}
