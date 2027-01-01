import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  Car,
  CloudRain,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Eye,
  Feather,
  Fish,
  Flag,
  Flame,
  Hammer,
  MapPin,
  Moon,
  Move,
  RotateCcw,
  Save,
  ScrollText,
  Shirt,
  Snowflake,
  X,
  Sun,
  Sunrise,
  Timer,
  Trash2,
  Trophy,
  User as UserIcon,
  Volume2,
  Wifi,
  Zap,
} from 'lucide-react';
import { FpsCounter } from '../common/FpsCounter';
import { PatchNotesModal } from '../common/PatchNotesModal';
import {
  buildButterfly3D,
  buildCloud3D,
  buildCritter3D,
  buildHero3D,
  buildPet3D,
  setFastMaterialsMode,
  type CritterKind,
} from '../rpg/world3d/builders';
import {
  applyBoxWorldUVs,
  applyCylWorldUVs,
  createWorldPbrTextures,
} from '../rpg/world3d/pbrTextures';
import {
  buildCoastalRock3D,
  buildDetailedHouse3D,
  buildDetailedTree3D,
  buildFlowerBed3D,
  buildGuardianMonster3D,
  buildHedgeRow3D,
  buildParkBench3D,
  buildPlazaFountain3D,
  buildSculptedCar3D,
  buildSkyDome3D,
  buildStreetLamp3D,
} from './serbestModels3D';
import { createDefaultHero, loadRpgHero } from '../../utils/rpgStorage';
import { PETS, computeHeroStats } from '../../types/rpg';
import {
  playBlockBreakSound,
  playBlockPlaceSound,
  playCarHornSound,
  playCarStartSound,
  playCoinSound,
  playCorrectSound,
  playEquipSound,
  playJumpSound,
  playLevelUpSound,
  playNitroSound,
  playRaceBeepSound,
  playTapSound,
  playTeleportSound,
  playTrampolineSound,
  playWhooshSound,
} from '../../utils/sound';
import { useOnlineRoom, type OnlinePlayerState } from '../../hooks/useOnlineRoom';
import { useSerbestState } from '../../hooks/useSerbestState';
import { OnlineRoomModal } from '../online/OnlineRoomModal';
import { RoomChatPanel } from '../online/RoomChatPanel';
import {
  CAR_CATALOG,
  OUTFIT_CATALOG,
  getDistrictDef,
} from '../../data/serbestCatalog';
import {
  AccountModal,
  AdminModal,
  DistrictsModal,
  GarageModal,
  QuizArenaModal,
  QuestsModal,
  WardrobeModal,
  type BuildingKind,
} from './SerbestModals';
import { BuildingInterior3D } from './BuildingInterior3D';
import type { GameSettings } from '../../types/game';
import type { RpgHeroSave } from '../../types/rpg';

interface SerbestDunyaGameProps {
  settings: GameSettings;
  onBackToLauncher: () => void;
}

type ToolMode = 'walk' | 'place' | 'remove';
type TimeMode = 'day' | 'sunset' | 'night' | 'auto';

interface PlacedBlock {
  x: number;
  y: number;
  z: number;
  color: string;
}

interface BuildingSpec {
  id: string;
  kind: BuildingKind;
  label: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  wallColor: string;
  roofColor: string;
  doorZ: number;
}

interface NearbyPrompt {
  kind: 'building' | 'monster';
  label: string;
  buildingKind?: BuildingKind;
  customTitle?: string;
  customWallColor?: string;
  isDistrictHouse?: boolean;
  monsterName?: string;
  monsterColor?: string;
}

const BLOCK_PALETTE = [
  { id: 'grass', label: 'Çimen', hex: '#4ade80' },
  { id: 'dirt', label: 'Toprak', hex: '#b45309' },
  { id: 'stone', label: 'Taş', hex: '#94a3b8' },
  { id: 'wood', label: 'Ahşap', hex: '#d97706' },
  { id: 'brick', label: 'Tuğla', hex: '#ef4444' },
  { id: 'crystal', label: 'Kristal', hex: '#38bdf8' },
  { id: 'gold', label: 'Altın', hex: '#facc15' },
  { id: 'pink', label: 'Pembe', hex: '#ec4899' },
];

const BLOCK_STORAGE_KEY = 'serbest_dunya_blocks_v2';
const ISLAND_RADIUS = 34;

