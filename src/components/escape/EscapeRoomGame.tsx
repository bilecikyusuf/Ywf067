import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Flame,
  Flashlight,
  Grid,
  HeartPulse,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Star,
  StickyNote,
  Trophy,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { GameSettings } from '../../types/game';
import { apiFetch } from '../../lib/appAuth';
import { useOnlineRoom } from '../../hooks/useOnlineRoom';
import { RoomChatPanel } from '../online/RoomChatPanel';
import { PatchNotesModal } from '../common/PatchNotesModal';
import { createEscapeTextures } from './escapeTextures';
import {
  buildArchedWindow,
  buildArmchair,
  buildBankerLamp,
  buildBatteryPickup,
  buildBookshelf,
  buildBrassKey,
  buildCandelabra,
  buildChargerStation,
  buildCorridorArch,
  buildFloorRug,
  buildGrandfatherClock,
  buildHandheldFlashlight,
  buildHandheldLighter,
  buildHangingLantern,
  buildIronChest,
  buildKeypadPanel,
  buildLockedExitDoor,
  buildOakDesk,
  buildOilPainting,
  buildOperatingTable,
  buildPotionBench,
  buildScaryFigure,
  buildVaultDoor,
  buildVelvetPedestal,
  buildWallMirror,
  buildWallSafe,
  buildWallSconce,
} from './escapeModels';
import {
  playBatteryPickup,
  playChestOpen,
  playEscapeVictory,
  playFlashlightClick,
  playIgniteSconce,
  playInteractClick,
  playJumpscareSting,
  playKeyPickup,
  playKeypadBeep,
  playLightFlicker,
  playLighterFlick,
  playLockError,
  playThunderCrack,
  playUnlockDoor,
  startEscapeAmbience,
  stopEscapeAmbience,
} from './escapeAudio';
import { playTrapAlarmSound } from '../../utils/sound';
import {
  buildEscapeLayout,
  buildZoneFloorAndCeiling,
  resolvePlayerPosition,
} from './escapeLayouts';
import {
  ESCAPE_CHAPTERS,
  ESCAPE_ROOMS,
  TOTAL_ESCAPE_ROOMS,
  getEscapeRoom,
  getRoomStoryNote,
} from './escapeRooms';

interface EscapeRoomGameProps {
  settings: GameSettings;
  isStandalone?: boolean;
  initialRoomCode?: string | null;
  onConsumeRoomCode?: () => void;
  onBackToLauncher: () => void;
}

interface InteractableDef {
  id: string;
  label: string;
  action: 'clue' | 'container' | 'doorKeypad' | 'key' | 'door' | 'vault' | 'battery' | 'charger' | 'sconce' | 'story';
  title?: string;
  body?: string;
  mesh: THREE.Object3D;
  sconceIdx?: number;
}

interface OpenEscapeServer {
  code: string;
  name: string;
  gameType: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
}

const PROGRESS_KEY = 'novaplay_escape_room_progress_v2';
const EYE_HEIGHT = 1.68;

