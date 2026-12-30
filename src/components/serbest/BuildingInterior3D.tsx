import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Armchair,
  ArrowLeft,
  ArrowUp,
  BedDouble,
  Car,
  DoorOpen,
  Palette,
  ScrollText,
  Shield,
  Shirt,
  Sparkles,
  Trophy,
  Tv,
  UtensilsCrossed,
} from 'lucide-react';
import { buildHero3D } from '../rpg/world3d/builders';
import { applyBoxWorldUVs } from '../rpg/world3d/pbrTextures';
import { buildSculptedCar3D } from './serbestModels3D';
import {
  buildBookshelf3D,
  buildChalkboard3D,
  buildCozyBed3D,
  buildDiningSet3D,
  buildFramedPainting3D,
  buildInteriorWindow3D,
  buildPatternedRug3D,
  buildPottedPlant3D,
  buildSofaAndTable3D,
  buildStudyDesk3D,
  buildTrampoline3D,
  buildTvUnit3D,
  buildWardrobe3D,
  makeInteriorFloorTextures,
} from './interiorModels3D';
import { loadRpgHero } from '../../utils/rpgStorage';
import { FpsCounter } from '../common/FpsCounter';
import {
  HOUSE_COLOR_PRESETS,
  type OutfitItem,
} from '../../data/serbestCatalog';
import type { FloorStyle, SerbestSaveData } from '../../hooks/useSerbestState';
import type { BuildingKind } from './SerbestModals';
import type { RpgHeroSave } from '../../types/rpg';
import {
  playDoorSound,
  playJumpSound,
  playSleepSound,
  playTapSound,
  playTrampolineSound,
} from '../../utils/sound';

interface BuildingInterior3DProps {
  building: BuildingKind;
  save: SerbestSaveData;
  activeOutfit: OutfitItem;
  isNight: boolean;
  isAdmin: boolean;
  soundEnabled?: boolean;
  customTitle?: string;
  customWallColor?: string;
  customFloorStyle?: FloorStyle;
  isDistrictHouse?: boolean;
  onSleepMorning: () => void;
  onBounce: () => void;
  onOpenWardrobe: () => void;
  onOpenQuiz: () => void;
  onOpenGarage: () => void;
  onOpenQuests: () => void;
  onOpenAdmin: () => void;
  onHomeBonus?: (reward: { coins?: number; xp?: number }) => void;
  onUpdateHouse: (
    patch: Partial<
      Pick<
        SerbestSaveData,
        'houseName' | 'houseWallColor' | 'houseRoofColor' | 'houseBedColor' | 'houseFloorStyle' | 'houseLevel'
      >
    >
  ) => void;
  onExit: () => void;
}

