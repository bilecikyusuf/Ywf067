import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Eye } from 'lucide-react';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PETS, type RpgEnemyTemplate, type RpgHeroSave, type RpgWorldDef } from '../../../types/rpg';
import {
  buildBiomeProp3D,
  buildButterfly3D,
  buildCloud3D,
  buildCottage3D,
  buildCritter3D,
  buildElder3D,
  buildEnemy3D,
  buildHero3D,
  buildPet3D,
  buildPortal3D,
  buildShopStall3D,
  createGroundTexture,
  setFastMaterialsMode,
  type CritterKind,
} from './builders';
import { createDefaultHero } from '../../../utils/rpgStorage';
import type { OnlinePlayerState } from '../../../hooks/useOnlineRoom';

export interface NearbyTargetInfo {
  kind: 'elder' | 'shop' | 'portal' | 'enemy';
  label: string;
  enemy?: RpgEnemyTemplate;
}

export type GraphicsQuality = 'fast' | 'high';

interface SayiKralligiWorld3DProps {
  hero: RpgHeroSave;
  world: RpgWorldDef;
  enemies: RpgEnemyTemplate[];
  questReady: boolean;
  talkingToElder: boolean;
  paused: boolean;
  graphicsQuality: GraphicsQuality;
  joyVecRef: React.MutableRefObject<{ x: number; y: number }>;
  onNearbyChange: (target: NearbyTargetInfo | null) => void;
  onSelectTarget: (target: NearbyTargetInfo) => void;
  onPositionCommit: (x: number, z: number) => void;
  remotePlayers?: OnlinePlayerState[];
  onPoseSync?: (x: number, y: number, z: number, yaw: number, worldId: number) => void;
  flyMode?: boolean;
  speedMult?: 1 | 2 | 4 | 8;
  noclip?: boolean;
  flyVertRef?: React.MutableRefObject<number>;
  teleportRef?: React.MutableRefObject<((x: number, z: number, y?: number) => void) | null>;
  mouseSensitivity?: number;
  petSpeedPct?: number;
}

// World layout landmarks (centered around 0,0)
const ELDER_POS = new THREE.Vector3(-8.5, 0, -2.5);
const SHOP_POS = new THREE.Vector3(-8.5, 0, 6.2);
const PORTAL_POS = new THREE.Vector3(-0.5, 0, -11.5);
const COTTAGE_POS = new THREE.Vector3(-12.8, 0, -7.2);
const PLAY_LIMIT_X = 16.5;
const PLAY_LIMIT_Z = 14.5;

// Pre-allocated math helpers (zero GC in render loop)
const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}

