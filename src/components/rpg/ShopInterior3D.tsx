import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowUp,
  Coins,
  DoorOpen,
  FlaskConical,
  PawPrint,
  Shield,
  Swords,
} from 'lucide-react';
import { buildHero3D, buildPet3D } from './world3d/builders';
import { applyBoxWorldUVs } from './world3d/pbrTextures';
import {
  buildFramedPainting3D,
  buildInteriorWindow3D,
  buildPatternedRug3D,
  buildPottedPlant3D,
  makeInteriorFloorTextures,
} from '../serbest/interiorModels3D';
import { FpsCounter } from '../common/FpsCounter';
import type { RpgHeroSave } from '../../types/rpg';
import { playDoorSound, playJumpSound, playTapSound } from '../../utils/sound';

export type ShopDepartment = 'armor' | 'weapon' | 'pets' | 'potions';

interface ShopInterior3DProps {
  hero: RpgHeroSave;
  soundEnabled: boolean;
  onOpenDepartment: (dept: ShopDepartment) => void;
  onExit: () => void;
}

interface ShopZone {
  id: ShopDepartment | 'door';
  label: string;
  shortTag: string;
  x: number;
  z: number;
  yLabel: number;
  radius: number;
  color: string;
}

const SHOP_ZONES: ShopZone[] = [
  {
    id: 'armor',
    label: 'Zırh & Kıyafetleri İncele',
    shortTag: '🛡️ Zırhlar',
    x: -6.4,
    z: -3.2,
    yLabel: 4.1,
    radius: 3.1,
    color: '#2563eb',
  },
  {
    id: 'weapon',
    label: 'Kılıç & Silahları İncele',
    shortTag: '⚔️ Kılıçlar',
    x: 6.4,
    z: -3.2,
    yLabel: 4.1,
    radius: 3.1,
    color: '#ea580c',
  },
  {
    id: 'pets',
    label: 'Evcil Hayvanlara Bak',
    shortTag: '🐾 Pet Köşesi',
    x: -6.4,
    z: 2.5,
    yLabel: 2.8,
    radius: 2.9,
    color: '#059669',
  },
  {
    id: 'potions',
    label: 'İksir Barını Aç',
    shortTag: '🧪 İksirler',
    x: 6.4,
    z: 2.5,
    yLabel: 3.1,
    radius: 2.9,
    color: '#9333ea',
  },
  {
    id: 'door',
    label: 'Dışarı Çık',
    shortTag: '🚪 Çıkış',
    x: 0,
    z: 6.1,
    yLabel: 1.9,
    radius: 2.2,
    color: '#10b981',
  },
];