function loadProgress(): { highestRoom: number; lastRoom: number } {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as { highestRoom?: number; lastRoom?: number };
      return {
        highestRoom: Math.max(1, Math.min(TOTAL_ESCAPE_ROOMS, Number(p.highestRoom) || 1)),
        lastRoom: Math.max(1, Math.min(TOTAL_ESCAPE_ROOMS, Number(p.lastRoom) || 1)),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { highestRoom: 1, lastRoom: 1 };
}

function saveProgress(highestRoom: number, lastRoom: number): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ highestRoom, lastRoom }));
  } catch {
    // ignore
  }
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EscapeRoomGame({
  settings,
  isStandalone = false,
  initialRoomCode = null,
  onConsumeRoomCode,
  onBackToLauncher,
}: EscapeRoomGameProps) {
  const initialProg = useRef(loadProgress());
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Account Main Menu vs Playing
  const [phase, setPhase] = useState<'menu' | 'play'>('menu');
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'guest'>('login');
  const [authId, setAuthId] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [guestName, setGuestName] = useState('');
  const [serverNameDraft, setServerNameDraft] = useState('');
  const [joinCodeDraft, setJoinCodeDraft] = useState(initialRoomCode ?? '');
  const [openServers, setOpenServers] = useState<OpenEscapeServer[]>([]);

  // Game & 100-Room Progression State
  const [roomId, setRoomId] = useState<number>(initialProg.current.lastRoom);
  const [highestRoom, setHighestRoom] = useState<number>(initialProg.current.highestRoom);
  const [soundOn, setSoundOn] = useState(settings.soundEnabled);
  const [dockOpen, setDockOpen] = useState(true);
  const [roomMapOpen, setRoomMapOpen] = useState(false);
  const [mapChapterId, setMapChapterId] = useState<number>(
    Math.ceil(initialProg.current.lastRoom / 10)
  );
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintIdx, setHintIdx] = useState(-1);
  const [inventory, setInventory] = useState<string[]>([]);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [clueModal, setClueModal] = useState<{ title: string; body: string } | null>(null);

  // Dual Keypad: 'container' (chest/safe) or 'door' (exit keypad)
  const [keypadMode, setKeypadMode] = useState<'container' | 'door' | null>(null);
  const [keypadInput, setKeypadInput] = useState('');
  const [keypadError, setKeypadError] = useState(false);
  const [containerUnlocked, setContainerUnlocked] = useState(false);
  const [doorCodeUnlocked, setDoorCodeUnlocked] = useState(false);
  const [hasKey, setHasKey] = useState(false);
  const [escaped, setEscaped] = useState(false);
  const [wrongStrikes, setWrongStrikes] = useState(0);
  const [jumpscareActive, setJumpscareActive] = useState(false);
  const [lightningFlash, setLightningFlash] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Flashlight (Fener) & Lighter (Çakmak) survival tools
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [batteryPct, setBatteryPct] = useState(100);
  const [lighterOn, setLighterOn] = useState(false);

  // Story note, floor trap alarm, and Founder Special Panel (Right Shift)
  const [storyOpen, setStoryOpen] = useState(false);
  const [trapFlash, setTrapFlash] = useState(false);
  const [founderPanelOpen, setFounderPanelOpen] = useState(false);
  const [founderRoomInput, setFounderRoomInput] = useState('1');
  const [infBattery, setInfBattery] = useState(false);
  const [infLighter, setInfLighter] = useState(false);
  const [noclipMode, setNoclipMode] = useState(false);
  const [staminaPct, setStaminaPct] = useState(100);
  const [noisePct, setNoisePct] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [roomNoteText, setRoomNoteText] = useState('');
  const [lastEarnedStars, setLastEarnedStars] = useState<number>(3);
  const [horrorMode, setHorrorMode] = useState<'calm' | 'normal' | 'nightmare'>(() => {
    try {
      const m = window.localStorage.getItem('escape_horror_mode_v1');
      if (m === 'calm' || m === 'normal' || m === 'nightmare') return m;
    } catch {
      // ignore
    }
    return 'normal';
  });
  const [camFlash, setCamFlash] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [evidenceAlbum, setEvidenceAlbum] = useState<Array<{ roomId: number; name: string; clue: string }>>(() => {
    try {
      const raw = window.localStorage.getItem('escape_album_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const horrorModeRef = useRef(horrorMode);
  horrorModeRef.current = horrorMode;
  const [roomRecords, setRoomRecords] = useState<Record<number, { stars: number; bestSec: number }>>(() => {
    try {
      const raw = window.localStorage.getItem('escape_room_records_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [radarState, setRadarState] = useState<{ x: number; z: number; yaw: number; trapAlert: boolean }>({
    x: 0,
    z: 0,
    yaw: 0,
    trapAlert: false,
  });

  useEffect(() => {
    try {
      setRoomNoteText(window.localStorage.getItem(`escape_notes_v1_r${roomId}`) ?? '');
    } catch {
      setRoomNoteText('');
    }
  }, [roomId]);

  const room = getEscapeRoom(roomId);
  const storyNote = getRoomStoryNote(roomId);
  const activeCode = keypadMode === 'container' ? room.containerCode : room.doorCode;

  // Online Co-op Hook
  const online = useOnlineRoom('escape_room', {
    displayName: guestName || 'Kaçışçı',
    gender: 'boy',
    hairStyle: 'short',
    hairColor: '#3b2416',
    outfitColor: '#d97706',
    worldId: roomId,
  });

  // Fetch open Kilitli Oda servers while on Account Main Menu
  const fetchOpenServers = useCallback(async () => {
    try {
      const res = await apiFetch<{ servers?: OpenEscapeServer[] }>('/api/rooms?gameType=escape_room');
      if (res.ok && Array.isArray(res.data.servers)) {
        setOpenServers(res.data.servers);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (phase !== 'menu') return;
    void fetchOpenServers();
    const t = window.setInterval(() => void fetchOpenServers(), 4500);
    return () => window.clearInterval(t);
  }, [fetchOpenServers, phase]);

  // Presence heartbeat
  useEffect(() => {
    if (!online.user) return;
    const beat = () => {
      void apiFetch('/api/presence/heartbeat', {
        method: 'POST',
        body: JSON.stringify({
          gameLabel: phase === 'menu' ? 'Kilitli Oda Menü' : `Kilitli Oda · Oda ${roomId}`,
          roomCode: online.roomCode,
        }),
      }).catch(() => {});
    };
    beat();
    const t = window.setInterval(beat, 15000);
    return () => window.clearInterval(t);
  }, [online.roomCode, online.user, phase, roomId]);

  // Auto-join server if launched from NovaPlay launcher Server Browser
  useEffect(() => {
    if (!initialRoomCode || !online.authReady) return;
    setJoinCodeDraft(initialRoomCode);
    if (online.user && !online.roomCode) {
      void online.joinRoom(initialRoomCode).then((ok) => {
        if (ok) {
          onConsumeRoomCode?.();
          setPhase('play');
        }
      });
    }
  }, [initialRoomCode, onConsumeRoomCode, online]);

  // Refs synced into Three.js animation loop
  const soundRef = useRef(soundOn);
  const sensRef = useRef(settings.mouseSensitivity ?? 1.0);
  const modalOpenRef = useRef(false);
  const containerUnlockedRef = useRef(containerUnlocked);
  const doorCodeUnlockedRef = useRef(doorCodeUnlocked);
  const hasKeyRef = useRef(hasKey);
  const escapedRef = useRef(escaped);
  const scareActiveRef = useRef(jumpscareActive);
  const flashlightOnRef = useRef(flashlightOn);
  const batteryPctRef = useRef(batteryPct);
  const lighterOnRef = useRef(lighterOn);
  const infBatteryRef = useRef(infBattery);
  const infLighterRef = useRef(infLighter);
  const noclipRef = useRef(noclipMode);
  const staminaRef = useRef(100);
  const noiseRef = useRef(0);
  const isFounderRef = useRef(false);
  const triggerScareRef = useRef<(() => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  isFounderRef.current = Boolean(online.user?.isFounder);
  infBatteryRef.current = infBattery;
  infLighterRef.current = infLighter;
  noclipRef.current = noclipMode;

  useEffect(() => {
    soundRef.current = soundOn;
    startEscapeAmbience(phase === 'play' && soundOn && !escaped);
    return () => {
      if (!soundOn || phase !== 'play') stopEscapeAmbience();
    };
  }, [soundOn, escaped, phase]);

  useEffect(() => () => stopEscapeAmbience(), []);

  useEffect(() => {
    sensRef.current = settings.mouseSensitivity ?? 1.0;
  }, [settings.mouseSensitivity]);

  useEffect(() => {
    modalOpenRef.current = Boolean(
      phase === 'menu' || clueModal || keypadMode || escaped || patchNotesOpen || roomMapOpen || storyOpen || founderPanelOpen
    );
    if (modalOpenRef.current && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [phase, clueModal, keypadMode, escaped, patchNotesOpen, roomMapOpen, storyOpen, founderPanelOpen]);

  useEffect(() => {
    containerUnlockedRef.current = containerUnlocked;
  }, [containerUnlocked]);

  useEffect(() => {
    doorCodeUnlockedRef.current = doorCodeUnlocked;
  }, [doorCodeUnlocked]);

  useEffect(() => {
    hasKeyRef.current = hasKey;
  }, [hasKey]);

  useEffect(() => {
    escapedRef.current = escaped;
  }, [escaped]);

  useEffect(() => {
    scareActiveRef.current = jumpscareActive;
  }, [jumpscareActive]);

  useEffect(() => {
    flashlightOnRef.current = flashlightOn;
  }, [flashlightOn]);

  useEffect(() => {
    batteryPctRef.current = batteryPct;
  }, [batteryPct]);

  useEffect(() => {
    lighterOnRef.current = lighterOn;
  }, [lighterOn]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const toggleFlashlight = useCallback(() => {
    if (!flashlightOnRef.current && batteryPctRef.current <= 0) {
      showToast('Fenerin pili bitti! Odadaki yeşil pili bul veya Çakmak (G) yak!');
      return;
    }
    const next = !flashlightOnRef.current;
    flashlightOnRef.current = next;
    setFlashlightOn(next);
    playFlashlightClick(soundRef.current, next);
  }, [showToast]);

  const toggleLighter = useCallback(() => {
    const next = !lighterOnRef.current;
    lighterOnRef.current = next;
    setLighterOn(next);
    playLighterFlick(soundRef.current, next);
  }, []);

  // Timer tick while playing
  useEffect(() => {
    if (phase !== 'play' || escaped) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [escaped, phase]);

  // Reset room state cleanly when switching rooms
  const switchRoom = useCallback(
    (nextId: number, syncRemote = true) => {
      const target = getEscapeRoom(nextId);
      setRoomId(target.id);
      setMapChapterId(target.chapter.id);
      setElapsedSec(0);
      setHintsUsed(0);
      setHintIdx(-1);
      setInventory([]);
      setClueModal(null);
      setKeypadMode(null);
      setKeypadInput('');
      setKeypadError(false);
      setContainerUnlocked(false);
      setDoorCodeUnlocked(false);
      setHasKey(false);
      setEscaped(false);
      setWrongStrikes(0);
      setHoverLabel(null);
      setRoomMapOpen(false);
      setBatteryPct(100);
      batteryPctRef.current = 100;
      setFlashlightOn(true);
      flashlightOnRef.current = true;
      setLighterOn(false);
      lighterOnRef.current = false;
      const nextHighest = Math.max(highestRoom, target.id);
      setHighestRoom(nextHighest);
      saveProgress(nextHighest, target.id);
      if (syncRemote && online.roomCode) {
        void online.syncEscapeState({ roomIdx: target.idx, reset: true });
      }
      showToast(`Oda ${target.id}/${TOTAL_ESCAPE_ROOMS}: ${target.name}`);
    },
    [highestRoom, online, showToast]
  );

  // Sync incoming online co-op state from teammates
  useEffect(() => {
    if (!online.roomCode || !online.escapeState || phase !== 'play') return;
    const es = online.escapeState;
    if (typeof es.roomIdx === 'number' && es.roomIdx + 1 !== roomId && es.roomIdx >= 0 && es.roomIdx < TOTAL_ESCAPE_ROOMS) {
      switchRoom(es.roomIdx + 1, false);
      return;
    }
    if (Array.isArray(es.solvedIds)) {
      if (es.solvedIds.includes('container') && !containerUnlocked) setContainerUnlocked(true);
      if (es.solvedIds.includes('doorCode') && !doorCodeUnlocked) setDoorCodeUnlocked(true);
      if (es.solvedIds.includes('key') && !hasKey) setHasKey(true);
    }
    if (typeof es.strikes === 'number' && es.strikes > wrongStrikes && es.strikes < 3) {
      setWrongStrikes(es.strikes);
    }
    if (Array.isArray(es.inventory) && es.inventory.length > inventory.length) {
      setInventory(es.inventory);
    }
  }, [
    containerUnlocked,
    doorCodeUnlocked,
    hasKey,
    inventory.length,
    online.escapeState,
    online.roomCode,
    phase,
    roomId,
    switchRoom,
    wrongStrikes,
  ]);

  const fireJumpscare = useCallback(() => {
    setKeypadMode(null);
    setClueModal(null);
    setWrongStrikes(0);
    setJumpscareActive(true);
    playJumpscareSting(soundRef.current);
    triggerScareRef.current?.();
    if (online.roomCode) {
      void online.syncEscapeState({ strikes: 0 });
    }
    window.setTimeout(() => {
      setJumpscareActive(false);
      showToast('3 yanlış! Karanlıktan biri seni yakaladı... Dikkatli ol!');
    }, 1650);
  }, [online, showToast]);

  // Keypad submit handler (chained Container -> Door!)
  const handleKeypadSubmit = () => {
    if (!keypadMode) return;
    if (keypadInput === activeCode) {
      setKeypadError(false);
      setKeypadInput('');
      setWrongStrikes(0);

      if (keypadMode === 'container') {
        playChestOpen(soundRef.current);
        setKeypadMode(null);
        setContainerUnlocked(true);
        const tag = `${room.containerKind === 'safe' ? 'Kasa' : 'Sandık'}: ${room.containerCode}`;
        const nextInv = inventory.includes(tag) ? inventory : [...inventory, tag];
        setInventory(nextInv);
        setClueModal({
          title: room.containerRevealTitle,
          body: room.containerRevealBody,
        });
        if (online.roomCode) {
          void online.syncEscapeState({
            solvedIds: ['container'],
            inventory: nextInv,
            strikes: 0,
          });
        }
      } else {
        playUnlockDoor(soundRef.current);
        setKeypadMode(null);
        setDoorCodeUnlocked(true);
        const tag = `Kapı Kodu: ${room.doorCode}`;
        const nextInv = inventory.includes(tag) ? inventory : [...inventory, tag];
        setInventory(nextInv);
        showToast(
          hasKey
            ? 'Kapı şifresi çözüldü ve anahtarın var! Çıkış kapısına git!'
            : `Kapı kilidi çözüldü! ${room.keyLabel} eşyasını da almayı unutma!`
        );
        if (online.roomCode) {
          void online.syncEscapeState({
            solvedIds: ['doorCode'],
            inventory: nextInv,
            strikes: 0,
          });
        }
      }
      return;
    }

    // Wrong code attempt -> increment 3-strike jumpscare counter!
    const nextStrikes = wrongStrikes + 1;
    playLockError(soundRef.current);
    setKeypadError(true);
    setKeypadInput('');
    window.setTimeout(() => setKeypadError(false), 650);

    if (nextStrikes >= 3) {
      fireJumpscare();
    } else {
      setWrongStrikes(nextStrikes);
      showToast(`Hatalı şifre! Dikkat (${nextStrikes}/3) — 3'te yakalanırsın!`);
      if (online.roomCode) {
        void online.syncEscapeState({ strikes: nextStrikes });
      }
    }
  };

  // Account Main Menu handlers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authTab === 'guest') {
      await online.loginAsGuest(guestName);
    } else if (authTab === 'login') {
      await online.loginWithPassword(authId, authPass);
    } else {
      await online.registerWithPassword(authId, authPass);
    }
    setAuthPass('');
  };

  const handleStartSolo = () => {
    playInteractClick(soundOn);
    setPhase('play');
    showToast(`Oda ${room.id}/${TOTAL_ESCAPE_ROOMS}: ${room.name}`);
  };

  const handleCreateOnline = async () => {
    const code = await online.createRoom(serverNameDraft.trim() || `${room.chapter.name} Sunucusu`);
    if (code) {
      setPhase('play');
      showToast(`Online oda kuruldu! Kod: ${code}`);
    }
  };

  const handleJoinOnline = async (codeOverride?: string) => {
    const ok = await online.joinRoom(codeOverride ?? joinCodeDraft);
    if (ok) {
      onConsumeRoomCode?.();
      setPhase('play');
      showToast(`Odaya katılındı: ${(codeOverride ?? joinCodeDraft).toUpperCase()}`);
    }
  };

  // Build fresh Three.js PBR horror room whenever roomId or phase changes
  useEffect(() => {
    if (phase !== 'play') return;
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(room.chapter.fogColor);
    scene.fog = new THREE.FogExp2(room.chapter.fogColor, 0.062);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      70,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.08,
      58
    );
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    const flipX = room.layoutVariant === 1 || room.layoutVariant === 3 ? -1 : 1;
    const layout = buildEscapeLayout(room.layoutType, flipX);
    camera.position.set(layout.spawn.x, EYE_HEIGHT, layout.spawn.z);

    // Handheld Flashlight (SpotLight cone + viewmodel) attached to camera
    const flashlightRig = buildHandheldFlashlight();
    flashlightRig.group.position.set(0.32, -0.25, -0.44);
    camera.add(flashlightRig.group);
    const flashlightLensMat = flashlightRig.lens.material as THREE.MeshStandardMaterial;

    const flashSpot = new THREE.SpotLight(0xfff4d4, 5.2, 24, Math.PI / 5.2, 0.45, 1.35);
    flashSpot.position.set(0.24, -0.18, -0.25);
    const flashTarget = new THREE.Object3D();
    flashTarget.position.set(0, -0.05, -8);
    camera.add(flashTarget);
    flashSpot.target = flashTarget;
    camera.add(flashSpot);

    // Handheld Brass Lighter (warm close-range flickering flame + viewmodel) attached to camera
    const lighterRig = buildHandheldLighter();
    lighterRig.group.position.set(-0.29, -0.28, -0.4);
    lighterRig.group.rotation.y = 0.25;
    camera.add(lighterRig.group);

    const lighterPoint = new THREE.PointLight(0xff9b38, 0, 7.5, 1.7);
    lighterPoint.position.set(-0.24, -0.12, -0.42);
    camera.add(lighterPoint);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tex = createEscapeTextures(maxAniso);

    // Atmospheric Darker Horror Lighting Rig (makes Flashlight & Lighter genuinely vital!)
    const hemi = new THREE.HemisphereLight(room.chapter.hemiSky, room.chapter.hemiGround, 0.3);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xc8d8f0, 0.48);
    keyLight.position.set(4.5, 7.2, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const baseLanternIntensity = 1.65;
    const lanternLights: THREE.PointLight[] = [];
    for (const lp of layout.lanterns) {
      const lLight = new THREE.PointLight(room.chapter.lanternColor, baseLanternIntensity, 12.5, 1.7);
      lLight.position.set(lp.x, lp.y - 0.35, lp.z);
      scene.add(lLight);
      lanternLights.push(lLight);

      const lanternMesh = buildHangingLantern(room.chapter.lanternColor);
      lanternMesh.position.set(lp.x, lp.y, lp.z);
      scene.add(lanternMesh);
    }

    const coolRim = new THREE.PointLight(room.chapter.rimColor, 0.72, 13, 1.8);
    coolRim.position.set(layout.window.x * 0.85, 2.4, layout.window.z);
    scene.add(coolRim);

    // Dramatic lightning flash light
    const lightningLight = new THREE.DirectionalLight(0xdcebff, 0);
    lightningLight.position.set(-4.5, 4.5, 2.5);
    scene.add(lightningLight);

    // Red emergency jumpscare light
    const scareLight = new THREE.PointLight(0xff1122, 0, 8, 1.2);
    scene.add(scareLight);

    // Dynamic Multi-Zone Architecture Shell (Floors, Ceilings, Walls, Baseboards, Arches, Columns!)
    const floorMat = new THREE.MeshStandardMaterial({
      map: room.chapter.floorKind === 'marble' ? tex.marbleChecker : tex.woodFloor,
      roughness: room.chapter.floorKind === 'marble' ? 0.32 : 0.74,
      metalness: room.chapter.floorKind === 'marble' ? 0.14 : 0.04,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: room.chapter.wallKind === 'plaster' ? tex.darkPlaster : tex.stoneWall,
      roughness: 0.88,
      metalness: 0.04,
    });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0d0f15, roughness: 0.96, metalness: 0 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x19100a, roughness: 0.72, metalness: 0.05 });

    for (const zn of layout.zones) {
      scene.add(buildZoneFloorAndCeiling(zn, floorMat, ceilMat));
    }

    for (const ws of layout.walls) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ws.len, ws.h), wallMat);
      const isHeader = ws.h < 1.0;
      m.position.set(ws.x, isHeader ? 3.75 : ws.h / 2, ws.z);
      m.rotation.y = ws.rotY;
      m.receiveShadow = true;
      scene.add(m);

      if (!isHeader) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(ws.len, 0.18, 0.08), trimMat);
        base.position.set(ws.x, 0.09, ws.z);
        base.rotation.y = ws.rotY;
        scene.add(base);
      }
    }

    // Dramatic Corridor Arches / Doorway Frames
    for (const archP of layout.arches) {
      const archWidth = layout.type === 'suite' ? 3.1 : 5.6;
      const archH = layout.type === 'suite' ? 3.2 : 3.9;
      const arch = buildCorridorArch(archWidth, archH);
      arch.position.set(archP.x, archP.y, archP.z);
      arch.rotation.y = archP.rotY;
      scene.add(arch);
    }

    // Grand Atrium Stone Pillars
    if (layout.pillars) {
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2a2725, roughness: 0.82, metalness: 0.06 });
      for (const p of layout.pillars) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r + 0.06, p.h, 14), pillarMat);
        col.position.set(p.x, p.h / 2, p.z);
        col.castShadow = !isSoftwareGl;
        col.receiveShadow = true;
        scene.add(col);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(p.r * 2.5, 0.34, p.r * 2.5), trimMat);
        plinth.position.set(p.x, 0.17, p.z);
        scene.add(plinth);
      }
    }

    // Scary Jumpscare Figure (hidden until 3 wrong attempts!)
    const scaryFigure = buildScaryFigure();
    scaryFigure.visible = false;
    scene.add(scaryFigure);
    let scareTimer = 0;

    triggerScareRef.current = () => {
      scareTimer = 1.65;
      scaryFigure.visible = true;
    };

    const interactables: InteractableDef[] = [];
    let animPendulum: THREE.Group | null = null;
    let animDoorLeaf: THREE.Group | null = null;
    let animSafePivot: THREE.Group | null = null;
    let animChestLid: THREE.Group | null = null;
    let animVaultWheel: THREE.Group | null = null;
    let keyMesh: THREE.Group | null = null;

    // Ignitable Dark Wall Sconces (light them up with the Lighter!)
    const sconces: { flame: THREE.Mesh; light: THREE.PointLight; lit: boolean; phase: number }[] = [];
    layout.sconces.forEach((sp, sIdx) => {
      const sc = buildWallSconce();
      sc.group.position.set(sp.x, sp.y, sp.z);
      sc.group.rotation.y = sp.rotY;
      scene.add(sc.group);
      sconces.push({ flame: sc.flame, light: sc.light, lit: false, phase: sIdx * 1.9 });
      interactables.push({
        id: `sconce_${sIdx}`,
        label: 'Meşale / Mum (Çakmak [G] ile Yak)',
        action: 'sconce',
        mesh: sc.group,
        sconceIdx: sIdx,
      });
    });

    // Collectible Glowing Battery Pack (+40% Flashlight Battery!)
    const batteryRig = buildBatteryPickup();
    batteryRig.group.position.set(layout.battery.x, layout.battery.y, layout.battery.z);
    scene.add(batteryRig.group);
    let batteryTaken = false;
    interactables.push({
      id: 'battery',
      label: 'Yedek Fener Pili (+40%)',
      action: 'battery',
      mesh: batteryRig.group,
    });

    // Battery Charger Station (refills flashlight to 100% anytime!)
    const chargerRig = buildChargerStation();
    chargerRig.group.position.set(layout.battery.x + (layout.battery.x > 0 ? -1.45 : 1.45), 0, layout.battery.z);
    scene.add(chargerRig.group);
    interactables.push({
      id: 'charger',
      label: 'Şarj İstasyonu (Fener %100)',
      action: 'charger',
      mesh: chargerRig.group,
    });

    // Floor Sensor Trap (triggers alarm flash & sound when stepped on while active!)
    const trapPos = new THREE.Vector3(layout.rug.x + 1.8, 0.03, layout.rug.z - 1.4);
    const trapRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    trapRing.rotation.x = -Math.PI / 2;
    trapRing.position.copy(trapPos);
    scene.add(trapRing);
    let trapCooldown = 0;

    // Floor Rug & Arched Window
    const rug = buildFloorRug(tex);
    rug.position.set(layout.rug.x, 0.015, layout.rug.z);
    rug.scale.set(layout.rug.scaleX, 1, layout.rug.scaleZ);
    scene.add(rug);

    const win = buildArchedWindow(tex);
    win.position.set(layout.window.x, layout.window.y, layout.window.z);
    win.rotation.y = layout.window.rotY;
    scene.add(win);

    // 1. Exit Door (or Vault Door every 10th room!)
    if (room.isVault) {
      const vault = buildVaultDoor();
      vault.group.position.set(layout.door.x, layout.door.y, layout.door.z);
      vault.group.rotation.y = layout.door.rotY;
      scene.add(vault.group);
      animVaultWheel = vault.wheel;
      interactables.push({
        id: 'door',
        label: `Dev Çelik Kasa Kapısı (${room.doorCode.length} Hane)`,
        action: 'vault',
        mesh: vault.group,
      });
    } else {
      const exitDoor = buildLockedExitDoor(tex, room.chapter.accentInt);
      exitDoor.group.position.set(layout.door.x, layout.door.y, layout.door.z);
      exitDoor.group.rotation.y = layout.door.rotY;
      scene.add(exitDoor.group);
      animDoorLeaf = exitDoor.doorLeaf;
      interactables.push({
        id: 'door',
        label: 'Kilitli Çıkış Kapısı',
        action: 'door',
        mesh: exitDoor.group,
      });
    }

    // 2. Exit Door Keypad Panel
    const doorPad = buildKeypadPanel(tex);
    doorPad.position.set(layout.doorPad.x, layout.doorPad.y, layout.doorPad.z);
    doorPad.rotation.y = layout.doorPad.rotY;
    scene.add(doorPad);
    interactables.push({
      id: 'doorKeypad',
      label: `Kapı Şifre Paneli (${room.doorCode.length} Haneli)`,
      action: 'doorKeypad',
      mesh: doorPad,
    });

    // 3. Locked Container (Chest OR Wall Safe) -> unlocks key + part of door code!
    if (room.containerKind === 'safe') {
      const safe = buildWallSafe();
      safe.group.position.set(layout.safe.x, layout.safe.y, layout.safe.z);
      safe.group.rotation.y = layout.safe.rotY;
      scene.add(safe.group);
      animSafePivot = safe.doorPivot;
      interactables.push({
        id: 'container',
        label: room.containerLabel,
        action: 'container',
        mesh: safe.group,
      });
      const key = buildBrassKey(room.isFinale ? 0xfbbf24 : 0xd8e2f0);
      key.position.set(layout.safe.x, layout.safe.y - 0.06, layout.safe.z + 0.28);
      key.visible = false;
      scene.add(key);
      keyMesh = key;
      interactables.push({
        id: 'key',
        label: `${room.keyLabel} Al`,
        action: 'key',
        mesh: key,
      });
    } else {
      const chest = buildIronChest();
      chest.group.position.set(layout.chest.x, layout.chest.y, layout.chest.z);
      chest.group.rotation.y = layout.chest.rotY;
      scene.add(chest.group);
      animChestLid = chest.lidPivot;
      interactables.push({
        id: 'container',
        label: room.containerLabel,
        action: 'container',
        mesh: chest.group,
      });
      const key = buildBrassKey(room.isFinale ? 0xfbbf24 : 0xe8b948);
      key.position.set(layout.chest.x, layout.chest.y + 0.92, layout.chest.z);
      key.visible = false;
      scene.add(key);
      keyMesh = key;
      interactables.push({
        id: 'key',
        label: `${room.keyLabel} Al`,
        action: 'key',
        mesh: key,
      });
    }

    // 4. Centerpiece Furniture carrying clueToContainer
    let centerMesh: THREE.Group;
    if (room.chapter.theme === 'lab') {
      centerMesh = buildPotionBench();
    } else if (room.chapter.theme === 'ward' || room.chapter.theme === 'asylum') {
      centerMesh = buildOperatingTable();
    } else if (room.isVault) {
      centerMesh = buildVelvetPedestal();
    } else {
      centerMesh = buildOakDesk(tex);
      const lamp = buildBankerLamp();
      lamp.position.set(0.85, 0.98, 0);
      centerMesh.add(lamp);
    }
    centerMesh.position.set(layout.center.x, layout.center.y, layout.center.z);
    centerMesh.rotation.y = layout.center.rotY;
    scene.add(centerMesh);
    const candelabra = buildCandelabra();
    candelabra.position.set(-0.75, room.isVault ? 1.18 : 0.98, 0.05);
    centerMesh.add(candelabra);
    interactables.push({
      id: 'clueToContainer',
      label: room.clueToContainer.label,
      action: 'clue',
      title: room.clueToContainer.title,
      body: room.clueToContainer.body,
      mesh: centerMesh,
    });

    // 5. Wall Painting or Mirror carrying clueA
    const wallClueMesh =
      room.chapter.theme === 'ward' || room.chapter.theme === 'theater'
        ? buildWallMirror()
        : buildOilPainting(tex);
    wallClueMesh.position.set(layout.wallClue.x, layout.wallClue.y, layout.wallClue.z);
    wallClueMesh.rotation.y = layout.wallClue.rotY;
    scene.add(wallClueMesh);
    interactables.push({
      id: 'clueA',
      label: room.clueA.label,
      action: 'clue',
      title: room.clueA.title,
      body: room.clueA.body,
      mesh: wallClueMesh,
    });

    // 6. Grandfather Clock carrying clueB
    const clockProp = buildGrandfatherClock(tex);
    clockProp.group.position.set(layout.clock.x, layout.clock.y, layout.clock.z);
    clockProp.group.rotation.y = layout.clock.rotY;
    scene.add(clockProp.group);
    animPendulum = clockProp.pendulum;
    interactables.push({
      id: 'clueB',
      label: room.clueB.label,
      action: 'clue',
      title: room.clueB.title,
      body: room.clueB.body,
      mesh: clockProp.group,
    });

    // Secondary atmosphere props
    const shelf = buildBookshelf();
    shelf.position.set(layout.shelf.x, layout.shelf.y, layout.shelf.z);
    shelf.rotation.y = layout.shelf.rotY;
    scene.add(shelf);

    const chair = buildArmchair();
    chair.position.set(layout.chair.x, layout.chair.y, layout.chair.z);
    chair.rotation.y = layout.chair.rotY;
    scene.add(chair);

    // Input State
    const keys = new Set<string>();
    let yaw = layout.spawn.yaw;
    let pitch = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const raycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);
    let currentTarget: InteractableDef | null = null;
    let rayTimer = 0;
    let doorOpenAngle = 0;
    let safeOpenAngle = 0;
    let chestOpenAngle = 0;
    let vaultSpin = 0;
    let uiBatteryTimer = 0;
    let uiRadarTimer = 0;

    // Storm & Light Flicker Timers
    let nextLightningAt = 6 + Math.random() * room.stormFrequency;
    let lightningDur = 0;
    let nextFlickerAt = 4 + Math.random() * 9;
    let flickerDur = 0;

    const triggerInteract = () => {
      if (modalOpenRef.current || scareActiveRef.current || !currentTarget) return;
      const t = currentTarget;
      if (t.action === 'clue') {
        playInteractClick(soundRef.current);
        const title = t.title || t.label;
        setClueModal({ title, body: t.body || '' });
        setInventory((prev) => {
          const next = prev.includes(title) ? prev : [...prev, title];
          if (online.roomCode) {
            void online.syncEscapeState({ inventory: next });
          }
          return next;
        });
      } else if (t.action === 'container') {
        if (containerUnlockedRef.current) {
          showToast('Bu kasa/sandık zaten açık!');
        } else {
          playInteractClick(soundRef.current);
          setKeypadInput('');
          setKeypadError(false);
          setKeypadMode('container');
        }
      } else if (t.action === 'doorKeypad') {
        if (doorCodeUnlockedRef.current) {
          showToast('Kapı şifresi zaten çözüldü!');
        } else {
          playInteractClick(soundRef.current);
          setKeypadInput('');
          setKeypadError(false);
          setKeypadMode('door');
        }
      } else if (t.action === 'key') {
        if (containerUnlockedRef.current && !hasKeyRef.current) {
          playKeyPickup(soundRef.current);
          setHasKey(true);
          if (keyMesh) keyMesh.visible = false;
          setInventory((prev) => {
            const next = prev.includes(room.keyLabel) ? prev : [...prev, room.keyLabel];
            if (online.roomCode) {
              void online.syncEscapeState({ solvedIds: ['key'], inventory: next });
            }
            return next;
          });
          showToast(`${room.keyLabel} alındı! Şimdi çıkış kapısının şifresini gir!`);
        }
      } else if (t.action === 'battery') {
        if (!batteryTaken) {
          batteryTaken = true;
          batteryRig.group.visible = false;
          playBatteryPickup(soundRef.current);
          const nextBat = Math.min(100, batteryPctRef.current + 40);
          batteryPctRef.current = nextBat;
          setBatteryPct(nextBat);
          showToast(`Yedek pil alındı! Fener pili: %${Math.round(nextBat)}`);
        }
      } else if (t.action === 'charger') {
        playBatteryPickup(soundRef.current);
        batteryPctRef.current = 100;
        setBatteryPct(100);
        setFlashlightOn(true);
        flashlightOnRef.current = true;
        showToast('Fener şarj istasyonunda %100 dolduruldu!');
      } else if (t.action === 'story') {
        playInteractClick(soundRef.current);
        setStoryOpen(true);
      } else if (t.action === 'sconce' && typeof t.sconceIdx === 'number') {
        const sc = sconces[t.sconceIdx];
        if (!sc.lit) {
          if (!lighterOnRef.current) {
            showToast('Mumları yakmak için önce Çakmağı [G] aç!');
          } else {
            sc.lit = true;
            sc.flame.visible = true;
            sc.light.intensity = 2.6;
            playIgniteSconce(soundRef.current);
            showToast('Duvar mumu yakıldı! Oda daha net aydınlandı.');
          }
        }
      } else if (t.action === 'door' || t.action === 'vault') {
        if (!doorCodeUnlockedRef.current) {
          playLockError(soundRef.current);
          showToast('Önce kapı şifre panelini çöz!');
          return;
        }
        if (!hasKeyRef.current) {
          playLockError(soundRef.current);
          showToast(`Önce ${room.containerKind === 'safe' ? 'duvar kasasını' : 'demir sandığı'} açıp ${room.keyLabel} al!`);
          return;
        }
        playEscapeVictory(soundRef.current);
        const stars =
          wrongStrikes === 0 && elapsedSec <= 95 ? 3 : wrongStrikes <= 1 && elapsedSec <= 180 ? 2 : 1;
        setLastEarnedStars(stars);
        setRoomRecords((prev) => {
          const cur = prev[room.id];
          const nextRec = {
            stars: Math.max(cur?.stars ?? 0, stars),
            bestSec: cur ? Math.min(cur.bestSec, elapsedSec) : elapsedSec,
          };
          const updated = { ...prev, [room.id]: nextRec };
          try {
            window.localStorage.setItem('escape_room_records_v1', JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
        setEscaped(true);
        const nextHighest = Math.max(highestRoom, Math.min(TOTAL_ESCAPE_ROOMS, room.id + 1));
        setHighestRoom(nextHighest);
        saveProgress(nextHighest, room.id);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      // Right Shift (the big Shift below Enter) opens the Founder Special Panel!
      if (e.code === 'ShiftRight' && isFounderRef.current) {
        e.preventDefault();
        setFounderRoomInput(String(roomId));
        setFounderPanelOpen((prev) => !prev);
        return;
      }
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === 'e' && !modalOpenRef.current) {
        triggerInteract();
      } else if (k === 'f' && !modalOpenRef.current) {
        toggleFlashlight();
      } else if ((k === 'g' || k === 'c') && !modalOpenRef.current) {
        toggleLighter();
      } else if (k === 'h' && !modalOpenRef.current) {
        setDockOpen((prev) => !prev);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      keys.delete(e.key.toLowerCase());
    };
    const onMouseMove = (e: MouseEvent) => {
      if (modalOpenRef.current || scareActiveRef.current) return;
      const sens = Math.max(0.2, Math.min(3.0, sensRef.current));
      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0024 * sens;
        pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0024 * sens, -1.15, 1.15);
      } else if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * 0.005 * sens;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.004 * sens, -1.15, 1.15);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (modalOpenRef.current || scareActiveRef.current) return;
      if (e.button === 0 && e.pointerType === 'mouse' && document.pointerLockElement === renderer.domElement) {
        triggerInteract();
        return;
      }
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      if (e.pointerType === 'mouse' && !document.pointerLockElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };
    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const clock = new THREE.Clock();
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _move = new THREE.Vector3();
    const _camDir = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // Player Movement
      if (!modalOpenRef.current && !scareActiveRef.current) {
        let f = 0;
        let r = 0;
        if (keys.has('w') || keys.has('arrowup')) f += 1;
        if (keys.has('s') || keys.has('arrowdown')) f -= 1;
        if (keys.has('d') || keys.has('arrowright')) r += 1;
        if (keys.has('a') || keys.has('arrowleft')) r -= 1;

        if (f !== 0 || r !== 0) {
          _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
          _move.set(0, 0, 0).addScaledVector(_fwd, f).addScaledVector(_right, r).normalize();
          const wantsSprint = keys.has('shift');
          const canSprint = wantsSprint && (staminaRef.current > 4 || (infBatteryRef.current && isFounderRef.current));
          const speed = canSprint ? 5.3 : 3.5;
          if (canSprint && !(infBatteryRef.current && isFounderRef.current)) {
            staminaRef.current = Math.max(0, staminaRef.current - dt * 28);
            noiseRef.current = Math.min(100, noiseRef.current + dt * 42);
          } else {
            staminaRef.current = Math.min(100, staminaRef.current + dt * 14);
            noiseRef.current = Math.min(100, noiseRef.current + dt * (canSprint ? 36 : 11));
          }
          const nextX = camera.position.x + _move.x * speed * dt;
          const nextZ = camera.position.z + _move.z * speed * dt;
          if (noclipRef.current && isFounderRef.current) {
            camera.position.x = nextX;
            camera.position.z = nextZ;
          } else {
            const resolved = resolvePlayerPosition(
              camera.position.x,
              camera.position.z,
              nextX,
              nextZ,
              layout.zones,
              layout.pillars
            );
            camera.position.x = resolved.x;
            camera.position.z = resolved.z;
          }
          camera.position.y = EYE_HEIGHT + Math.sin(t * 9) * 0.035;
        } else {
          staminaRef.current = Math.min(100, staminaRef.current + dt * 22);
          noiseRef.current = Math.max(0, noiseRef.current - dt * 28);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, EYE_HEIGHT, 8, dt);
        }
      }

      // Floor Trap Sensor pulsing & alarm check
      trapCooldown = Math.max(0, trapCooldown - dt);
      const trapPulse = 0.45 + Math.sin(t * 6.5) * 0.35;
      (trapRing.material as THREE.MeshBasicMaterial).opacity = trapCooldown > 0 ? 0.25 : trapPulse;
      trapRing.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
      if (
        !modalOpenRef.current &&
        !noclipRef.current &&
        trapCooldown <= 0 &&
        Math.hypot(camera.position.x - trapPos.x, camera.position.z - trapPos.z) < 0.85
      ) {
        trapCooldown = 5.0;
        playTrapAlarmSound(soundRef.current);
        setTrapFlash(true);
        window.setTimeout(() => setTrapFlash(false), 380);
        showToast('Dikkat! Alarm tuzağına bastın!');
      }

      // Throttled live mini-map radar update (~6–7 Hz for zero FPS impact)
      uiRadarTimer += dt;
      if (uiRadarTimer >= 0.15) {
        uiRadarTimer = 0;
        setRadarState({
          x: camera.position.x,
          z: camera.position.z,
          yaw,
          trapAlert: trapCooldown > 0.5,
        });
      }

      // Flashlight (Fener) battery drain, low-battery flicker & subtle hand bob
      const isWalking =
        !modalOpenRef.current &&
        (keys.has('w') || keys.has('s') || keys.has('a') || keys.has('d') || keys.has('arrowup') || keys.has('arrowdown'));
      if (infBatteryRef.current && isFounderRef.current) {
        if (batteryPctRef.current < 100) {
          batteryPctRef.current = 100;
          setBatteryPct(100);
        }
      } else if (flashlightOnRef.current && batteryPctRef.current > 0 && !modalOpenRef.current) {
        const drainRate =
          horrorModeRef.current === 'calm' ? 0.45 : horrorModeRef.current === 'nightmare' ? 1.55 : 0.85;
        batteryPctRef.current = Math.max(0, batteryPctRef.current - dt * drainRate);
        uiBatteryTimer += dt;
        if (uiBatteryTimer > 0.4) {
          uiBatteryTimer = 0;
          setBatteryPct(batteryPctRef.current);
          setStaminaPct(Math.round(staminaRef.current));
          setNoisePct(Math.round(noiseRef.current));
        }
        if (batteryPctRef.current <= 0) {
          flashlightOnRef.current = false;
          setFlashlightOn(false);
          playFlashlightClick(soundRef.current, false);
          showToast('Fenerin pili bitti! Şarj istasyonu veya Yedek Pil ara.');
        }
      }
      const lowBatFlicker =
        batteryPctRef.current < 18 && batteryPctRef.current > 0 && !infBatteryRef.current
          ? Math.sin(t * 34) > -0.25
          : true;
      const beamActive = (flashlightOnRef.current || (infBatteryRef.current && isFounderRef.current)) && batteryPctRef.current > 0 && lowBatFlicker;
      flashSpot.intensity = beamActive ? (infBatteryRef.current && isFounderRef.current ? 8.2 : 5.6) : 0;
      flashlightLensMat.emissiveIntensity = beamActive ? 2.2 : 0;
      flashlightRig.group.position.y = -0.25 + (isWalking ? Math.sin(t * 9) * 0.012 : Math.sin(t * 1.8) * 0.004);

      // Lighter (Çakmak) hinged cap & warm flickering flame
      const lighterActive = lighterOnRef.current || (infLighterRef.current && isFounderRef.current);
      const targetCap = lighterActive ? -2.0 : 0;
      lighterRig.capPivot.rotation.z = THREE.MathUtils.damp(lighterRig.capPivot.rotation.z, targetCap, 16, dt);
      lighterRig.flame.visible = lighterActive;
      if (lighterActive) {
        const fl = 0.88 + Math.sin(t * 27) * 0.14 + Math.cos(t * 43) * 0.08;
        lighterRig.flame.scale.set(0.95 + Math.sin(t * 31) * 0.08, fl, 0.95);
        lighterPoint.intensity = (infLighterRef.current && isFounderRef.current ? 5.2 : 2.65) * fl;
      } else {
        lighterPoint.intensity = 0;
      }
      lighterRig.group.position.y = -0.28 + (isWalking ? Math.cos(t * 9) * 0.012 : Math.sin(t * 2.1) * 0.004);

      // Animate lit wall sconces & spinning battery glow ring
      for (const sc of sconces) {
        if (sc.lit) {
          const sf = 0.9 + Math.sin(t * 18 + sc.phase) * 0.12;
          sc.flame.scale.set(1, sf, 1);
          sc.light.intensity = 2.6 * sf;
        }
      }
      if (!batteryTaken) {
        batteryRig.group.rotation.y += dt * 1.4;
        batteryRig.glow.scale.setScalar(1 + Math.sin(t * 3.5) * 0.1);
      }

      // Jumpscare figure lunge right in front of the player!
      let shakeX = 0;
      let shakeY = 0;
      if (scareTimer > 0) {
        scareTimer = Math.max(0, scareTimer - dt);
        camera.getWorldDirection(_camDir);
        const dist = 0.72 + Math.sin(scareTimer * 28) * 0.08;
        scaryFigure.position
          .copy(camera.position)
          .addScaledVector(_camDir, dist);
        scaryFigure.position.y = camera.position.y - 2.15;
        scaryFigure.lookAt(camera.position.x, scaryFigure.position.y, camera.position.z);
        scareLight.position.copy(camera.position).addScaledVector(_camDir, 0.35);
        scareLight.intensity = 6.5 + Math.sin(t * 60) * 3.5;
        shakeX = (Math.random() - 0.5) * 0.14;
        shakeY = (Math.random() - 0.5) * 0.14;
        if (scareTimer <= 0) {
          scaryFigure.visible = false;
          scareLight.intensity = 0;
        }
      }

      camera.rotation.set(pitch + shakeY, yaw + shakeX, 0, 'YXZ');

      // Periodic Lightning Storm & Thunder
      if (t >= nextLightningAt) {
        lightningDur = 0.42;
        nextLightningAt = t + room.stormFrequency * (0.65 + Math.random() * 0.75);
        setLightningFlash(true);
        window.setTimeout(() => setLightningFlash(false), 180);
        window.setTimeout(() => playThunderCrack(soundRef.current), 260);
      }
      if (lightningDur > 0) {
        lightningDur = Math.max(0, lightningDur - dt);
        lightningLight.intensity = Math.sin(lightningDur * 38) > 0.15 ? 4.8 : 0.4;
      } else {
        lightningLight.intensity = 0;
      }

      // Random Horror Light Flicker / Blackout across all room lanterns
      if (t >= nextFlickerAt) {
        flickerDur = 0.55 + Math.random() * 0.65;
        nextFlickerAt = t + 6 + Math.random() * (14 - room.scareAggression * 5);
        playLightFlicker(soundRef.current);
      }
      if (flickerDur > 0) {
        flickerDur = Math.max(0, flickerDur - dt);
        const on = Math.sin(t * 48) > 0.28;
        for (const ll of lanternLights) ll.intensity = on ? baseLanternIntensity * 0.5 : 0.05;
        hemi.intensity = on ? 0.25 : 0.06;
      } else {
        for (const ll of lanternLights) ll.intensity = baseLanternIntensity + Math.sin(t * 2.8) * 0.15;
        hemi.intensity = 0.3;
      }

      // Animated Room Props
      if (animPendulum) animPendulum.rotation.z = Math.sin(t * 2.2) * 0.14;
      if (containerUnlockedRef.current && keyMesh && !hasKeyRef.current) {
        keyMesh.visible = true;
        keyMesh.rotation.y += dt * 1.9;
      }
      if (animSafePivot) {
        const target = containerUnlockedRef.current ? -1.85 : 0;
        safeOpenAngle = THREE.MathUtils.damp(safeOpenAngle, target, 5, dt);
        animSafePivot.rotation.y = safeOpenAngle;
      }
      if (animChestLid) {
        const target = containerUnlockedRef.current ? -1.25 : 0;
        chestOpenAngle = THREE.MathUtils.damp(chestOpenAngle, target, 5, dt);
        animChestLid.rotation.x = chestOpenAngle;
      }
      if (animDoorLeaf) {
        const target = escapedRef.current ? -1.55 : 0;
        doorOpenAngle = THREE.MathUtils.damp(doorOpenAngle, target, 3.8, dt);
        animDoorLeaf.rotation.y = doorOpenAngle;
      }
      if (animVaultWheel) {
        const targetSpin = doorCodeUnlockedRef.current ? Math.PI * 2 : 0;
        vaultSpin = THREE.MathUtils.damp(vaultSpin, targetSpin, 2.5, dt);
        animVaultWheel.rotation.z = vaultSpin;
      }

      // Throttled Raycast
      rayTimer += dt;
      if (rayTimer > 0.08 && !modalOpenRef.current && !scareActiveRef.current) {
        rayTimer = 0;
        raycaster.setFromCamera(centerNdc, camera);
        let found: InteractableDef | null = null;
        let bestDist = 4.6;
        for (const item of interactables) {
          if (!item.mesh.visible) continue;
          const hits = raycaster.intersectObject(item.mesh, true);
          if (hits.length > 0 && hits[0].distance < bestDist) {
            bestDist = hits[0].distance;
            found = item;
          }
        }
        if (found?.id !== currentTarget?.id) {
          currentTarget = found;
          setHoverLabel(found ? found.label : null);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      envTex.dispose();
      tex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, phase]);

  const handleExit = () => {
    stopEscapeAmbience();
    if (online.roomCode) {
      void online.leaveRoom();
    }
    if (isStandalone) {
      window.close();
      return;
    }
    onBackToLauncher();
  };

  // === ACCOUNT MAIN MENU (Horror Styled) ===
  if (phase === 'menu') {
    return (
      <div className="min-h-screen w-screen bg-[#07090f] text-white flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto">
        <div className="w-full max-w-4xl flex flex-col gap-6">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isStandalone ? 'Kapat' : 'NovaPlay'}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPatchNotesOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold cursor-pointer"
              >
                Yama Notları
              </button>
              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
                className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center cursor-pointer"
              >
                {soundOn ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>
            </div>
          </div>

          {/* Hero Title */}
          <div className="rounded-3xl bg-gradient-to-br from-[#140d14] via-[#101320] to-[#0a0c12] border border-red-500/25 p-6 sm:p-9 shadow-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-300 mb-3">
              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 tracking-wider">
                BETA
              </span>
              <Zap className="w-4 h-4 text-red-400" />
              <span>10 Bölüm · 100 Korku Odası · Değişen Koridorlar · Fener & Çakmak</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white flex items-center gap-3 flex-wrap">
              <span>Kilitli Oda</span>
              <span className="text-sm font-mono font-extrabold px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200">
                BETA · v2.0.0
              </span>
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Oyun halen geliştiriliyor (BETA). Artık her odanın mimarisi değişiyor: <span className="text-amber-200 font-semibold">uzun koridorlar, L-koridorlar, çift odalı suitler ve yüksek salonlar!</span> Karanlıkta <span className="text-amber-300 font-bold">Fener (F)</span> ve <span className="text-orange-300 font-bold">Çakmak (G)</span> kullan, duvar mumlarını yak ve şifreleri çöz. Kaldığın oda: <span className="text-amber-300 font-bold">Oda {roomId}/{TOTAL_ESCAPE_ROOMS} ({room.chapter.difficultyName})</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Account Panel */}
            <section className="rounded-3xl bg-[#0e121d] border border-white/12 p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-amber-300" />
                <h2 className="font-display text-xl font-extrabold">Hesap</h2>
              </div>

              {!online.user ? (
                <>
                  <div className="flex gap-1.5 p-1 rounded-xl bg-[#070a12]">
                    {(['login', 'register', 'guest'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setAuthTab(tab);
                          online.setErrorMsg(null);
                        }}
                        className={`flex-1 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                          authTab === tab ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab === 'login' ? 'Giriş' : tab === 'register' ? 'Hesap Aç' : 'Hızlı Gir'}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={(e) => void handleAuthSubmit(e)} className="flex flex-col gap-3">
                    {authTab === 'guest' ? (
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Oyuncu ismin"
                        className="h-11 px-3.5 rounded-xl bg-[#070a12] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                      />
                    ) : (
                      <>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={authId}
                          onChange={(e) => setAuthId(e.target.value)}
                          placeholder="Kullanıcı adı"
                          className="h-11 px-3.5 rounded-xl bg-[#070a12] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={authPass}
                          onChange={(e) => setAuthPass(e.target.value)}
                          placeholder="Şifre (en az 6)"
                          className="h-11 px-3.5 rounded-xl bg-[#070a12] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                      </>
                    )}
                    {online.errorMsg && (
                      <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs font-bold text-rose-200">
                        {online.errorMsg}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={online.busy}
                      className="h-11 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {online.busy ? 'Bağlanıyor...' : authTab === 'login' ? 'Giriş Yap' : authTab === 'register' ? 'Hesap Oluştur' : 'Hızlı Giriş Yap'}
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="rounded-2xl bg-[#070a12] border border-emerald-400/25 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-base font-extrabold text-white">
                        {online.user.displayName} {online.user.isFounder ? '· Kurucu' : ''}
                      </div>
                      <div className="text-xs text-emerald-300 font-semibold">
                        Çevrimiçi bağlı · Oda {highestRoom}/{TOTAL_ESCAPE_ROOMS} açık
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void online.signOutUser()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-rose-500/20 text-xs font-bold text-slate-300 hover:text-rose-200 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Çıkış</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartSolo}
                    className="w-full h-13 rounded-2xl bg-amber-600 hover:bg-amber-500 border-b-4 border-amber-800 text-white font-display text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Tek Başına Oyna (Oda {roomId})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRoomMapOpen(true)}
                    className="w-full h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-extrabold text-slate-100 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Grid className="w-4 h-4 text-amber-300" />
                    <span>100 Oda Seçici</span>
                  </button>
                </div>
              )}

              {!online.user && (
                <button
                  type="button"
                  onClick={handleStartSolo}
                  className="w-full h-11 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Hesapsız Tek Başına Devam Et
                </button>
              )}
            </section>

            {/* Online Co-op & Server List */}
            <section className="rounded-3xl bg-[#0e121d] border border-white/12 p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-sky-300" />
                  <h2 className="font-display text-xl font-extrabold">Online Co-op</h2>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchOpenServers()}
                  className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 cursor-pointer"
                  aria-label="Sunucuları yenile"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  maxLength={28}
                  value={serverNameDraft}
                  onChange={(e) => setServerNameDraft(e.target.value)}
                  placeholder="Sunucu adı (isteğe bağlı)"
                  className="h-10 px-3 rounded-xl bg-[#070a12] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={!online.user || online.busy}
                  onClick={() => void handleCreateOnline()}
                  className="h-11 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Online Sunucu Kur</span>
                </button>
              </div>

              <div className="flex gap-2 pt-2 border-t border-white/10">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCodeDraft}
                  onChange={(e) => setJoinCodeDraft(e.target.value.toUpperCase())}
                  placeholder="Oda kodu (ör: K7M9P2)"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#070a12] border border-white/15 text-xs font-mono font-bold text-white uppercase focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={!online.user || online.busy || joinCodeDraft.trim().length !== 6}
                  onClick={() => void handleJoinOnline()}
                  className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Katıl
                </button>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-white/10 max-h-44 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-400">
                  Açık Sunucular ({openServers.length})
                </div>
                {openServers.length === 0 ? (
                  <div className="rounded-xl bg-[#070a12] border border-white/10 p-3 text-xs text-slate-400 text-center">
                    Şu an açık Kilitli Oda sunucusu yok.
                  </div>
                ) : (
                  openServers.map((s) => (
                    <div
                      key={s.code}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#070a12] border border-white/10 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">{s.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {s.hostName} · {s.playerCount}/{s.maxPlayers} · {s.code}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!online.user}
                        onClick={() => void handleJoinOnline(s.code)}
                        className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-[11px] font-extrabold text-white cursor-pointer disabled:opacity-50"
                      >
                        Gir
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>

        {/* 100-Room Chapter Navigator Modal */}
        {roomMapOpen && (
          <RoomMapModal
            currentRoomId={roomId}
            highestRoom={highestRoom}
            chapterId={mapChapterId}
            onSelectChapter={setMapChapterId}
            onPickRoom={(id) => {
              switchRoom(id);
              setPhase('play');
            }}
            onClose={() => setRoomMapOpen(false)}
          />
        )}
        <PatchNotesModal open={patchNotesOpen} gameId="oyun-4" onClose={() => setPatchNotesOpen(false)} />
      </div>
    );
  }

  if (webglError) {
    return (
      <div className="min-h-screen bg-[#0c0f16] text-white flex flex-col items-center justify-center p-6 text-center gap-4">
        <Lock className="w-12 h-12 text-amber-400" />
        <h1 className="font-display text-2xl font-bold">3D Görüntü Başlatılamadı</h1>
        <p className="text-sm text-slate-300 max-w-md">
          WebGL desteği kullanılamıyor. Grafik sürücünü kontrol edip tekrar dene.
        </p>
        <button
          type="button"
          onClick={handleExit}
          className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
        >
          {isStandalone ? 'Kapat' : 'Başlatıcıya Dön'}
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0c12] text-white select-none">
      {/* Isolated WebGL Container */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Lightning Flash Overlay */}
      {lightningFlash && (
        <div className="pointer-events-none fixed inset-0 z-15 bg-blue-100/25" />
      )}

      {/* Jumpscare Crimson Vignette Overlay */}
      {jumpscareActive && (
        <div className="pointer-events-none fixed inset-0 z-40 bg-red-900/55 flex items-center justify-center">
          <div className="font-display text-5xl sm:text-7xl font-black tracking-wider text-red-100 drop-shadow-[0_0_25px_rgba(255,0,0,0.95)] animate-pulse">
            YAKALANDIN!
          </div>
        </div>
      )}

      {/* Minimal Top-Left Header */}
      <div className="fixed top-4 left-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPhase('menu')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0e131d]/92 hover:bg-[#192232] border border-white/15 text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menü</span>
        </button>
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-200 bg-[#0e131d]/90 border border-white/12 px-3 py-2 rounded-xl">
          <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/45 text-amber-200 text-[10px] font-mono font-extrabold">
            BETA
          </span>
          <span className="text-amber-400 font-mono">Oda {room.id}/{TOTAL_ESCAPE_ROOMS}</span>
          <span className="text-slate-500">·</span>
          <span>{room.name}</span>
          <span className="text-slate-500">·</span>
          <span className="text-sky-300 font-mono">{room.layoutType === 'corridor' ? 'Koridor' : room.layoutType === 'l-hall' ? 'L-Koridor' : room.layoutType === 'suite' ? 'Suit' : room.layoutType === 'atrium' ? 'Salon' : 'Oda'}</span>
        </div>
        {online.roomCode && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-950/90 border border-sky-400/40 text-xs font-mono font-bold text-sky-200">
            <Users className="w-3.5 h-3.5" />
            <span>{online.roomCode} · {online.players.length}</span>
          </div>
        )}
      </div>

      {/* Minimal Top-Right Timer, Strikes & Audio */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <div
          title="3 hatalı şifrede korkutma figürü çıkar!"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0e131d]/92 border border-red-500/35 text-xs font-mono font-bold tabular-nums text-red-300"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{wrongStrikes}/3</span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0e131d]/92 border border-white/15 text-xs font-mono font-bold tabular-nums">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>{formatTime(elapsedSec)}</span>
        </div>
        <button
          type="button"
          onClick={() => setRoomMapOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0e131d]/92 hover:bg-[#192232] border border-white/15 text-xs font-semibold text-amber-300 cursor-pointer"
        >
          <Grid className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Odalar</span>
        </button>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
          className="w-9 h-9 rounded-xl bg-[#0e131d]/92 hover:bg-[#192232] border border-white/15 flex items-center justify-center cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>
      </div>

      {/* Crosshair & Prompt */}
      {!clueModal && !keypadMode && !escaped && !patchNotesOpen && !roomMapOpen && !jumpscareActive && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center">
          <div
            className={`w-2.5 h-2.5 rounded-full border-2 transition-transform ${
              hoverLabel ? 'border-amber-400 scale-125 bg-amber-400/50' : 'border-white/75 bg-white/30'
            }`}
          />
          {hoverLabel && (
            <div className="mt-4 px-4 py-1.5 rounded-lg bg-[#0d121c]/92 border border-amber-400/45 text-xs font-semibold text-amber-200">
              [E / Tıkla] {hoverLabel}
            </div>
          )}
          {!pointerLocked && !hoverLabel && (
            <div className="mt-6 text-[11px] text-slate-200/80 bg-[#0d121c]/75 px-3 py-1 rounded-md border border-white/10">
              Bakmak için sahneye tıkla · WASD ile yürü
            </div>
          )}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-30 max-w-md px-4 py-2 rounded-xl bg-[#111827]/95 border border-amber-400/50 text-xs sm:text-sm font-semibold text-amber-100 shadow-xl text-center">
          {toast}
        </div>
      )}

      {/* Online Chat Panel */}
      {online.roomCode && online.user && (
        <RoomChatPanel
          roomCode={online.roomCode}
          currentUid={online.user.uid}
          messages={online.messages}
          onSendMessage={online.sendChatMessage}
          bottomOffsetClass="bottom-28"
          soundEnabled={soundOn}
        />
      )}

      {/* Collapsible Bottom Control & Status Dock */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 max-w-[94vw] ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-34px)]'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-1 rounded-t-xl bg-[#0e131d]/95 border border-b-0 border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Gizle (H)' : 'Panel (H)'}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#0e131d]/95 border border-white/15 shadow-2xl">
          <span className="text-xs font-bold text-slate-300">
            {room.chapter.name}
          </span>
          <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-bold text-sky-200" title="Koşu Enerjisi (Sol Shift)">
            <Zap className="w-3 h-3 text-sky-400" />
            <div className="w-12 h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full transition-all ${staminaPct < 25 ? 'bg-rose-400' : 'bg-sky-400'}`}
                style={{ width: `${staminaPct}%` }}
              />
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-bold text-amber-200" title="Ses / Gürültü Sensörü">
            <Volume2 className={`w-3 h-3 ${noisePct >= 75 ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`} />
            <div className="w-12 h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full transition-all ${noisePct >= 75 ? 'bg-rose-500' : noisePct >= 45 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                style={{ width: `${noisePct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-200 px-2.5 border-x border-white/10">
            {hasKey ? (
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <KeyRound className="w-3.5 h-3.5" />
                {room.keyLabel}
              </span>
            ) : containerUnlocked ? (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                Anahtarı Al
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-300">
                <FileText className="w-3.5 h-3.5 text-sky-300" />
                İpucu: {inventory.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggleFlashlight}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              flashlightOn
                ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                : 'bg-white/6 border-white/15 text-slate-300 hover:bg-white/12'
            }`}
          >
            <Flashlight className="w-3.5 h-3.5" />
            <span>Fener (F)</span>
            <span className={`font-mono text-[10px] tabular-nums ${batteryPct < 20 ? 'text-rose-300' : 'text-emerald-300'}`}>
              %{Math.round(batteryPct)}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleLighter}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              lighterOn
                ? 'bg-orange-500/30 border-orange-400/65 text-orange-100'
                : 'bg-white/6 border-white/15 text-slate-300 hover:bg-white/12'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Çakmak (G)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = Math.min(room.hints.length - 1, hintIdx + 1);
              setHintIdx(next);
              setHintsUsed((h) => h + 1);
              showToast(`İpucu: ${room.hints[next]}`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-400/35 text-xs font-semibold text-amber-200 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>İpucu</span>
          </button>
          <button
            type="button"
            onClick={() => setStoryOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-900/40 hover:bg-amber-900/60 border border-amber-400/35 text-xs font-semibold text-amber-100 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Hikâye</span>
          </button>
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              notesOpen
                ? 'bg-yellow-500/30 border-yellow-300/70 text-yellow-100'
                : 'bg-white/6 border-white/15 text-slate-200 hover:bg-white/12'
            }`}
            title="Oda İpucu Not Defteri"
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Notlar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCamFlash(true);
              window.setTimeout(() => setCamFlash(false), 220);
              const clueText =
                inventory.length > 0 ? inventory[inventory.length - 1] : room.hints[0] || `${room.name} kanıtı`;
              setEvidenceAlbum((prev) => {
                if (prev.some((e) => e.roomId === room.id)) return prev;
                const next = [{ roomId: room.id, name: room.name, clue: clueText }, ...prev].slice(0, 30);
                try {
                  window.localStorage.setItem('escape_album_v1', JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
              showToast(`Kanıt fotoğraflandı! (Albüm: ${evidenceAlbum.length + (evidenceAlbum.some((e) => e.roomId === room.id) ? 0 : 1)})`);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-400/40 text-xs font-semibold text-cyan-100 cursor-pointer"
            title="Flaşlı Kamera ile Kanıt Çek"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Çek</span>
          </button>
          <button
            type="button"
            onClick={() => setAlbumOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
            title="Kanıt Albümü"
          >
            <span>Albüm ({evidenceAlbum.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const order: Array<'calm' | 'normal' | 'nightmare'> = ['calm', 'normal', 'nightmare'];
              const next = order[(order.indexOf(horrorMode) + 1) % order.length];
              setHorrorMode(next);
              try {
                window.localStorage.setItem('escape_horror_mode_v1', next);
              } catch {
                // ignore
              }
              showToast(
                next === 'calm'
                  ? 'Korku Seviyesi: Sakin (Pil yavaş biter)'
                  : next === 'nightmare'
                  ? 'Korku Seviyesi: KÂBUS (Pil hızlı biter & karanlık!)'
                  : 'Korku Seviyesi: Normal'
              );
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
              horrorMode === 'nightmare'
                ? 'bg-rose-700/45 border-rose-400/60 text-rose-100'
                : horrorMode === 'calm'
                ? 'bg-emerald-700/35 border-emerald-400/50 text-emerald-100'
                : 'bg-white/6 border-white/15 text-slate-200'
            }`}
            title="Korku Seviyesini Değiştir"
          >
            {horrorMode === 'calm' ? 'Sakin' : horrorMode === 'nightmare' ? 'Kâbus' : 'Normal'}
          </button>
          <button
            type="button"
            onClick={() => {
              const max = Math.max(1, Math.min(TOTAL_ESCAPE_ROOMS, highestRoom));
              const rand = Math.floor(Math.random() * max) + 1;
              switchRoom(rand);
              showToast(`Rastgele oda: Oda ${rand}`);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-xs font-semibold text-purple-100 cursor-pointer"
            title="Rastgele Açık Odaya Git"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          {online.roomCode && (
            <button
              type="button"
              onClick={() => {
                const msg =
                  inventory.length > 0
                    ? `Oda ${roomId} ipuçları (${inventory.length}): ${inventory.join(' · ')}`
                    : `Oda ${roomId} · Henüz ipucu toplanmadı, birlikte bakalım!`;
                void online.sendChatMessage(msg);
                showToast('İpuçları takımla paylaşıldı!');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600/30 hover:bg-sky-600/45 border border-sky-400/40 text-xs font-semibold text-sky-100 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>İpucu Paylaş</span>
            </button>
          )}
          {online.user?.isFounder && (
            <button
              type="button"
              onClick={() => {
                setFounderRoomInput(String(roomId));
                setFounderPanelOpen((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              title="Sağ Shift ile aç/kapat"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Yetki (Sağ Shift)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRoomMapOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Oda Seç</span>
          </button>
          <button
            type="button"
            onClick={() => switchRoom(roomId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sıfırla</span>
          </button>
        </div>
      </div>

      {/* Clue Modal */}
      {clueModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setClueModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#131926] border border-amber-400/40 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-amber-300">
                {clueModal.title}
              </h2>
              <button
                type="button"
                onClick={() => setClueModal(null)}
                aria-label="Kapat"
                className="w-8 h-8 rounded-lg border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-4 text-sm text-slate-100 whitespace-pre-line leading-relaxed">
              {clueModal.body}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setClueModal(null)}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dual Keypad Modal (Container or Exit Door) */}
      {keypadMode && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setKeypadMode(null)}
        >
          <div
            className={`w-full max-w-xs rounded-2xl bg-[#131926] border-2 p-6 shadow-2xl ${
              keypadError ? 'border-red-500' : 'border-amber-500/40'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-lg font-bold text-white">
                {keypadMode === 'container'
                  ? `${room.containerKind === 'safe' ? 'Duvar Kasası' : 'Demir Sandık'}`
                  : 'Çıkış Kapısı'} ({activeCode.length} hane)
              </h2>
              <button
                type="button"
                onClick={() => setKeypadMode(null)}
                aria-label="Kapat"
                className="w-8 h-8 rounded-lg border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold mb-3">
              <span className="text-slate-400">Hata hakkı</span>
              <span className="text-red-400 font-mono">{wrongStrikes}/3 (3'te korkutma!)</span>
            </div>

            <div className="h-14 rounded-xl bg-[#071a16] border border-emerald-500/40 flex items-center justify-center font-mono text-3xl font-bold tracking-[0.28em] text-emerald-300 tabular-nums mb-4">
              {keypadInput.padEnd(activeCode.length, '_')}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (k === 'C') {
                      playKeypadBeep(soundRef.current);
                      setKeypadInput('');
                    } else if (k === 'OK') {
                      handleKeypadSubmit();
                    } else if (keypadInput.length < activeCode.length) {
                      playKeypadBeep(soundRef.current);
                      setKeypadInput((p) => p + k);
                    }
                  }}
                  className={`h-12 rounded-xl font-mono text-base font-bold cursor-pointer ${
                    k === 'OK'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : k === 'C'
                      ? 'bg-rose-600/80 hover:bg-rose-700 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 100-Room Chapter Navigator Modal */}
      {roomMapOpen && (
        <RoomMapModal
          currentRoomId={roomId}
          highestRoom={highestRoom}
          chapterId={mapChapterId}
          onSelectChapter={setMapChapterId}
          onPickRoom={(id) => switchRoom(id)}
          onClose={() => setRoomMapOpen(false)}
        />
      )}

      {/* Escaped Victory Modal */}
      {escaped && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#131926] border border-amber-400/50 p-7 text-center shadow-2xl">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mb-4">
              <Trophy className="w-8 h-8 text-amber-300" />
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              {room.isFinale ? '100 Odanın Tamamından Kaçtın!' : `Oda ${room.id} Geçildi!`}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {room.name} odasının kilidini çözdün ve {room.keyLabel} ile ilerledin.
            </p>
            <div className="mt-4 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-7 h-7 ${
                    s <= lastEarnedStars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
            {roomRecords[room.id] && (
              <div className="mt-1 text-[11px] font-bold text-amber-300">
                Rekor: {roomRecords[room.id].stars}★ · {formatTime(roomRecords[room.id].bestSec)}
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Süre</div>
                <div className="font-mono text-xl font-bold text-white tabular-nums">
                  {formatTime(elapsedSec)}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">İpucu</div>
                <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                  {hintsUsed}
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {room.id < TOTAL_ESCAPE_ROOMS ? (
                <button
                  type="button"
                  onClick={() => switchRoom(room.id + 1)}
                  className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold cursor-pointer"
                >
                  Oda {room.id + 1} →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchRoom(1)}
                  className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold cursor-pointer"
                >
                  1. Odadan Başla
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoomMapOpen(true)}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold cursor-pointer"
              >
                Oda Seç
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/12 border border-white/15 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Çık
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Low Battery Tension Vignette */}
      {batteryPct < 22 && !infBattery && (
        <div
          className="pointer-events-none fixed inset-0 z-10 shadow-[inset_0_0_120px_rgba(220,38,38,0.45)] animate-pulse"
          aria-hidden="true"
        />
      )}

      {/* Floor Trap Red Alarm Flash, Camera Flash, High Noise Pulse & Nightmare Darkness */}
      {camFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/85" aria-hidden="true" />
      )}
      {horrorMode === 'nightmare' && phase === 'play' && (
        <div className="pointer-events-none fixed inset-0 z-10 bg-black/35" aria-hidden="true" />
      )}
      {(trapFlash || (noisePct >= 82 && !noclipMode)) && (
        <div
          className={`pointer-events-none fixed inset-0 z-40 animate-pulse ${
            trapFlash ? 'bg-red-600/35' : 'shadow-[inset_0_0_90px_rgba(245,158,11,0.32)]'
          }`}
          aria-hidden="true"
        />
      )}

      {/* Evidence Album Modal */}
      {albumOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-cyan-400/40 shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-display font-extrabold text-lg text-cyan-200 flex items-center gap-2">
                <Camera className="w-5 h-5" /> Kanıt Albümü ({evidenceAlbum.length})
              </div>
              <button
                type="button"
                onClick={() => setAlbumOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2">
              {evidenceAlbum.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Henüz kanıt fotoğrafı çekmedin. Alt panelden &quot;Çek&quot; butonunu kullan!
                </div>
              ) : (
                evidenceAlbum.map((item) => (
                  <div key={item.roomId} className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                    <div className="text-xs font-extrabold text-amber-300">
                      Oda {item.roomId} · {item.name}
                    </div>
                    <div className="text-xs text-slate-200">{item.clue}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Per-Room Scratchpad Notebook Drawer */}
      {notesOpen && (
        <div className="fixed bottom-24 right-4 z-40 w-64 rounded-2xl bg-[#fbf2d8] border-2 border-amber-700/70 shadow-2xl p-3 text-stone-900 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-amber-950 flex items-center gap-1">
              <StickyNote className="w-3.5 h-3.5" /> Oda {roomId} Not Defteri
            </span>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="w-6 h-6 rounded-md bg-stone-900/10 hover:bg-stone-900/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            rows={4}
            value={roomNoteText}
            onChange={(e) => {
              const v = e.target.value;
              setRoomNoteText(v);
              try {
                window.localStorage.setItem(`escape_notes_v1_r${roomId}`, v);
              } catch {
                // ignore
              }
            }}
            placeholder="Şifre parçalarını buraya not al..."
            className="w-full rounded-xl bg-white/75 border border-amber-800/30 p-2 text-xs font-semibold text-stone-900 focus:outline-none focus:border-amber-700 resize-none"
          />
        </div>
      )}

      {/* Live Room Mini-Map Radar & Heartbeat (BPM) */}
      {phase === 'play' && (() => {
        const flipX = room.layoutVariant === 1 || room.layoutVariant === 3 ? -1 : 1;
        const lay = buildEscapeLayout(room.layoutType, flipX);
        const minX = Math.min(...lay.zones.map((z) => z.minX)) - 0.6;
        const maxX = Math.max(...lay.zones.map((z) => z.maxX)) + 0.6;
        const minZ = Math.min(...lay.zones.map((z) => z.minZ)) - 0.6;
        const maxZ = Math.max(...lay.zones.map((z) => z.maxZ)) + 0.6;
        const spanX = Math.max(1, maxX - minX);
        const spanZ = Math.max(1, maxZ - minZ);
        const size = 104;
        const pad = 8;
        const scale = (size - pad * 2) / Math.max(spanX, spanZ);
        const ox = pad + ((size - pad * 2) - spanX * scale) / 2;
        const oz = pad + ((size - pad * 2) - spanZ * scale) / 2;
        const sx = (x: number) => ox + (x - minX) * scale;
        const sz = (z: number) => oz + (z - minZ) * scale;
        const trapX = lay.rug.x + 1.8;
        const trapZ = lay.rug.z - 1.4;
        const chargerX = lay.battery.x + (lay.battery.x > 0 ? -1.45 : 1.45);
        const chargerZ = lay.battery.z;
        const tense = trapFlash || radarState.trapAlert || (batteryPct < 25 && !infBattery);
        const bpm = trapFlash
          ? 142
          : radarState.trapAlert
          ? 126
          : batteryPct < 15 && !infBattery
          ? 118
          : batteryPct < 25 && !infBattery
          ? 98
          : 72;
        const deg = (-radarState.yaw * 180) / Math.PI;
        return (
          <div className="pointer-events-none fixed top-16 right-3 z-20 flex flex-col items-end gap-1.5">
            <div className="rounded-xl bg-slate-950/75 border border-white/15 backdrop-blur-md p-1.5 shadow-lg">
              <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-0.5">
                <span>Kroki</span>
                <span className="text-amber-300">Oda {roomId}</span>
              </div>
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block rounded-lg bg-slate-900/80">
                {lay.zones.map((zn, i) => (
                  <rect
                    key={i}
                    x={sx(zn.minX)}
                    y={sz(zn.minZ)}
                    width={(zn.maxX - zn.minX) * scale}
                    height={(zn.maxZ - zn.minZ) * scale}
                    fill="rgba(51,65,85,0.55)"
                    stroke="rgba(148,163,184,0.5)"
                    strokeWidth="1"
                  />
                ))}
                {/* Charger Station (Emerald) */}
                <circle cx={sx(chargerX)} cy={sz(chargerZ)} r={3.2} fill="#34d399" />
                {/* Alarm Trap (Red pulsing) */}
                <circle cx={sx(trapX)} cy={sz(trapZ)} r={3.2} fill="#f43f5e" />
                {/* Exit Door (Amber) */}
                <rect x={sx(lay.door.x) - 3.5} y={sz(lay.door.z) - 3.5} width={7} height={7} rx={1.5} fill="#fbbf24" />
                {/* Player arrow */}
                <g transform={`translate(${sx(radarState.x)}, ${sz(radarState.z)}) rotate(${deg})`}>
                  <polygon points="0,-5.5 4,4.5 0,2.2 -4,4.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="0.8" />
                </g>
              </svg>
              <div className="flex items-center justify-between gap-1 text-[8px] text-slate-300 px-1 mt-1">
                <span className="inline-flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />Kapı</span>
                <span className="inline-flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />Şarj</span>
                <span className="inline-flex items-center gap-0.5"><i className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" />Tuzak</span>
              </div>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-extrabold tabular-nums shadow-md ${
                tense
                  ? 'bg-rose-950/85 border-rose-500/70 text-rose-200 animate-pulse'
                  : 'bg-slate-950/75 border-white/15 text-emerald-300'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5" />
              <span>{bpm} BPM</span>
            </div>
          </div>
        );
      })()}

      {/* Room Backstory Parchment Modal */}
      {storyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#f7ecd5] border-2 border-amber-700/70 shadow-2xl p-5 text-stone-900 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="font-display font-extrabold text-lg text-amber-950">{storyNote.title}</div>
              <button
                type="button"
                onClick={() => setStoryOpen(false)}
                className="w-8 h-8 rounded-lg bg-stone-900/10 hover:bg-stone-900/20 flex items-center justify-center cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed font-medium text-stone-800 whitespace-pre-line">
              {storyNote.body}
            </p>
            <button
              type="button"
              onClick={() => setStoryOpen(false)}
              className="w-full py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-amber-50 text-sm font-extrabold cursor-pointer"
            >
              Notu Kapat
            </button>
          </div>
        </div>
      )}

      {/* Founder Special Panel (Right Shift) */}
      {founderPanelOpen && online.user?.isFounder && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#101622] border-2 border-amber-400 shadow-2xl text-white overflow-hidden">
            <div className="bg-amber-500 px-5 py-3.5 flex items-center justify-between text-slate-950">
              <div className="flex items-center gap-2 font-display font-black text-base">
                <ShieldCheck className="w-5 h-5" />
                <span>Kurucu Özel Panel · Kilitli Oda</span>
              </div>
              <button
                type="button"
                onClick={() => setFounderPanelOpen(false)}
                className="w-8 h-8 rounded-lg bg-black/15 hover:bg-black/25 flex items-center justify-center cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-white/6 border border-amber-400/35 p-3.5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Oda {room.id} Şifreleri
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-300">{room.containerKind === 'safe' ? 'Duvar Kasası:' : 'Demir Sandık:'}</span>
                  <span className="font-mono font-black text-lg text-emerald-300 tracking-widest">{room.containerCode}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-300">Çıkış Kapısı:</span>
                  <span className="font-mono font-black text-lg text-amber-300 tracking-widest">{room.doorCode}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300">İstediğin Odaya Geç (1–{TOTAL_ESCAPE_ROOMS})</div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={TOTAL_ESCAPE_ROOMS}
                    value={founderRoomInput}
                    onChange={(e) => setFounderRoomInput(e.target.value)}
                    className="flex-1 rounded-xl bg-slate-900 border border-white/20 px-3 py-2 text-sm font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const target = Math.max(1, Math.min(TOTAL_ESCAPE_ROOMS, Math.round(Number(founderRoomInput) || 1)));
                      switchRoom(target);
                      setFounderPanelOpen(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold cursor-pointer"
                  >
                    Geç
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      switchRoom(Math.max(1, roomId - 1));
                      setFounderPanelOpen(false);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                  >
                    Önceki Oda
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchRoom(Math.min(TOTAL_ESCAPE_ROOMS, roomId + 1));
                      setFounderPanelOpen(false);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                  >
                    Sonraki Oda
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInfBattery((v) => !v);
                    setBatteryPct(100);
                    batteryPctRef.current = 100;
                    setFlashlightOn(true);
                  }}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer ${
                    infBattery ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200' : 'bg-white/6 border-white/15 text-slate-200'
                  }`}
                >
                  <span>Sınırsız Fener / Pil</span>
                  <span>{infBattery ? 'AÇIK' : 'KAPALI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInfLighter((v) => !v);
                    setLighterOn(true);
                  }}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer ${
                    infLighter ? 'bg-orange-600/30 border-orange-400 text-orange-200' : 'bg-white/6 border-white/15 text-slate-200'
                  }`}
                >
                  <span>Sınırsız Çakmak</span>
                  <span>{infLighter ? 'AÇIK' : 'KAPALI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNoclipMode((v) => !v)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer ${
                    noclipMode ? 'bg-sky-600/30 border-sky-400 text-sky-200' : 'bg-white/6 border-white/15 text-slate-200'
                  }`}
                >
                  <span>Her Yere Gir (Duvarlardan Geç)</span>
                  <span>{noclipMode ? 'AÇIK' : 'KAPALI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContainerUnlocked(true);
                    setDoorCodeUnlocked(true);
                    setHasKey(true);
                    setFounderPanelOpen(false);
                    showToast('Kasa, anahtar ve çıkış kapısı anında açıldı!');
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Odayı Anında Aç (Anahtar + Kapı)</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-400 text-center">
                Açmak / kapatmak için Enter altındaki Sağ Shift tuşuna bas.
              </div>
            </div>
          </div>
        </div>
      )}

      <PatchNotesModal open={patchNotesOpen} gameId="oyun-4" onClose={() => setPatchNotesOpen(false)} />
    </div>
  );
}

interface RoomMapModalProps {
  currentRoomId: number;
  highestRoom: number;
  chapterId: number;
  onSelectChapter: (id: number) => void;
  onPickRoom: (id: number) => void;
  onClose: () => void;
}

function RoomMapModal({
  currentRoomId,
  highestRoom,
  chapterId,
  onSelectChapter,
  onPickRoom,
  onClose,
}: RoomMapModalProps) {
  const startId = (chapterId - 1) * 10 + 1;
  const chapterRooms = ESCAPE_ROOMS.slice(startId - 1, startId + 9);
  const chapter = ESCAPE_CHAPTERS[chapterId - 1] ?? ESCAPE_CHAPTERS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-[#10141f] border border-white/15 p-6 shadow-2xl flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">
              100 Oda Haritası
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              İlerleme: {highestRoom}/{TOTAL_ESCAPE_ROOMS} · İstediğin bölüme atlayıp deneyebilirsin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 10 Chapter Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {ESCAPE_CHAPTERS.map((ch) => {
            const active = ch.id === chapterId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChapter(ch.id)}
                className={`px-2.5 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-600 border-amber-300 text-white'
                    : 'bg-[#090c14] border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                <div className="font-mono text-[10px] opacity-80">
                  {ch.rangeLabel} · Sv.{ch.difficultyTier}
                </div>
                <div className="text-xs font-extrabold truncate">{ch.name}</div>
                <div className="text-[10px] opacity-85 truncate">{ch.difficultyName}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Chapter's 10 Rooms */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-bold text-amber-300">
            Bölüm {chapter.id}: {chapter.name} · Zorluk {chapter.difficultyTier}/10 ({chapter.difficultyName})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {chapterRooms.map((r) => {
              const isCurrent = r.id === currentRoomId;
              const isCleared = r.id < highestRoom;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onPickRoom(r.id)}
                  className={`p-3 rounded-2xl border text-left cursor-pointer transition-all hover:-translate-y-0.5 ${
                    isCurrent
                      ? 'bg-amber-600/25 border-amber-400 text-white'
                      : r.isFinale
                      ? 'bg-amber-500/20 border-amber-300 text-amber-100'
                      : r.isVault
                      ? 'bg-red-950/50 border-red-400/45 text-red-100'
                      : isCleared
                      ? 'bg-emerald-950/40 border-emerald-400/30 text-emerald-100'
                      : 'bg-[#090c14] border-white/10 text-slate-200 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-black">#{r.id}</span>
                    {r.isFinale ? (
                      <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    ) : r.isVault ? (
                      <Lock className="w-3.5 h-3.5 text-red-300" />
                    ) : null}
                  </div>
                  <div className="text-[11px] font-bold mt-1 line-clamp-2 leading-tight">
                    {r.name}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-1">
                    {r.doorCode.length} hane
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