export function SayiKralligiWorld3D({
  hero,
  world,
  enemies,
  questReady,
  talkingToElder,
  paused,
  graphicsQuality,
  joyVecRef,
  onNearbyChange,
  onSelectTarget,
  onPositionCommit,
  remotePlayers = [],
  onPoseSync,
  flyMode = false,
  speedMult = 1,
  noclip = false,
  flyVertRef,
  teleportRef,
  mouseSensitivity = 1,
  petSpeedPct = 0,
}: SayiKralligiWorld3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const remoteLabelRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const miniHeroRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);
  const [camMode, setCamMode] = useState<'tps' | 'fps' | 'top'>('tps');
  const [pointerLocked, setPointerLocked] = useState(false);
  const camModeRef = useRef<'tps' | 'fps' | 'top'>('tps');
  const mouseSensRef = useRef(mouseSensitivity);
  const petSpeedPctRef = useRef(petSpeedPct);
  camModeRef.current = camMode;
  mouseSensRef.current = mouseSensitivity;
  petSpeedPctRef.current = petSpeedPct;

  useEffect(() => {
    if ((camMode !== 'fps' || paused) && typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }, [camMode, paused]);

  // Refs for latest props without tearing down WebGL scene
  const heroRef = useRef(hero);
  const worldRef = useRef(world);
  const enemiesRef = useRef(enemies);
  const pausedRef = useRef(paused);
  const talkingRef = useRef(talkingToElder);
  const questReadyRef = useRef(questReady);
  const onNearbyRef = useRef(onNearbyChange);
  const onSelectRef = useRef(onSelectTarget);
  const onCommitRef = useRef(onPositionCommit);
  const remotePlayersRef = useRef<OnlinePlayerState[]>(remotePlayers);
  const onPoseSyncRef = useRef(onPoseSync);
  const flyModeRef = useRef(flyMode);
  const speedMultRef = useRef(speedMult);
  const noclipRef = useRef(noclip);
  const flyVertLocalRef = useRef(0);
  const activeFlyVertRef = flyVertRef ?? flyVertLocalRef;

  heroRef.current = hero;
  worldRef.current = world;
  enemiesRef.current = enemies;
  pausedRef.current = paused;
  talkingRef.current = talkingToElder;
  questReadyRef.current = questReady;
  onNearbyRef.current = onNearbyChange;
  onSelectRef.current = onSelectTarget;
  onCommitRef.current = onPositionCommit;
  remotePlayersRef.current = remotePlayers;
  onPoseSyncRef.current = onPoseSync;
  flyModeRef.current = flyMode;
  speedMultRef.current = speedMult;
  noclipRef.current = noclip;

  // Dynamic hero appearance key so changing gender/hair/outfit rebuilds ONLY hero mesh
  const heroLookKey = [
    hero.gender,
    hero.hairStyle,
    hero.hairColor,
    hero.outfitColor,
    hero.equippedOutfit ?? '',
    hero.equippedHat ?? '',
    hero.equippedWeapon ?? '',
    hero.equippedPet ?? '',
  ].join('|');

  // Shared mutable scene handles
  const rebuildWorldFnRef = useRef<((w: RpgWorldDef, es: RpgEnemyTemplate[]) => void) | null>(null);
  const rebuildHeroFnRef = useRef<((h: RpgHeroSave) => void) | null>(null);
  const firstWorldRenderRef = useRef(true);
  const heroPosRef = useRef<{ x: number; y: number; z: number }>({
    x: THREE.MathUtils.clamp(hero.lastX, -PLAY_LIMIT_X + 1, PLAY_LIMIT_X - 1),
    y: 0,
    z: THREE.MathUtils.clamp(hero.lastZ, -PLAY_LIMIT_Z + 1, PLAY_LIMIT_Z - 1),
  });

  const enemiesKey = enemies.map((e) => e.id).join(',');
  const prevWorldIdRef = useRef(world.id);

  // Trigger world rebuild when worldId or surviving enemies change (skip initial mount so saved lastX/lastZ stays intact!)
  useEffect(() => {
    if (firstWorldRenderRef.current) {
      firstWorldRenderRef.current = false;
      prevWorldIdRef.current = world.id;
      return;
    }
    if (rebuildWorldFnRef.current) {
      rebuildWorldFnRef.current(world, enemies);
      if (prevWorldIdRef.current !== world.id) {
        prevWorldIdRef.current = world.id;
        heroPosRef.current.x = -3.5;
        heroPosRef.current.y = 0;
        heroPosRef.current.z = 1.5;
        onCommitRef.current(-3.5, 1.5);
      }
    }
  }, [world.id, enemiesKey]);

  // Trigger hero mesh rebuild when look/equipment changes
  useEffect(() => {
    if (rebuildHeroFnRef.current) {
      rebuildHeroFnRef.current(heroRef.current);
    }
  }, [heroLookKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const fastMode = graphicsQuality === 'fast' || isSoftwareGl;
    setFastMaterialsMode(fastMode);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !fastMode,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = fastMode ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    if (!fastMode) renderer.toneMappingExposure = 1.08;
    // Cap pixel ratio aggressively in fast mode for 4K smartboards (up to 4x fewer pixels!)
    renderer.setPixelRatio(fastMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = !fastMode;
    if (!fastMode) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    let viewportW = container.clientWidth || window.innerWidth;
    let viewportH = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(viewportW, viewportH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    let envTex: THREE.Texture | null = null;
    if (!fastMode) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();
    }

    const camera = new THREE.PerspectiveCamera(44, viewportW / viewportH, 0.2, 140);
    camera.position.set(heroPosRef.current.x, 12.5, heroPosRef.current.z + 17);
    _currentLook.set(heroPosRef.current.x, 1.2, heroPosRef.current.z);
    camera.lookAt(_currentLook);

    // Bright cartoon 3-point lighting rig (looks vivid without expensive PBR env cubemap)
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#6b8c4a', fastMode ? 1.15 : 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5da', fastMode ? 1.35 : 1.65);
    sun.position.set(16, 26, 18);
    sun.castShadow = !fastMode;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 4;
      sun.shadow.camera.far = 70;
      sun.shadow.camera.left = -26;
      sun.shadow.camera.right = 26;
      sun.shadow.camera.top = 26;
      sun.shadow.camera.bottom = -26;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.025;
    }
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#c4e6ff', fastMode ? 0.38 : 0.55);
    rim.position.set(-18, 12, -16);
    scene.add(rim);

    // Dynamic world root group
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Keep track of animated rigs & raycast targets
    let elderRig: ReturnType<typeof buildElder3D> | null = null;
    let portalRig: ReturnType<typeof buildPortal3D> | null = null;
    let enemyRigs: {
      rig: ReturnType<typeof buildEnemy3D>;
      data: RpgEnemyTemplate;
      phase: number;
    }[] = [];
    let clouds: { group: THREE.Group; speed: number; baseZ: number }[] = [];
    let critters: {
      rig: ReturnType<typeof buildCritter3D>;
      homeX: number;
      homeZ: number;
      targetX: number;
      targetZ: number;
      speed: number;
      wait: number;
      phase: number;
    }[] = [];
    let butterflies: {
      rig: ReturnType<typeof buildButterfly3D>;
      centerX: number;
      centerZ: number;
      radius: number;
      speed: number;
      phase: number;
      height: number;
    }[] = [];
    let groundTexture: THREE.CanvasTexture | null = null;
    let clickableProxies: THREE.Mesh[] = [];

    // Hero group
    let heroRig = buildHero3D(heroRef.current);
    heroRig.group.position.set(heroPosRef.current.x, 0, heroPosRef.current.z);
    scene.add(heroRig.group);

    // Remote online players container & cache
    const remoteGroup = new THREE.Group();
    scene.add(remoteGroup);
    const remoteRigs = new Map<
      string,
      { rig: ReturnType<typeof buildHero3D>; lookKey: string; pos: THREE.Vector3; yaw: number }
    >();

    // Optional Equipped 3D Pet companion
    let petRig: ReturnType<typeof buildPet3D> | null = null;
    const petPos = new THREE.Vector3(heroPosRef.current.x - 1.35, 0, heroPosRef.current.z + 0.8);
    const rebuildPet = (petId: string | null) => {
      if (petRig) {
        scene.remove(petRig.group);
        disposeObject(petRig.group);
        petRig = null;
      }
      if (!petId) return;
      const petDef = PETS.find((p) => p.id === petId);
      if (!petDef) return;
      petRig = buildPet3D(petDef.kind);
      petRig.group.position.copy(petPos);
      scene.add(petRig.group);
    };
    rebuildPet(heroRef.current.equippedPet);

    // Click / Tap-to-Walk ring marker
    const walkTarget: { x: number; z: number } | null = { x: 0, z: 0 };
    let hasWalkTarget = false;
    const walkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    walkRing.rotation.x = -Math.PI / 2;
    walkRing.position.y = 0.08;
    walkRing.visible = false;
    scene.add(walkRing);

    let heroFacingYaw = Math.PI / 2;

    const addProxy = (
      x: number,
      z: number,
      radius: number,
      height: number,
      target: NearbyTargetInfo
    ) => {
      const proxy = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, height, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.set(x, height / 2, z);
      proxy.userData.target = target;
      worldGroup.add(proxy);
      clickableProxies.push(proxy);
    };

    const populateWorld = (w: RpgWorldDef, es: RpgEnemyTemplate[]) => {
      // Clear previous world
      while (worldGroup.children.length > 0) {
        const child = worldGroup.children[0];
        worldGroup.remove(child);
        disposeObject(child);
      }
      if (groundTexture) {
        groundTexture.dispose();
        groundTexture = null;
      }
      enemyRigs = [];
      clouds = [];
      critters = [];
      butterflies = [];
      clickableProxies = [];

      // Atmosphere matching biome
      scene.background = new THREE.Color(w.skyColor);
      scene.fog = new THREE.FogExp2(w.fogColor, 0.014);
      hemi.color.set(w.skyColor);
      hemi.groundColor.set(w.hillColor);

      const makeWorldMat = (params: {
        color: string | number;
        map?: THREE.Texture | null;
        roughness?: number;
        metalness?: number;
        polygonOffset?: boolean;
        polygonOffsetFactor?: number;
        polygonOffsetUnits?: number;
      }) =>
        fastMode
          ? new THREE.MeshLambertMaterial({
              color: params.color,
              map: params.map ?? undefined,
              polygonOffset: params.polygonOffset,
              polygonOffsetFactor: params.polygonOffsetFactor,
              polygonOffsetUnits: params.polygonOffsetUnits,
            })
          : new THREE.MeshStandardMaterial({
              color: params.color,
              map: params.map ?? undefined,
              roughness: params.roughness ?? 0.9,
              metalness: params.metalness ?? 0,
              polygonOffset: params.polygonOffset,
              polygonOffsetFactor: params.polygonOffsetFactor,
              polygonOffsetUnits: params.polygonOffsetUnits,
            });

      // Extended outdoor ground plane fading into horizon fog
      groundTexture = createGroundTexture(
        w.groundColor,
        w.hillColor,
        fastMode ? 1 : renderer.capabilities.getMaxAnisotropy()
      );
      const groundMat = makeWorldMat({
        color: '#ffffff',
        map: groundTexture,
        roughness: 0.92,
        metalness: 0.02,
      });
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(72, fastMode ? 28 : 48),
        groundMat
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = !fastMode;
      worldGroup.add(ground);

      // Stylized paths connecting village, portal & boss arena
      const pathMat = makeWorldMat({
        color: w.pathColor,
        roughness: 0.9,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(25, 0.08, 3.4), pathMat);
      mainRoad.position.set(2.5, 0.04, 0.4);
      mainRoad.receiveShadow = !fastMode;
      worldGroup.add(mainRoad);

      const villageRoad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 12), pathMat);
      villageRoad.position.set(-6.8, 0.04, 1.8);
      villageRoad.receiveShadow = !fastMode;
      worldGroup.add(villageRoad);

      const portalRoad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 13.5), pathMat);
      portalRoad.position.set(-0.5, 0.04, -5.8);
      portalRoad.receiveShadow = !fastMode;
      worldGroup.add(portalRoad);

      // Distant soft rolling hills around perimeter
      const hillMat = makeWorldMat({ color: w.hillColor, roughness: 0.95 });
      const hillCount = fastMode ? 8 : 12;
      const hillSegs = fastMode ? 10 : 16;
      for (let i = 0; i < hillCount; i++) {
        const a = (i / hillCount) * Math.PI * 2;
        const dist = 34 + (i % 3) * 5;
        const h = 4.5 + (i % 4) * 1.8;
        const hill = new THREE.Mesh(
          new THREE.SphereGeometry(8.5, hillSegs, fastMode ? 7 : 10, 0, Math.PI * 2, 0, Math.PI / 2),
          hillMat
        );
        hill.scale.set(1.4, h / 8.5, 1.1);
        hill.position.set(Math.cos(a) * dist, -0.4, Math.sin(a) * dist);
        worldGroup.add(hill);
      }

      // Natural biome tree/landmark ring around playable meadow
      const ringCount = fastMode ? 14 : 24;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2 + 0.12;
        const dist = 19.5 + (i % 3) * 3.2;
        const prop = buildBiomeProp3D(w, 0.85 + (i % 4) * 0.18);
        prop.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
        prop.rotation.y = i * 1.1;
        worldGroup.add(prop);
      }

      // A couple of inner decorative props near village edges
      const innerProps = fastMode
        ? [[-14, 10, 1.05], [15, -10.5, 1.0], [14.5, 10.5, 1.1]]
        : [[-14, 10, 1.05], [-3, -15.5, 1.1], [15, -10.5, 1.0], [14.5, 10.5, 1.1], [-14.5, 1, 0.95]];
      for (const [px, pz, ps] of innerProps) {
        const prop = buildBiomeProp3D(w, ps);
        prop.position.set(px, 0, pz);
        worldGroup.add(prop);
      }

      // Cute ground flowers using shared geometry & materials (zero redundant allocations!)
      const flowerColors = ['#fef08a', '#f9a8d4', '#93c5fd', '#ffffff'];
      const flowerGeo = new THREE.SphereGeometry(0.18, fastMode ? 5 : 7, fastMode ? 5 : 7);
      const flowerMats = flowerColors.map((col) => makeWorldMat({ color: col, roughness: 0.7 }));
      const flowerCount = fastMode ? 12 : 24;
      for (let i = 0; i < flowerCount; i++) {
        const fx = Math.sin(i * 4.3) * 14.5;
        const fz = Math.cos(i * 3.1) * 12.2;
        const petal = new THREE.Mesh(flowerGeo, flowerMats[i % flowerMats.length]);
        petal.position.set(fx, 0.14, fz);
        worldGroup.add(petal);
      }

      // Fluffy sky clouds
      const cloudCount = fastMode ? 4 : 6;
      for (let i = 0; i < cloudCount; i++) {
        const c = buildCloud3D();
        const cz = -16 - (i % 3) * 8;
        c.position.set(-22 + i * 11, 13.5 + (i % 2) * 2.5, cz);
        c.scale.setScalar(0.95 + (i % 3) * 0.25);
        worldGroup.add(c);
        clouds.push({ group: c, speed: 0.6 + (i % 3) * 0.35, baseZ: cz });
      }

      // Cute ground critters (tavşanlar, kediler, köpekler!)
      const critterSpecs: { kind: CritterKind; hex: string; x: number; z: number }[] = fastMode
        ? [
            { kind: 'bunny', hex: '#f8fafc', x: -4.2, z: 5.5 },
            { kind: 'bunny', hex: '#fde68a', x: 5.2, z: -6.8 },
            { kind: 'cat', hex: '#fb923c', x: -5.5, z: -6.5 },
            { kind: 'cat', hex: '#cbd5e1', x: 2.2, z: 8.6 },
            { kind: 'dog', hex: '#d97706', x: -1.8, z: 6.8 },
            { kind: 'dog', hex: '#fef3c7', x: 6.8, z: 7.4 },
          ]
        : [
            { kind: 'bunny', hex: '#f8fafc', x: -4.2, z: 5.5 },
            { kind: 'bunny', hex: '#fde68a', x: 5.2, z: -6.8 },
            { kind: 'bunny', hex: '#f5d0fe', x: -11.5, z: 3.2 },
            { kind: 'cat', hex: '#fb923c', x: -5.5, z: -6.5 },
            { kind: 'cat', hex: '#cbd5e1', x: 2.2, z: 8.6 },
            { kind: 'cat', hex: '#fde68a', x: -10.8, z: -1.2 },
            { kind: 'dog', hex: '#d97706', x: -1.8, z: 6.8 },
            { kind: 'dog', hex: '#fef3c7', x: 6.8, z: 7.4 },
            { kind: 'dog', hex: '#a16207', x: 1.5, z: -8.2 },
          ];
      critterSpecs.forEach((sp, i) => {
        const rig = buildCritter3D(sp.kind, sp.hex);
        rig.group.position.set(sp.x, 0, sp.z);
        rig.group.rotation.y = i * 1.1;
        worldGroup.add(rig.group);
        critters.push({
          rig,
          homeX: sp.x,
          homeZ: sp.z,
          targetX: sp.x,
          targetZ: sp.z,
          speed: sp.kind === 'bunny' ? 2.1 : sp.kind === 'dog' ? 2.2 : 1.5,
          wait: 0.4 + (i % 3) * 0.9,
          phase: i * 1.3,
        });
      });

      // Gentle fluttering butterflies over flower patches
      const bColors = ['#f472b6', '#fde047', '#38bdf8', '#c084fc'];
      const bCount = fastMode ? 4 : 8;
      for (let i = 0; i < bCount; i++) {
        const rig = buildButterfly3D(bColors[i % bColors.length]);
        const cx = Math.sin(i * 2.4) * 10.5;
        const cz = Math.cos(i * 1.9) * 8.5;
        worldGroup.add(rig.group);
        butterflies.push({
          rig,
          centerX: cx,
          centerZ: cz,
          radius: 1.6 + (i % 3) * 0.7,
          speed: 0.9 + (i % 3) * 0.28,
          phase: i * 0.85,
          height: 1.2 + (i % 3) * 0.35,
        });
      }

      // Village Cottage
      const cottage = buildCottage3D(w.roofColor);
      cottage.position.copy(COTTAGE_POS);
      cottage.rotation.y = 0.55;
      worldGroup.add(cottage);

      // Bilge Dede
      elderRig = buildElder3D();
      elderRig.group.position.copy(ELDER_POS);
      elderRig.group.rotation.y = Math.PI / 2 - 0.18;
      worldGroup.add(elderRig.group);
      addProxy(ELDER_POS.x, ELDER_POS.z, 1.5, 4.2, {
        kind: 'elder',
        label: 'Bilge Dede ile Konuş',
      });

      // Shop Stall
      const shop = buildShopStall3D(w.roofColor);
      shop.position.copy(SHOP_POS);
      shop.rotation.y = Math.PI / 2;
      worldGroup.add(shop);
      addProxy(SHOP_POS.x, SHOP_POS.z, 2.3, 3.6, {
        kind: 'shop',
        label: 'Büyük Dükkan Evi',
      });

      // Glowing 15-World Portal
      portalRig = buildPortal3D(w.portalColor);
      portalRig.group.position.copy(PORTAL_POS);
      worldGroup.add(portalRig.group);
      addProxy(PORTAL_POS.x, PORTAL_POS.z, 2.5, 4.4, {
        kind: 'portal',
        label: 'Dünya Portalı (15 Dünya)',
      });

      // All 6 Regular Bots + Giant Boss
      es.forEach((enemy, i) => {
        const rig = buildEnemy3D(enemy.kind, enemy.tint, enemy.isBoss);
        rig.group.position.set(enemy.x, 0, enemy.z);
        rig.group.rotation.y = -Math.PI / 2;
        worldGroup.add(rig.group);
        enemyRigs.push({ rig, data: enemy, phase: i * 1.15 });
        addProxy(enemy.x, enemy.z, enemy.isBoss ? 2.4 : 1.45, enemy.isBoss ? 4.4 : 2.8, {
          kind: 'enemy',
          enemy,
          label: `${enemy.name} ile Savaş`,
        });
      });
    };

    populateWorld(worldRef.current, enemiesRef.current);

    rebuildWorldFnRef.current = populateWorld;
    rebuildHeroFnRef.current = (h: RpgHeroSave) => {
      scene.remove(heroRig.group);
      disposeObject(heroRig.group);
      heroRig = buildHero3D(h);
      heroRig.group.position.set(heroPosRef.current.x, heroPosRef.current.y, heroPosRef.current.z);
      heroRig.group.rotation.y = heroFacingYaw;
      scene.add(heroRig.group);
      rebuildPet(h.equippedPet);
    };

    if (teleportRef) {
      teleportRef.current = (tx: number, tz: number, ty?: number) => {
        const limitX = noclipRef.current || flyModeRef.current ? 60 : PLAY_LIMIT_X;
        const limitZ = noclipRef.current || flyModeRef.current ? 60 : PLAY_LIMIT_Z;
        heroPosRef.current.x = THREE.MathUtils.clamp(tx, -limitX, limitX);
        heroPosRef.current.z = THREE.MathUtils.clamp(tz, -limitZ, limitZ);
        heroPosRef.current.y =
          typeof ty === 'number' && Number.isFinite(ty) ? THREE.MathUtils.clamp(ty, 0, 40) : 0;
        onCommitRef.current(heroPosRef.current.x, heroPosRef.current.z);
      };
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Keyboard state
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || typeof e.key !== 'string') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'v') {
        e.preventDefault();
        setCamMode((cur) => (cur === 'tps' ? 'fps' : cur === 'fps' ? 'top' : 'tps'));
        return;
      }
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'q', 'c'].includes(k)) {
        e.preventDefault();
        keys.add(k);
      } else if (k === ' ' || k === 'e') {
        if (flyModeRef.current && (k === ' ' || k === 'e') && !lastNearby) {
          e.preventDefault();
          keys.add(k);
        } else if (k === 'e' || k === ' ') {
          if (lastNearby) {
            e.preventDefault();
            onSelectRef.current(lastNearby);
          } else if (flyModeRef.current) {
            e.preventDefault();
            keys.add(k);
          }
        }
      } else if (k === 'enter') {
        if (lastNearby) {
          e.preventDefault();
          onSelectRef.current(lastNearby);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Camera orbit & zoom state (drag to look around, scroll wheel to zoom, V to cycle viewpoints!)
    let camYaw = 0.08;
    let camPitch = 0.56;
    let camDistScale = 1.0;
    let dragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastDragX = 0;
    let lastDragY = 0;

    // Direct tap/click raycasting on 3D NPCs / Bots / Portal OR ground click-to-walk (drag = rotate camera!)
    const raycaster = new THREE.Raycaster();
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);

    const onLockedMouseMove = (e: MouseEvent) => {
      if (pausedRef.current || camModeRef.current !== 'fps') return;
      if (document.pointerLockElement !== renderer.domElement) return;
      const sens = 0.0028 * mouseSensRef.current;
      camYaw -= e.movementX * sens;
      camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * sens, -0.62, 0.72);
    };
    document.addEventListener('mousemove', onLockedMouseMove);

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      // In FPS mode, request pointer lock so moving the mouse turns the view naturally!
      if (camModeRef.current === 'fps' && document.pointerLockElement !== renderer.domElement) {
        try {
          const maybePromise = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') maybePromise.catch(() => {});
        } catch {
          // graceful fallback to drag-look if blocked by iframe sandbox
        }
      }
      dragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (!dragging || pausedRef.current || document.pointerLockElement === renderer.domElement) return;
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      if (!dragMoved && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 6) {
        dragMoved = true;
      }
      if (dragMoved) {
        const sens = (camModeRef.current === 'fps' ? 0.0052 : 0.0068) * mouseSensRef.current;
        camYaw -= dx * sens;
        const minP = camModeRef.current === 'fps' ? -0.62 : 0.14;
        const maxP = camModeRef.current === 'fps' ? 0.72 : 1.32;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * sens, minP, maxP);
      }
    };
    const onCanvasPointerUp = (e: PointerEvent) => {
      const wasDrag = dragMoved;
      dragging = false;
      if (wasDrag || pausedRef.current || document.pointerLockElement === renderer.domElement) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      if (hits.length > 0) {
        const tgt = hits[0].object.userData.target as NearbyTargetInfo | undefined;
        if (tgt) {
          hasWalkTarget = false;
          walkRing.visible = false;
          onSelectRef.current(tgt);
          return;
        }
      }
      // Otherwise walk smoothly to the clicked ground position!
      if (raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
        walkTarget.x = THREE.MathUtils.clamp(_hitPoint.x, -PLAY_LIMIT_X, PLAY_LIMIT_X);
        walkTarget.z = THREE.MathUtils.clamp(_hitPoint.z, -PLAY_LIMIT_Z, PLAY_LIMIT_Z);
        hasWalkTarget = true;
        walkRing.position.set(walkTarget.x, 0.09, walkTarget.z);
        walkRing.visible = true;
      }
    };
    const onCanvasWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      camDistScale = THREE.MathUtils.clamp(camDistScale + e.deltaY * 0.0011, 0.45, 2.3);
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: true });

    // Responsive resize handling (caches dimensions so tick() causes zero layout thrash)
    const onResize = () => {
      viewportW = container.clientWidth || window.innerWidth;
      viewportH = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = viewportW / viewportH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewportW, viewportH);
    };
    window.addEventListener('resize', onResize);

    // Main loop
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastNearbyKey = '';
    let lastNearby: NearbyTargetInfo | null = null;
    let commitTimer = 0;

    const projectLabel = (id: string, wx: number, wy: number, wz: number, vw: number, vh: number) => {
      const el = labelRefs.current.get(id);
      if (!el) return;
      _projVec.set(wx, wy, wz);
      _projVec.project(camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        return;
      }
      const sx = (_projVec.x * 0.5 + 0.5) * vw;
      const sy = (-_projVec.y * 0.5 + 0.5) * vh;
      el.style.opacity = '1';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Skip 3D rendering completely while a modal (battle/shop/portal/settings) is open!
      if (pausedRef.current && !talkingRef.current) {
        if (isSoftwareGl) frameId = window.setTimeout(tick, 120);
        else frameId = requestAnimationFrame(tick);
        return;
      }

      elapsed += dt;

      // 1. Movement input (Joystick, WASD, or Click/Tap-to-Walk)
      let vx = 0;
      let vz = 0;
      if (!pausedRef.current && !talkingRef.current) {
        vx = joyVecRef.current.x;
        vz = joyVecRef.current.y;
        if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
        if (keys.has('arrowright') || keys.has('d')) vx += 1;
        if (keys.has('arrowup') || keys.has('w')) vz -= 1;
        if (keys.has('arrowdown') || keys.has('s')) vz += 1;

        if (Math.hypot(vx, vz) > 0.08) {
          hasWalkTarget = false;
          walkRing.visible = false;
        } else if (hasWalkTarget && walkTarget) {
          const dx = walkTarget.x - heroPosRef.current.x;
          const dz = walkTarget.z - heroPosRef.current.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.35) {
            hasWalkTarget = false;
            walkRing.visible = false;
          } else {
            vx = dx / d;
            vz = dz / d;
          }
        }
      }
      if (walkRing.visible) {
        const pulse = 1 + Math.sin(elapsed * 7) * 0.14;
        walkRing.scale.set(pulse, pulse, 1);
      }
      const len = Math.hypot(vx, vz);
      const isMoving = len > 0.08;
      const isFlying = flyModeRef.current;
      const isNoclip = noclipRef.current;
      const limX = isFlying || isNoclip ? 60 : PLAY_LIMIT_X;
      const limZ = isFlying || isNoclip ? 60 : PLAY_LIMIT_Z;

      if (isMoving) {
        const rawX = vx / Math.max(1, len);
        const rawZ = vz / Math.max(1, len);
        const useCamRel = !hasWalkTarget;
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);
        const nx = useCamRel ? rawX * cosY + rawZ * sinY : rawX;
        const nz = useCamRel ? -rawX * sinY + rawZ * cosY : rawZ;
        const petBoost = 1 + petSpeedPctRef.current / 100;
        const speed = (isFlying ? 10.5 : 7.4) * speedMultRef.current * petBoost;
        heroPosRef.current.x = THREE.MathUtils.clamp(
          heroPosRef.current.x + nx * speed * dt,
          -limX,
          limX
        );
        heroPosRef.current.z = THREE.MathUtils.clamp(
          heroPosRef.current.z + nz * speed * dt,
          -limZ,
          limZ
        );
        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - heroFacingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroFacingYaw += diff * Math.min(1, dt * 12);

        commitTimer += dt;
        if (commitTimer > 0.8) {
          commitTimer = 0;
          onCommitRef.current(heroPosRef.current.x, heroPosRef.current.z);
        }
      }

      if (isFlying) {
        let vyDir = activeFlyVertRef.current;
        if (!pausedRef.current && !talkingRef.current) {
          if (keys.has(' ') || keys.has('e')) vyDir += 1;
          if (keys.has('q') || keys.has('c')) vyDir -= 1;
        }
        if (vyDir !== 0) {
          heroPosRef.current.y = THREE.MathUtils.clamp(
            heroPosRef.current.y + Math.sign(vyDir) * 10 * Math.max(1, speedMultRef.current * 0.6) * dt,
            0,
            40
          );
        }
      } else if (heroPosRef.current.y > 0) {
        heroPosRef.current.y = Math.max(0, heroPosRef.current.y - 16 * dt);
      }

      heroRig.group.position.set(heroPosRef.current.x, heroPosRef.current.y, heroPosRef.current.z);
      heroRig.group.rotation.y = heroFacingYaw;

      // Sync own pose to online room (throttled in useOnlineRoom)
      onPoseSyncRef.current?.(
        heroPosRef.current.x,
        heroPosRef.current.y,
        heroPosRef.current.z,
        heroFacingYaw,
        worldRef.current.id
      );

      // Update & animate remote online players in the SAME world
      const sameWorldRemotes = remotePlayersRef.current.filter(
        (rp) => rp.worldId === worldRef.current.id
      );
      const aliveIds = new Set<string>();
      for (const rp of sameWorldRemotes) {
        aliveIds.add(rp.uid);
        const lookKey = `${rp.gender}|${rp.hairStyle}|${rp.hairColor}|${rp.outfitColor}`;
        let entry = remoteRigs.get(rp.uid);
        if (!entry || entry.lookKey !== lookKey) {
          if (entry) {
            remoteGroup.remove(entry.rig.group);
            disposeObject(entry.rig.group);
          }
          const fakeHero: RpgHeroSave = {
            ...createDefaultHero(),
            name: rp.displayName,
            gender: rp.gender,
            hairStyle: rp.hairStyle,
            hairColor: rp.hairColor,
            outfitColor: rp.outfitColor,
          };
          const rig = buildHero3D(fakeHero);
          remoteGroup.add(rig.group);
          entry = { rig, lookKey, pos: new THREE.Vector3(rp.x, 0, rp.z), yaw: rp.yaw };
          remoteRigs.set(rp.uid, entry);
        }
        const prevX = entry.pos.x;
        const prevZ = entry.pos.z;
        entry.pos.x = THREE.MathUtils.damp(entry.pos.x, rp.x, 6, dt);
        entry.pos.z = THREE.MathUtils.damp(entry.pos.z, rp.z, 6, dt);
        entry.yaw = THREE.MathUtils.damp(entry.yaw, rp.yaw, 8, dt);
        entry.rig.group.position.set(entry.pos.x, 0, entry.pos.z);
        entry.rig.group.rotation.y = entry.yaw;
        const rMoving = Math.hypot(entry.pos.x - prevX, entry.pos.z - prevZ) > 0.008;
        if (rMoving) {
          const swing = Math.sin(elapsed * 12);
          entry.rig.leftLeg.rotation.x = swing * 0.5;
          entry.rig.rightLeg.rotation.x = -swing * 0.5;
          entry.rig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * 12)) * 0.12;
        } else {
          entry.rig.leftLeg.rotation.x = THREE.MathUtils.damp(entry.rig.leftLeg.rotation.x, 0, 10, dt);
          entry.rig.rightLeg.rotation.x = THREE.MathUtils.damp(entry.rig.rightLeg.rotation.x, 0, 10, dt);
          entry.rig.bodyGroup.position.y = Math.sin(elapsed * 2.6) * 0.04;
        }
      }
      for (const [id, entry] of remoteRigs.entries()) {
        if (!aliveIds.has(id)) {
          remoteGroup.remove(entry.rig.group);
          disposeObject(entry.rig.group);
          remoteRigs.delete(id);
        }
      }

      // Update mini-map hero dot via GPU-composited transform (zero layout reflow!)
      if (miniHeroRef.current) {
        const mx = THREE.MathUtils.clamp(((heroPosRef.current.x + PLAY_LIMIT_X) / (PLAY_LIMIT_X * 2)) * 100, 4, 96);
        const mz = THREE.MathUtils.clamp(((heroPosRef.current.z + PLAY_LIMIT_Z) / (PLAY_LIMIT_Z * 2)) * 100, 4, 96);
        miniHeroRef.current.style.left = '0%';
        miniHeroRef.current.style.top = '0%';
        miniHeroRef.current.style.transform = `translate3d(${(mx * 1.44).toFixed(1)}px, ${(mz * 1.12).toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      // Smoothly follow hero with 3D Pet companion
      if (petRig) {
        const desiredX = heroPosRef.current.x - Math.sin(heroFacingYaw) * 1.45 - Math.cos(heroFacingYaw) * 1.05;
        const desiredZ = heroPosRef.current.z - Math.cos(heroFacingYaw) * 1.45 + Math.sin(heroFacingYaw) * 1.05;
        petPos.x = THREE.MathUtils.damp(petPos.x, desiredX, 5.2, dt);
        petPos.z = THREE.MathUtils.damp(petPos.z, desiredZ, 5.2, dt);
        petRig.group.position.set(petPos.x, 0, petPos.z);
        petRig.group.rotation.y = heroFacingYaw;
        petRig.body.position.y = Math.sin(elapsed * 4.2) * 0.16 + 0.15;
        if (petRig.leftWing && petRig.rightWing) {
          const flap = Math.sin(elapsed * 10) * 0.45;
          petRig.leftWing.rotation.z = flap;
          petRig.rightWing.rotation.z = -flap;
        }
      }

      // Cute hero walk / idle animation
      if (isMoving) {
        const swing = Math.sin(elapsed * 12);
        heroRig.leftLeg.rotation.x = swing * 0.55;
        heroRig.rightLeg.rotation.x = -swing * 0.55;
        heroRig.leftArm.rotation.x = -swing * 0.45;
        heroRig.rightArm.rotation.x = swing * 0.35;
        heroRig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * 12)) * 0.14;
      } else {
        heroRig.leftLeg.rotation.x = THREE.MathUtils.damp(heroRig.leftLeg.rotation.x, 0, 10, dt);
        heroRig.rightLeg.rotation.x = THREE.MathUtils.damp(heroRig.rightLeg.rotation.x, 0, 10, dt);
        heroRig.leftArm.rotation.x = THREE.MathUtils.damp(heroRig.leftArm.rotation.x, 0, 10, dt);
        heroRig.rightArm.rotation.x = THREE.MathUtils.damp(heroRig.rightArm.rotation.x, 0, 10, dt);
        heroRig.bodyGroup.position.y = Math.sin(elapsed * 2.8) * 0.045;
      }

      // 2. Animate Bilge Dede (extra lively wave when talking!)
      if (elderRig) {
        elderRig.waveArm.rotation.z = talkingRef.current
          ? -1.2 + Math.sin(elapsed * 10) * 0.45
          : -0.25 + Math.sin(elapsed * 2.2) * 0.15;
        elderRig.indicator.rotation.y = elapsed * 2.2;
        elderRig.indicator.position.y =
          3.72 + Math.sin(elapsed * 3.5) * 0.16;
        (elderRig.indicator.material as THREE.MeshStandardMaterial).emissive.set(
          questReadyRef.current ? '#10b981' : '#f59e0b'
        );
        elderRig.staffOrb.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.08);
      }

      // 3. Animate Swirling Portal
      if (portalRig) {
        portalRig.innerRing.rotation.z = elapsed * 1.4;
        portalRig.vortex.rotation.z = -elapsed * 0.9;
        portalRig.gems.forEach((gem, i) => {
          const a = elapsed * 0.9 + (i / portalRig!.gems.length) * Math.PI * 2;
          gem.position.set(Math.cos(a) * 1.9, 2.15 + Math.sin(a) * 1.9, 0.22);
          gem.rotation.y = elapsed * 2.5;
        });
      }

      // 4. Animate Enemies & Boss
      for (const item of enemyRigs) {
        const t = elapsed * (item.data.isBoss ? 2.6 : 3.2) + item.phase;
        if (item.data.kind === 'slime') {
          const squash = 1 + Math.sin(t) * 0.1;
          item.rig.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
        } else {
          item.rig.body.position.y = Math.max(0, Math.sin(t) * 0.16);
        }
        if (item.rig.leftWing && item.rig.rightWing) {
          const flap = Math.sin(elapsed * 6.5 + item.phase) * 0.45;
          item.rig.leftWing.rotation.z = flap;
          item.rig.rightWing.rotation.z = -flap;
        }
      }

      // 5. Drift Clouds
      for (const c of clouds) {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 34) c.group.position.x = -34;
      }

      // 5b. Roaming cute critters (bunnies hop, cats & puppies trot + wag tails)
      for (const cr of critters) {
        if (cr.wait > 0) {
          cr.wait -= dt;
          cr.rig.body.position.y = Math.max(0, Math.sin(elapsed * 2.6 + cr.phase) * 0.03);
          if (cr.rig.tail) {
            cr.rig.tail.rotation.y = Math.sin(elapsed * (cr.rig.kind === 'dog' ? 9 : 3.5) + cr.phase) * 0.45;
          }
          if (cr.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 1.6 + Math.random() * 3.4;
            cr.targetX = THREE.MathUtils.clamp(cr.homeX + Math.cos(ang) * dist, -PLAY_LIMIT_X + 2, PLAY_LIMIT_X - 2);
            cr.targetZ = THREE.MathUtils.clamp(cr.homeZ + Math.sin(ang) * dist, -PLAY_LIMIT_Z + 2, PLAY_LIMIT_Z - 2);
          }
        } else {
          const dx = cr.targetX - cr.rig.group.position.x;
          const dz = cr.targetZ - cr.rig.group.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.22) {
            cr.wait = 1.2 + Math.random() * 2.6;
          } else {
            const nx = dx / d;
            const nz = dz / d;
            cr.rig.group.position.x += nx * cr.speed * dt;
            cr.rig.group.position.z += nz * cr.speed * dt;
            cr.rig.group.rotation.y = Math.atan2(nx, nz);
            if (cr.rig.kind === 'bunny') {
              cr.rig.body.position.y = Math.abs(Math.sin(elapsed * 9.5 + cr.phase)) * 0.34;
            } else {
              cr.rig.body.position.y = Math.abs(Math.sin(elapsed * 8.5 + cr.phase)) * 0.1;
            }
            if (cr.rig.tail) {
              cr.rig.tail.rotation.y = Math.sin(elapsed * (cr.rig.kind === 'dog' ? 14 : 6) + cr.phase) * 0.55;
            }
          }
        }
      }

      // 5c. Fluttering butterflies
      for (const b of butterflies) {
        const a = elapsed * b.speed + b.phase;
        const bx = b.centerX + Math.cos(a) * b.radius;
        const bz = b.centerZ + Math.sin(a * 1.4) * b.radius * 0.8;
        b.rig.group.position.set(bx, b.height + Math.sin(elapsed * 3.1 + b.phase) * 0.35, bz);
        b.rig.group.rotation.y = -a + Math.PI / 2;
        const flap = Math.sin(elapsed * 18 + b.phase) * 0.65;
        b.rig.leftWing.rotation.y = flap;
        b.rig.rightWing.rotation.y = -flap;
      }

      // 6. Camera Viewpoint (3. Şahıs Orbit · 1. Şahıs Göz Bakışı · Kuş Bakışı)
      const viewMode = camModeRef.current;
      heroRig.group.visible = viewMode !== 'fps' || talkingRef.current;
      if (talkingRef.current) {
        _targetCamPos.set(ELDER_POS.x + 5.6, 3.6, ELDER_POS.z + 5.8);
        _targetLook.set(ELDER_POS.x, 1.9, ELDER_POS.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, dt);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _targetLook.x, 5.5, dt);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _targetLook.y, 5.5, dt);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _targetLook.z, 5.5, dt);
        camera.lookAt(_currentLook);
      } else if (viewMode === 'fps') {
        const eyeY = heroPosRef.current.y + 1.72;
        camera.position.set(heroPosRef.current.x, eyeY, heroPosRef.current.z);
        const lookDist = 12;
        camera.lookAt(
          heroPosRef.current.x - Math.sin(camYaw) * Math.cos(camPitch) * lookDist,
          eyeY - Math.sin(camPitch) * lookDist,
          heroPosRef.current.z - Math.cos(camYaw) * Math.cos(camPitch) * lookDist
        );
      } else if (viewMode === 'top') {
        const topH = 30 * camDistScale;
        _targetCamPos.set(
          heroPosRef.current.x + Math.sin(camYaw) * 8,
          topH + heroPosRef.current.y * 0.8,
          heroPosRef.current.z + Math.cos(camYaw) * 8
        );
        _targetLook.set(heroPosRef.current.x, 0.8 + heroPosRef.current.y * 0.7, heroPosRef.current.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5.5, dt);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _targetLook.x, 6.5, dt);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _targetLook.y, 6.5, dt);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _targetLook.z, 6.5, dt);
        camera.lookAt(_currentLook);
      } else {
        const baseDist = (flyModeRef.current ? 20.5 : 17.5) * camDistScale;
        const horiz = Math.cos(camPitch) * baseDist;
        const vert = Math.sin(camPitch) * baseDist;
        _targetCamPos.set(
          heroPosRef.current.x + Math.sin(camYaw) * horiz,
          heroPosRef.current.y + Math.max(2.2, vert) + 0.9,
          heroPosRef.current.z + Math.cos(camYaw) * horiz
        );
        _targetLook.set(heroPosRef.current.x, 1.2 + heroPosRef.current.y * 0.7, heroPosRef.current.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5.8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5.8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5.8, dt);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _targetLook.x, 6.8, dt);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _targetLook.y, 6.8, dt);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _targetLook.z, 6.8, dt);
        camera.lookAt(_currentLook);
      }

      // 7. Compute nearest interactable
      let nextNearby: NearbyTargetInfo | null = null;
      if (Math.hypot(heroPosRef.current.x - ELDER_POS.x, heroPosRef.current.z - ELDER_POS.z) < 3.4) {
        nextNearby = { kind: 'elder', label: 'Bilge Dede ile Konuş' };
      } else if (Math.hypot(heroPosRef.current.x - SHOP_POS.x, heroPosRef.current.z - SHOP_POS.z) < 3.8) {
        nextNearby = { kind: 'shop', label: 'Dükkana Gir' };
      } else if (Math.hypot(heroPosRef.current.x - PORTAL_POS.x, heroPosRef.current.z - PORTAL_POS.z) < 3.6) {
        nextNearby = { kind: 'portal', label: 'Dünya Portalı (15 Dünya)' };
      } else {
        for (const e of enemiesRef.current) {
          if (Math.hypot(heroPosRef.current.x - e.x, heroPosRef.current.z - e.z) < (e.isBoss ? 4.0 : 3.0)) {
            nextNearby = { kind: 'enemy', enemy: e, label: `${e.name} ile Savaş` };
            break;
          }
        }
      }
      const nextKey = nextNearby ? `${nextNearby.kind}:${nextNearby.label}` : '';
      if (nextKey !== lastNearbyKey) {
        lastNearbyKey = nextKey;
        lastNearby = nextNearby;
        onNearbyRef.current(nextNearby);
      }

      renderer.render(scene, camera);

      // 8. Project crisp HTML nameplates directly onto screen (cached viewportW/H, zero layout read!)
      projectLabel('hero', heroPosRef.current.x, 2.75, heroPosRef.current.z, viewportW, viewportH);
      projectLabel('elder', ELDER_POS.x, 4.15, ELDER_POS.z, viewportW, viewportH);
      projectLabel('shop', SHOP_POS.x, 3.35, SHOP_POS.z, viewportW, viewportH);
      projectLabel('portal', PORTAL_POS.x, 4.65, PORTAL_POS.z, viewportW, viewportH);
      for (const e of enemiesRef.current) {
        projectLabel(e.id, e.x, e.isBoss ? 4.2 : 2.35, e.z, viewportW, viewportH);
      }
      for (const [id, entry] of remoteRigs.entries()) {
        const el = remoteLabelRefs.current.get(id);
        if (!el) continue;
        _projVec.set(entry.pos.x, 2.75, entry.pos.z);
        _projVec.project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * viewportW;
        const sy = (-_projVec.y * 0.5 + 0.5) * viewportH;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      renderer.domElement.removeEventListener('wheel', onCanvasWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onLockedMouseMove);
      onCommitRef.current(heroPosRef.current.x, heroPosRef.current.z);
      disposeObject(scene);
      if (groundTexture) groundTexture.dispose();
      if (envTex) envTex.dispose();
      renderer.dispose();
      rebuildWorldFnRef.current = null;
      rebuildHeroFnRef.current = null;
    };
  }, [graphicsQuality]);

  if (webglError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-sky-100 text-slate-900 p-6 text-center">
        <div className="max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-md">
          <h2 className="font-display text-xl font-bold">3D Grafik Açılamadı</h2>
          <p className="mt-2 text-sm text-slate-600">
            Tarayıcında veya bilgisayarında WebGL desteği kapalı görünüyor. Donanım hızlandırmayı açıp tekrar dene.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Crisp Projected Nameplates (clickable/tappable!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        <button
          ref={(el) => {
            labelRefs.current.set('hero', el);
          }}
          type="button"
          className="pointer-events-none absolute top-0 left-0 px-2.5 py-0.5 rounded-md bg-slate-900/90 text-white text-[11px] font-bold whitespace-nowrap shadow-sm"
          style={{ opacity: 0 }}
        >
          {hero.name}
        </button>

        <button
          ref={(el) => {
            labelRefs.current.set('elder', el);
          }}
          type="button"
          onClick={() => onSelectTarget({ kind: 'elder', label: 'Bilge Dede ile Konuş' })}
          className={`pointer-events-auto cursor-pointer absolute top-0 left-0 px-2.5 py-1 rounded-lg border-2 text-xs font-extrabold whitespace-nowrap shadow-sm ${
            questReady
              ? 'bg-emerald-600 border-emerald-200 text-white'
              : 'bg-white border-blue-400 text-blue-950'
          }`}
          style={{ opacity: 0 }}
        >
          Bilge Dede {questReady ? '(!)' : '(?)'}
        </button>

        <button
          ref={(el) => {
            labelRefs.current.set('shop', el);
          }}
          type="button"
          onClick={() => onSelectTarget({ kind: 'shop', label: 'Büyük Dükkan Evi' })}
          className="pointer-events-auto cursor-pointer absolute top-0 left-0 px-2.5 py-1 rounded-lg bg-amber-50 border-2 border-amber-400 text-amber-950 text-xs font-extrabold whitespace-nowrap shadow-sm"
          style={{ opacity: 0 }}
        >
          Dükkan Evi
        </button>

        <button
          ref={(el) => {
            labelRefs.current.set('portal', el);
          }}
          type="button"
          onClick={() => onSelectTarget({ kind: 'portal', label: 'Dünya Portalı (15 Dünya)' })}
          className="pointer-events-auto cursor-pointer absolute top-0 left-0 px-3 py-1 rounded-lg bg-sky-600 border-2 border-sky-200 text-white text-xs font-extrabold whitespace-nowrap shadow-sm"
          style={{ opacity: 0 }}
        >
          Dünya Portalı ({world.id}/15)
        </button>

        {enemies.map((e) => (
          <button
            key={e.id}
            ref={(el) => {
              labelRefs.current.set(e.id, el);
            }}
            type="button"
            onClick={() => onSelectTarget({ kind: 'enemy', enemy: e, label: `${e.name} ile Savaş` })}
            className={`pointer-events-auto cursor-pointer absolute top-0 left-0 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap shadow-sm ${
              e.isBoss
                ? 'bg-red-700 border-2 border-amber-300 text-white text-xs'
                : 'bg-white/95 border border-slate-300 text-slate-900'
            }`}
            style={{ opacity: 0 }}
          >
            {e.name}
          </button>
        ))}

        {remotePlayers
          .filter((rp) => rp.worldId === world.id)
          .map((rp) => (
            <div
              key={rp.uid}
              ref={(el) => {
                remoteLabelRefs.current.set(rp.uid, el);
              }}
              className="pointer-events-none absolute top-0 left-0 flex flex-col items-center gap-0.5 whitespace-nowrap"
              style={{ opacity: 0 }}
            >
              {rp.emote && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-300 border border-amber-500 text-slate-900 text-[11px] font-extrabold shadow">
                  {rp.emote}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-indigo-700/95 text-white text-[11px] font-bold shadow">
                {rp.displayName}
              </span>
            </div>
          ))}
      </div>

      {/* Compact Real-Time Mini-Map (Top-Left below header) */}
      <div
        className="pointer-events-none hidden sm:block fixed top-18 left-3 sm:left-5 z-20 w-36 h-28 rounded-2xl bg-slate-900/75 border-2 border-white/80 shadow-lg overflow-hidden"
        aria-label="Mini harita"
      >
        {/* Portal dot */}
        <span
          className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400 border border-white"
          style={{
            left: `${((PORTAL_POS.x + PLAY_LIMIT_X) / (PLAY_LIMIT_X * 2)) * 100}%`,
            top: `${((PORTAL_POS.z + PLAY_LIMIT_Z) / (PLAY_LIMIT_Z * 2)) * 100}%`,
          }}
        />
        {/* Bilge Dede dot */}
        <span
          className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500 border border-white"
          style={{
            left: `${((ELDER_POS.x + PLAY_LIMIT_X) / (PLAY_LIMIT_X * 2)) * 100}%`,
            top: `${((ELDER_POS.z + PLAY_LIMIT_Z) / (PLAY_LIMIT_Z * 2)) * 100}%`,
          }}
        />
        {/* Shop dot */}
        <span
          className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 border border-white"
          style={{
            left: `${((SHOP_POS.x + PLAY_LIMIT_X) / (PLAY_LIMIT_X * 2)) * 100}%`,
            top: `${((SHOP_POS.z + PLAY_LIMIT_Z) / (PLAY_LIMIT_Z * 2)) * 100}%`,
          }}
        />
        {/* Enemy & Boss dots */}
        {enemies.map((e) => (
          <span
            key={e.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
              e.isBoss ? 'w-3 h-3 bg-red-500 border border-amber-300' : 'w-1.5 h-1.5 bg-slate-200/90'
            }`}
            style={{
              left: `${((e.x + PLAY_LIMIT_X) / (PLAY_LIMIT_X * 2)) * 100}%`,
              top: `${((e.z + PLAY_LIMIT_Z) / (PLAY_LIMIT_Z * 2)) * 100}%`,
            }}
          />
        ))}
        {/* Live Hero dot */}
        <div
          ref={miniHeroRef}
          className="absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 border-2 border-white shadow"
          style={{ left: '50%', top: '50%' }}
        />
        <span className="absolute bottom-1 right-1.5 text-[9px] font-bold text-white/80 tracking-wide">
          Harita
        </span>
      </div>
      {/* Camera Viewpoint Switcher (TPS / FPS / Top-Down · V tuşu · Sürükleyip döndür) */}
      <button
        type="button"
        onClick={() => setCamMode((cur) => (cur === 'tps' ? 'fps' : cur === 'fps' ? 'top' : 'tps'))}
        title="Bakış Açısı Değiştir (V tuşu · 1. Şahısta tıklayınca fare kilitlenir)"
        className="pointer-events-auto cursor-pointer fixed top-18 sm:top-[196px] left-3 sm:left-5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-b-[3px] border-indigo-900 text-white text-xs font-extrabold shadow-lg"
      >
        <Eye className="w-4 h-4" />
        <span>{camMode === 'tps' ? '3. Şahıs' : camMode === 'fps' ? '1. Şahıs' : 'Kuş Bakışı'}</span>
      </button>

      {/* FPS Crosshair & Pointer Lock Hint */}
      {camMode === 'fps' && !paused && (
        <>
          <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
            <div className="relative w-5 h-5 opacity-80">
              <span className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_2px_#000]" />
              <span className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 bg-white shadow-[0_0_2px_#000]" />
            </div>
          </div>
          <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-slate-950/75 text-white text-[11px] font-bold">
            {pointerLocked ? 'Fare Kilitli · ESC ile çık' : 'Fareyi kilitlemek için ekrana tıkla'}
          </div>
        </>
      )}
    </div>
  );
}