function disposeObj(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export function ShopInterior3D({
  hero,
  soundEnabled,
  onOpenDepartment,
  onExit,
}: ShopInterior3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const [nearby, setNearby] = useState<ShopZone | null>(null);

  const joyVecRef = useRef({ x: 0, y: 0 });
  const jumpQueuedRef = useRef(false);
  const joyPadRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const activeTouchId = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const heroRef = useRef(hero);
  const heroPosRef = useRef(new THREE.Vector3(0, 0, 4.6));

  soundEnabledRef.current = soundEnabled;
  heroRef.current = hero;

  useEffect(() => {
    playDoorSound(soundEnabledRef.current);
  }, []);

  const handleExit = () => {
    playDoorSound(soundEnabledRef.current);
    onExit();
  };

  const triggerZone = (z: ShopZone) => {
    if (z.id === 'door') {
      handleExit();
    } else {
      playTapSound(soundEnabledRef.current);
      onOpenDepartment(z.id);
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    const knob = joyKnobRef.current;
    if (!pad || !knob) return;
    const rect = pad.getBoundingClientRect();
    const maxR = rect.width * 0.36;
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    joyVecRef.current.x = dx / maxR;
    joyVecRef.current.y = dy / maxR;
  };

  const resetJoystick = () => {
    activeTouchId.current = null;
    joyVecRef.current.x = 0;
    joyVecRef.current.y = 0;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
  };

  const heroLookKey = [
    hero.gender,
    hero.hairStyle,
    hero.hairColor,
    hero.outfitColor,
    hero.equippedOutfit ?? '',
    hero.equippedHat ?? '',
    hero.equippedWeapon ?? '',
  ].join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const W = 20;
    const D = 15;
    const H = 6.6;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    let vw = container.clientWidth || window.innerWidth;
    let vh = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(vw, vh);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#231d19');
    scene.fog = new THREE.FogExp2('#231d19', 0.014);

    // Subtle studio environment reflections for armor, brass & glass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(48, vw / vh, 0.1, 100);
    camera.position.set(0, 9.8, 15.5);

    // Rich warm Guild Hall PBR lighting
    const hemi = new THREE.HemisphereLight('#fff7ed', '#4c3e32', 0.95);
    scene.add(hemi);
    const keyDir = new THREE.DirectionalLight('#ffedd5', 1.35);
    keyDir.position.set(5, 13, 9);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.near = 2;
    keyDir.shadow.camera.far = 36;
    keyDir.shadow.camera.left = -13;
    keyDir.shadow.camera.right = 13;
    keyDir.shadow.camera.top = 12;
    keyDir.shadow.camera.bottom = -12;
    keyDir.shadow.bias = -0.0005;
    keyDir.shadow.normalBias = 0.025;
    scene.add(keyDir);

    const centerLight = new THREE.PointLight('#fef3c7', 16, 26, 2);
    centerLight.position.set(0, H - 1.1, -0.5);
    scene.add(centerLight);
    const armorLight = new THREE.PointLight('#60a5fa', 12, 16, 2);
    armorLight.position.set(-6.4, 3.8, -3.2);
    scene.add(armorLight);
    const forgeLight = new THREE.PointLight('#fb923c', 18, 18, 2);
    forgeLight.position.set(6.4, 3.6, -3.2);
    scene.add(forgeLight);
    const petLight = new THREE.PointLight('#34d399', 10, 14, 2);
    petLight.position.set(-6.4, 3.2, 2.5);
    scene.add(petLight);
    const potionLight = new THREE.PointLight('#c084fc', 14, 14, 2);
    potionLight.position.set(6.4, 3.2, 2.5);
    scene.add(potionLight);

    // Grand seamless normal-mapped oak floor
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floorPack = makeInteriorFloorTextures('wood', maxAniso);
    floorPack.map.repeat.set(5, 4);
    floorPack.normalMap.repeat.set(5, 4);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({
        map: floorPack.map,
        normalMap: floorPack.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Walls (Back, Left, Right — front cutaway!) with wainscoting & trim
    const wallMat = new THREE.MeshStandardMaterial({ color: '#f7ecd6', roughness: 0.88, metalness: 0.02 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: '#6b3e1e', roughness: 0.72, metalness: 0.05 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#b47b3c', roughness: 0.58, metalness: 0.12 });
    const beamMat = new THREE.MeshStandardMaterial({ color: '#4c2b12', roughness: 0.78, metalness: 0.04 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.78 });

    const backWallGeo = new THREE.BoxGeometry(W, H, 0.4);
    applyBoxWorldUVs(backWallGeo, 0.5);
    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, H / 2, -D / 2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const sideWallGeo = new THREE.BoxGeometry(0.4, H, D);
    applyBoxWorldUVs(sideWallGeo, 0.5);
    const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
    leftWall.position.set(-W / 2, H / 2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo.clone(), wallMat);
    rightWall.position.set(W / 2, H / 2, 0);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Wood wainscoting panels & chair rail
    const wainH = 1.35;
    const backWain = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, wainH, 0.08), wainscotMat);
    backWain.position.set(0, wainH / 2, -D / 2 + 0.22);
    backWain.receiveShadow = true;
    scene.add(backWain);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.14), trimMat);
    backRail.position.set(0, wainH + 0.05, -D / 2 + 0.25);
    scene.add(backRail);

    for (const sx of [-1, 1]) {
      const sWain = new THREE.Mesh(new THREE.BoxGeometry(0.08, wainH, D - 0.1), wainscotMat);
      sWain.position.set(sx * (W / 2 - 0.22), wainH / 2, 0);
      sWain.receiveShadow = true;
      scene.add(sWain);
      const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, D), trimMat);
      sRail.position.set(sx * (W / 2 - 0.25), wainH + 0.05, 0);
      scene.add(sRail);
    }

    // Timber pillars & ceiling rafters
    for (const px of [-W / 2 + 0.35, -3.4, 3.4, W / 2 - 0.35]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.56, H, 0.56), beamMat);
      pillar.position.set(px, H / 2, -D / 2 + 0.32);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.48, 0.55), beamMat);
    crossBeam.position.set(0, H - 0.24, -D / 2 + 0.35);
    scene.add(crossBeam);

    for (const bz of [-4.2, 0, 4.2]) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(W, 0.32, 0.34), beamMat);
      rafter.position.set(0, H - 0.16, bz);
      rafter.castShadow = true;
      scene.add(rafter);
    }

    // Side sunlit windows & back wall framed paintings
    const winL = buildInteriorWindow3D(false);
    winL.rotation.y = Math.PI / 2;
    winL.position.set(-W / 2 + 0.24, 3.7, -0.3);
    scene.add(winL);
    const winR = buildInteriorWindow3D(false);
    winR.rotation.y = -Math.PI / 2;
    winR.position.set(W / 2 - 0.24, 3.7, -0.3);
    scene.add(winR);

    const artL = buildFramedPainting3D('sunset');
    artL.position.set(-3.1, 3.9, -D / 2 + 0.26);
    artL.scale.setScalar(0.85);
    scene.add(artL);
    const artR = buildFramedPainting3D('forest');
    artR.position.set(3.1, 3.9, -D / 2 + 0.26);
    artR.scale.setScalar(0.85);
    scene.add(artR);

    // Potted greenery in corners & flanking exit
    const plantCoords: [number, number, number][] = [
      [-8.8, 6.2, 1.1],
      [8.8, 6.2, 1.1],
      [-2.35, 6.1, 0.92],
      [2.35, 6.1, 0.92],
    ];
    for (const [px, pz, sc] of plantCoords) {
      const p = buildPottedPlant3D(sc);
      p.position.set(px, 0, pz);
      scene.add(p);
    }

    // Grand patterned red runner leading from Exit Door into the Hall
    const runner = buildPatternedRug3D('#991b1b', '#fbbf24', 3.4, D - 2.6);
    runner.position.set(0, 0.015, 0.6);
    scene.add(runner);

    // Central Grand Shopkeeper Counter
    const centerDesk = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.08, 1.32),
      wainscotMat
    );
    centerDesk.position.set(0, 0.54, -5.2);
    centerDesk.castShadow = true;
    centerDesk.receiveShadow = true;
    scene.add(centerDesk);
    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(4.65, 0.14, 1.52),
      trimMat
    );
    counterTop.position.set(0, 1.12, -5.2);
    counterTop.castShadow = true;
    scene.add(counterTop);
    const skBell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brassMat);
    skBell.scale.y = 0.7;
    skBell.position.set(1.55, 1.24, -4.95);
    scene.add(skBell);

    const skGroup = new THREE.Group();
    skGroup.position.set(0, 0, -6.15);
    const skBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, 1.25, 16),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.68 })
    );
    skBody.position.y = 0.85;
    skBody.castShadow = true;
    skGroup.add(skBody);
    const skHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 16),
      new THREE.MeshStandardMaterial({ color: '#f6d2b0', roughness: 0.72 })
    );
    skHead.position.y = 1.76;
    skHead.castShadow = true;
    skGroup.add(skHead);
    const skHat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.45, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.58 })
    );
    skHat.position.y = 2.18;
    skGroup.add(skHat);
    scene.add(skGroup);

    // Hanging Brass Chandelier
    const chandelier = new THREE.Group();
    chandelier.position.set(0, H - 1.15, -0.5);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), ironMat);
    chain.position.y = 0.6;
    chandelier.add(chain);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 10, 32), brassMat);
    ring.rotation.x = Math.PI / 2;
    chandelier.add(ring);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.14, 8), brassMat);
      cup.position.set(Math.cos(a) * 1.45, 0.08, Math.sin(a) * 1.45);
      chandelier.add(cup);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 12, 12),
        new THREE.MeshStandardMaterial({
          color: '#fef9c3',
          emissive: '#fbbf24',
          emissiveIntensity: 1.9,
          roughness: 0.2,
        })
      );
      bulb.position.set(Math.cos(a) * 1.45, 0.24, Math.sin(a) * 1.45);
      chandelier.add(bulb);
    }
    scene.add(chandelier);

    // Helper for Department Floor Rings
    const addZoneRing = (x: number, z: number, radius: number, color: string) => {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius + 0.15, 0.04, 32),
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.18, roughness: 0.5 })
      );
      pad.position.set(x, 0.02, z);
      pad.receiveShadow = true;
      scene.add(pad);
      const r = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.14, radius, 32),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0.05, z);
      scene.add(r);
    };

    // ====================================================
    // 1. ZIRH & KIYAFET BÖLÜMÜ (Left Back: -6.4, -3.2)
    // ====================================================
    addZoneRing(-6.4, -3.2, 2.7, '#2563eb');
    const armorBanner = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 3.2, 0.12),
      new THREE.MeshStandardMaterial({ color: '#1e40af', roughness: 0.78 })
    );
    armorBanner.position.set(-6.4, 4.1, -D / 2 + 0.35);
    scene.add(armorBanner);

    const armorColors = ['#1e40af', '#b91c1c', '#7c3aed'];
    const crownColors = ['#cbd5e1', '#facc15', '#38bdf8'];
    armorColors.forEach((col, i) => {
      const mx = -8.2 + i * 1.8;
      const mz = -5.1;
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.74, 0.45, 20),
        ironMat
      );
      ped.position.set(mx, 0.225, mz);
      ped.castShadow = true;
      ped.receiveShadow = true;
      scene.add(ped);
      const chest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.36, 1.05, 16),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.65 })
      );
      chest.position.set(mx, 1.25, mz);
      chest.castShadow = true;
      scene.add(chest);
      const accentMat = new THREE.MeshStandardMaterial({ color: crownColors[i], roughness: 0.24, metalness: 0.85 });
      for (const sx of [-0.46, 0.46]) {
        const paul = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), accentMat);
        paul.position.set(mx + sx, 1.66, mz);
        paul.castShadow = true;
        scene.add(paul);
      }
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), accentMat);
      helm.position.set(mx, 2.15, mz);
      helm.castShadow = true;
      scene.add(helm);
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 1.15, 0.08),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
      );
      cape.position.set(mx, 1.22, mz - 0.35);
      scene.add(cape);
    });

    // ====================================================
    // 2. KILIÇ & SİLAH OCAĞI (Right Back: 6.4, -3.2)
    // ====================================================
    addZoneRing(6.4, -3.2, 2.7, '#ea580c');
    const weaponRack = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.8, 0.36),
      beamMat
    );
    weaponRack.position.set(6.4, 2.2, -D / 2 + 0.48);
    weaponRack.castShadow = true;
    weaponRack.receiveShadow = true;
    scene.add(weaponRack);

    // Blacksmith Anvil
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.75), ironMat);
    anvilBase.position.set(4.5, 0.325, -4.6);
    anvilBase.castShadow = true;
    scene.add(anvilBase);
    const anvilTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.4, 0.86),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.3, metalness: 0.88 })
    );
    anvilTop.position.set(4.5, 0.82, -4.6);
    anvilTop.castShadow = true;
    scene.add(anvilTop);

    // Display Swords on Pedestal (Spinning Centerpiece!)
    const swordColors = ['#0284c7', '#ea580c', '#ec4899'];
    const spinSwords: THREE.Group[] = [];
    swordColors.forEach((sc, i) => {
      const sx = 4.9 + i * 1.5;
      const sz = -6.0;
      const sGrp = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.85, 0.08),
        new THREE.MeshStandardMaterial({
          color: sc,
          emissive: sc,
          emissiveIntensity: 0.5,
          roughness: 0.18,
          metalness: 0.82,
        })
      );
      blade.position.y = 1.2;
      sGrp.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.16), brassMat);
      guard.position.y = 0.25;
      sGrp.add(guard);
      const hilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.48, 10),
        wainscotMat
      );
      hilt.position.y = 0;
      sGrp.add(hilt);
      sGrp.position.set(sx, 1.35, sz);
      scene.add(sGrp);
      spinSwords.push(sGrp);
    });

    const spinCenterSword = new THREE.Group();
    const bigBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.1, 0.1),
      new THREE.MeshStandardMaterial({
        color: '#f472b6',
        emissive: '#db2777',
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.85,
      })
    );
    bigBlade.position.y = 1.1;
    spinCenterSword.add(bigBlade);
    const bigGuard = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, 0.22), brassMat);
    spinCenterSword.add(bigGuard);
    spinCenterSword.position.set(6.4, 2.1, -3.5);
    scene.add(spinCenterSword);
    const forgePed = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.92, 0.5, 20), ironMat);
    forgePed.position.set(6.4, 0.25, -3.5);
    forgePed.castShadow = true;
    forgePed.receiveShadow = true;
    scene.add(forgePed);

    // ====================================================
    // 3. EVCİL HAYVAN KÖŞESİ (Left Front: -6.4, 2.5)
    // ====================================================
    addZoneRing(-6.4, 2.5, 2.6, '#059669');
    const petCushions = [
      { kind: 'cat' as const, x: -7.9, z: 1.9, col: '#fca5a5' },
      { kind: 'owl' as const, x: -6.9, z: 3.15, col: '#a5b4fc' },
      { kind: 'dragon_pet' as const, x: -5.4, z: 2.0, col: '#fde047' },
      { kind: 'fairy' as const, x: -5.8, z: 3.25, col: '#f9a8d4' },
    ];
    const petRigs: { grp: THREE.Group; phase: number; baseY: number }[] = [];
    petCushions.forEach((pc, i) => {
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.82, 0.26, 22),
        new THREE.MeshStandardMaterial({ color: pc.col, roughness: 0.92 })
      );
      cushion.position.set(pc.x, 0.13, pc.z);
      cushion.castShadow = true;
      cushion.receiveShadow = true;
      scene.add(cushion);
      const pr = buildPet3D(pc.kind);
      pr.group.position.set(pc.x, 0.3, pc.z);
      pr.group.rotation.y = Math.PI * 0.25;
      scene.add(pr.group);
      petRigs.push({ grp: pr.group, phase: i * 1.4, baseY: 0.3 });
    });

    // ====================================================
    // 4. İKSİR & SİMYA BARI (Right Front: 6.4, 2.5)
    // ====================================================
    addZoneRing(6.4, 2.5, 2.6, '#9333ea');
    const potTable = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.15), wainscotMat);
    potTable.position.set(6.4, 0.5, 1.4);
    potTable.castShadow = true;
    potTable.receiveShadow = true;
    scene.add(potTable);
    const potTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 1.32), trimMat);
    potTop.position.set(6.4, 1.04, 1.4);
    potTop.castShadow = true;
    scene.add(potTop);
    const potColors = ['#ef4444', '#0ea5e9', '#f59e0b', '#10b981', '#a855f7'];
    potColors.forEach((pc, i) => {
      const bottle = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 14),
        new THREE.MeshStandardMaterial({
          color: pc,
          emissive: pc,
          emissiveIntensity: 0.65,
          roughness: 0.12,
          metalness: 0.15,
        })
      );
      bottle.position.set(5.1 + i * 0.65, 1.32, 1.4);
      scene.add(bottle);
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.3 })
      );
      neck.position.set(5.1 + i * 0.65, 1.56, 1.4);
      scene.add(neck);
    });
    // Bubbling Cauldron
    const cauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.66, 18, 14),
      ironMat
    );
    cauldron.scale.y = 0.78;
    cauldron.position.set(8.2, 0.52, 2.8);
    cauldron.castShadow = true;
    scene.add(cauldron);
    const brew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.48, 0.12, 18),
      new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#9333ea',
        emissiveIntensity: 1.4,
        roughness: 0.15,
      })
    );
    brew.position.set(8.2, 0.92, 2.8);
    scene.add(brew);

    // Exit Mat
    const exitMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.08, 1.2),
      new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.35, roughness: 0.65 })
    );
    exitMat.position.set(0, 0.04, D / 2 - 0.8);
    exitMat.receiveShadow = true;
    scene.add(exitMat);

    // Player Hero
    const heroRig = buildHero3D(heroRef.current);
    const pos = heroPosRef.current;
    let vy = 0;
    let facing = Math.PI;
    heroRig.group.position.copy(pos);
    heroRig.group.rotation.y = facing;
    scene.add(heroRig.group);

    // Controls
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
        if (k === ' ') jumpQueuedRef.current = true;
        else keys.add(k);
      } else if (k === 'e' || k === 'enter') {
        if (lastZoneObj) {
          e.preventDefault();
          triggerZone(lastZoneObj);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const walkTarget = new THREE.Vector2(pos.x, pos.z);
    let hasTarget = false;
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(floor, false);
      if (hits.length > 0) {
        walkTarget.set(hits[0].point.x, hits[0].point.z);
        hasTarget = true;
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      vw = container.clientWidth || window.innerWidth;
      vh = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = vw / vh;
      camera.updateProjectionMatrix();
      renderer.setSize(vw, vh);
    };
    window.addEventListener('resize', onResize);

    const projVec = new THREE.Vector3();
    let raf = 0;
    let disposed = false;
    let last = performance.now();
    let elapsed = 0;
    let lastZoneId = '';
    let lastZoneObj: ShopZone | null = null;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      // Animate Spinning Swords & Bouncing Pets & Glowing Brew
      spinCenterSword.rotation.y += dt * 1.6;
      spinCenterSword.position.y = 2.05 + Math.sin(elapsed * 2.5) * 0.22;
      spinSwords.forEach((s, idx) => {
        s.rotation.z = Math.sin(elapsed * 1.2 + idx) * 0.08;
      });
      petRigs.forEach((p) => {
        p.grp.position.y = p.baseY + Math.abs(Math.sin(elapsed * 3.8 + p.phase)) * 0.24;
      });
      brew.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.06);

      // Movement
      let vx = joyVecRef.current.x;
      let vz = joyVecRef.current.y;
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
      if (keys.has('d') || keys.has('arrowright')) vx += 1;
      if (keys.has('w') || keys.has('arrowup')) vz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) vz += 1;

      if (Math.hypot(vx, vz) > 0.08) hasTarget = false;
      else if (hasTarget) {
        const dx = walkTarget.x - pos.x;
        const dz = walkTarget.y - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35) hasTarget = false;
        else {
          vx = dx / d;
          vz = dz / d;
        }
      }

      const len = Math.hypot(vx, vz);
      const moving = len > 0.08;
      if (moving) {
        const nx = vx / Math.max(1, len);
        const nz = vz / Math.max(1, len);
        pos.x = THREE.MathUtils.clamp(pos.x + nx * 7.8 * dt, -W / 2 + 1.0, W / 2 - 1.0);
        pos.z = THREE.MathUtils.clamp(pos.z + nz * 7.8 * dt, -D / 2 + 2.2, D / 2 - 0.8);
        const yaw = Math.atan2(nx, nz);
        let diff = yaw - facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facing += diff * Math.min(1, dt * 12);
      }

      if (jumpQueuedRef.current && pos.y <= 0.04) {
        vy = 8.4;
        playJumpSound(soundEnabledRef.current);
      }
      jumpQueuedRef.current = false;
      if (pos.y > 0 || vy > 0) {
        pos.y += vy * dt;
        vy -= 21 * dt;
        if (pos.y <= 0) {
          pos.y = 0;
          vy = 0;
        }
      }

      heroRig.group.position.copy(pos);
      heroRig.group.rotation.y = facing;
      if (moving && pos.y <= 0.04) {
        const sw = Math.sin(elapsed * 13);
        heroRig.leftLeg.rotation.x = sw * 0.55;
        heroRig.rightLeg.rotation.x = -sw * 0.55;
        heroRig.leftArm.rotation.x = -sw * 0.45;
        heroRig.rightArm.rotation.x = sw * 0.35;
      } else {
        heroRig.leftLeg.rotation.x = THREE.MathUtils.damp(heroRig.leftLeg.rotation.x, 0, 10, dt);
        heroRig.rightLeg.rotation.x = THREE.MathUtils.damp(heroRig.rightLeg.rotation.x, 0, 10, dt);
        heroRig.leftArm.rotation.x = THREE.MathUtils.damp(heroRig.leftArm.rotation.x, 0, 10, dt);
        heroRig.rightArm.rotation.x = THREE.MathUtils.damp(heroRig.rightArm.rotation.x, 0, 10, dt);
      }

      let found: ShopZone | null = null;
      for (const z of SHOP_ZONES) {
        if (Math.hypot(pos.x - z.x, pos.z - z.z) < z.radius) {
          found = z;
          break;
        }
      }
      const nextId = found ? found.id : '';
      if (nextId !== lastZoneId) {
        lastZoneId = nextId;
        lastZoneObj = found;
        setNearby(found);
      }

      camera.position.lerp(new THREE.Vector3(pos.x * 0.42, 8.8 + pos.y * 0.25, pos.z * 0.38 + 13.4), Math.min(1, dt * 5));
      camera.lookAt(pos.x * 0.32, 1.3 + pos.y * 0.2, pos.z * 0.25 - 1.2);

      // Project floating 3D department labels
      for (const z of SHOP_ZONES) {
        const el = labelRefs.current.get(z.id);
        if (!el) continue;
        projVec.set(z.x, z.yLabel, z.z);
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      floorPack.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposeObj(scene);
      renderer.dispose();
    };
  }, [heroLookKey]);

  const zoneIcon = (id: ShopZone['id']) => {
    if (id === 'armor') return <Shield className="w-5 h-5" />;
    if (id === 'weapon') return <Swords className="w-5 h-5" />;
    if (id === 'pets') return <PawPrint className="w-5 h-5" />;
    if (id === 'potions') return <FlaskConical className="w-5 h-5" />;
    return <DoorOpen className="w-5 h-5" />;
  };

  return (
    <div className="fixed inset-0 z-30 bg-stone-900 overflow-hidden select-none">
      <div ref={mountRef} className="absolute inset-0" />

      {/* Projected Floating 3D Department Signs */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {SHOP_ZONES.map((z) => (
          <div
            key={z.id}
            ref={(el) => {
              labelRefs.current.set(z.id, el);
            }}
            style={{ opacity: 0, backgroundColor: z.color }}
            className="absolute top-0 left-0 px-3 py-1 rounded-xl border-2 border-white/80 text-white text-xs font-extrabold shadow-xl whitespace-nowrap"
          >
            {z.shortTag}
          </div>
        ))}
      </div>

      {/* Top HUD */}
      <div className="fixed top-2.5 left-2.5 right-2.5 z-40 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-[3px] border-emerald-900 text-white font-extrabold text-xs sm:text-sm shadow-lg cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dışarı Çık</span>
          </button>
          <div className="px-3.5 py-2 rounded-2xl bg-amber-600 text-white font-display text-xs sm:text-sm font-extrabold shadow-lg">
            Büyük Dükkan Evi
          </div>
          <div className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-white/95 text-amber-800 font-extrabold text-xs shadow-lg tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{hero.coins}</span>
          </div>
          <FpsCounter />
        </div>

        <div className="hidden md:flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => onOpenDepartment('armor')}
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow cursor-pointer"
          >
            Zırhlar
          </button>
          <button
            type="button"
            onClick={() => onOpenDepartment('weapon')}
            className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold shadow cursor-pointer"
          >
            Kılıçlar
          </button>
          <button
            type="button"
            onClick={() => onOpenDepartment('pets')}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow cursor-pointer"
          >
            Petler
          </button>
          <button
            type="button"
            onClick={() => onOpenDepartment('potions')}
            className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold shadow cursor-pointer"
          >
            İksirler
          </button>
        </div>
      </div>

      {/* Proximity Action Button */}
      {nearby && (
        <button
          type="button"
          onClick={() => triggerZone(nearby)}
          style={{ backgroundColor: nearby.color }}
          className="tactile-key fixed bottom-22 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border-b-4 border-black/30 text-white font-display text-base font-extrabold shadow-2xl cursor-pointer animate-bounce"
        >
          {zoneIcon(nearby.id)}
          <span>{nearby.label}</span>
        </button>
      )}

      {/* Touch Joystick */}
      <div
        ref={joyPadRef}
        onPointerDown={(e) => {
          activeTouchId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeTouchId.current === e.pointerId) updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={resetJoystick}
        onPointerCancel={resetJoystick}
        className="fixed bottom-4 left-4 z-40 w-22 h-22 sm:w-26 sm:h-26 rounded-full bg-slate-900/50 border-2 border-white/75 flex items-center justify-center touch-none cursor-pointer"
        aria-label="Dükkan hareket kolu"
      >
        <div
          ref={joyKnobRef}
          className="w-10 h-10 rounded-full bg-white/95 border-2 border-amber-600 shadow-lg pointer-events-none"
        />
      </div>

      {/* Jump Button */}
      <button
        type="button"
        onPointerDown={() => {
          jumpQueuedRef.current = true;
        }}
        className="fixed bottom-5 right-5 z-40 w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-700 text-slate-900 shadow-xl flex flex-col items-center justify-center font-extrabold text-[11px] cursor-pointer active:translate-y-0.5"
        aria-label="Zıpla"
      >
        <ArrowUp className="w-5 h-5" />
        <span>Zıpla</span>
      </button>
    </div>
  );
}