interface InteractZone {
  id: 'door' | 'bed' | 'wardrobe' | 'trampoline' | 'decor' | 'quiz' | 'quests' | 'garage' | 'admin' | 'tv' | 'dining' | 'sofa';
  label: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

function disposeObj(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export function BuildingInterior3D({
  building,
  save,
  activeOutfit,
  isNight,
  isAdmin,
  soundEnabled = true,
  customTitle,
  customWallColor,
  customFloorStyle,
  isDistrictHouse = false,
  onSleepMorning,
  onBounce,
  onOpenWardrobe,
  onOpenQuiz,
  onOpenGarage,
  onOpenQuests,
  onOpenAdmin,
  onHomeBonus,
  onUpdateHouse,
  onExit,
}: BuildingInterior3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState<InteractZone | null>(null);
  const [sleeping, setSleeping] = useState(false);
  const [decorOpen, setDecorOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const joyVecRef = useRef({ x: 0, y: 0 });
  const jumpQueuedRef = useRef(false);
  const joyPadRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const activeTouchId = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const onBounceRef = useRef(onBounce);
  const soundEnabledRef = useRef(soundEnabled);

  pausedRef.current = sleeping || decorOpen;
  onBounceRef.current = onBounce;
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    playDoorSound(soundEnabledRef.current);
  }, []);

  const handleExit = () => {
    playDoorSound(soundEnabledRef.current);
    onExit();
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  };

  const titleMap: Record<BuildingKind, { title: string; accent: string; wall: string; floor: FloorStyle }> = {
    ev: {
      title: customTitle || save.houseName || 'Benim Özel Evim',
      accent: 'bg-emerald-600',
      wall: customWallColor || save.houseWallColor || '#fef3c7',
      floor: customFloorStyle || save.houseFloorStyle || 'wood',
    },
    okul: { title: 'Bilgi Okulu · Soru Arenası', accent: 'bg-blue-600', wall: '#dbeafe', floor: 'wood' },
    belediye: { title: 'Belediye · Görev Evi', accent: 'bg-amber-600', wall: '#fef3c7', floor: 'marble' },
    galeri: { title: 'Oto Galeri · Garaj', accent: 'bg-red-600', wall: '#f1f5f9', floor: 'checker' },
    moda: { title: 'Moda Evi · 300 Kıyafet', accent: 'bg-pink-600', wall: '#fce7f3', floor: 'marble' },
    yonetici: { title: 'Kurucu Kulesi · Ywf067', accent: 'bg-purple-700', wall: '#ede9fe', floor: 'checker' },
  };
  const meta = titleMap[building];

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

  const triggerZone = (z: InteractZone) => {
    if (z.id === 'door') handleExit();
    else if (z.id === 'bed') {
      playSleepSound(soundEnabledRef.current);
      setSleeping(true);
      window.setTimeout(() => {
        onSleepMorning();
        setSleeping(false);
        flash('Günaydın! Enerjin doldu!');
      }, 950);
    } else if (z.id === 'wardrobe') {
      playTapSound(soundEnabledRef.current);
      onOpenWardrobe();
    } else if (z.id === 'trampoline') {
      jumpQueuedRef.current = true;
      playTrampolineSound(soundEnabledRef.current);
      onBounce();
      flash('Zıpladın! +1 Altın!');
    } else if (z.id === 'decor') {
      playTapSound(soundEnabledRef.current);
      setDecorOpen(true);
    } else if (z.id === 'quiz') {
      playTapSound(soundEnabledRef.current);
      onOpenQuiz();
    } else if (z.id === 'quests') {
      playTapSound(soundEnabledRef.current);
      onOpenQuests();
    } else if (z.id === 'garage') {
      playTapSound(soundEnabledRef.current);
      onOpenGarage();
    } else if (z.id === 'admin') {
      playTapSound(soundEnabledRef.current);
      onOpenAdmin();
    } else if (z.id === 'tv') {
      playTapSound(soundEnabledRef.current);
      onHomeBonus?.({ coins: 5, xp: 4 });
      flash('Oyun köşesinde keyif yaptın! +5 Altın');
    } else if (z.id === 'dining') {
      playTapSound(soundEnabledRef.current);
      onHomeBonus?.({ coins: 4, xp: 3 });
      flash('Lezzetli atıştırmalık! Enerjin yenilendi +4 Altın');
    } else if (z.id === 'sofa') {
      playSleepSound(soundEnabledRef.current);
      onHomeBonus?.({ coins: 3, xp: 2 });
      flash('Koltukta dinlendin! +3 Altın');
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const W = 13; // room width
    const D = 11; // room depth
    const H = 5.4;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    let vw = container.clientWidth || window.innerWidth;
    let vh = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(vw, vh);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isNight ? '#0c1222' : '#1b2638');

    const pmremGen = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = isNight ? 0.25 : 0.38;
    pmremGen.dispose();

    const camera = new THREE.PerspectiveCamera(46, vw / vh, 0.1, 80);
    camera.position.set(0, 8.6, 12.2);

    // Rich warm architectural indoor lighting + soft shadows
    const hemi = new THREE.HemisphereLight(
      isNight ? '#93c5fd' : '#fff7ed',
      '#3b2f24',
      isNight ? 0.45 : 0.85
    );
    scene.add(hemi);

    const roomLight = new THREE.PointLight('#ffedd5', isNight ? 18 : 14, 28, 1.6);
    roomLight.position.set(0, H - 1.15, -0.3);
    scene.add(roomLight);

    const keyDir = new THREE.DirectionalLight(isNight ? '#bfdbfe' : '#fff8e7', isNight ? 0.85 : 1.55);
    keyDir.position.set(5.5, 11, 8.5);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.near = 2;
    keyDir.shadow.camera.far = 30;
    keyDir.shadow.camera.left = -9;
    keyDir.shadow.camera.right = 9;
    keyDir.shadow.camera.top = 9;
    keyDir.shadow.camera.bottom = -9;
    keyDir.shadow.bias = -0.0003;
    keyDir.shadow.normalBias = 0.03;
    scene.add(keyDir);

    // Seamless PBR Floor + Normal Map
    const floorPack = makeInteriorFloorTextures(
      meta.floor,
      Math.min(8, renderer.capabilities.getMaxAnisotropy())
    );
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorPack.map,
      normalMap: floorPack.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: meta.floor === 'marble' || meta.floor === 'checker' ? 0.28 : meta.floor === 'carpet' ? 0.94 : 0.58,
      metalness: meta.floor === 'marble' ? 0.08 : 0.02,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Exterior dark architectural plinth slab under room
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.8, 0.45, D + 0.8),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 })
    );
    slab.position.set(0, -0.24, 0);
    scene.add(slab);

    // Architectural Walls with Wainscoting, Baseboards, Crown Molding & Ceiling Beams!
    const wallMat = new THREE.MeshStandardMaterial({ color: meta.wall, roughness: 0.88, metalness: 0.01 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: '#f1ece1', roughness: 0.72, metalness: 0.02 });
    const woodTrimMat = new THREE.MeshStandardMaterial({ color: '#5c381f', roughness: 0.68, metalness: 0.04 });

    const backWall = new THREE.Mesh(applyBoxWorldUVs(new THREE.BoxGeometry(W + 0.4, H, 0.36), 3.0), wallMat);
    backWall.position.set(0, H / 2, -D / 2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(applyBoxWorldUVs(new THREE.BoxGeometry(0.36, H, D + 0.2), 3.0), wallMat);
    leftWall.position.set(-W / 2, H / 2, 0);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(applyBoxWorldUVs(new THREE.BoxGeometry(0.36, H, D + 0.2), 3.0), wallMat);
    rightWall.position.set(W / 2, H / 2, 0);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Lower wainscoting paneling + rail along back, left, right walls
    const backWain = new THREE.Mesh(new THREE.BoxGeometry(W, 1.35, 0.42), wainscotMat);
    backWain.position.set(0, 0.675, -D / 2 + 0.04);
    backWain.receiveShadow = true;
    scene.add(backWain);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.48), woodTrimMat);
    backRail.position.set(0, 1.36, -D / 2 + 0.05);
    scene.add(backRail);

    for (const sx of [-1, 1]) {
      const sideWain = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, D), wainscotMat);
      sideWain.position.set(sx * (W / 2 - 0.04), 0.675, 0);
      sideWain.receiveShadow = true;
      scene.add(sideWain);
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, D), woodTrimMat);
      sideRail.position.set(sx * (W / 2 - 0.05), 1.36, 0);
      scene.add(sideRail);
    }

    // Crown molding & dark wood ceiling beams across top cutaway edge
    const crownBack = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.22, 0.52), woodTrimMat);
    crownBack.position.set(0, H - 0.11, -D / 2 + 0.06);
    scene.add(crownBack);
    for (const bx of [-3.6, 0, 3.6]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, D + 0.1), woodTrimMat);
      beam.position.set(bx, H - 0.13, 0);
      beam.castShadow = true;
      scene.add(beam);
    }

    // Draped framed windows on back wall showing live Day/Night sky!
    for (const wx of [-3.55, 3.55]) {
      const win = buildInteriorWindow3D(isNight);
      win.position.set(wx, 3.25, -D / 2 + 0.2);
      scene.add(win);
    }

    // Warm modern brass pendant chandelier
    const lampCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.8, roughness: 0.3 })
    );
    lampCord.position.set(0, H - 0.52, -0.3);
    scene.add(lampCord);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.72, 0.42, 18),
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: isNight ? 1.65 : 0.95,
        roughness: 0.35,
      })
    );
    lampShade.position.set(0, H - 1.05, -0.3);
    scene.add(lampShade);

    // Subtle welcome doormat & low brass threshold at cutaway front exit
    const exitMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.05, 1.15),
      new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.94 })
    );
    exitMat.position.set(0, 0.025, D / 2 - 0.65);
    exitMat.receiveShadow = true;
    scene.add(exitMat);
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.12, 28),
      new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.06, D / 2 - 1.1);
    scene.add(exitRing);

    // Build interactable zones & custom composite PBR furniture per building type!
    const zones: InteractZone[] = [
      { id: 'door', label: 'Dışarı Çık', x: 0, z: D / 2 - 1.1, radius: 1.9, color: '#10b981' },
    ];
    let spinObj: THREE.Object3D | null = null;
    let trampolineCenter: { x: number; z: number } | null = null;

    const addMarkerRing = (x: number, z: number, color: string) => {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.84, 1.06, 24),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0.045, z);
      scene.add(r);
    };

    if (building === 'ev') {
      // Cozy woven centerpiece rug
      const rug = buildPatternedRug3D(save.houseBedColor || '#2563eb', '#fde68a', 4.8, 3.2);
      rug.position.set(-0.2, 0, 0.7);
      scene.add(rug);

      // Sculpted wooden bedstead + nightstand + glowing bedside lamp (left back)
      const bed = buildCozyBed3D(save.houseBedColor || '#3b82f6');
      bed.position.set(-4.35, 0, -2.9);
      scene.add(bed);
      addMarkerRing(-4.1, -0.7, '#3b82f6');
      zones.push({ id: 'bed', label: 'Yatakta Uyu (Sabah Olsun)', x: -4.1, z: -0.7, radius: 1.9, color: '#3b82f6' });

      // Paneled oak double wardrobe with mirror (right back)
      const closet = buildWardrobe3D();
      closet.position.set(4.5, 0, -4.45);
      scene.add(closet);
      addMarkerRing(4.2, -2.6, '#ec4899');
      zones.push({ id: 'wardrobe', label: 'Giyim Dolabı (300 Kıyafet)', x: 4.2, z: -2.6, radius: 1.9, color: '#ec4899' });

      // Study/Decor desk with glowing monitor & swivel chair (center back)
      const desk = buildStudyDesk3D();
      desk.position.set(0.2, 0, -4.45);
      scene.add(desk);
      addMarkerRing(0.2, -2.5, '#f59e0b');
      zones.push({ id: 'decor', label: isDistrictHouse ? 'Bilgisayar Masası' : 'Evi Boya & Büyüt', x: 0.2, z: -2.5, radius: 1.9, color: '#f59e0b' });

      // Framed wall painting between back windows
      const artBack = buildFramedPainting3D('coast');
      artBack.position.set(0.2, 3.45, -D / 2 + 0.22);
      scene.add(artBack);

      // Plush sofa + oak coffee table + mug/book (left front)
      const sofaSet = buildSofaAndTable3D();
      sofaSet.rotation.y = Math.PI / 2;
      sofaSet.position.set(-4.85, 0, 1.85);
      scene.add(sofaSet);
      addMarkerRing(-3.5, 1.85, '#8b5cf6');
      zones.push({ id: 'sofa', label: 'Koltukta Dinlen', x: -3.5, z: 1.85, radius: 1.7, color: '#8b5cf6' });

      // TV / Gaming corner facing the sofa
      const tvUnit = buildTvUnit3D();
      tvUnit.rotation.y = -Math.PI / 2;
      tvUnit.position.set(-0.9, 0, 3.85);
      scene.add(tvUnit);
      addMarkerRing(-1.6, 3.25, '#0284c7');
      zones.push({ id: 'tv', label: 'TV & Oyun Köşesi', x: -1.6, z: 3.25, radius: 1.7, color: '#0284c7' });

      // Cozy oak dining table set (right middle)
      const dining = buildDiningSet3D();
      dining.position.set(2.4, 0, -0.4);
      scene.add(dining);
      addMarkerRing(2.4, 0.9, '#ea580c');
      zones.push({ id: 'dining', label: 'Yemek Masası (Atıştır)', x: 2.4, z: 0.9, radius: 1.7, color: '#ea580c' });

      // Side bookshelf & wall art on right wall
      const shelf = buildBookshelf3D();
      shelf.rotation.y = -Math.PI / 2;
      shelf.position.set(W / 2 - 0.55, 0, -0.8);
      scene.add(shelf);
      const artLeft = buildFramedPainting3D('sunset');
      artLeft.rotation.y = Math.PI / 2;
      artLeft.position.set(-W / 2 + 0.22, 3.25, 1.85);
      scene.add(artLeft);

      // Spring-ring trampoline (right front)
      const tramp = buildTrampoline3D();
      tramp.position.set(3.8, 0, 2.25);
      scene.add(tramp);
      trampolineCenter = { x: 3.8, z: 2.25 };
      addMarkerRing(3.8, 2.25, '#10b981');
      zones.push({ id: 'trampoline', label: 'Trambolinde Zıpla!', x: 3.8, z: 2.25, radius: 1.7, color: '#10b981' });

      // Potted lush indoor plants in corners
      const p1 = buildPottedPlant3D(1.05);
      p1.position.set(-5.65, 0, 4.4);
      scene.add(p1);
      const p2 = buildPottedPlant3D(0.95);
      p2.position.set(5.55, 0, 4.2);
      scene.add(p2);
    } else if (building === 'okul') {
      const board = buildChalkboard3D();
      board.position.set(0, 2.75, -D / 2 + 0.22);
      scene.add(board);

      const tDesk = buildStudyDesk3D();
      tDesk.position.set(0, 0, -3.1);
      scene.add(tDesk);

      // Wooden student desks & chairs
      const woodMat = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.65 });
      const legMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.7 });
      for (const sz of [0.2, 2.4]) {
        for (const sx of [-3.4, 3.4]) {
          const dTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.96), woodMat);
          dTop.position.set(sx, 0.76, sz);
          dTop.castShadow = true;
          dTop.receiveShadow = true;
          scene.add(dTop);
          for (const lx of [-0.82, 0.82]) {
            const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.74), legMat);
            l.position.set(sx + lx, 0.37, sz);
            scene.add(l);
          }
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.56), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.8 }));
          ch.position.set(sx, 0.46, sz + 0.72);
          scene.add(ch);
        }
      }
      const shelfL = buildBookshelf3D();
      shelfL.rotation.y = Math.PI / 2;
      shelfL.position.set(-W / 2 + 0.55, 0, -1.6);
      scene.add(shelfL);
      const plant = buildPottedPlant3D(1.0);
      plant.position.set(5.4, 0, 3.8);
      scene.add(plant);
      addMarkerRing(0, -1.2, '#2563eb');
      zones.push({ id: 'quiz', label: 'Tahtada Soru VS Başlat!', x: 0, z: -1.2, radius: 2.3, color: '#2563eb' });
    } else if (building === 'belediye') {
      // Grand velvet carpet runner leading to podium
      const runner = buildPatternedRug3D('#7f1d1d', '#eab308', 2.6, 8.2);
      runner.position.set(0, 0, -0.3);
      scene.add(runner);

      const podium = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(3.6, 1.05, 1.45), 1.8),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.58, metalness: 0.08 })
      );
      podium.position.set(0, 0.525, -3.5);
      podium.castShadow = true;
      podium.receiveShadow = true;
      scene.add(podium);
      const trophy = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshPhysicalMaterial({ color: '#facc15', roughness: 0.15, metalness: 0.92, clearcoat: 1.0 })
      );
      trophy.position.set(0, 1.95, -3.5);
      trophy.castShadow = true;
      scene.add(trophy);
      spinObj = trophy;

      // Marble decorative columns & wall art
      const colMat = new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.35, metalness: 0.1 });
      for (const cx of [-4.6, 4.6]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, H, 16), colMat);
        col.position.set(cx, H / 2, -4.4);
        col.castShadow = true;
        scene.add(col);
      }
      const art = buildFramedPainting3D('forest');
      art.position.set(0, 3.3, -D / 2 + 0.22);
      scene.add(art);
      const p1 = buildPottedPlant3D(1.1);
      p1.position.set(-5.3, 0, 2.2);
      scene.add(p1);
      const p2 = buildPottedPlant3D(1.1);
      p2.position.set(5.3, 0, 2.2);
      scene.add(p2);

      addMarkerRing(0, -1.6, '#d97706');
      zones.push({ id: 'quests', label: 'Görev Panosunu Aç!', x: 0, z: -1.6, radius: 2.3, color: '#d97706' });
    } else if (building === 'galeri') {
      // Rotating glossy showroom turntable + sculpted sports car!
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.85, 3.05, 0.22, 36),
        new THREE.MeshPhysicalMaterial({ color: '#b91c1c', roughness: 0.25, metalness: 0.3, clearcoat: 0.8 })
      );
      pad.position.set(0, 0.11, -1.55);
      pad.receiveShadow = true;
      scene.add(pad);
      const trimRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.92, 0.08, 10, 36),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#f8fafc', emissiveIntensity: 0.45, metalness: 0.9, roughness: 0.2 })
      );
      trimRing.rotation.x = Math.PI / 2;
      trimRing.position.set(0, 0.21, -1.55);
      scene.add(trimRing);

      const showroomCar = buildSculptedCar3D('#dc2626', '#1e293b', false, false);
      showroomCar.group.position.set(0, 0.22, -1.55);
      scene.add(showroomCar.group);
      spinObj = showroomCar.group;

      // Showroom plants & spare glossy tires
      const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
      for (let i = 0; i < 3; i += 1) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 18), tireMat);
        t.rotation.x = Math.PI / 2;
        t.position.set(5.1, 0.18 + i * 0.32, -3.2);
        t.castShadow = true;
        scene.add(t);
      }
      const p1 = buildPottedPlant3D(1.0);
      p1.position.set(-5.3, 0, 3.6);
      scene.add(p1);
      addMarkerRing(0, 1.8, '#dc2626');
      zones.push({ id: 'garage', label: '6 Arabalık Galeriyi Aç!', x: 0, z: 1.8, radius: 2.4, color: '#dc2626' });
    } else if (building === 'moda') {
      const runway = buildPatternedRug3D('#be185d', '#fde047', 2.9, 6.8);
      runway.position.set(0, 0, -1.0);
      scene.add(runway);
      // Side gold stanchions + clothing racks
      const brass = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.88, roughness: 0.22 });
      const rackColors = ['#ec4899', '#a855f7', '#06b6d4', '#f59e0b'];
      for (const rx of [-3.9, 3.9]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), brass);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(rx, 2.1, -2.8);
        scene.add(bar);
        for (const sx of [-1.0, 1.0]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 8), brass);
          post.position.set(rx + sx, 1.05, -2.8);
          scene.add(post);
        }
        for (let g = 0; g < 4; g += 1) {
          const dress = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 1.25, 0.45),
            new THREE.MeshStandardMaterial({ color: rackColors[(g + (rx > 0 ? 2 : 0)) % 4], roughness: 0.82 })
          );
          dress.position.set(rx - 0.66 + g * 0.44, 1.4, -2.8);
          dress.castShadow = true;
          scene.add(dress);
        }
      }
      const p1 = buildPottedPlant3D(0.95);
      p1.position.set(-5.3, 0, 3.5);
      scene.add(p1);
      const p2 = buildPottedPlant3D(0.95);
      p2.position.set(5.3, 0, 3.5);
      scene.add(p2);
      addMarkerRing(0, -1.8, '#db2777');
      zones.push({ id: 'wardrobe', label: '300 Kıyafetli Dolabı Aç!', x: 0, z: -1.8, radius: 2.4, color: '#db2777' });
    } else if (building === 'yonetici') {
      const rug = buildPatternedRug3D('#4c1d95', '#e879f9', 5.2, 4.0);
      rug.position.set(0, 0, -0.8);
      scene.add(rug);
      const desk = new THREE.Mesh(
        applyBoxWorldUVs(new THREE.BoxGeometry(3.6, 1.05, 1.35), 2.0),
        new THREE.MeshStandardMaterial({ color: '#3b0764', roughness: 0.3, metalness: 0.5 })
      );
      desk.position.set(0, 0.525, -3.3);
      desk.castShadow = true;
      scene.add(desk);
      const coreGrp = new THREE.Group();
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshPhysicalMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 1.2, roughness: 0.1, metalness: 0.5 })
      );
      coreGrp.add(crystal);
      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.06, 10, 28),
        new THREE.MeshBasicMaterial({ color: '#f0abfc' })
      );
      orbit.rotation.x = Math.PI / 3;
      coreGrp.add(orbit);
      coreGrp.position.set(0, 2.25, -3.3);
      scene.add(coreGrp);
      spinObj = coreGrp;
      const art = buildFramedPainting3D('sunset');
      art.position.set(0, 3.4, -D / 2 + 0.22);
      scene.add(art);
      addMarkerRing(0, -1.5, '#7c3aed');
      zones.push({
        id: 'admin',
        label: isAdmin ? 'Kurucu Panelini Aç (Ywf067)' : 'Kurucu Konsolu (Yalnızca Ywf067)',
        x: 0,
        z: -1.5,
        radius: 2.3,
        color: '#7c3aed',
      });
    }

    // Player Hero wearing equipped outfit!
    const customHero: RpgHeroSave = {
      ...loadRpgHero(),
      outfitColor: activeOutfit.primaryColor,
    };
    const heroRig = buildHero3D(customHero);
    if (activeOutfit.hasCape) {
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.95, 0.1),
        new THREE.MeshLambertMaterial({ color: activeOutfit.accentColor })
      );
      cape.position.set(0, 0.88, -0.34);
      heroRig.bodyGroup.add(cape);
    }
    if (activeOutfit.hasCrown) {
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.26, 0.24, 6),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      crown.position.set(0, 1.98, 0);
      heroRig.bodyGroup.add(crown);
    }
    const pos = new THREE.Vector3(0, 0, D / 2 - 2.3);
    let vy = 0;
    let facing = Math.PI;
    heroRig.group.position.copy(pos);
    heroRig.group.rotation.y = facing;
    scene.add(heroRig.group);

    // Keyboard & Tap-to-Walk
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
        if (k === ' ') jumpQueuedRef.current = true;
        else keys.add(k);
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
    const targetPt = new THREE.Vector2(pos.x, pos.z);
    let hasTarget = false;
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(floor, false);
      if (hits.length > 0) {
        targetPt.set(hits[0].point.x, hits[0].point.z);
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

    let raf = 0;
    let disposed = false;
    let last = performance.now();
    let elapsed = 0;
    let lastZoneId = '';
    let bounceCool = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      bounceCool = Math.max(0, bounceCool - dt);

      if (spinObj) spinObj.rotation.y += dt * 1.1;

      let vx = pausedRef.current ? 0 : joyVecRef.current.x;
      let vz = pausedRef.current ? 0 : joyVecRef.current.y;
      if (!pausedRef.current) {
        if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
        if (keys.has('d') || keys.has('arrowright')) vx += 1;
        if (keys.has('w') || keys.has('arrowup')) vz -= 1;
        if (keys.has('s') || keys.has('arrowdown')) vz += 1;
      }

      if (Math.hypot(vx, vz) > 0.08) hasTarget = false;
      else if (hasTarget && !pausedRef.current) {
        const dx = targetPt.x - pos.x;
        const dz = targetPt.y - pos.z;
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
        pos.x = THREE.MathUtils.clamp(pos.x + nx * 6.5 * dt, -W / 2 + 0.9, W / 2 - 0.9);
        pos.z = THREE.MathUtils.clamp(pos.z + nz * 6.5 * dt, -D / 2 + 0.9, D / 2 - 0.7);
        const yaw = Math.atan2(nx, nz);
        let diff = yaw - facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facing += diff * Math.min(1, dt * 12);
      }

      // Trampoline auto-bounce inside house!
      if (
        trampolineCenter &&
        bounceCool <= 0 &&
        pos.y <= 0.12 &&
        Math.hypot(pos.x - trampolineCenter.x, pos.z - trampolineCenter.z) < 1.25
      ) {
        vy = 11.2;
        bounceCool = 0.75;
        playTrampolineSound(soundEnabledRef.current);
        onBounceRef.current();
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

      let found: InteractZone | null = null;
      for (const z of zones) {
        if (Math.hypot(pos.x - z.x, pos.z - z.z) < z.radius) {
          found = z;
          break;
        }
      }
      const nextId = found ? found.id : '';
      if (nextId !== lastZoneId) {
        lastZoneId = nextId;
        setNearby(found);
      }

      camera.position.lerp(new THREE.Vector3(pos.x * 0.35, 8.2 + pos.y * 0.2, 11.4), Math.min(1, dt * 5));
      camera.lookAt(pos.x * 0.25, 1.0 + pos.y * 0.2, -0.5);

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
      disposeObj(scene);
      renderer.dispose();
    };
  }, [activeOutfit, building, isAdmin, isDistrictHouse, isNight, meta.floor, meta.wall, save.houseBedColor]);

  const zoneIcon = (id: InteractZone['id']) => {
    if (id === 'door') return <DoorOpen className="w-5 h-5" />;
    if (id === 'bed') return <BedDouble className="w-5 h-5" />;
    if (id === 'wardrobe') return <Shirt className="w-5 h-5" />;
    if (id === 'trampoline') return <Sparkles className="w-5 h-5" />;
    if (id === 'decor') return <Palette className="w-5 h-5" />;
    if (id === 'quiz') return <Trophy className="w-5 h-5" />;
    if (id === 'quests') return <ScrollText className="w-5 h-5" />;
    if (id === 'garage') return <Car className="w-5 h-5" />;
    if (id === 'tv') return <Tv className="w-5 h-5" />;
    if (id === 'dining') return <UtensilsCrossed className="w-5 h-5" />;
    if (id === 'sofa') return <Armchair className="w-5 h-5" />;
    return <Shield className="w-5 h-5" />;
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-900 overflow-hidden select-none">
      <div ref={mountRef} className="absolute inset-0" />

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
          <div className={`px-3.5 py-2 rounded-2xl ${meta.accent} text-white font-display text-xs sm:text-sm font-extrabold shadow-lg`}>
            {meta.title}
          </div>
          <FpsCounter />
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {building === 'ev' && (
            <>
              <button
                type="button"
                onClick={onOpenWardrobe}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-extrabold shadow cursor-pointer"
              >
                <Shirt className="w-4 h-4" />
                <span className="hidden sm:inline">Dolap</span>
              </button>
              <button
                type="button"
                onClick={() => setDecorOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold shadow cursor-pointer"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden sm:inline">Boya</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sleeping Overlay */}
      {sleeping && (
        <div className="fixed inset-0 z-50 bg-slate-950/88 text-white flex flex-col items-center justify-center gap-2">
          <div className="font-display text-3xl font-extrabold text-amber-300 animate-pulse">İyi Geceler... Zzz</div>
          <div className="text-sm font-semibold text-sky-200">Sabah oluyor, enerji doluyor!</div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl bg-slate-950/90 text-white text-xs font-extrabold shadow-lg">
          {toast}
        </div>
      )}

      {/* Mini Decor Panel (inside main Ev only) */}
      {decorOpen && building === 'ev' && !isDistrictHouse && (
        <div className="fixed top-16 right-3 z-40 w-68 rounded-3xl bg-white/95 border-2 border-slate-200 shadow-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-base font-extrabold text-slate-900">Evini Boya & Döşe</span>
            <button
              type="button"
              onClick={() => setDecorOpen(false)}
              className="text-xs font-extrabold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Kapat
            </button>
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-600 mb-1">Duvar Rengi</div>
            <div className="flex flex-wrap gap-1.5">
              {HOUSE_COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabledRef.current);
                    onUpdateHouse({ houseWallColor: c });
                  }}
                  className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                    save.houseWallColor === c ? 'border-slate-900 scale-110' : 'border-slate-200'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-600 mb-1">Yatak Rengi</div>
            <div className="flex flex-wrap gap-1.5">
              {['#3b82f6', '#ec4899', '#ef4444', '#10b981', '#8b5cf6', '#f59e0b'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabledRef.current);
                    onUpdateHouse({ houseBedColor: c });
                  }}
                  className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                    save.houseBedColor === c ? 'border-slate-900 scale-110' : 'border-slate-200'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-600 mb-1">Zemin</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['wood', 'marble', 'carpet', 'checker'] as FloorStyle[]).map((fs) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabledRef.current);
                    onUpdateHouse({ houseFloorStyle: fs });
                  }}
                  className={`py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                    save.houseFloorStyle === fs ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {fs === 'wood' ? 'Ahşap' : fs === 'marble' ? 'Mermer' : fs === 'carpet' ? 'Halı' : 'Dama'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Proximity Button */}
      {nearby && !decorOpen && !sleeping && (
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
        className="fixed bottom-4 left-4 z-40 w-22 h-22 sm:w-26 sm:h-26 rounded-full bg-slate-900/45 border-2 border-white/75 flex items-center justify-center touch-none cursor-pointer"
        aria-label="İç mekan hareket kolu"
      >
        <div
          ref={joyKnobRef}
          className="w-10 h-10 rounded-full bg-white/95 border-2 border-blue-600 shadow-lg pointer-events-none"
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
