import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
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
} from 'lucide-react';
import { buildHero3D } from '../rpg/world3d/builders';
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
  onSleepMorning: () => void;
  onBounce: () => void;
  onOpenWardrobe: () => void;
  onOpenQuiz: () => void;
  onOpenGarage: () => void;
  onOpenQuests: () => void;
  onOpenAdmin: () => void;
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
  id: 'door' | 'bed' | 'wardrobe' | 'trampoline' | 'decor' | 'quiz' | 'quests' | 'garage' | 'admin';
  label: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

function makeFloorTexture(style: FloorStyle): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  if (style === 'wood') {
    ctx.fillStyle = '#c2782e';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? '#b46924' : '#cb8038';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#783f0d';
      ctx.fillRect(0, y + 30, 256, 2);
    }
  } else if (style === 'marble') {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (style === 'carpet') {
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#fda4af';
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        if ((x / 32 + y / 32) % 2 === 0) ctx.fillRect(x + 4, y + 4, 24, 24);
      }
    }
  } else {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#334155';
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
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
  onSleepMorning,
  onBounce,
  onOpenWardrobe,
  onOpenQuiz,
  onOpenGarage,
  onOpenQuests,
  onOpenAdmin,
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
      title: save.houseName || 'Benim Özel Evim',
      accent: 'bg-emerald-600',
      wall: save.houseWallColor || '#fef3c7',
      floor: save.houseFloorStyle || 'wood',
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
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const W = 13; // room width
    const D = 11; // room depth
    const H = 5.4;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    let vw = container.clientWidth || window.innerWidth;
    let vh = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(vw, vh);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isNight ? '#0f172a' : '#1e293b');

    const camera = new THREE.PerspectiveCamera(48, vw / vh, 0.1, 80);
    camera.position.set(0, 8.6, 12.2);

    // Warm indoor lighting
    const hemi = new THREE.HemisphereLight('#fff7ed', '#334155', isNight ? 0.8 : 1.15);
    scene.add(hemi);
    const roomLight = new THREE.PointLight('#fef3c7', isNight ? 1.8 : 1.35, 30);
    roomLight.position.set(0, H - 0.8, 0);
    scene.add(roomLight);
    const keyDir = new THREE.DirectionalLight('#ffffff', 0.55);
    keyDir.position.set(5, 10, 8);
    scene.add(keyDir);

    // Floor
    const floorTex = makeFloorTexture(meta.floor);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Walls (Back, Left, Right — front stays open cutaway so camera sees inside!)
    const wallMat = new THREE.MeshLambertMaterial({ color: meta.wall });
    const trimMat = new THREE.MeshLambertMaterial({ color: '#475569' });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.35), wallMat);
    backWall.position.set(0, H / 2, -D / 2);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, H, D), wallMat);
    leftWall.position.set(-W / 2, H / 2, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, H, D), wallMat);
    rightWall.position.set(W / 2, H / 2, 0);
    scene.add(rightWall);

    // Baseboard trim
    const baseBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.32, 0.42), trimMat);
    baseBack.position.set(0, 0.16, -D / 2);
    scene.add(baseBack);

    // Windows showing live Day/Night sky on back wall
    const winColor = isNight ? '#1e3a8a' : '#7dd3fc';
    const winFrameMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
    const winGlassMat = new THREE.MeshBasicMaterial({ color: winColor });
    for (const wx of [-3.2, 3.2]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.85, 0.18), winFrameMat);
      frame.position.set(wx, 3.2, -D / 2 + 0.18);
      scene.add(frame);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.52, 0.2), winGlassMat);
      glass.position.set(wx, 3.2, -D / 2 + 0.19);
      scene.add(glass);
    }

    // Hanging ceiling lamp
    const lampCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6),
      new THREE.MeshBasicMaterial({ color: '#334155' })
    );
    lampCord.position.set(0, H - 0.3, 0);
    scene.add(lampCord);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 0.45, 12),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    lampShade.position.set(0, H - 0.8, 0);
    scene.add(lampShade);

    // Illuminated Exit Door mat at front center
    const exitMat = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.1, 1.1),
      new THREE.MeshBasicMaterial({ color: '#10b981' })
    );
    exitMat.position.set(0, 0.05, D / 2 - 0.7);
    scene.add(exitMat);
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.18, 24),
      new THREE.MeshBasicMaterial({ color: '#6ee7b7', side: THREE.DoubleSide })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.08, D / 2 - 1.1);
    scene.add(exitRing);

    // Build interactable zones & custom 3D furniture per building type!
    const zones: InteractZone[] = [
      { id: 'door', label: 'Dışarı Çık', x: 0, z: D / 2 - 1.1, radius: 1.9, color: '#10b981' },
    ];
    let spinObj: THREE.Object3D | null = null;
    let trampolineCenter: { x: number; z: number } | null = null;

    const addMarkerRing = (x: number, z: number, color: string) => {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.1, 20),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0.04, z);
      scene.add(r);
    };

    if (building === 'ev') {
      // Cozy central rug
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.05, 3.0),
        new THREE.MeshLambertMaterial({ color: '#60a5fa' })
      );
      rug.position.set(0, 0.025, 0.4);
      scene.add(rug);

      // Bed (left back)
      const bedFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.45, 3.1),
        new THREE.MeshLambertMaterial({ color: '#78350f' })
      );
      bedFrame.position.set(-4.2, 0.22, -2.8);
      scene.add(bedFrame);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(2.25, 0.35, 2.7),
        new THREE.MeshLambertMaterial({ color: save.houseBedColor || '#3b82f6' })
      );
      mattress.position.set(-4.2, 0.62, -2.65);
      scene.add(mattress);
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.28, 0.65),
        new THREE.MeshLambertMaterial({ color: '#ffffff' })
      );
      pillow.position.set(-4.2, 0.9, -3.65);
      scene.add(pillow);
      addMarkerRing(-4.2, -1.0, '#3b82f6');
      zones.push({ id: 'bed', label: 'Yatakta Uyu (Sabah Olsun)', x: -4.2, z: -1.0, radius: 1.9, color: '#3b82f6' });

      // Wardrobe Closet (right back)
      const closet = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 3.1, 1.1),
        new THREE.MeshLambertMaterial({ color: '#92400e' })
      );
      closet.position.set(4.1, 1.55, -4.4);
      scene.add(closet);
      const doorLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 2.6, 0.12),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      doorLine.position.set(4.1, 1.55, -3.82);
      scene.add(doorLine);
      addMarkerRing(4.1, -2.6, '#ec4899');
      zones.push({ id: 'wardrobe', label: 'Giyim Dolabı (300 Kıyafet)', x: 4.1, z: -2.6, radius: 1.9, color: '#ec4899' });

      // Trampoline (right side)
      const tramp = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.4, 0.35, 18),
        new THREE.MeshLambertMaterial({ color: '#10b981' })
      );
      tramp.position.set(3.8, 0.18, 1.2);
      scene.add(tramp);
      trampolineCenter = { x: 3.8, z: 1.2 };
      addMarkerRing(3.8, 1.2, '#10b981');
      zones.push({ id: 'trampoline', label: 'Trambolinde Zıpla!', x: 3.8, z: 1.2, radius: 1.7, color: '#10b981' });

      // Decor Table / Desk (center back)
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.95, 1.1),
        new THREE.MeshLambertMaterial({ color: '#d97706' })
      );
      desk.position.set(0, 0.48, -4.3);
      scene.add(desk);
      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.7, 0.12),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      monitor.position.set(0, 1.42, -4.45);
      scene.add(monitor);
      addMarkerRing(0, -2.7, '#f59e0b');
      zones.push({ id: 'decor', label: 'Evi Boya & Büyüt', x: 0, z: -2.7, radius: 1.9, color: '#f59e0b' });

      // Sofa (left front)
      const sofa = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.75, 1.1),
        new THREE.MeshLambertMaterial({ color: '#f97316' })
      );
      sofa.position.set(-4.1, 0.38, 1.5);
      scene.add(sofa);
      const sofaBack = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.15, 0.3),
        new THREE.MeshLambertMaterial({ color: '#ea580c' })
      );
      sofaBack.position.set(-4.1, 0.75, 2.0);
      scene.add(sofaBack);
    } else if (building === 'okul') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.4, 0.18),
        new THREE.MeshLambertMaterial({ color: '#065f46' })
      );
      board.position.set(0, 2.4, -D / 2 + 0.25);
      scene.add(board);
      const tDesk = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.9, 1.0),
        new THREE.MeshLambertMaterial({ color: '#92400e' })
      );
      tDesk.position.set(0, 0.45, -2.8);
      scene.add(tDesk);
      for (const sx of [-3.4, 3.4]) {
        const sDesk = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 0.75, 1.0),
          new THREE.MeshLambertMaterial({ color: '#d97706' })
        );
        sDesk.position.set(sx, 0.38, 0.4);
        scene.add(sDesk);
      }
      addMarkerRing(0, -1.6, '#2563eb');
      zones.push({ id: 'quiz', label: 'Tahtada Soru VS Başlat!', x: 0, z: -1.6, radius: 2.3, color: '#2563eb' });
    } else if (building === 'belediye') {
      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.0, 1.4),
        new THREE.MeshLambertMaterial({ color: '#b45309' })
      );
      podium.position.set(0, 0.5, -3.4);
      scene.add(podium);
      const trophy = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: '#facc15' })
      );
      trophy.position.set(0, 1.9, -3.4);
      scene.add(trophy);
      spinObj = trophy;
      addMarkerRing(0, -1.6, '#d97706');
      zones.push({ id: 'quests', label: 'Görev Panosunu Aç!', x: 0, z: -1.6, radius: 2.3, color: '#d97706' });
    } else if (building === 'galeri') {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.5, 0.22, 24),
        new THREE.MeshLambertMaterial({ color: '#dc2626' })
      );
      pad.position.set(0, 0.11, -1.5);
      scene.add(pad);
      const carGrp = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.72, 3.6),
        new THREE.MeshLambertMaterial({ color: '#ef4444' })
      );
      body.position.y = 0.65;
      carGrp.add(body);
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.62, 1.8),
        new THREE.MeshLambertMaterial({ color: '#fef2f2' })
      );
      cab.position.set(0, 1.25, -0.2);
      carGrp.add(cab);
      carGrp.position.set(0, 0.22, -1.5);
      scene.add(carGrp);
      spinObj = carGrp;
      addMarkerRing(0, 1.2, '#dc2626');
      zones.push({ id: 'garage', label: '6 Arabalık Galeriyi Aç!', x: 0, z: 1.2, radius: 2.4, color: '#dc2626' });
    } else if (building === 'moda') {
      const runway = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.08, 6.2),
        new THREE.MeshLambertMaterial({ color: '#ec4899' })
      );
      runway.position.set(0, 0.04, -1.2);
      scene.add(runway);
      for (const rx of [-3.6, 3.6]) {
        const rack = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 2.6, 0.9),
          new THREE.MeshLambertMaterial({ color: rx < 0 ? '#db2777' : '#a855f7' })
        );
        rack.position.set(rx, 1.3, -2.5);
        scene.add(rack);
      }
      addMarkerRing(0, -1.8, '#db2777');
      zones.push({ id: 'wardrobe', label: '300 Kıyafetli Dolabı Aç!', x: 0, z: -1.8, radius: 2.4, color: '#db2777' });
    } else if (building === 'yonetici') {
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.0, 1.3),
        new THREE.MeshLambertMaterial({ color: '#581c87' })
      );
      desk.position.set(0, 0.5, -3.2);
      scene.add(desk);
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.8, 0),
        new THREE.MeshBasicMaterial({ color: '#c084fc' })
      );
      crystal.position.set(0, 2.2, -3.2);
      scene.add(crystal);
      spinObj = crystal;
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
      floorTex.dispose();
      disposeObj(scene);
      renderer.dispose();
    };
  }, [activeOutfit, building, isAdmin, isNight, meta.floor, meta.wall, save.houseBedColor]);

  const zoneIcon = (id: InteractZone['id']) => {
    if (id === 'door') return <DoorOpen className="w-5 h-5" />;
    if (id === 'bed') return <BedDouble className="w-5 h-5" />;
    if (id === 'wardrobe') return <Shirt className="w-5 h-5" />;
    if (id === 'trampoline') return <Sparkles className="w-5 h-5" />;
    if (id === 'decor') return <Palette className="w-5 h-5" />;
    if (id === 'quiz') return <Trophy className="w-5 h-5" />;
    if (id === 'quests') return <ScrollText className="w-5 h-5" />;
    if (id === 'garage') return <Car className="w-5 h-5" />;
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

      {/* Mini Decor Panel (inside Ev) */}
      {decorOpen && building === 'ev' && (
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