function loadBlocks(): PlacedBlock[] {
  try {
    const raw = localStorage.getItem(BLOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 400);
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveBlocks(blocks: PlacedBlock[]): void {
  try {
    localStorage.setItem(BLOCK_STORAGE_KEY, JSON.stringify(blocks));
  } catch {
    // ignore quota errors
  }
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

function blockKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function SerbestDunyaGame({ settings, onBackToLauncher }: SerbestDunyaGameProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<ToolMode>('walk');
  const [selectedColor, setSelectedColor] = useState<string>(BLOCK_PALETTE[0].hex);
  const [timeMode, setTimeMode] = useState<TimeMode>('day');
  const [weather, setWeather] = useState<'clear' | 'rain' | 'snow'>('clear');
  const [travelMenuOpen, setTravelMenuOpen] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [camMode, setCamMode] = useState<'tps' | 'fps' | 'top'>('tps');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [inCar, setInCar] = useState(false);
  const [flyMode, setFlyMode] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4 | 8>(1);
  const [noclip, setNoclip] = useState(false);
  const [blockCount, setBlockCount] = useState<number>(() => loadBlocks().length);
  const [toast, setToast] = useState<string | null>(null);
  const [nearby, setNearby] = useState<NearbyPrompt | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Mini Race Track & Block Building Contest state
  const [nitroActive, setNitroActive] = useState(false);
  const [raceStatus, setRaceStatus] = useState<'idle' | 'countdown' | 'racing'>('idle');
  const [raceCountdown, setRaceCountdown] = useState(3);
  const [raceCpIndex, setRaceCpIndex] = useState(0);
  const [raceTimeSec, setRaceTimeSec] = useState(0);
  const [raceBestSec, setRaceBestSec] = useState<number | null>(() => {
    try {
      const v = Number(window.localStorage.getItem('serbest_race_best_v1'));
      return Number.isFinite(v) && v > 0 ? v : null;
    } catch {
      return null;
    }
  });
  const [buildActive, setBuildActive] = useState(false);
  const [buildTimeLeft, setBuildTimeLeft] = useState(60);
  const [buildPlaced, setBuildPlaced] = useState(0);
  const [buildBest, setBuildBest] = useState<number>(() => {
    try {
      const v = Number(window.localStorage.getItem('serbest_build_best_v1'));
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  });

  // Active modals
  const [activeModal, setActiveModal] = useState<
    | null
    | 'online'
    | 'account'
    | 'wardrobe'
    | 'quests'
    | 'garage'
    | 'districts'
    | 'admin'
    | 'patchNotes'
    | 'fishing'
    | 'blueprints'
  >(null);

  // Fishing mini-game state
  const [fishPhase, setFishPhase] = useState<'idle' | 'waiting' | 'bite' | 'caught'>('idle');
  const [lastFish, setLastFish] = useState<{ name: string; coins: number; xp: number } | null>(null);
  const [fishCount, setFishCount] = useState<number>(() => {
    try {
      const v = Number(window.localStorage.getItem('serbest_fish_v1'));
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  });
  const fishTimerRef = useRef<number | null>(null);

  // Saved block blueprints state
  const [blueprintName, setBlueprintName] = useState('');
  const [blueprints, setBlueprints] = useState<Array<{ id: string; name: string; blocks: PlacedBlock[] }>>(() => {
    try {
      const raw = window.localStorage.getItem('serbest_blueprints_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [interiorBuilding, setInteriorBuilding] = useState<BuildingKind | null>(null);
  const [interiorCustom, setInteriorCustom] = useState<{
    title?: string;
    wallColor?: string;
    isDistrictHouse?: boolean;
  } | null>(null);
  const [quizState, setQuizState] = useState<
    null | { mode: 'solo' | 'monster'; monsterName?: string; monsterColor?: string }
  >(null);

  const [heroSnap] = useState<RpgHeroSave>(() => loadRpgHero());

  // Online room hook (also gives us live Firebase authUser!)
  const online = useOnlineRoom('serbest_dunya', {
    displayName: heroSnap.name || 'Oyuncu',
    gender: heroSnap.gender,
    hairStyle: heroSnap.hairStyle,
    hairColor: heroSnap.hairColor,
    outfitColor: heroSnap.outfitColor,
    worldId: 1,
  });

  // Cross-device account, 300-outfit wardrobe, private house, EPS/PSM, quests, cars, districts, admin!
  const serbest = useSerbestState(online.user);

  const activeOutfit = useMemo(
    () => OUTFIT_CATALOG.find((o) => o.id === serbest.data.selectedOutfitId) ?? OUTFIT_CATALOG[0],
    [serbest.data.selectedOutfitId]
  );
  const activeCar = useMemo(
    () => CAR_CATALOG.find((c) => c.id === serbest.data.selectedCarId) ?? CAR_CATALOG[0],
    [serbest.data.selectedCarId]
  );

  // Keep online room avatar name & outfit color synced with selected outfit & username!
  const effectiveAvatar = useMemo(
    () => ({
      displayName: serbest.data.username || heroSnap.name || 'Oyuncu',
      gender: heroSnap.gender,
      hairStyle: heroSnap.hairStyle,
      hairColor: heroSnap.hairColor,
      outfitColor: activeOutfit.primaryColor,
      worldId: Math.min(100, serbest.data.unlockedDistrict),
    }),
    [activeOutfit.primaryColor, heroSnap.gender, heroSnap.hairColor, heroSnap.hairStyle, heroSnap.name, serbest.data.unlockedDistrict, serbest.data.username]
  );

  // Sync ref values for Three.js loop
  const toolRef = useRef<ToolMode>(tool);
  const colorRef = useRef<string>(selectedColor);
  const timeModeRef = useRef<TimeMode>(timeMode);
  const inCarRef = useRef<boolean>(inCar);
  const flyModeRef = useRef<boolean>(flyMode);
  const camModeRef = useRef<'tps' | 'fps' | 'top'>(camMode);
  const mouseSensRef = useRef<number>(settings.mouseSensitivity ?? 1);
  const speedMultRef = useRef<1 | 2 | 4 | 8>(speedMult);
  const noclipRef = useRef<boolean>(noclip);
  const isAdminRef = useRef<boolean>(false);
  camModeRef.current = camMode;
  mouseSensRef.current = settings.mouseSensitivity ?? 1;
  const heroPetStats = useMemo(() => computeHeroStats(heroSnap), [heroSnap]);
  const equippedPetDef = useMemo(
    () => (heroSnap.equippedPet ? PETS.find((p) => p.id === heroSnap.equippedPet) ?? null : null),
    [heroSnap.equippedPet]
  );
  const flyVertBtnRef = useRef<number>(0);
  const carSpeedRef = useRef<number>(activeCar.speed);
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const jumpQueuedRef = useRef(false);
  const sprintRef = useRef(false);
  const blocksRef = useRef<PlacedBlock[]>(loadBlocks());
  const rebuildBlocksRef = useRef<(() => void) | null>(null);
  const teleportRef = useRef<((x: number, z: number, y?: number) => void) | null>(null);
  const spawnBurstRef = useRef<((x: number, y: number, z: number, color: string, count?: number) => void) | null>(null);
  const remotePlayersRef = useRef<OnlinePlayerState[]>(online.otherPlayers);
  const roomCodeRef = useRef<string | null>(online.roomCode);
  const onlineSyncRef = useRef(online.syncPose);
  const onlinePlaceBlockRef = useRef(online.placeRemoteBlock);
  const onlineRemoveBlockRef = useRef(online.removeRemoteBlock);
  const labelRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const effectiveAvatarRef = useRef(effectiveAvatar);
  const pausedRef = useRef(false);
  const soundEnabledRef = useRef(settings.soundEnabled);
  const nitroRef = useRef(false);
  const lastNitroSfxRef = useRef(0);
  const raceStatusRef = useRef<'idle' | 'countdown' | 'racing'>('idle');
  const raceCpRef = useRef(0);
  const raceStartMsRef = useRef(0);
  const buildActiveRef = useRef(false);
  const buildPlacedRef = useRef(0);
  const onRaceCheckpointRef = useRef<() => void>(() => {});
  const onBlockContestPlaceRef = useRef<() => void>(() => {});
  const onCoinPickupRef = useRef<() => void>(() => {});
  const onBounceRef = useRef<() => void>(() => {});
  const onAirRingRef = useRef<() => void>(() => {});
  const onRampLaunchRef = useRef<() => void>(() => {});
  const onParkourWinRef = useRef<() => void>(() => {});
  const capturePhotoRef = useRef<(() => void) | null>(null);
  const fireHornRef = useRef<() => void>(() => {});
  const fireWorkRef = useRef<() => void>(() => {});
  const weatherRef = useRef<'clear' | 'rain' | 'snow'>('clear');
  weatherRef.current = weather;

  toolRef.current = tool;
  colorRef.current = selectedColor;
  timeModeRef.current = timeMode;
  inCarRef.current = inCar;
  flyModeRef.current = flyMode;
  speedMultRef.current = speedMult;
  noclipRef.current = noclip;
  isAdminRef.current = serbest.isAdmin;
  carSpeedRef.current = activeCar.speed;
  remotePlayersRef.current = online.otherPlayers;
  roomCodeRef.current = online.roomCode;
  onlineSyncRef.current = online.syncPose;
  onlinePlaceBlockRef.current = online.placeRemoteBlock;
  onlineRemoveBlockRef.current = online.removeRemoteBlock;
  effectiveAvatarRef.current = effectiveAvatar;
  const anyOverlayOpen = Boolean(activeModal || interiorBuilding || quizState);
  pausedRef.current = anyOverlayOpen;
  soundEnabledRef.current = settings.soundEnabled;
  raceStatusRef.current = raceStatus;
  raceCpRef.current = raceCpIndex;
  buildActiveRef.current = buildActive;

  useEffect(() => {
    if ((camMode !== 'fps' || anyOverlayOpen) && typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }, [camMode, anyOverlayOpen]);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  };

  const triggerHorn = () => {
    playCarHornSound(soundEnabledRef.current);
    flashToast('Düt düüüt!');
  };
  fireHornRef.current = triggerHorn;

  const celebrateIslandUnlock = () => {
    const fireWave = () => {
      fireWorkRef.current();
      playWhooshSound(soundEnabledRef.current);
    };
    fireWave();
    window.setTimeout(fireWave, 380);
    window.setTimeout(fireWave, 760);
  };

  const cycleWeather = () => {
    setWeather((prev) => {
      const next = prev === 'clear' ? 'rain' : prev === 'rain' ? 'snow' : 'clear';
      flashToast(
        next === 'rain'
          ? 'Yağmur başladı!'
          : next === 'snow'
          ? 'Kar yağıyor!'
          : 'Hava açıldı!'
      );
      return next;
    });
  };

  const triggerNitroBurst = (on: boolean) => {
    nitroRef.current = on;
    setNitroActive(on);
    if (on && inCarRef.current && Date.now() - lastNitroSfxRef.current > 650) {
      lastNitroSfxRef.current = Date.now();
      playNitroSound(soundEnabledRef.current);
    }
  };

  const startRace = () => {
    if (raceStatus !== 'idle') {
      setRaceStatus('idle');
      setRaceCpIndex(0);
      setRaceTimeSec(0);
      flashToast('Yarış iptal edildi.');
      return;
    }
    setRaceCpIndex(0);
    setRaceTimeSec(0);
    setRaceCountdown(3);
    setRaceStatus('countdown');
    playRaceBeepSound(soundEnabledRef.current, false);
    if (!inCar) {
      setInCar(true);
      playCarStartSound(soundEnabledRef.current);
    }
    teleportRef.current?.(25, 0, 0.1);
    flashToast('Yarış başlıyor! Hazır ol!');
  };

  const startBuildContest = () => {
    if (buildActive) {
      setBuildActive(false);
      flashToast('İnşaat yarışması durduruldu.');
      return;
    }
    buildPlacedRef.current = 0;
    setBuildPlaced(0);
    setBuildTimeLeft(60);
    setBuildActive(true);
    setTool('place');
    playRaceBeepSound(soundEnabledRef.current, true);
    flashToast('60 saniye başladı! Mümkün olduğunca çok blok yerleştir!');
  };

  onBlockContestPlaceRef.current = () => {
    if (!buildActiveRef.current) return;
    buildPlacedRef.current += 1;
    setBuildPlaced(buildPlacedRef.current);
  };

  onRaceCheckpointRef.current = () => {
    const next = raceCpRef.current + 1;
    if (next >= 6) {
      const elapsed = Number(((performance.now() - raceStartMsRef.current) / 1000).toFixed(2));
      setRaceStatus('idle');
      setRaceCpIndex(0);
      setRaceTimeSec(elapsed);
      playLevelUpSound(soundEnabledRef.current);
      const isRecord = raceBestSec === null || elapsed < raceBestSec;
      if (isRecord) {
        setRaceBestSec(elapsed);
        try {
          window.localStorage.setItem('serbest_race_best_v1', String(elapsed));
        } catch {
          // ignore
        }
      }
      serbest.grantReward({ coins: isRecord ? 150 : 90, xp: 40 });
      flashToast(
        isRecord
          ? `YENİ REKOR! ${elapsed}s · +150 Altın`
          : `Yarış bitti! ${elapsed}s · +90 Altın`
      );
    } else {
      setRaceCpIndex(next);
      playRaceBeepSound(soundEnabledRef.current, false);
    }
  };

  onCoinPickupRef.current = () => {
    serbest.grantReward({ coins: 10, xp: 5 });
    flashToast('Altın toplandı! +10 Altın · +5 XP');
  };

  onBounceRef.current = () => {
    flashToast('Süper Zıplama!');
  };

  onAirRingRef.current = () => {
    serbest.grantReward({ coins: 35, xp: 20 });
    flashToast('Uçma Halkası! +35 Altın · +20 XP');
  };

  onRampLaunchRef.current = () => {
    flashToast('Hız Rampası! Halkalara uç!');
  };

  onParkourWinRef.current = () => {
    serbest.grantReward({ coins: 120, xp: 60 });
    flashToast('PARKÜR ZİRVESİ! +120 Altın · +60 XP');
  };

  const castFishingRod = () => {
    if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
    setLastFish(null);
    setFishPhase('waiting');
    playWhooshSound(soundEnabledRef.current);
    const waitMs = 1300 + Math.random() * 1700;
    fishTimerRef.current = window.setTimeout(() => {
      setFishPhase('bite');
      playRaceBeepSound(soundEnabledRef.current, true);
      fishTimerRef.current = window.setTimeout(() => {
        setFishPhase('idle');
        flashToast('Balık kaçtı! Tekrar olta at.');
      }, 2600);
    }, waitMs);
  };

  const reelInFish = () => {
    if (fishPhase !== 'bite') return;
    if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
    const table = [
      { name: 'Gümüş Hamsi', coins: 20, xp: 10 },
      { name: 'Deniz Levreği', coins: 35, xp: 18 },
      { name: 'Altın Çipura', coins: 55, xp: 26 },
      { name: 'Kral Somon', coins: 75, xp: 35 },
      { name: 'Efsane Altın Balık', coins: 120, xp: 60 },
    ];
    const roll = Math.random();
    const caught =
      roll > 0.92 ? table[4] : roll > 0.76 ? table[3] : roll > 0.5 ? table[2] : roll > 0.25 ? table[1] : table[0];
    setLastFish(caught);
    setFishPhase('caught');
    const nextCount = fishCount + 1;
    setFishCount(nextCount);
    try {
      window.localStorage.setItem('serbest_fish_v1', String(nextCount));
    } catch {
      // ignore
    }
    serbest.grantReward({ coins: caught.coins, xp: caught.xp });
    playCoinSound(soundEnabledRef.current);
    flashToast(`${caught.name}! +${caught.coins} Altın`);
  };

  const saveCurrentBlueprint = () => {
    const clean = blueprintName.trim() || `Eser #${blueprints.length + 1}`;
    if (blocksRef.current.length === 0) {
      flashToast('Kaydedilecek blok yok! Önce birkaç blok koy.');
      return;
    }
    const next = [
      { id: `${Date.now()}`, name: clean, blocks: [...blocksRef.current] },
      ...blueprints,
    ].slice(0, 12);
    setBlueprints(next);
    setBlueprintName('');
    try {
      window.localStorage.setItem('serbest_blueprints_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
    playLevelUpSound(soundEnabledRef.current);
    flashToast(`"${clean}" kaydedildi (${blocksRef.current.length} blok)!`);
  };

  const loadBlueprint = (bp: { name: string; blocks: PlacedBlock[] }) => {
    blocksRef.current = bp.blocks.map((b) => ({ ...b }));
    setBlockCount(blocksRef.current.length);
    rebuildBlocksRef.current?.();
    saveBlocks(blocksRef.current);
    setActiveModal(null);
    playTeleportSound(soundEnabledRef.current);
    flashToast(`"${bp.name}" yüklendi (${bp.blocks.length} blok)!`);
  };

  const deleteBlueprint = (id: string) => {
    const next = blueprints.filter((b) => b.id !== id);
    setBlueprints(next);
    try {
      window.localStorage.setItem('serbest_blueprints_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
    playTapSound(soundEnabledRef.current);
  };

  // Race countdown & timer
  useEffect(() => {
    if (raceStatus === 'countdown') {
      const id = window.setInterval(() => {
        setRaceCountdown((c) => {
          if (c <= 1) {
            window.clearInterval(id);
            playRaceBeepSound(soundEnabledRef.current, true);
            raceStartMsRef.current = performance.now();
            setRaceStatus('racing');
            return 0;
          }
          playRaceBeepSound(soundEnabledRef.current, false);
          return c - 1;
        });
      }, 900);
      return () => window.clearInterval(id);
    }
    if (raceStatus === 'racing') {
      const id = window.setInterval(() => {
        setRaceTimeSec(Number(((performance.now() - raceStartMsRef.current) / 1000).toFixed(1)));
      }, 100);
      return () => window.clearInterval(id);
    }
  }, [raceStatus]);

  // 60s Block building contest timer
  useEffect(() => {
    if (!buildActive) return;
    const id = window.setInterval(() => {
      setBuildTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          setBuildActive(false);
          const placed = buildPlacedRef.current;
          const isBest = placed > buildBest;
          if (isBest) {
            setBuildBest(placed);
            try {
              window.localStorage.setItem('serbest_build_best_v1', String(placed));
            } catch {
              // ignore
            }
          }
          const rewardCoins = Math.max(10, placed * 6 + (isBest ? 40 : 0));
          serbest.grantReward({ coins: rewardCoins, xp: placed * 3 });
          playLevelUpSound(soundEnabledRef.current);
          flashToast(
            isBest
              ? `İnşaat rekoru! ${placed} blok · +${rewardCoins} Altın`
              : `Süre doldu! ${placed} blok · +${rewardCoins} Altın`
          );
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [buildActive, buildBest, serbest]);

  // Mirror shared Firestore blocks when in an online room
  useEffect(() => {
    if (!online.roomCode) {
      blocksRef.current = loadBlocks();
      setBlockCount(blocksRef.current.length);
      rebuildBlocksRef.current?.();
      return;
    }
    blocksRef.current = online.remoteBlocks.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      color: b.color,
    }));
    setBlockCount(blocksRef.current.length);
    rebuildBlocksRef.current?.();
  }, [online.remoteBlocks, online.roomCode]);

  // Ready quest badge count
  const readyQuestCount = useMemo(() => {
    return Object.entries(serbest.data.questProgress).filter(
      ([id, prog]) => !serbest.data.claimedQuests.includes(id) && prog >= 1
    ).length;
  }, [serbest.data.claimedQuests, serbest.data.questProgress]);

  // Joystick pointer state
  const joyPadRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const activeTouchId = useRef<number | null>(null);

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = joyPadRef.current;
    const knob = joyKnobRef.current;
    if (!pad || !knob) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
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

  const handleClearBlocks = () => {
    playBlockBreakSound(settings.soundEnabled);
    if (online.roomCode) {
      const toRemove = [...blocksRef.current];
      for (const b of toRemove) void online.removeRemoteBlock(b.x, b.y, b.z);
      return;
    }
    blocksRef.current = [];
    saveBlocks([]);
    setBlockCount(0);
    rebuildBlocksRef.current?.();
  };

  const handleToggleCar = () => {
    setInCar((prev) => {
      const next = !prev;
      if (next) {
        playCarStartSound(settings.soundEnabled);
        serbest.trackQuest('q_car', 1);
        flashToast(`${activeCar.name} ile sürüş başladı! (Space = Zıpla/Turbo)`);
      } else {
        playTapSound(settings.soundEnabled);
        flashToast('Arabadan indin.');
      }
      return next;
    });
  };

  // Building definitions (spacious coastal town lots framed by avenues, sidewalks & hedges!)
  const buildings = useMemo<BuildingSpec[]>(
    () => [
      { id: 'home', kind: 'ev', label: serbest.data.houseName || 'Benim Evim', x: -13.5, z: -10.5, w: 6.2, h: 4.2, d: 5.4, wallColor: serbest.data.houseWallColor || '#e4d9c5', roofColor: serbest.data.houseRoofColor || '#b9382c', doorZ: -10.5 + 2.7 + 1.55 },
      { id: 'school', kind: 'okul', label: 'Soru Arenası', x: 13.5, z: -10.5, w: 7.4, h: 4.6, d: 5.6, wallColor: '#d0dfe9', roofColor: '#1e4f91', doorZ: -10.5 + 2.8 + 1.55 },
      { id: 'hall', kind: 'belediye', label: 'Görev Evi', x: 0, z: -20.5, w: 8.0, h: 5.2, d: 5.6, wallColor: '#e6d8bc', roofColor: '#b45309', doorZ: -20.5 + 2.8 + 1.55 },
      { id: 'garage', kind: 'galeri', label: 'Araba Galerisi', x: 15.5, z: 11.0, w: 6.6, h: 3.9, d: 5.2, wallColor: '#d5dbe2', roofColor: '#9f1239', doorZ: 11.0 + 2.6 + 1.55 },
      { id: 'boutique', kind: 'moda', label: 'Moda Evi (300)', x: -15.5, z: 11.0, w: 6.2, h: 4.1, d: 5.2, wallColor: '#e8d4df', roofColor: '#9d174d', doorZ: 11.0 + 2.6 + 1.55 },
      { id: 'admin', kind: 'yonetici', label: 'Kurucu Kulesi (Ywf067)', x: -21.5, z: -18.5, w: 5.2, h: 6.2, d: 5.2, wallColor: '#d7d0e6', roofColor: '#5b21b6', doorZ: -18.5 + 2.6 + 1.55 },
    ],
    [serbest.data.houseName, serbest.data.houseRoofColor, serbest.data.houseWallColor]
  );

  // Main Three.js Open World Effect (rebuilds cleanly when appearance/districts/house/car/quality change)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isFast = fastMode;
    setFastMaterialsMode(isFast);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isFast,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isFast ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = !isFast;
    if (!isFast) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    let viewportW = container.clientWidth || window.innerWidth;
    let viewportH = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(viewportW, viewportH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pbrTex = createWorldPbrTextures(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b82d6');
    scene.fog = new THREE.FogExp2('#b4d9f7', 0.0021);

    // Rich vertical gradient sky dome
    const skyDome = buildSkyDome3D();
    scene.add(skyDome.mesh);

    const pmremGen = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.24;
    pmremGen.dispose();

    const camera = new THREE.PerspectiveCamera(48, viewportW / viewportH, 0.2, 600);
    camera.position.set(0, 12.5, 22);

    const hemi = new THREE.HemisphereLight('#cfe8ff', '#2a4d2c', 0.52);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight('#fff2d4', 2.05);
    sunLight.position.set(32, 46, 26);
    sunLight.castShadow = !isFast;
    if (sunLight.castShadow) {
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 6;
      sunLight.shadow.camera.far = 135;
      sunLight.shadow.camera.left = -44;
      sunLight.shadow.camera.right = 44;
      sunLight.shadow.camera.top = 44;
      sunLight.shadow.camera.bottom = -44;
      sunLight.shadow.bias = -0.0002;
      sunLight.shadow.normalBias = 0.045;
    }
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.28);
    rimLight.position.set(-28, 18, -26);
    scene.add(rimLight);

    // Sky Sun & Moon orbs + twinkling night stars
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 18, 16),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    sunOrb.position.set(40, 42, -62);
    scene.add(sunOrb);

    const moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 18, 16),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
    );
    moonOrb.position.set(-36, -30, -58);
    scene.add(moonOrb);

    const starPositions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      starPositions[i * 3] = (Math.random() - 0.5) * 260;
      starPositions[i * 3 + 1] = 28 + Math.random() * 75;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.0, transparent: true, opacity: 0 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Deep Mediterranean Ocean + Animated Coastal Foam Ring
    const oceanGeo = new THREE.PlaneGeometry(760, 760, 24, 24);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#0369a1',
      map: pbrTex.waterCaustics,
      roughness: 0.16,
      metalness: 0.28,
      emissive: '#082f49',
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.95,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.88;
    scene.add(ocean);

    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(ISLAND_RADIUS + 4.8, ISLAND_RADIUS + 6.4, 56),
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -0.82;
    scene.add(foamRing);

    // Warm golden sandy cove ring around main island (top strictly at y = -0.18, ZERO Z-fighting!)
    const beachGeo = applyCylWorldUVs(
      new THREE.CylinderGeometry(ISLAND_RADIUS + 4.4, ISLAND_RADIUS + 8.8, 1.0, 56),
      6.0
    );
    const beach = new THREE.Mesh(
      beachGeo,
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: pbrTex.sandAlbedo,
        normalMap: pbrTex.sandNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    beach.position.y = -0.68;
    beach.receiveShadow = true;
    scene.add(beach);

    // Coastal granite rim boulders for natural shoreline silhouette
    for (let r = 0; r < 14; r += 1) {
      const ang = (r / 14) * Math.PI * 2 + 0.12;
      if (Math.abs(Math.cos(ang)) < 0.22 && Math.sin(ang) > 0.72) continue; // keep pier clear
      const rock = buildCoastalRock3D(0.9 + (r % 3) * 0.45);
      const rad = ISLAND_RADIUS + 2.2 + (r % 2) * 1.1;
      rock.position.set(Math.cos(ang) * rad, -0.18, Math.sin(ang) * rad);
      rock.rotation.y = r * 1.7;
      scene.add(rock);
    }

    // Main PBR Rich Emerald Meadow Island (solid cylinder with top cleanly at y = 0.00!)
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: pbrTex.grassAlbedo,
      normalMap: pbrTex.grassNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.92,
      metalness: 0.0,
    });
    const groundGeo = applyCylWorldUVs(
      new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS + 0.45, 0.38, 56),
      6.5
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.19;
    ground.receiveShadow = true;
    scene.add(ground);

    // Shared Stone Curb, Sidewalk & Cobblestone Materials (all normal-mapped & world-scaled!)
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#a39e94',
      map: pbrTex.stuccoWall,
      normalMap: pbrTex.stuccoNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.84,
      metalness: 0.03,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: '#ded8cc',
      map: pbrTex.cobblestone,
      normalMap: pbrTex.cobblestoneNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.8,
      metalness: 0.02,
    });
    const roadMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: pbrTex.asphalt,
      normalMap: pbrTex.asphaltNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.88,
      metalness: 0.03,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: '#e5e7eb',
      roughness: 0.78,
      metalness: 0.0,
    });

    // Raised Central Circular Town Square Plaza + Stone Curb + Tiered Fountain!
    const plazaCurbGeo = applyCylWorldUVs(new THREE.CylinderGeometry(6.95, 7.25, 0.16, 48), 3.0);
    const plazaCurb = new THREE.Mesh(plazaCurbGeo, curbMat);
    plazaCurb.position.set(0, 0.08, 0);
    plazaCurb.receiveShadow = true;
    scene.add(plazaCurb);

    const plazaDeckGeo = applyCylWorldUVs(new THREE.CylinderGeometry(6.58, 6.68, 0.19, 48), 2.4);
    const plazaDeck = new THREE.Mesh(plazaDeckGeo, sidewalkMat);
    plazaDeck.position.set(0, 0.095, 0);
    plazaDeck.receiveShadow = true;
    scene.add(plazaDeck);

    const fountain = buildPlazaFountain3D(pbrTex);
    fountain.group.position.set(0, 0.19, 0);
    scene.add(fountain.group);

    // Park Benches & Stone Flower Planters framing the Central Square!
    const benchAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
    benchAngles.forEach((a) => {
      const bench = buildParkBench3D();
      bench.position.set(Math.cos(a) * 5.05, 0.19, Math.sin(a) * 5.05);
      bench.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      scene.add(bench);

      const bed = buildFlowerBed3D(pbrTex);
      bed.position.set(Math.cos(a) * 8.45, 0, Math.sin(a) * 8.45);
      bed.rotation.y = -a + Math.PI / 2;
      scene.add(bed);
    });

    // Clean Non-Overlapping Segmented Asphalt Avenues + Sidewalk Curbs + Crisp 3D Painted Markings!
    const buildAvenue = (dirX: number, dirZ: number, len: number) => {
      const startDist = 7.05;
      const cx = dirX * (startDist + len / 2);
      const cz = dirZ * (startDist + len / 2);
      const isHorizontal = Math.abs(dirX) > 0.5;
      const g = new THREE.Group();

      const roadGeo = applyBoxWorldUVs(new THREE.BoxGeometry(4.4, 0.06, len), 2.8);
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.y = 0.03;
      road.receiveShadow = true;
      g.add(road);

      // Raised flanking stone sidewalks (exact 1:1 world-meter cobblestone UVs — ZERO stretching!)
      for (const sx of [-2.85, 2.85]) {
        const swGeo = applyBoxWorldUVs(new THREE.BoxGeometry(1.3, 0.14, len), 2.2);
        const sw = new THREE.Mesh(swGeo, sidewalkMat);
        sw.position.set(sx, 0.07, 0);
        sw.receiveShadow = true;
        g.add(sw);
      }

      // Crisp 3D shoulder lines along full avenue length
      for (const lx of [-2.02, 2.02]) {
        const lineGeo = new THREE.BoxGeometry(0.11, 0.016, Math.max(0.5, len - 0.3));
        const line = new THREE.Mesh(lineGeo, stripeMat);
        line.position.set(lx, 0.068, 0);
        g.add(line);
      }

      // Clean white pedestrian zebra crosswalk stripes right outside the central plaza
      for (let s = -1.5; s <= 1.5; s += 0.75) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 1.35), stripeMat);
        bar.position.set(s, 0.068, -len / 2 + 1.15);
        g.add(bar);
      }

      // Uniform crisp 3D dashed center lane lines past the crosswalk
      for (let z = -len / 2 + 3.0; z < len / 2 - 1.0; z += 3.0) {
        const dashLen = Math.min(1.45, len / 2 - 0.5 - z);
        if (dashLen < 0.4) continue;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, dashLen), stripeMat);
        dash.position.set(0, 0.068, z + dashLen / 2);
        g.add(dash);
      }

      g.position.set(cx, 0, cz);
      if (isHorizontal) g.rotation.y = dirX > 0 ? Math.PI / 2 : -Math.PI / 2;
      else g.rotation.y = dirZ > 0 ? 0 : Math.PI;
      scene.add(g);
    };

    buildAvenue(0, 1, 22.8);  // South avenue to wooden pier
    buildAvenue(0, -1, 12.2); // North avenue to Görev Evi
    buildAvenue(1, 0, 21.5);  // East avenue
    buildAvenue(-1, 0, 21.5); // West avenue

    // Wooden Plank Pier with Support Pilings + Detailed Sailboat (world-scaled wood grain + normal map!)
    const woodDeckMat = new THREE.MeshStandardMaterial({
      color: '#d9be9f',
      map: pbrTex.woodDeck,
      normalMap: pbrTex.woodNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.82,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: '#6e4a30',
      map: pbrTex.bark,
      normalMap: pbrTex.barkNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.9,
    });
    const pierGeo = applyBoxWorldUVs(new THREE.BoxGeometry(4.8, 0.28, 13.5), 2.4);
    const pier = new THREE.Mesh(pierGeo, woodDeckMat);
    pier.position.set(0, 0.14, ISLAND_RADIUS + 3.4);
    pier.receiveShadow = true;
    pier.castShadow = true;
    scene.add(pier);
    for (const px of [-2.1, 2.1]) {
      for (const pz of [ISLAND_RADIUS - 1, ISLAND_RADIUS + 4, ISLAND_RADIUS + 9]) {
        const piling = new THREE.Mesh(
          applyCylWorldUVs(new THREE.CylinderGeometry(0.18, 0.22, 1.8, 10), 1.4),
          postMat
        );
        piling.position.set(px, -0.1, pz);
        scene.add(piling);
      }
    }

    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.9, 6.4),
      new THREE.MeshPhysicalMaterial({ color: '#991b1b', roughness: 0.3, metalness: 0.18, clearcoat: 0.7 })
    );
    hull.position.y = 0.22;
    boat.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 5.8), woodDeckMat);
    deck.position.y = 0.68;
    boat.add(deck);
    const cabinBoat = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.8, 2.0),
      new THREE.MeshStandardMaterial({ color: '#e5e0d5', roughness: 0.48 })
    );
    cabinBoat.position.set(0, 1.05, -0.6);
    boat.add(cabinBoat);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.2, 10), postMat);
    mast.position.set(0, 3.0, 0.4);
    boat.add(mast);
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 4.0, 3),
      new THREE.MeshStandardMaterial({ color: '#ece7dc', roughness: 0.78, side: THREE.DoubleSide })
    );
    sail.position.set(0.35, 3.2, 0.8);
    sail.scale.set(0.12, 1, 1);
    boat.add(sail);
    boat.position.set(10.5, -0.45, ISLAND_RADIUS + 11.5);
    scene.add(boat);

    // Wrought-Iron Streetlamps neatly aligned along sidewalks
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#fbbf24',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const lampCoords: [number, number][] = [
      [-6.8, 3.2], [6.8, 3.2], [-6.8, -3.2], [6.8, -3.2],
      [-16.5, 3.2], [16.5, 3.2], [3.2, 16.5], [-3.2, 16.5],
      [3.2, -13.5], [-3.2, -13.5],
    ];
    for (const [lx, lz] of lampCoords) {
      const lamp = buildStreetLamp3D(lampGlowMat);
      lamp.position.set(lx, 0, lz);
      scene.add(lamp);
    }

    // Track glowing building window materials so they adapt to Day / Sunset / Night!
    const windowMats: THREE.MeshStandardMaterial[] = [];

    // Build ALL 6 Brand-New Enterable Core Town Buildings + Cobblestone Front Walkways & Manicured Yard Hedges!
    const allBuildings: (BuildingSpec & { isDistrictHouse?: boolean })[] = [...buildings];
    for (const b of buildings) {
      const mesh = buildDetailedHouse3D(b.w, b.h, b.d, b.wallColor, b.roofColor, windowMats, pbrTex, {
        hasChimney: b.kind !== 'yonetici',
        hasAwning: b.kind === 'moda' || b.kind === 'galeri',
        awningColor: b.roofColor,
      });
      mesh.position.set(b.x, 0, b.z);
      scene.add(mesh);

      // Connect every house porch cleanly down to the avenue/sidewalk with a stone walkway
      const targetZ = b.z < 0 ? Math.min(b.z + b.d / 2 + 6.5, -2.9) : b.z + b.d / 2 + 2.6;
      const walkStart = b.z + b.d / 2 + 1.1;
      const walkLen = Math.max(1.4, Math.abs(targetZ - walkStart));
      const walkGeo = applyBoxWorldUVs(new THREE.BoxGeometry(2.1, 0.08, walkLen), 2.1);
      const walk = new THREE.Mesh(walkGeo, sidewalkMat);
      walk.position.set(b.x, 0.04, (walkStart + targetZ) / 2);
      walk.receiveShadow = true;
      scene.add(walk);

      // Decorative front yard hedges framing the house corners
      if (b.kind !== 'belediye') {
        for (const sx of [-1, 1]) {
          const hedge = buildHedgeRow3D(2.1);
          hedge.position.set(b.x + sx * (b.w / 2 - 0.3), 0, b.z + b.d / 2 + 1.25);
          scene.add(hedge);
        }
      }
    }

    // Build Unlocked Procedural City Districts (Infinite Expansion!)
    const monsterRigs: {
      group: THREE.Group;
      homeX: number;
      homeZ: number;
      name: string;
      color: string;
      phase: number;
    }[] = [];

    // Shared boardwalk bridge materials (shore-to-shore over water ONLY — never crosses inside islands!)
    const bridgeRailMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
    const buildShoreBridge = (
      ax: number,
      az: number,
      aRadius: number,
      bx: number,
      bz: number,
      bRadius: number
    ) => {
      const vx = bx - ax;
      const vz = bz - az;
      const fullDist = Math.hypot(vx, vz);
      if (fullDist < aRadius + bRadius - 0.5) return;
      const nx = vx / fullDist;
      const nz = vz / fullDist;
      // Start just on shoreline A and end just on shoreline B (zero overlap with island centers!)
      const startX = ax + nx * (aRadius - 0.6);
      const startZ = az + nz * (aRadius - 0.6);
      const endX = bx - nx * (bRadius - 0.6);
      const endZ = bz - nz * (bRadius - 0.6);
      const span = Math.hypot(endX - startX, endZ - startZ);
      if (span <= 0.8) return;

      const bridgeGroup = new THREE.Group();
      const deckGeo = applyBoxWorldUVs(new THREE.BoxGeometry(3.6, 0.22, span), 2.4);
      const deck = new THREE.Mesh(deckGeo, woodDeckMat);
      deck.position.y = 0.04;
      deck.receiveShadow = true;
      bridgeGroup.add(deck);

      // Wooden side rails & support pilings along the water span
      for (const sx of [-1.68, 1.68]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, span), bridgeRailMat);
        rail.position.set(sx, 0.85, 0);
        bridgeGroup.add(rail);
        const postCount = Math.max(2, Math.floor(span / 4) + 1);
        for (let p = 0; p < postCount; p += 1) {
          const pz = -span / 2 + (p / (postCount - 1)) * span;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.8, 8), postMat);
          post.position.set(sx, 0.1, pz);
          bridgeGroup.add(post);
        }
      }

      bridgeGroup.position.set((startX + endX) / 2, 0.02, (startZ + endZ) / 2);
      bridgeGroup.rotation.y = Math.atan2(endX - startX, endZ - startZ);
      scene.add(bridgeGroup);
    };

    const maxVisible = Math.min(serbest.data.unlockedDistrict, 30);
    const islandCenters: { idx: number; x: number; z: number; r: number }[] = [
      { idx: 1, x: 0, z: 0, r: ISLAND_RADIUS },
    ];
    for (let idx = 1; idx <= maxVisible; idx += 1) {
      const dist = getDistrictDef(idx);
      if (idx >= 2) {
        const distBeachGeo = applyCylWorldUVs(new THREE.CylinderGeometry(18.2, 20.6, 0.9, 32), 6.0);
        const distBeach = new THREE.Mesh(
          distBeachGeo,
          new THREE.MeshStandardMaterial({
            color: '#ffffff',
            map: pbrTex.sandAlbedo,
            normalMap: pbrTex.sandNormal,
            normalScale: new THREE.Vector2(0.45, 0.45),
            roughness: 0.94,
          })
        );
        distBeach.position.set(dist.centerX, -0.63, dist.centerZ);
        distBeach.receiveShadow = true;
        scene.add(distBeach);

        const padGeo = applyCylWorldUVs(new THREE.CylinderGeometry(16, 16.4, 0.38, 36), 6.0);
        const pad = new THREE.Mesh(
          padGeo,
          new THREE.MeshStandardMaterial({
            color: dist.groundHex,
            map: pbrTex.grassAlbedo,
            normalMap: pbrTex.grassNormal,
            normalScale: new THREE.Vector2(0.42, 0.42),
            roughness: 0.9,
          })
        );
        pad.position.set(dist.centerX, -0.19, dist.centerZ);
        pad.receiveShadow = true;
        scene.add(pad);

        // Shore-to-shore wooden boardwalk bridge to the nearest already-placed island (never crosses main world!)
        let nearest = islandCenters[0];
        let bestD = Math.hypot(dist.centerX - nearest.x, dist.centerZ - nearest.z);
        for (const ic of islandCenters) {
          const d = Math.hypot(dist.centerX - ic.x, dist.centerZ - ic.z);
          if (d < bestD) {
            bestD = d;
            nearest = ic;
          }
        }
        buildShoreBridge(nearest.x, nearest.z, nearest.r, dist.centerX, dist.centerZ, 16);
        islandCenters.push({ idx, x: dist.centerX, z: dist.centerZ, r: 16 });

        // Detailed ENTERABLE villas in every unlocked district!
        const h1x = dist.centerX - 6;
        const h1z = dist.centerZ - 4;
        const h1 = buildDetailedHouse3D(4.6, 3.6, 4.4, '#f8fafc', dist.themeColor, windowMats, pbrTex);
        h1.position.set(h1x, 0, h1z);
        scene.add(h1);
        allBuildings.push({
          id: `dist_${idx}_h1`,
          kind: 'ev',
          label: `${dist.name} Villası`,
          x: h1x,
          z: h1z,
          w: 4.6,
          h: 3.6,
          d: 4.4,
          wallColor: '#f8fafc',
          roofColor: dist.themeColor,
          doorZ: h1z + 2.2 + 1.55,
          isDistrictHouse: true,
        });

        const h2x = dist.centerX + 6;
        const h2z = dist.centerZ - 5;
        const h2 = buildDetailedHouse3D(4.2, 4.8, 4.2, '#f1f5f9', dist.accentHex, windowMats, pbrTex, {
          hasAwning: true,
          awningColor: dist.accentHex,
        });
        h2.position.set(h2x, 0, h2z);
        scene.add(h2);
        allBuildings.push({
          id: `dist_${idx}_h2`,
          kind: 'ev',
          label: `${dist.name} Konağı`,
          x: h2x,
          z: h2z,
          w: 4.2,
          h: 4.8,
          d: 4.2,
          wallColor: '#f1f5f9',
          roofColor: dist.accentHex,
          doorZ: h2z + 2.1 + 1.55,
          isDistrictHouse: true,
        });
      }

      // Upgraded Armored Elemental Guardian Monster!
      const mg = buildGuardianMonster3D(dist.monsterColor);
      const mx = idx === 1 ? 8.5 : dist.centerX;
      const mz = idx === 1 ? 15.5 : dist.centerZ + 4;
      mg.position.set(mx, 0, mz);
      scene.add(mg);
      monsterRigs.push({
        group: mg,
        homeX: mx,
        homeZ: mz,
        name: dist.monsterName,
        color: dist.monsterColor,
        phase: idx * 1.1,
      });
    }

    // Lush Multi-Tier Oak & Pine Forest Ring (rich deep greens framing town!)
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2 + 0.14;
      if (Math.abs(Math.cos(a)) < 0.22 && Math.sin(a) > 0.68) continue; // keep pier clear
      if (Math.abs(Math.sin(a)) < 0.18 && Math.abs(Math.cos(a)) > 0.72) continue; // keep E/W avenues clear
      const r = 27.6 + (i % 2) * 2.8;
      const tree = buildDetailedTree3D(i % 2 === 0 ? 'oak' : 'pine', pbrTex, i % 4);
      tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const sc = 0.92 + (i % 3) * 0.18;
      tree.scale.setScalar(sc);
      tree.rotation.y = i * 1.1;
      scene.add(tree);
    }

    // Clouds
    const clouds: { group: THREE.Group; speed: number }[] = [];
    for (let i = 0; i < 6; i += 1) {
      const c = buildCloud3D();
      c.position.set(-32 + i * 16, 18 + (i % 2) * 3.5, -20 - (i % 3) * 10);
      scene.add(c);
      clouds.push({ group: c, speed: 0.55 + (i % 3) * 0.25 });
    }

    // Cute roaming bunnies, cats & dogs
    const critterSpecs: { kind: CritterKind; hex: string; x: number; z: number }[] = [
      { kind: 'bunny', hex: '#f8fafc', x: -3.5, z: 12 },
      { kind: 'bunny', hex: '#fde68a', x: 5.5, z: -2 },
      { kind: 'cat', hex: '#fb923c', x: -7.5, z: 3.5 },
      { kind: 'dog', hex: '#d97706', x: 3.8, z: 9.8 },
    ];
    const critters = critterSpecs.map((sp, i) => {
      const rig = buildCritter3D(sp.kind, sp.hex);
      rig.group.position.set(sp.x, 0, sp.z);
      scene.add(rig.group);
      return {
        rig,
        homeX: sp.x,
        homeZ: sp.z,
        targetX: sp.x,
        targetZ: sp.z,
        speed: sp.kind === 'bunny' ? 2.2 : 1.8,
        wait: 0.6 + i * 0.5,
        phase: i * 1.3,
      };
    });

    // Butterflies
    const butterflies = ['#f472b6', '#fde047', '#38bdf8', '#c084fc'].map((col, i) => {
      const rig = buildButterfly3D(col);
      scene.add(rig.group);
      return {
        rig,
        cx: Math.sin(i * 2.1) * 10,
        cz: Math.cos(i * 1.7) * 9,
        r: 2.2 + i * 0.4,
        speed: 0.95 + (i % 2) * 0.3,
        phase: i * 0.9,
        h: 1.5 + (i % 3) * 0.3,
      };
    });

    // Placed beveled PBR voxel blocks
    const blocksGroup = new THREE.Group();
    scene.add(blocksGroup);
    const sharedBlockGeo = new THREE.BoxGeometry(1, 1, 1);
    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    let blockMeshes: THREE.Mesh[] = [];
    const rebuildBlocks = () => {
      while (blocksGroup.children.length > 0) blocksGroup.remove(blocksGroup.children[0]);
      blockMeshes = [];
      for (const b of blocksRef.current) {
        let m = matCache.get(b.color);
        if (!m) {
          m = new THREE.MeshStandardMaterial({
            color: b.color,
            map: pbrTex.voxelBlock,
            normalMap: pbrTex.voxelNormal,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughness: 0.52,
            metalness: b.color === '#facc15' || b.color === '#38bdf8' ? 0.38 : 0.05,
          });
          matCache.set(b.color, m);
        }
        const mesh = new THREE.Mesh(sharedBlockGeo, m);
        mesh.position.set(b.x, b.y + 0.5, b.z);
        mesh.castShadow = !isFast;
        mesh.receiveShadow = true;
        mesh.userData.block = b;
        blocksGroup.add(mesh);
        blockMeshes.push(mesh);
      }
    };
    rebuildBlocks();
    rebuildBlocksRef.current = rebuildBlocks;

    // Lightweight Burst Particle Pool (jumps, blocks, cars, splashes!)
    const particles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
    const partGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const spawnBurst = (x: number, y: number, z: number, color: string, count = 6) => {
      for (let i = 0; i < count; i += 1) {
        if (particles.length > 60) {
          const oldest = particles.shift();
          if (oldest) scene.remove(oldest.mesh);
        }
        const pm = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color }));
        pm.position.set(x, y, z);
        scene.add(pm);
        particles.push({
          mesh: pm,
          vx: (Math.random() - 0.5) * 6,
          vy: 2 + Math.random() * 4.5,
          vz: (Math.random() - 0.5) * 6,
          life: 0.45 + Math.random() * 0.3,
        });
      }
    };
    spawnBurstRef.current = spawnBurst;

    // Player Hero styled with the equipped outfit from the 300-outfit catalog!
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
    if (activeOutfit.hasGlow) {
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.9, 16),
        new THREE.MeshBasicMaterial({ color: activeOutfit.accentColor, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.08;
      heroRig.group.add(aura);
    }

    const playerPos = new THREE.Vector3(0, 0, 8.8);
    let playerVy = 0;
    let playerFacing = 0;
    heroRig.group.position.copy(playerPos);
    scene.add(heroRig.group);

    // Equipped 3D Pet Companion following player (grants Hız + Can + Vurma bonuses!)
    const petRig = equippedPetDef ? buildPet3D(equippedPetDef.kind) : null;
    const petPos = new THREE.Vector3(playerPos.x - 1.2, 0.35, playerPos.z - 1.2);
    if (petRig) {
      petRig.group.position.copy(petPos);
      scene.add(petRig.group);
    }

    // Sculpted PBR Drivable Car Rig!
    const carBuilt = buildSculptedCar3D(activeCar.color, activeCar.accent, activeCar.isHover, activeCar.isPolice);
    carBuilt.group.visible = inCarRef.current;
    scene.add(carBuilt.group);

    // 6 glowing torus checkpoints circling the island for the Mini Yarış Pisti!
    const racePts = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return { x: Math.cos(a) * 25, z: Math.sin(a) * 25, rot: -a + Math.PI / 2 };
    });
    const raceGroup = new THREE.Group();
    const raceRingMeshes: THREE.Mesh[] = [];
    racePts.forEach((pt, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: idx === 0 ? '#facc15' : '#38bdf8',
        emissive: idx === 0 ? '#f59e0b' : '#0284c7',
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 10, 28), mat);
      ring.position.set(pt.x, 2.5, pt.z);
      ring.rotation.y = pt.rot;
      raceGroup.add(ring);
      raceRingMeshes.push(ring);
    });
    raceGroup.visible = false;
    scene.add(raceGroup);

    // 3D Weather particles (Rain & Snow) centered on the player
    const WEATHER_COUNT = 260;
    const weatherPositions = new Float32Array(WEATHER_COUNT * 3);
    for (let i = 0; i < WEATHER_COUNT; i += 1) {
      weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      weatherPositions[i * 3 + 1] = Math.random() * 22;
      weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
    const weatherMat = new THREE.PointsMaterial({
      color: '#bae6fd',
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
    weatherPoints.visible = false;
    scene.add(weatherPoints);

    fireWorkRef.current = () => {
      const palette = ['#facc15', '#38bdf8', '#f43f5e', '#a855f7', '#34d399', '#fb923c'];
      for (let w = 0; w < 3; w += 1) {
        const fx = playerPos.x + (w - 1) * 6 + (Math.random() - 0.5) * 4;
        const fy = playerPos.y + 9 + Math.random() * 5;
        const fz = playerPos.z - 5 + (Math.random() - 0.5) * 6;
        const col = palette[(w + Math.floor(Math.random() * palette.length)) % palette.length];
        spawnBurst(fx, fy, fz, col, 14);
      }
    };

    // 12 Collectible Spinning Golden Coins scattered across plaza, roads, beach, and pier
    const coinCoords: Array<[number, number]> = [
      [11, 2], [-11, 2], [2, 14], [-2, -14],
      [20, 12], [-20, 12], [22, -12], [-22, -12],
      [0, 27], [16, 28], [-16, 28], [0, -28],
    ];
    const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#d97706',
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    const worldCoins: Array<{ mesh: THREE.Mesh; x: number; z: number; respawnAt: number; phase: number }> = coinCoords.map(
      ([cx, cz], idx) => {
        const mesh = new THREE.Mesh(coinGeo, coinMat);
        mesh.position.set(cx, 1.15, cz);
        mesh.castShadow = true;
        scene.add(mesh);
        return { mesh, x: cx, z: cz, respawnAt: 0, phase: idx * 0.55 };
      }
    );

    // Super Bounce Pad / Trampoline on the plaza
    const bouncePos = new THREE.Vector3(8.5, 0.06, 11.5);
    const bounceGroup = new THREE.Group();
    bounceGroup.position.copy(bouncePos);
    const bounceBaseGeo = new THREE.CylinderGeometry(1.75, 1.95, 0.26, 24);
    const bounceBaseMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.4 });
    const bouncePadGeo = new THREE.CylinderGeometry(1.45, 1.45, 0.12, 24);
    const bouncePadMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.9,
      roughness: 0.22,
    });
    const bounceRingGeo = new THREE.TorusGeometry(1.62, 0.11, 10, 32);
    const bounceRingMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#0891b2',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const bounceBase = new THREE.Mesh(bounceBaseGeo, bounceBaseMat);
    bounceBase.position.y = 0.13;
    const bouncePad = new THREE.Mesh(bouncePadGeo, bouncePadMat);
    bouncePad.position.y = 0.28;
    const bounceRing = new THREE.Mesh(bounceRingGeo, bounceRingMat);
    bounceRing.rotation.x = Math.PI / 2;
    bounceRing.position.y = 0.34;
    bounceGroup.add(bounceBase, bouncePad, bounceRing);
    scene.add(bounceGroup);
    let bounceCooldown = 0;

    // Speed Launch Ramp & 3 Airborne Bonus Rings
    const rampPos = new THREE.Vector3(-10.5, 0, 12);
    const rampGeo = new THREE.BoxGeometry(3.4, 0.35, 5.2);
    const rampMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.3,
    });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    rampMesh.position.set(rampPos.x, 0.72, rampPos.z);
    rampMesh.rotation.x = 0.28;
    rampMesh.castShadow = true;
    scene.add(rampMesh);
    let rampCooldown = 0;

    const airRingGeo = new THREE.TorusGeometry(2.0, 0.18, 12, 28);
    const airRingMat = new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#db2777',
      emissiveIntensity: 1.0,
      roughness: 0.22,
    });
    const airRingCoords: Array<[number, number, number]> = [
      [-10.5, 5.4, 5.0],
      [-10.5, 6.8, -2.5],
      [-10.5, 4.8, -9.5],
    ];
    const airRings = airRingCoords.map(([rx, ry, rz], idx) => {
      const m = new THREE.Mesh(airRingGeo, airRingMat);
      m.position.set(rx, ry, rz);
      scene.add(m);
      return { mesh: m, x: rx, y: ry, z: rz, respawnAt: 0, phase: idx * 1.1 };
    });

    // 3D Parachute Canopy (deploys automatically when falling with Space held)
    const chuteGroup = new THREE.Group();
    const chuteGeo = new THREE.SphereGeometry(1.55, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const chuteMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.45,
    });
    const chuteDome = new THREE.Mesh(chuteGeo, chuteMat);
    chuteDome.position.y = 2.45;
    chuteGroup.add(chuteDome);
    const chuteCordGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.85, 6);
    const chuteCordMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    [[-1.1, 0], [1.1, 0], [0, -1.1], [0, 1.1]].forEach(([cx, cz]) => {
      const cord = new THREE.Mesh(chuteCordGeo, chuteCordMat);
      cord.position.set(cx * 0.65, 1.65, cz * 0.65);
      cord.rotation.z = cx * 0.42;
      cord.rotation.x = -cz * 0.42;
      chuteGroup.add(cord);
    });
    chuteGroup.visible = false;
    scene.add(chuteGroup);

    // 6-Platform Spiral Parkour Tower + Golden Summit Ring
    const parkourPlatforms: Array<{ x: number; y: number; z: number; hw: number; hd: number }> = [
      { x: 15, y: 1.5, z: 8, hw: 1.8, hd: 1.8 },
      { x: 18, y: 3.1, z: 5, hw: 1.6, hd: 1.6 },
      { x: 16.5, y: 4.8, z: 1.2, hw: 1.6, hd: 1.6 },
      { x: 12.8, y: 6.5, z: 2.2, hw: 1.6, hd: 1.6 },
      { x: 13.5, y: 8.2, z: 6.2, hw: 1.6, hd: 1.6 },
      { x: 15.5, y: 9.8, z: 4.0, hw: 2.1, hd: 2.1 },
    ];
    const parkourGeo = new THREE.BoxGeometry(1, 0.42, 1);
    const parkourMats = parkourPlatforms.map((_, idx) =>
      new THREE.MeshStandardMaterial({
        color: idx === parkourPlatforms.length - 1 ? '#facc15' : idx % 2 === 0 ? '#34d399' : '#60a5fa',
        emissive: idx === parkourPlatforms.length - 1 ? '#d97706' : '#0f172a',
        emissiveIntensity: idx === parkourPlatforms.length - 1 ? 0.55 : 0.08,
        roughness: 0.35,
      })
    );
    parkourPlatforms.forEach((pf, idx) => {
      const m = new THREE.Mesh(parkourGeo, parkourMats[idx]);
      m.position.set(pf.x, pf.y - 0.21, pf.z);
      m.scale.set(pf.hw * 2, 1, pf.hd * 2);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    });
    const summitGeo = new THREE.TorusGeometry(1.45, 0.16, 10, 28);
    const summitMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const summitRing = new THREE.Mesh(summitGeo, summitMat);
    const topPf = parkourPlatforms[parkourPlatforms.length - 1];
    summitRing.position.set(topPf.x, topPf.y + 1.5, topPf.z);
    scene.add(summitRing);
    let summitCooldown = 0;

    capturePhotoRef.current = () => {
      try {
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = url;
        link.download = `novaplay-serbest-dunya-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        flashToast('Fotoğraf PNG olarak indirildi!');
      } catch {
        flashToast('Fotoğraf alınamadı.');
      }
    };

    teleportRef.current = (tx: number, tz: number, ty?: number) => {
      const nextY = typeof ty === 'number' && Number.isFinite(ty) ? THREE.MathUtils.clamp(ty, 0, 85) : 0.1;
      playerPos.set(THREE.MathUtils.clamp(tx, -255, 255), nextY, THREE.MathUtils.clamp(tz, -255, 255));
      playerVy = 0;
      spawnBurst(playerPos.x, Math.max(0.5, playerPos.y + 0.5), playerPos.z, '#38bdf8', 10);
    };

    // Remote online players container
    const remoteGroup = new THREE.Group();
    scene.add(remoteGroup);
    const remoteRigs = new Map<
      string,
      { rig: ReturnType<typeof buildHero3D>; lookKey: string; pos: THREE.Vector3; yaw: number }
    >();
    const projVec = new THREE.Vector3();

    // Keyboard input
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      const k = e.key.toLowerCase();
      if (!inInput && k === 'g' && isAdminRef.current) {
        e.preventDefault();
        setActiveModal((cur) => (cur === 'admin' ? null : 'admin'));
        return;
      }
      if (!inInput && k === 'v') {
        e.preventDefault();
        setCamMode((cur) => (cur === 'tps' ? 'fps' : cur === 'fps' ? 'top' : 'tps'));
        return;
      }
      if (pausedRef.current || inInput) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'e', 'q', 'c'].includes(k)) {
        e.preventDefault();
        if (k === ' ' && !(isAdminRef.current && flyModeRef.current)) jumpQueuedRef.current = true;
        else keys.add(k);
      } else if (k === 'shift') {
        sprintRef.current = true;
        if (inCarRef.current) triggerNitroBurst(true);
      } else if (k === 'h' && inCarRef.current) {
        e.preventDefault();
        fireHornRef.current();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      keys.delete(k);
      if (k === 'shift') {
        sprintRef.current = false;
        triggerNitroBurst(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Camera orbit & zoom state (drag to look around, scroll wheel to zoom, tap to walk/build)
    let camYaw = 0;
    let camPitch = 0.52;
    let camDistScale = 1.0;
    let dragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastDragX = 0;
    let lastDragY = 0;

    // Pointer Lock & mouse-look for FPS mode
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

    // Pointer interaction (Drag to orbit OR Place / Remove blocks / walk tap)
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const walkTarget = new THREE.Vector2(0, 4);
    let hasWalkTarget = false;
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      if (camModeRef.current === 'fps' && document.pointerLockElement !== renderer.domElement) {
        try {
          const maybePromise = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') maybePromise.catch(() => {});
        } catch {
          // graceful drag-look fallback
        }
      }
      dragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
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
    const onPointerUp = (e: PointerEvent) => {
      const wasDrag = dragMoved;
      dragging = false;
      if (wasDrag || pausedRef.current || document.pointerLockElement === renderer.domElement) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      const mode = toolRef.current;
      if (mode === 'place') {
        const hits = raycaster.intersectObjects([...blockMeshes, ground], false);
        if (hits.length > 0 && blocksRef.current.length < (roomCodeRef.current ? 195 : 400)) {
          const hit = hits[0];
          const n = hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0);
          const p = hit.point.clone().addScaledVector(n, 0.45);
          const gx = Math.round(p.x);
          const gy = Math.max(0, Math.floor(p.y));
          const gz = Math.round(p.z);
          if (gy < 15 && !blocksRef.current.some((b) => blockKey(b.x, b.y, b.z) === blockKey(gx, gy, gz))) {
            blocksRef.current = [...blocksRef.current, { x: gx, y: gy, z: gz, color: colorRef.current }];
            setBlockCount(blocksRef.current.length);
            rebuildBlocks();
            spawnBurst(gx, gy + 0.6, gz, colorRef.current, 6);
            serbest.trackQuest('q_block_5', 1);
            onBlockContestPlaceRef.current();
            if (roomCodeRef.current) void onlinePlaceBlockRef.current(gx, gy, gz, colorRef.current);
            else saveBlocks(blocksRef.current);
            playBlockPlaceSound(soundEnabledRef.current);
          }
        }
        return;
      }
      if (mode === 'remove') {
        const hits = raycaster.intersectObjects(blockMeshes, false);
        if (hits.length > 0) {
          const b = hits[0].object.userData.block as PlacedBlock | undefined;
          if (b) {
            const key = blockKey(b.x, b.y, b.z);
            blocksRef.current = blocksRef.current.filter((item) => blockKey(item.x, item.y, item.z) !== key);
            setBlockCount(blocksRef.current.length);
            rebuildBlocks();
            spawnBurst(b.x, b.y + 0.5, b.z, b.color, 6);
            if (roomCodeRef.current) void onlineRemoveBlockRef.current(b.x, b.y, b.z);
            else saveBlocks(blocksRef.current);
            playBlockBreakSound(soundEnabledRef.current);
          }
        }
        return;
      }
      const gHits = raycaster.intersectObject(ground, false);
      if (gHits.length > 0) {
        walkTarget.set(gHits[0].point.x, gHits[0].point.z);
        hasWalkTarget = true;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      camDistScale = THREE.MathUtils.clamp(camDistScale + e.deltaY * 0.0011, 0.45, 2.5);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });

    const onResize = () => {
      viewportW = container.clientWidth || window.innerWidth;
      viewportH = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = viewportW / viewportH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewportW, viewportH);
    };
    window.addEventListener('resize', onResize);

    const targetCam = new THREE.Vector3();
    const curLook = new THREE.Vector3(playerPos.x, 1, playerPos.z);
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastNearbyKey = '';
    let dustCooldown = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Dynamic Day / Sunset / Night Cycle
      const tm = timeModeRef.current;
      const cycleAngle = tm === 'day' ? 1.15 : tm === 'sunset' ? 0.12 : tm === 'night' ? -1.1 : (elapsed * 0.08) % (Math.PI * 2);
      const sunHeight = Math.sin(cycleAngle);
      const isNightNow = sunHeight < -0.15;
      const isSunsetNow = sunHeight >= -0.15 && sunHeight < 0.35;

      sunOrb.position.set(Math.cos(cycleAngle) * 58, sunHeight * 42, -55);
      moonOrb.position.set(-Math.cos(cycleAngle) * 58, -sunHeight * 42, -55);

      if (isNightNow) {
        skyDome.updatePalette('#05091a', '#0c1836', '#1b2b4e');
        scene.fog = new THREE.FogExp2('#101c33', 0.0046);
        hemi.color.set('#38bdf8');
        hemi.intensity = 0.34;
        sunLight.intensity = 0.26;
        starMat.opacity = 0.92;
        lampGlowMat.emissiveIntensity = 2.4;
        carBuilt.headlightMat.emissiveIntensity = 2.5;
        for (const wm of windowMats) wm.emissiveIntensity = 1.55;
      } else if (isSunsetNow) {
        skyDome.updatePalette('#312e81', '#c2410c', '#fdba74');
        scene.fog = new THREE.FogExp2('#e08a56', 0.0036);
        hemi.color.set('#fed7aa');
        hemi.intensity = 0.56;
        sunLight.intensity = 1.55;
        starMat.opacity = 0.2;
        lampGlowMat.emissiveIntensity = 1.45;
        carBuilt.headlightMat.emissiveIntensity = 1.35;
        for (const wm of windowMats) wm.emissiveIntensity = 0.85;
      } else {
        skyDome.updatePalette('#1d6fd6', '#5ca8f0', '#cbe7ff');
        scene.fog = new THREE.FogExp2('#b4d9f7', 0.0021);
        hemi.color.set('#cfe8ff');
        hemi.intensity = 0.52;
        sunLight.intensity = 2.05;
        starMat.opacity = 0;
        lampGlowMat.emissiveIntensity = 0.25;
        carBuilt.headlightMat.emissiveIntensity = 0.35;
        for (const wm of windowMats) wm.emissiveIntensity = 0.06;
      }

      // Animated fountain water jet & scrolling ocean caustics & shoreline foam!
      fountain.waterJet.scale.set(
        0.92 + Math.sin(elapsed * 9) * 0.1,
        0.9 + Math.sin(elapsed * 12) * 0.14,
        0.92 + Math.cos(elapsed * 9) * 0.1
      );
      foamRing.scale.setScalar(1 + Math.sin(elapsed * 1.3) * 0.012);
      pbrTex.waterCaustics.offset.set(elapsed * 0.014, elapsed * 0.009);

      // Police siren animation
      if (carBuilt.sirenRed && carBuilt.sirenBlue) {
        const flash = Math.floor(elapsed * 8) % 2 === 0;
        carBuilt.sirenRed.color.set(flash ? '#ef4444' : '#450a0a');
        carBuilt.sirenBlue.color.set(!flash ? '#38bdf8' : '#172554');
      }

      // Ocean gentle wave bob & sailboat rock
      ocean.position.y = -0.95 + Math.sin(elapsed * 1.4) * 0.06;
      boat.position.y = -0.45 + Math.sin(elapsed * 1.8) * 0.16;
      boat.rotation.z = Math.sin(elapsed * 1.2) * 0.05;

      // Player / Car Movement
      let vx = pausedRef.current ? 0 : joyVecRef.current.x;
      let vz = pausedRef.current ? 0 : joyVecRef.current.y;
      if (!pausedRef.current) {
        if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
        if (keys.has('d') || keys.has('arrowright')) vx += 1;
        if (keys.has('w') || keys.has('arrowup')) vz -= 1;
        if (keys.has('s') || keys.has('arrowdown')) vz += 1;
      }

      if (Math.hypot(vx, vz) > 0.08) hasWalkTarget = false;
      else if (hasWalkTarget && !pausedRef.current) {
        const dx = walkTarget.x - playerPos.x;
        const dz = walkTarget.y - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) hasWalkTarget = false;
        else {
          vx = dx / d;
          vz = dz / d;
        }
      }

      const len = Math.hypot(vx, vz);
      const isMoving = len > 0.08;
      const ridingCar = inCarRef.current;
      const isFlying = isAdminRef.current && flyModeRef.current;
      const adminSpeed = isAdminRef.current ? speedMultRef.current : 1;
      const isNoclip = isAdminRef.current && noclipRef.current;
      carBuilt.group.visible = ridingCar;

      if (isMoving) {
        // Camera-relative movement direction so dragging camera feels natural!
        const rawX = vx / Math.max(1, len);
        const rawZ = vz / Math.max(1, len);
        const useCamRel = !hasWalkTarget;
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);
        const nx = useCamRel ? rawX * cosY + rawZ * sinY : rawX;
        const nz = useCamRel ? -rawX * sinY + rawZ * cosY : rawZ;
        const baseSpd = ridingCar ? carSpeedRef.current : isFlying ? 11.5 : 7.8;
        const petSpdBoost = 1 + heroPetStats.speedPct / 100;
        const usingNitro = ridingCar && (sprintRef.current || nitroRef.current);
        const spd = (usingNitro ? baseSpd * 1.65 : sprintRef.current ? baseSpd * 1.38 : baseSpd) * adminSpeed * petSpdBoost;
        const maxBound = isFlying || isNoclip ? 260 : serbest.data.unlockedDistrict > 1 ? 250 : ISLAND_RADIUS + 4;
        const nextX = THREE.MathUtils.clamp(playerPos.x + nx * spd * dt, -maxBound, maxBound);
        const nextZ = THREE.MathUtils.clamp(playerPos.z + nz * spd * dt, -maxBound, maxBound);

        const isBlockedAt = (x: number, y: number, z: number) => {
          const r = 0.32;
          for (const b of blocksRef.current) {
            if (Math.abs(x - b.x) < 0.5 + r && Math.abs(z - b.z) < 0.5 + r) {
              if (b.y + 1 > y + 0.05 && b.y < y + 1.45) return true;
            }
          }
          return false;
        };
        const getSupportHeight = (x: number, footY: number, z: number, stepUp: number) => {
          let best = 0;
          const r = 0.38;
          for (const b of blocksRef.current) {
            if (Math.abs(x - b.x) < 0.5 + r && Math.abs(z - b.z) < 0.5 + r) {
              const top = b.y + 1;
              if (top <= footY + stepUp && top > best && !isBlockedAt(x, top, z)) {
                best = top;
              }
            }
          }
          return best;
        };

        if (isNoclip || isFlying) {
          playerPos.x = nextX;
          playerPos.z = nextZ;
        } else {
          const stepAllowance = Math.abs(playerVy) < 0.05 ? 1.05 : 0.32;
          const nextSupport = getSupportHeight(nextX, playerPos.y, nextZ, stepAllowance);
          if (!isBlockedAt(nextX, Math.max(playerPos.y, nextSupport), nextZ)) {
            playerPos.x = nextX;
            playerPos.z = nextZ;
            if (nextSupport > playerPos.y && Math.abs(playerVy) < 0.05) {
              playerPos.y = nextSupport;
            }
          } else {
            // Slide smoothly along X or Z axis against tall block walls
            const sxSupport = getSupportHeight(nextX, playerPos.y, playerPos.z, stepAllowance);
            if (!isBlockedAt(nextX, Math.max(playerPos.y, sxSupport), playerPos.z)) {
              playerPos.x = nextX;
              if (sxSupport > playerPos.y && Math.abs(playerVy) < 0.05) playerPos.y = sxSupport;
            }
            const szSupport = getSupportHeight(playerPos.x, playerPos.y, nextZ, stepAllowance);
            if (!isBlockedAt(playerPos.x, Math.max(playerPos.y, szSupport), nextZ)) {
              playerPos.z = nextZ;
              if (szSupport > playerPos.y && Math.abs(playerVy) < 0.05) playerPos.y = szSupport;
            }
          }
        }

        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - playerFacing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = ridingCar && (sprintRef.current || nitroRef.current) ? 7.5 : 12;
        playerFacing += diff * Math.min(1, dt * turnRate);

        dustCooldown -= dt;
        const usingBoost = ridingCar && (sprintRef.current || nitroRef.current);
        if (dustCooldown <= 0 && (isFlying || ridingCar || Math.hypot(playerPos.x, playerPos.z) > ISLAND_RADIUS - 0.5)) {
          dustCooldown = usingBoost ? 0.06 : isFlying ? 0.12 : ridingCar ? 0.14 : 0.25;
          const nearSea = Math.hypot(playerPos.x, playerPos.z) > ISLAND_RADIUS - 0.5;
          spawnBurst(
            playerPos.x - Math.sin(playerFacing) * 1.25,
            isFlying ? Math.max(0.2, playerPos.y) : 0.28,
            playerPos.z - Math.cos(playerFacing) * 1.25,
            usingBoost ? '#38bdf8' : isFlying ? '#c084fc' : nearSea ? '#38bdf8' : ridingCar ? '#facc15' : '#e2e8f0',
            usingBoost ? 3 : 2
          );
        }
      }

      // Race Track Ring animation & checkpoint check
      const showRace = raceStatusRef.current !== 'idle';
      raceGroup.visible = showRace;
      if (showRace) {
        const activeIdx = raceCpRef.current;
        raceRingMeshes.forEach((rm, idx) => {
          rm.visible = idx === activeIdx;
          if (idx === activeIdx) {
            rm.rotation.z += dt * 1.8;
            const s = 1 + Math.sin(elapsed * 5) * 0.06;
            rm.scale.setScalar(s);
          }
        });
        if (raceStatusRef.current === 'racing') {
          const cp = racePts[activeIdx];
          if (cp && Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z) < 3.8) {
            spawnBurst(cp.x, 1.5, cp.z, '#facc15', 10);
            onRaceCheckpointRef.current();
          }
        }
      }

      // Collectible Golden Coins spin, bob, pickup, and 45s respawn
      for (let i = 0; i < worldCoins.length; i += 1) {
        const c = worldCoins[i];
        if (!c.mesh.visible) {
          if (elapsed >= c.respawnAt) {
            c.mesh.visible = true;
            spawnBurst(c.x, 1.15, c.z, '#fde047', 5);
          }
          continue;
        }
        c.mesh.rotation.y = elapsed * 2.6 + c.phase;
        c.mesh.position.y = 1.15 + Math.sin(elapsed * 3 + c.phase) * 0.22;
        if (
          Math.hypot(playerPos.x - c.x, playerPos.z - c.z) < (ridingCar ? 2.4 : 1.75) &&
          Math.abs(playerPos.y - 0.5) < 2.2
        ) {
          c.mesh.visible = false;
          c.respawnAt = elapsed + 45;
          spawnBurst(c.x, 1.2, c.z, '#facc15', 10);
          playCoinSound(soundEnabledRef.current);
          onCoinPickupRef.current();
        }
      }

      // Super Bounce Pad / Trampoline on the plaza
      bounceCooldown = Math.max(0, bounceCooldown - dt);
      bounceRing.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.05);
      if (
        !isFlying &&
        bounceCooldown <= 0 &&
        Math.hypot(playerPos.x - bouncePos.x, playerPos.z - bouncePos.z) < (ridingCar ? 2.2 : 1.65) &&
        playerPos.y < 1.1
      ) {
        playerVy = ridingCar ? 14.5 : 16.0;
        bounceCooldown = 0.75;
        playTrampolineSound(soundEnabledRef.current);
        spawnBurst(bouncePos.x, 0.5, bouncePos.z, '#22d3ee', 12);
        onBounceRef.current();
      }

      // Speed Launch Ramp & Airborne Bonus Rings
      rampCooldown = Math.max(0, rampCooldown - dt);
      if (
        !isFlying &&
        rampCooldown <= 0 &&
        Math.abs(playerPos.x - rampPos.x) < 1.9 &&
        Math.abs(playerPos.z - rampPos.z) < 2.3 &&
        playerPos.y < 1.6
      ) {
        playerVy = ridingCar ? 15.8 : 14.8;
        playerPos.z -= 0.45;
        rampCooldown = 1.0;
        playNitroSound(soundEnabledRef.current);
        spawnBurst(rampPos.x, 1.0, rampPos.z, '#f59e0b', 14);
        onRampLaunchRef.current();
      }
      for (let i = 0; i < airRings.length; i += 1) {
        const ar = airRings[i];
        if (!ar.mesh.visible) {
          if (elapsed >= ar.respawnAt) {
            ar.mesh.visible = true;
            spawnBurst(ar.x, ar.y, ar.z, '#f472b6', 8);
          }
          continue;
        }
        ar.mesh.rotation.z = elapsed * 2.1 + ar.phase;
        ar.mesh.scale.setScalar(1 + Math.sin(elapsed * 4 + ar.phase) * 0.06);
        if (Math.hypot(playerPos.x - ar.x, playerPos.y - ar.y, playerPos.z - ar.z) < 2.8) {
          ar.mesh.visible = false;
          ar.respawnAt = elapsed + 25;
          spawnBurst(ar.x, ar.y, ar.z, '#facc15', 14);
          playCoinSound(soundEnabledRef.current);
          onAirRingRef.current();
        }
      }

      // Compute block/ground surface directly beneath the player
      const currentGroundY = (() => {
        if (isNoclip) return 0;
        let best = 0;
        const r = 0.38;
        const stepUp = Math.abs(playerVy) < 0.05 ? 1.05 : 0.32;
        for (const b of blocksRef.current) {
          if (Math.abs(playerPos.x - b.x) < 0.5 + r && Math.abs(playerPos.z - b.z) < 0.5 + r) {
            const top = b.y + 1;
            if (top <= playerPos.y + stepUp && top > best) {
              // Ignore buried blocks inside a vertical column
              let blockedAbove = false;
              for (const b2 of blocksRef.current) {
                if (
                  Math.abs(playerPos.x - b2.x) < 0.5 + 0.32 &&
                  Math.abs(playerPos.z - b2.z) < 0.5 + 0.32 &&
                  b2.y + 1 > top + 0.05 &&
                  b2.y < top + 1.45
                ) {
                  blockedAbove = true;
                  break;
                }
              }
              if (!blockedAbove) best = top;
            }
          }
        }
        // Check spiral parkour tower platforms
        for (const pf of parkourPlatforms) {
          if (
            Math.abs(playerPos.x - pf.x) < pf.hw + r &&
            Math.abs(playerPos.z - pf.z) < pf.hd + r &&
            pf.y <= playerPos.y + stepUp &&
            pf.y > best
          ) {
            best = pf.y;
          }
        }
        return best;
      })();

      // Jump / Founder Fly Physics
      if (isFlying) {
        let vyDir = flyVertBtnRef.current;
        if (!pausedRef.current) {
          if (keys.has(' ') || keys.has('e')) vyDir += 1;
          if (keys.has('q') || keys.has('c')) vyDir -= 1;
        }
        playerVy = 0;
        if (vyDir !== 0) {
          playerPos.y = THREE.MathUtils.clamp(
            playerPos.y + Math.sign(vyDir) * 12 * Math.max(1, adminSpeed * 0.65) * dt,
            0,
            65
          );
        }
        jumpQueuedRef.current = false;
      } else {
        if (jumpQueuedRef.current && playerPos.y <= currentGroundY + 0.08) {
          playerVy = ridingCar ? 9.6 : 9.4;
          playJumpSound(soundEnabledRef.current);
          spawnBurst(playerPos.x, currentGroundY + 0.2, playerPos.z, '#ffffff', 5);
        }
        jumpQueuedRef.current = false;
        if (playerPos.y > currentGroundY || playerVy > 0) {
          playerPos.y += playerVy * dt;
          const gliding = !ridingCar && playerVy < -1.2 && playerPos.y > currentGroundY + 0.9 && keys.has(' ');
          chuteGroup.visible = gliding;
          if (gliding) {
            playerVy = Math.max(-2.7, playerVy - 6 * dt);
            chuteGroup.position.set(playerPos.x, playerPos.y + 0.2, playerPos.z);
            chuteGroup.rotation.y = elapsed * 0.8;
          } else {
            playerVy -= 22 * dt;
          }
          if (playerPos.y <= currentGroundY) {
            playerPos.y = currentGroundY;
            playerVy = 0;
            chuteGroup.visible = false;
          }
        } else if (playerPos.y < currentGroundY) {
          playerPos.y = currentGroundY;
          playerVy = 0;
          chuteGroup.visible = false;
        } else {
          chuteGroup.visible = false;
        }
      }

      // Parkour Tower Summit Ring reward check (30s cooldown)
      summitCooldown = Math.max(0, summitCooldown - dt);
      summitRing.rotation.y = elapsed * 2.2;
      summitRing.visible = summitCooldown <= 0;
      if (
        summitCooldown <= 0 &&
        Math.hypot(playerPos.x - topPf.x, playerPos.y - topPf.y, playerPos.z - topPf.z) < 2.2
      ) {
        summitCooldown = 30;
        spawnBurst(topPf.x, topPf.y + 1.5, topPf.z, '#fde047', 20);
        playLevelUpSound(soundEnabledRef.current);
        onParkourWinRef.current();
      }

      heroRig.group.position.set(playerPos.x, ridingCar ? playerPos.y + 0.95 : playerPos.y, playerPos.z);
      heroRig.group.rotation.y = playerFacing;
      carBuilt.group.position.copy(playerPos);
      carBuilt.group.rotation.y = playerFacing;

      if (petRig) {
        const px = playerPos.x - Math.sin(playerFacing) * 1.5 - Math.cos(playerFacing) * 1.05;
        const pz = playerPos.z - Math.cos(playerFacing) * 1.5 + Math.sin(playerFacing) * 1.05;
        petPos.x = THREE.MathUtils.damp(petPos.x, px, 6.2, dt);
        petPos.z = THREE.MathUtils.damp(petPos.z, pz, 6.2, dt);
        petPos.y = THREE.MathUtils.damp(petPos.y, playerPos.y + 0.15, 6.0, dt);
        petRig.group.position.set(petPos.x, petPos.y + Math.sin(elapsed * 4.5) * 0.16, petPos.z);
        petRig.group.rotation.y = playerFacing;
        if (petRig.leftWing && petRig.rightWing) {
          const flap = Math.sin(elapsed * 10) * 0.45;
          petRig.leftWing.rotation.z = flap;
          petRig.rightWing.rotation.z = -flap;
        }
      }

      onlineSyncRef.current(playerPos.x, playerPos.y, playerPos.z, playerFacing, effectiveAvatarRef.current.worldId);

      if (isMoving && playerPos.y <= 0.02 && !ridingCar) {
        const swing = Math.sin(elapsed * 13);
        heroRig.leftLeg.rotation.x = swing * 0.55;
        heroRig.rightLeg.rotation.x = -swing * 0.55;
        heroRig.leftArm.rotation.x = -swing * 0.45;
        heroRig.rightArm.rotation.x = swing * 0.35;
        heroRig.bodyGroup.position.y = Math.abs(Math.cos(elapsed * 13)) * 0.14;
      } else {
        heroRig.leftLeg.rotation.x = THREE.MathUtils.damp(heroRig.leftLeg.rotation.x, 0, 10, dt);
        heroRig.rightLeg.rotation.x = THREE.MathUtils.damp(heroRig.rightLeg.rotation.x, 0, 10, dt);
        heroRig.leftArm.rotation.x = THREE.MathUtils.damp(heroRig.leftArm.rotation.x, 0, 10, dt);
        heroRig.rightArm.rotation.x = THREE.MathUtils.damp(heroRig.rightArm.rotation.x, 0, 10, dt);
        heroRig.bodyGroup.position.y = Math.sin(elapsed * 3) * 0.04;
      }

      // Check proximity to ALL buildings (main island + every unlocked island house!) & monsters!
      let found: NearbyPrompt | null = null;
      for (const b of allBuildings) {
        if (Math.hypot(playerPos.x - b.x, playerPos.z - b.doorZ) < 4.4) {
          found = {
            kind: 'building',
            label: `${b.label} — İçeri Gir`,
            buildingKind: b.kind,
            customTitle: b.isDistrictHouse ? b.label : undefined,
            customWallColor: b.isDistrictHouse ? b.wallColor : undefined,
            isDistrictHouse: b.isDistrictHouse,
          };
          break;
        }
      }
      if (!found) {
        for (const m of monsterRigs) {
          if (Math.hypot(playerPos.x - m.group.position.x, playerPos.z - m.group.position.z) < 4.0) {
            found = {
              kind: 'monster',
              label: `${m.name} — Sorularla Savaş!`,
              monsterName: m.name,
              monsterColor: m.color,
            };
            break;
          }
        }
      }
      const nextKey = found ? `${found.kind}:${found.label}` : '';
      if (nextKey !== lastNearbyKey) {
        lastNearbyKey = nextKey;
        setNearby(found);
      }

      // Animate Math Monsters
      for (const m of monsterRigs) {
        m.group.position.y = Math.abs(Math.sin(elapsed * 3.4 + m.phase)) * 0.45;
        m.group.position.x = m.homeX + Math.sin(elapsed * 0.8 + m.phase) * 2.2;
        m.group.rotation.y += dt * 1.1;
      }

      // Animate Particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          scene.remove(pt.mesh);
          particles.splice(i, 1);
          continue;
        }
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 12 * dt;
        pt.mesh.scale.setScalar(Math.max(0.1, pt.life * 2));
      }

      // Remote multiplayer avatars
      const activeRemote = remotePlayersRef.current;
      const aliveIds = new Set<string>();
      for (const rp of activeRemote) {
        aliveIds.add(rp.uid);
        const lookKey = `${rp.gender}|${rp.hairStyle}|${rp.hairColor}|${rp.outfitColor}`;
        let entry = remoteRigs.get(rp.uid);
        if (!entry || entry.lookKey !== lookKey) {
          if (entry) {
            remoteGroup.remove(entry.rig.group);
            disposeObject(entry.rig.group);
          }
          const rig = buildHero3D({
            ...createDefaultHero(),
            name: rp.displayName,
            gender: rp.gender,
            hairStyle: rp.hairStyle,
            hairColor: rp.hairColor,
            outfitColor: rp.outfitColor,
          });
          remoteGroup.add(rig.group);
          entry = { rig, lookKey, pos: new THREE.Vector3(rp.x, rp.y, rp.z), yaw: rp.yaw };
          remoteRigs.set(rp.uid, entry);
        }
        entry.pos.x = THREE.MathUtils.damp(entry.pos.x, rp.x, 6, dt);
        entry.pos.y = THREE.MathUtils.damp(entry.pos.y, rp.y, 8, dt);
        entry.pos.z = THREE.MathUtils.damp(entry.pos.z, rp.z, 6, dt);
        entry.yaw = THREE.MathUtils.damp(entry.yaw, rp.yaw, 8, dt);
        entry.rig.group.position.copy(entry.pos);
        entry.rig.group.rotation.y = entry.yaw;
      }
      for (const [id, entry] of remoteRigs.entries()) {
        if (!aliveIds.has(id)) {
          remoteGroup.remove(entry.rig.group);
          disposeObject(entry.rig.group);
          remoteRigs.delete(id);
        }
      }

      // Cute critters & butterflies & clouds
      for (const cr of critters) {
        if (cr.wait > 0) {
          cr.wait -= dt;
          if (cr.wait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const d = 2 + Math.random() * 5;
            cr.targetX = THREE.MathUtils.clamp(cr.homeX + Math.cos(ang) * d, -18, 18);
            cr.targetZ = THREE.MathUtils.clamp(cr.homeZ + Math.sin(ang) * d, -18, 18);
          }
        } else {
          const dx = cr.targetX - cr.rig.group.position.x;
          const dz = cr.targetZ - cr.rig.group.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.3) cr.wait = 1.2 + Math.random() * 2;
          else {
            cr.rig.group.position.x += (dx / d) * cr.speed * dt;
            cr.rig.group.position.z += (dz / d) * cr.speed * dt;
            cr.rig.group.rotation.y = Math.atan2(dx / d, dz / d);
            cr.rig.body.position.y = Math.abs(Math.sin(elapsed * 9 + cr.phase)) * 0.24;
          }
        }
      }
      for (const b of butterflies) {
        const a = elapsed * b.speed + b.phase;
        b.rig.group.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(elapsed * 3 + b.phase) * 0.35, b.cz + Math.sin(a * 1.4) * b.r * 0.75);
        b.rig.group.rotation.y = -a + Math.PI / 2;
        const flap = Math.sin(elapsed * 18 + b.phase) * 0.65;
        b.rig.leftWing.rotation.y = flap;
        b.rig.rightWing.rotation.y = -flap;
      }
      for (const c of clouds) {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 46) c.group.position.x = -46;
      }

      // Live 3D Weather animation (Rain streaks or drifting Snow)
      const wMode = weatherRef.current;
      weatherPoints.visible = wMode !== 'clear';
      if (wMode !== 'clear') {
        weatherMat.color.set(wMode === 'rain' ? '#93c5fd' : '#ffffff');
        weatherMat.size = wMode === 'rain' ? 0.22 : 0.34;
        const posAttr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const fallSpd = wMode === 'rain' ? 22 : 3.2;
        const driftX = wMode === 'rain' ? 1.8 : 0.85;
        for (let i = 0; i < WEATHER_COUNT; i += 1) {
          const i3 = i * 3;
          arr[i3 + 1] -= fallSpd * dt;
          arr[i3] += Math.sin(elapsed * 1.4 + i) * driftX * dt;
          if (arr[i3 + 1] < -1) {
            arr[i3] = playerPos.x + (Math.random() - 0.5) * 44;
            arr[i3 + 1] = playerPos.y + 18 + Math.random() * 6;
            arr[i3 + 2] = playerPos.z + (Math.random() - 0.5) * 44;
          }
        }
        posAttr.needsUpdate = true;
      }

      // Smooth 3-Mode Camera (TPS Orbit · FPS Göz Bakışı · Kuş Bakışı)
      const viewMode = camModeRef.current;
      heroRig.group.visible = viewMode !== 'fps';
      if (viewMode === 'fps') {
        const eyeY = playerPos.y + (ridingCar ? 2.15 : 1.75);
        camera.position.set(playerPos.x, eyeY, playerPos.z);
        const lookDist = 12;
        const lx = playerPos.x - Math.sin(camYaw) * Math.cos(camPitch) * lookDist;
        const ly = eyeY - Math.sin(camPitch) * lookDist;
        const lz = playerPos.z - Math.cos(camYaw) * Math.cos(camPitch) * lookDist;
        camera.lookAt(lx, ly, lz);
      } else if (viewMode === 'top') {
        const topDist = (ridingCar ? 38 : 32) * camDistScale;
        targetCam.set(
          playerPos.x + Math.sin(camYaw) * 10,
          topDist + playerPos.y * 0.85,
          playerPos.z + Math.cos(camYaw) * 10
        );
        camera.position.lerp(targetCam, Math.min(1, dt * 6));
        curLook.x = THREE.MathUtils.damp(curLook.x, playerPos.x, 7.0, dt);
        curLook.y = THREE.MathUtils.damp(curLook.y, playerPos.y + 0.8, 7.0, dt);
        curLook.z = THREE.MathUtils.damp(curLook.z, playerPos.z, 7.0, dt);
        camera.lookAt(curLook);
      } else {
        const baseDist = (ridingCar ? 21 : isFlying ? 20.5 : 17.5) * camDistScale;
        const horiz = Math.cos(camPitch) * baseDist;
        const vert = Math.sin(camPitch) * baseDist;
        targetCam.set(
          playerPos.x + Math.sin(camYaw) * horiz,
          playerPos.y + Math.max(2.2, vert) + (ridingCar ? 1.2 : 0.8),
          playerPos.z + Math.cos(camYaw) * horiz
        );
        camera.position.lerp(targetCam, Math.min(1, dt * (isFlying ? 7.5 : 6.0)));
        curLook.x = THREE.MathUtils.damp(curLook.x, playerPos.x, 7.0, dt);
        curLook.y = THREE.MathUtils.damp(curLook.y, 1.3 + playerPos.y * (isFlying ? 0.92 : 0.55), 7.0, dt);
        curLook.z = THREE.MathUtils.damp(curLook.z, playerPos.z, 7.0, dt);
        camera.lookAt(curLook);
      }

      renderer.render(scene, camera);

      // Project remote player nameplates + emotes
      for (const [id, entry] of remoteRigs.entries()) {
        const el = labelRefs.current.get(id);
        if (!el) continue;
        projVec.set(entry.pos.x, entry.pos.y + 2.8, entry.pos.z);
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = '0';
          continue;
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${((projVec.x * 0.5 + 0.5) * viewportW).toFixed(1)}px, ${((-projVec.y * 0.5 + 0.5) * viewportH).toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onLockedMouseMove);
      pbrTex.dispose();
      envTex.dispose();
      sharedBlockGeo.dispose();
      partGeo.dispose();
      starGeo.dispose();
      matCache.forEach((m) => m.dispose());
      weatherGeo.dispose();
      weatherMat.dispose();
      coinGeo.dispose();
      coinMat.dispose();
      bounceBaseGeo.dispose();
      bounceBaseMat.dispose();
      bouncePadGeo.dispose();
      bouncePadMat.dispose();
      bounceRingGeo.dispose();
      bounceRingMat.dispose();
      rampGeo.dispose();
      rampMat.dispose();
      airRingGeo.dispose();
      airRingMat.dispose();
      chuteGeo.dispose();
      chuteMat.dispose();
      chuteCordGeo.dispose();
      chuteCordMat.dispose();
      parkourGeo.dispose();
      parkourMats.forEach((m) => m.dispose());
      summitGeo.dispose();
      summitMat.dispose();
      disposeObject(scene);
      renderer.dispose();
    };
  }, [activeCar, activeOutfit, buildings, fastMode, serbest.data.unlockedDistrict, settings.soundEnabled]);

  const cycleTimeMode = () => {
    const order: TimeMode[] = ['day', 'sunset', 'night', 'auto'];
    const next = order[(order.indexOf(timeMode) + 1) % order.length];
    setTimeMode(next);
    flashToast(
      next === 'day'
        ? 'Gündüz modu açıldı!'
        : next === 'sunset'
        ? 'Gün batımı modu!'
        : next === 'night'
        ? 'Gece modu açıldı (Yıldızlar & Işıklar)!'
        : 'Otomatik Gece-Gündüz döngüsü!'
    );
  };

  if (webglError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sky-100 p-6 text-center">
        <div className="max-w-md rounded-3xl bg-white border border-slate-200 p-7 shadow-xl">
          <h2 className="font-display text-2xl font-extrabold text-slate-900">3D Dünya Açılamadı</h2>
          <p className="mt-2 text-sm text-slate-600">Cihazında WebGL desteği kapalı görünüyor.</p>
          <button type="button" onClick={onBackToLauncher} className="mt-5 px-6 py-3 rounded-xl bg-blue-700 text-white font-bold cursor-pointer">
            Oyun Merkezine Dön
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-sky-200 overflow-hidden select-none">
      {/* Fullscreen WebGL World */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Top HUD Bar */}
      <div className="fixed top-2.5 left-2.5 right-2.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: Menu + Currencies */}
        <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap">
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              onBackToLauncher();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/95 hover:bg-white border-2 border-slate-200 shadow-md text-xs sm:text-sm font-extrabold text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Menü</span>
          </button>

          <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-white/95 border-2 border-slate-200 shadow-md text-xs font-extrabold tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-700">
              <Coins className="w-3.5 h-3.5" /> {serbest.data.coins}
            </span>
            <span className="text-blue-700">EPS {serbest.data.eps}</span>
            <span className="hidden sm:inline text-purple-700">PSM {serbest.data.psm}</span>
            <span className="text-emerald-700">Sv.{serbest.data.level}</span>
          </div>

          <FpsCounter />
        </div>

        {/* Right: Quick Feature Buttons */}
        <div className="flex items-center gap-1.5 pointer-events-auto flex-wrap justify-end">
          <button
            type="button"
            onClick={() => setActiveModal('online')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border-b-[3px] text-white text-xs font-extrabold shadow-md cursor-pointer ${
              online.roomCode ? 'bg-emerald-600 border-emerald-900' : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-900'
            }`}
          >
            <Wifi className="w-4 h-4" />
            <span>{online.roomCode ? `${online.roomCode} (${online.players.length})` : 'Çevrimiçi'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('account')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-white/95 hover:bg-white border-2 border-slate-200 shadow-md text-xs font-extrabold text-slate-900 cursor-pointer"
            title="Hesap & Özel Ev"
          >
            <UserIcon className="w-4 h-4 text-blue-700" />
            <span className="hidden md:inline">{online.user ? serbest.data.username : 'Hesap'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('wardrobe')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-pink-600 hover:bg-pink-700 border-b-[3px] border-pink-900 text-white shadow-md text-xs font-extrabold cursor-pointer"
            title="300 Kıyafetli Dolap"
          >
            <Shirt className="w-4 h-4" />
            <span className="hidden lg:inline">Dolap</span>
          </button>

          <button
            type="button"
            onClick={() => setQuizState({ mode: 'solo' })}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 border-b-[3px] border-blue-900 text-white shadow-md text-xs font-extrabold cursor-pointer"
            title="Tüm Dersler Soru Arenası"
          >
            <Trophy className="w-4 h-4" />
            <span className="hidden lg:inline">Soru VS</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('quests')}
            className="relative inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 border-b-[3px] border-amber-700 text-slate-950 shadow-md text-xs font-extrabold cursor-pointer"
            title="Görevler"
          >
            <ScrollText className="w-4 h-4" />
            {readyQuestCount > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 border border-white absolute -top-1 -right-1" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('districts')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-teal-600 hover:bg-teal-700 border-b-[3px] border-teal-900 text-white shadow-md text-xs font-extrabold cursor-pointer"
            title="Sonsuz Şehir Bölgeleri"
          >
            <MapPin className="w-4 h-4" />
            <span className="hidden sm:inline">{serbest.data.unlockedDistrict}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              capturePhotoRef.current?.();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-white/95 hover:bg-white border-2 border-emerald-300 shadow-md text-xs font-extrabold text-emerald-900 cursor-pointer"
            title="Temiz Ekran Görüntüsü İndir (PNG)"
          >
            <Camera className="w-4 h-4 text-emerald-700" />
            <span className="hidden lg:inline">Foto</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('patchNotes')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-white/95 hover:bg-white border-2 border-sky-300 shadow-md text-xs font-extrabold text-sky-900 cursor-pointer"
            title="Güncelleme ve Yama Notları"
          >
            <ScrollText className="w-4 h-4 text-sky-700" />
            <span className="hidden lg:inline">Notlar</span>
          </button>

          {serbest.isAdmin && (
            <button
              type="button"
              onClick={() => setActiveModal('admin')}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-purple-700 hover:bg-purple-800 border-b-[3px] border-purple-950 text-white shadow-md text-xs font-extrabold cursor-pointer"
              title="Kurucu Paneli (Ywf067 · G tuşu)"
            >
              <Crown className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Kurucu</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCamMode((cur) => {
                const next = cur === 'tps' ? 'fps' : cur === 'fps' ? 'top' : 'tps';
                flashToast(
                  next === 'tps'
                    ? 'Bakış Açısı: 3. Şahıs (Sürükleyip döndür!)'
                    : next === 'fps'
                    ? 'Bakış Açısı: 1. Şahıs (Göz Bakışı!)'
                    : 'Bakış Açısı: Kuş Bakışı (Geniş Harita!)'
                );
                return next;
              });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-[3px] border-indigo-900 text-white shadow-md text-xs font-extrabold cursor-pointer"
            title="Bakış Açısı Değiştir (V tuşu · Sürükleyerek döndür)"
          >
            <Eye className="w-4 h-4" />
            <span className="hidden sm:inline">
              {camMode === 'tps' ? '3. Şahıs' : camMode === 'fps' ? '1. Şahıs' : 'Üstten'}
            </span>
          </button>

          <button
            type="button"
            onClick={cycleTimeMode}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-white/95 border-2 border-slate-200 shadow-md text-xs font-extrabold text-slate-900 cursor-pointer"
            title="Gece / Gündüz Döngüsü"
          >
            {timeMode === 'night' ? (
              <Moon className="w-4 h-4 text-indigo-600" />
            ) : timeMode === 'sunset' ? (
              <Sunrise className="w-4 h-4 text-orange-500" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={cycleWeather}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl border-2 shadow-md text-xs font-extrabold cursor-pointer ${
              weather === 'rain'
                ? 'bg-sky-600 border-sky-800 text-white'
                : weather === 'snow'
                ? 'bg-cyan-100 border-cyan-400 text-cyan-950'
                : 'bg-white/95 border-slate-200 text-slate-700'
            }`}
            title="Hava Durumu (Güneşli / Yağmur / Kar)"
          >
            {weather === 'rain' ? (
              <CloudRain className="w-4 h-4" />
            ) : weather === 'snow' ? (
              <Snowflake className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setActiveModal('fishing');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-cyan-600 hover:bg-cyan-500 border-2 border-cyan-800 shadow-md text-xs font-extrabold text-white cursor-pointer"
            title="İskeleden Balık Tut"
          >
            <Fish className="w-4 h-4" />
            <span className="hidden lg:inline">Balık</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setActiveModal('blueprints');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 border-2 border-amber-700 shadow-md text-xs font-extrabold text-slate-950 cursor-pointer"
            title="Blok Şemalarını Kaydet / Yükle"
          >
            <Save className="w-4 h-4" />
            <span className="hidden lg:inline">Şema</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setTravelMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-2 border-indigo-800 shadow-md text-xs font-extrabold text-white cursor-pointer"
              title="Hızlı Işınlanma"
            >
              <Compass className="w-4 h-4" />
            </button>
            {travelMenuOpen && (
              <div className="absolute right-0 top-12 z-40 w-44 rounded-2xl bg-white border-2 border-slate-200 shadow-2xl p-1.5 flex flex-col gap-1 text-slate-900">
                {[
                  { label: 'Meydan', x: 0, z: 8 },
                  { label: 'Evim', x: 0, z: -13 },
                  { label: 'Okul', x: -16, z: -10 },
                  { label: 'Araba Galerisi', x: 16, z: -10 },
                  { label: 'İskele & Tekne', x: 0, z: 34 },
                ].map((spot) => (
                  <button
                    key={spot.label}
                    type="button"
                    onClick={() => {
                      teleportRef.current?.(spot.x, spot.z, 0.15);
                      playTeleportSound(soundEnabledRef.current);
                      setTravelMenuOpen(false);
                      flashToast(`${spot.label} konumuna ışınlandın!`);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-xs font-extrabold cursor-pointer"
                  >
                    {spot.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFastMode((f) => !f)}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-2xl border-2 shadow-md text-xs font-extrabold cursor-pointer ${
              fastMode ? 'bg-emerald-600 border-emerald-800 text-white' : 'bg-white/95 border-slate-200 text-slate-800'
            }`}
            title="FPS Boost"
          >
            <Zap className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* FPS Crosshair & Pointer Lock Hint */}
      {camMode === 'fps' && !anyOverlayOpen && (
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-slate-900 text-white text-xs sm:text-sm font-extrabold shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Floating Founder Quick Bar (ONLY visible to verified Ywf067!) */}
      {serbest.isAdmin && !activeModal && !interiorBuilding && !quizState && (
        <div className="fixed top-16 left-2.5 z-20 flex items-center gap-1.5 flex-wrap pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              playWhooshSound(settings.soundEnabled);
              setFlyMode((prev) => {
                const next = !prev;
                flashToast(next ? 'Uçma modu açıldı! (Space/E yukarı, Q/C aşağı)' : 'Uçma modu kapatıldı.');
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold shadow-md cursor-pointer ${
              flyMode
                ? 'bg-sky-500 border-sky-700 text-white'
                : 'bg-white/95 border-purple-300 text-purple-900'
            }`}
          >
            <Feather className="w-3.5 h-3.5" />
            <span>{flyMode ? 'Uçuş AÇIK' : 'Uç'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const order: (1 | 2 | 4 | 8)[] = [1, 2, 4, 8];
              const next = order[(order.indexOf(speedMult) + 1) % order.length];
              setSpeedMult(next);
              flashToast(`Hız: ${next}x`);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/95 border border-purple-300 text-purple-900 text-[11px] font-extrabold shadow-md cursor-pointer tabular-nums"
          >
            <span>Hız {speedMult}x</span>
          </button>
        </div>
      )}

      {/* Proximity Action Prompt (Enter ANY Building or Fight Math Monster!) */}
      {nearby && !activeModal && !interiorBuilding && !quizState && (
        <button
          type="button"
          onClick={() => {
            playTapSound(settings.soundEnabled);
            if (nearby.kind === 'building' && nearby.buildingKind) {
              serbest.trackQuest('q_house', 1);
              setInteriorCustom(
                nearby.isDistrictHouse
                  ? {
                      title: nearby.customTitle,
                      wallColor: nearby.customWallColor,
                      isDistrictHouse: true,
                    }
                  : null
              );
              setInteriorBuilding(nearby.buildingKind);
            } else if (nearby.kind === 'monster') {
              setQuizState({
                mode: 'monster',
                monsterName: nearby.monsterName,
                monsterColor: nearby.monsterColor,
              });
            }
          }}
          className={`tactile-key fixed bottom-22 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border-b-4 text-white font-display text-base sm:text-lg font-extrabold shadow-2xl cursor-pointer animate-bounce ${
            nearby.kind === 'monster'
              ? 'bg-red-600 hover:bg-red-700 border-red-900'
              : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-900'
          }`}
        >
          {nearby.kind === 'monster' ? <Flame className="w-5 h-5" /> : <DoorOpen className="w-5 h-5" />}
          <span>{nearby.label}</span>
        </button>
      )}

      {/* Bottom Center Toolbar: Walk / Place / Remove / Car / Garage */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 max-w-[96vw]">
        {tool === 'place' && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/95 border-2 border-slate-200 shadow-lg">
            {BLOCK_PALETTE.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedColor(c.hex)}
                aria-label={c.label}
                className={`w-8 h-8 rounded-xl border-2 cursor-pointer transition-transform ${
                  selectedColor === c.hex ? 'border-slate-900 scale-110 shadow' : 'border-white/80'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}
        <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-white/95 border-2 border-slate-200 shadow-lg">
          <button
            type="button"
            onClick={() => setTool('walk')}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tool === 'walk' ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Move className="w-4 h-4" />
            <span className="hidden sm:inline">Gez</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('place')}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tool === 'place' ? 'bg-emerald-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Hammer className="w-4 h-4" />
            <span className="hidden sm:inline">Blok</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('remove')}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tool === 'remove' ? 'bg-red-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleCar}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              inCar ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-800 hover:bg-amber-100'
            }`}
          >
            <Car className="w-4 h-4" />
            <span className="hidden sm:inline">{inCar ? 'İn' : 'Araba'}</span>
          </button>
          {inCar && (
            <>
              <button
                type="button"
                onPointerDown={() => triggerNitroBurst(true)}
                onPointerUp={() => triggerNitroBurst(false)}
                onPointerLeave={() => triggerNitroBurst(false)}
                onPointerCancel={() => triggerNitroBurst(false)}
                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer touch-none ${
                  nitroActive ? 'bg-cyan-500 text-slate-950' : 'bg-sky-100 text-sky-900 hover:bg-sky-200'
                }`}
                title="Nitro (Shift)"
              >
                <Zap className="w-4 h-4" />
                <span className="hidden sm:inline">Nitro</span>
              </button>
              <button
                type="button"
                onClick={triggerHorn}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer"
                title="Korna (H)"
              >
                <Volume2 className="w-4 h-4" />
                <span className="hidden sm:inline">Korna</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={startRace}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              raceStatus !== 'idle' ? 'bg-rose-600 text-white' : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-900'
            }`}
            title={raceBestSec ? `En iyi: ${raceBestSec}s` : 'Mini Yarış Pisti'}
          >
            <Flag className="w-4 h-4" />
            <span className="hidden sm:inline">{raceStatus !== 'idle' ? 'Durdur' : 'Yarış'}</span>
          </button>
          <button
            type="button"
            onClick={startBuildContest}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              buildActive ? 'bg-orange-600 text-white' : 'bg-teal-100 hover:bg-teal-200 text-teal-900'
            }`}
            title={buildBest > 0 ? `En iyi: ${buildBest} blok` : '60sn Blok Yarışması'}
          >
            <Timer className="w-4 h-4" />
            <span className="hidden sm:inline">{buildActive ? `${buildTimeLeft}s` : '60sn'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('garage')}
            className="px-2.5 py-2 rounded-xl text-xs font-extrabold text-red-700 hover:bg-red-50 cursor-pointer"
            title="Araba Galerisi"
          >
            Galeri
          </button>
          {blockCount > 0 && (
            <button
              type="button"
              onClick={handleClearBlocks}
              aria-label="Blokları temizle"
              className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Mini Race Track / Build Contest Overlay */}
      {raceStatus === 'countdown' && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div className="px-10 py-6 rounded-3xl bg-slate-950/85 border-4 border-amber-400 text-amber-300 font-display text-6xl font-black shadow-2xl animate-pulse">
            {raceCountdown}
          </div>
        </div>
      )}
      {raceStatus === 'racing' && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-5 py-2 rounded-2xl bg-slate-950/85 border-2 border-sky-400 text-white text-sm font-extrabold shadow-xl">
          <span>Kapı: {raceCpIndex + 1}/6</span>
          <span className="text-amber-300 tabular-nums">{raceTimeSec.toFixed(1)}s</span>
          {raceBestSec !== null && <span className="text-emerald-300 text-xs">Rekor: {raceBestSec}s</span>}
        </div>
      )}
      {buildActive && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-5 py-2 rounded-2xl bg-orange-950/90 border-2 border-amber-400 text-white text-sm font-extrabold shadow-xl">
          <Timer className="w-4 h-4 text-amber-300" />
          <span className="tabular-nums">{buildTimeLeft}s</span>
          <span className="text-emerald-300">Blok: {buildPlaced}</span>
          {buildBest > 0 && <span className="text-amber-200 text-xs">Rekor: {buildBest}</span>}
        </div>
      )}

      {/* Bottom-Left Smartboard Touch Joystick */}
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
        className="fixed bottom-4 left-4 z-20 w-22 h-22 sm:w-26 sm:h-26 rounded-full bg-slate-900/35 border-2 border-white/75 flex items-center justify-center touch-none cursor-pointer"
        aria-label="Hareket kolu"
      >
        <div
          ref={joyKnobRef}
          className="w-10 h-10 rounded-full bg-white/95 border-2 border-blue-600 shadow-lg pointer-events-none"
        />
      </div>

      {/* Bottom-Right Jump / Founder Altitude Buttons */}
      {serbest.isAdmin && flyMode ? (
        <div className="fixed bottom-5 right-5 z-20 flex flex-col gap-2">
          <button
            type="button"
            onPointerDown={() => {
              flyVertBtnRef.current = 1;
            }}
            onPointerUp={() => {
              flyVertBtnRef.current = 0;
            }}
            onPointerLeave={() => {
              flyVertBtnRef.current = 0;
            }}
            onPointerCancel={() => {
              flyVertBtnRef.current = 0;
            }}
            className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-sky-500 hover:bg-sky-400 border-b-4 border-sky-800 text-white shadow-xl flex flex-col items-center justify-center font-extrabold text-[10px] cursor-pointer active:translate-y-0.5 touch-none"
            aria-label="Yukarı uç"
          >
            <ArrowUp className="w-5 h-5" />
            <span>Yukarı</span>
          </button>
          <button
            type="button"
            onPointerDown={() => {
              flyVertBtnRef.current = -1;
            }}
            onPointerUp={() => {
              flyVertBtnRef.current = 0;
            }}
            onPointerLeave={() => {
              flyVertBtnRef.current = 0;
            }}
            onPointerCancel={() => {
              flyVertBtnRef.current = 0;
            }}
            className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-900 text-white shadow-xl flex flex-col items-center justify-center font-extrabold text-[10px] cursor-pointer active:translate-y-0.5 touch-none"
            aria-label="Aşağı in"
          >
            <ArrowDown className="w-5 h-5" />
            <span>Aşağı</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onPointerDown={() => {
            jumpQueuedRef.current = true;
          }}
          className="fixed bottom-5 right-5 z-20 w-16 h-16 sm:w-19 sm:h-19 rounded-full bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-700 text-slate-900 shadow-xl flex flex-col items-center justify-center font-extrabold text-[11px] cursor-pointer active:translate-y-0.5"
          aria-label="Zıpla"
        >
          <ArrowUp className="w-5 h-5" />
          <span>Zıpla</span>
        </button>
      )}

      {/* Projected Live Remote Player Nameplates & Emote Bubbles */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {online.otherPlayers.map((rp) => (
          <div
            key={rp.uid}
            ref={(el) => {
              labelRefs.current.set(rp.uid, el);
            }}
            className="absolute top-0 left-0 flex flex-col items-center gap-0.5 whitespace-nowrap"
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

      {/* MODALS */}
      {activeModal === 'online' && (
        <OnlineRoomModal
          title="Serbest Dünya 3D"
          authReady={online.authReady}
          user={online.user}
          roomCode={online.roomCode}
          isHost={online.isHost}
          busy={online.busy}
          errorMsg={online.errorMsg}
          emailProviderDisabled={online.emailProviderDisabled}
          players={online.players}
          onSignIn={online.signIn}
          onLoginAsGuest={online.loginAsGuest}
          onLoginWithPassword={online.loginWithPassword}
          onRegisterWithPassword={online.registerWithPassword}
          onSendVerification={online.sendVerificationEmail}
          onRefreshAuth={online.refreshAuthUser}
          onSignOut={online.signOutUser}
          onCreateRoom={online.createRoom}
          onJoinRoom={online.joinRoom}
          onLeaveRoom={online.leaveRoom}
          onSendEmote={online.sendEmote}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* Real-Time Room Chat Panel */}
      {online.roomCode && online.user && !activeModal && !interiorBuilding && !quizState && (
        <RoomChatPanel
          roomCode={online.roomCode}
          currentUid={online.user.uid}
          messages={online.messages}
          onSendMessage={online.sendChatMessage}
          soundEnabled={settings.soundEnabled}
          bottomOffsetClass="bottom-32"
        />
      )}

      {activeModal === 'account' && (
        <AccountModal
          user={online.user}
          save={serbest.data}
          isAdmin={serbest.isAdmin}
          cloudStatus={serbest.cloudStatus}
          authBusy={serbest.authBusy || online.busy}
          authError={serbest.authError || online.errorMsg}
          emailProviderDisabled={false}
          onClearError={() => {
            serbest.setAuthError(null);
            online.setErrorMsg(null);
          }}
          onLoginAsGuest={async (nick) => {
            const ok = await online.loginAsGuest(nick);
            if (ok) flashToast(`Hoş geldin, ${nick.trim()}!`);
            return ok;
          }}
          onRegister={serbest.registerWithUsername}
          onLogin={serbest.loginWithUsername}
          onSendVerification={online.sendVerificationEmail}
          onRefreshAuth={online.refreshAuthUser}
          onLogout={online.signOutUser}
          onOpenAdmin={() => setActiveModal('admin')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'wardrobe' && (
        <WardrobeModal
          save={serbest.data}
          onSelect={(id) => {
            const res = serbest.buyOrEquipOutfit(id);
            if (res !== 'insufficient') playEquipSound(settings.soundEnabled);
            return res;
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'quests' && (
        <QuestsModal
          save={serbest.data}
          onClaim={(id) => {
            if (serbest.claimQuest(id)) {
              playCoinSound(settings.soundEnabled);
              flashToast('Görev ödülü alındı!');
            }
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'garage' && (
        <GarageModal
          save={serbest.data}
          onSelectCar={(id, priceCoins, pricePsm) => {
            const ok = serbest.buyOrSelectCar(id, priceCoins, pricePsm);
            if (ok !== 'insufficient') playEquipSound(settings.soundEnabled);
            return ok;
          }}
          onMountCar={() => {
            setInCar(true);
            playCarStartSound(settings.soundEnabled);
            serbest.trackQuest('q_car', 1);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'districts' && (
        <DistrictsModal
          save={serbest.data}
          onUnlock={(c, e) => {
            const ok = serbest.unlockNextDistrict(c, e);
            if (ok) {
              playLevelUpSound(settings.soundEnabled);
              setActiveModal(null);
              window.setTimeout(() => celebrateIslandUnlock(), 120);
              flashToast('Yeni ada açıldı! Havai fişek gösterisi başladı!');
            }
            return ok;
          }}
          onTeleport={(tx, tz, name) => {
            playTeleportSound(settings.soundEnabled);
            teleportRef.current?.(tx, tz);
            flashToast(`${name} bölgesine ışınlandın!`);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'admin' && (
        <AdminModal
          isAdmin={serbest.isAdmin}
          save={serbest.data}
          flyMode={flyMode}
          speedMult={speedMult}
          noclip={noclip}
          onToggleFly={() => {
            playWhooshSound(settings.soundEnabled);
            setFlyMode((prev) => {
              const next = !prev;
              flashToast(next ? 'Uçma modu AÇIK!' : 'Uçma modu KAPALI.');
              return next;
            });
          }}
          onSetSpeedMult={(m) => {
            playTapSound(settings.soundEnabled);
            setSpeedMult(m);
            flashToast(`Hız çarpanı: ${m}x`);
          }}
          onToggleNoclip={() => {
            playWhooshSound(settings.soundEnabled);
            setNoclip((prev) => {
              const next = !prev;
              flashToast(next ? 'Serbest geçiş AÇIK!' : 'Serbest geçiş KAPALI.');
              return next;
            });
          }}
          onTeleport={(tx, tz, label, ty) => {
            playTeleportSound(settings.soundEnabled);
            teleportRef.current?.(tx, tz, ty);
            if (typeof ty === 'number' && ty > 1) setFlyMode(true);
            flashToast(`${label} konumuna ışınlandın!`);
          }}
          onAddStats={(delta) => {
            if (serbest.adminAddStats(delta)) {
              if (delta.level || delta.unlockedDistrict) playLevelUpSound(settings.soundEnabled);
              else playCoinSound(settings.soundEnabled);
              flashToast('Kurucu eklemesi yapıldı!');
            }
          }}
          onSetStats={(patch) => {
            if (serbest.adminSetStats(patch)) {
              playLevelUpSound(settings.soundEnabled);
              flashToast('Değer güncellendi!');
            }
          }}
          onGrantResources={() => {
            if (serbest.adminGrantResources()) {
              playCoinSound(settings.soundEnabled);
              flashToast('Kurucu paketi eklendi!');
            }
          }}
          onUnlockAllOutfits={() => {
            if (serbest.adminUnlockAllOutfits()) {
              playLevelUpSound(settings.soundEnabled);
              flashToast('300 kıyafetin tamamı açıldı!');
            }
          }}
          onUnlockAllCars={() => {
            if (serbest.adminUnlockAllCars()) {
              playCarStartSound(settings.soundEnabled);
              flashToast('6 arabanın tamamı açıldı!');
            }
          }}
          onUnlockDistricts={() => {
            if (serbest.adminUnlockDistricts(5)) {
              playLevelUpSound(settings.soundEnabled);
              flashToast('+5 yeni şehir bölgesi açıldı!');
            }
          }}
          onSetTime={(m) => {
            playWhooshSound(settings.soundEnabled);
            setTimeMode(m);
            flashToast(`Zaman modu: ${m}`);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {interiorBuilding && (
        <BuildingInterior3D
          building={interiorBuilding}
          save={serbest.data}
          activeOutfit={activeOutfit}
          isNight={timeMode === 'night'}
          isAdmin={serbest.isAdmin}
          soundEnabled={settings.soundEnabled}
          customTitle={interiorCustom?.title}
          customWallColor={interiorCustom?.wallColor}
          isDistrictHouse={interiorCustom?.isDistrictHouse}
          onSleepMorning={() => {
            setTimeMode('day');
            serbest.grantReward({ coins: 8, eps: 2 });
            serbest.trackQuest('q_sleep', 1);
            playCoinSound(settings.soundEnabled);
            flashToast('Günaydın! Yatakta uyudun: +8 Altın · +2 EPS');
          }}
          onBounce={() => {
            serbest.grantReward({ coins: 1, xp: 1 });
          }}
          onOpenWardrobe={() => setActiveModal('wardrobe')}
          onOpenQuiz={() => setQuizState({ mode: 'solo' })}
          onOpenGarage={() => setActiveModal('garage')}
          onOpenQuests={() => setActiveModal('quests')}
          onOpenAdmin={() => setActiveModal('admin')}
          onHomeBonus={(r) => {
            serbest.grantReward(r);
            playCoinSound(settings.soundEnabled);
          }}
          onUpdateHouse={serbest.updateHouse}
          onExit={() => {
            setInteriorBuilding(null);
            setInteriorCustom(null);
          }}
        />
      )}

      {quizState && (
        <QuizArenaModal
          mode={quizState.mode}
          monsterName={quizState.monsterName}
          monsterColor={quizState.monsterColor}
          save={serbest.data}
          onReward={(r) => {
            serbest.grantReward(r);
            playCorrectSound(settings.soundEnabled, 1);
          }}
          onClose={() => setQuizState(null)}
        />
      )}
      <PatchNotesModal
        open={activeModal === 'patchNotes'}
        gameId="oyun-3"
        onClose={() => setActiveModal(null)}
      />

      {activeModal === 'fishing' && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-cyan-300 shadow-2xl p-5 text-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-extrabold text-lg text-cyan-900">
                <Fish className="w-5 h-5 text-cyan-600" />
                <span>İskele Balıkçılığı</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (fishTimerRef.current) window.clearTimeout(fishTimerRef.current);
                  setFishPhase('idle');
                  setActiveModal(null);
                }}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-cyan-50 border border-cyan-200 p-4 text-center space-y-2">
              <div className="text-xs font-bold text-cyan-700">Toplam Yakalanan Balık: {fishCount}</div>
              {fishPhase === 'idle' && (
                <p className="text-sm font-semibold text-slate-700">Oltayı suya at, şamandıra sallanınca hızlıca çek!</p>
              )}
              {fishPhase === 'waiting' && (
                <p className="text-sm font-extrabold text-sky-700 animate-pulse">Bekleniyor... Balık yaklaşıyor...</p>
              )}
              {fishPhase === 'bite' && (
                <p className="text-lg font-black text-rose-600 animate-bounce">ŞİMDİ ÇEK!</p>
              )}
              {fishPhase === 'caught' && lastFish && (
                <div className="space-y-0.5">
                  <div className="text-base font-black text-emerald-700">{lastFish.name}</div>
                  <div className="text-xs font-bold text-amber-700">+{lastFish.coins} Altın · +{lastFish.xp} XP</div>
                </div>
              )}
            </div>
            {fishPhase === 'bite' ? (
              <button
                type="button"
                onClick={reelInFish}
                className="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-base cursor-pointer shadow-md"
              >
                OLTAYI ÇEK!
              </button>
            ) : (
              <button
                type="button"
                onClick={castFishingRod}
                disabled={fishPhase === 'waiting'}
                className={`w-full py-3 rounded-2xl font-extrabold text-sm cursor-pointer ${
                  fishPhase === 'waiting'
                    ? 'bg-slate-200 text-slate-500 cursor-wait'
                    : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                }`}
              >
                {fishPhase === 'waiting' ? 'Olta Suda...' : 'Olta At'}
              </button>
            )}
          </div>
        </div>
      )}

      {activeModal === 'blueprints' && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border-2 border-amber-300 shadow-2xl p-5 text-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-extrabold text-lg text-amber-900">
                <Save className="w-5 h-5 text-amber-600" />
                <span>Blok Eseri Şemaları</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={blueprintName}
                onChange={(e) => setBlueprintName(e.target.value)}
                placeholder="Eser adı (ör: Kale, Ev)"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={saveCurrentBlueprint}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Kaydet ({blockCount})
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-2">
              {blueprints.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-6">Henüz kayıtlı blok eserin yok.</div>
              ) : (
                blueprints.map((bp) => (
                  <div
                    key={bp.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">{bp.name}</div>
                      <div className="text-[11px] text-slate-500">{bp.blocks.length} blok</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadBlueprint(bp)}
                        className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Yükle
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlueprint(bp.id)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
