import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Coins,
  Hammer,
  ShoppingBag,
  Sparkles,
  User,
  ScrollText,
  X,
  Hand,
  Keyboard,
  Volume2,
  VolumeX,
  Check,
  Lock,
  Settings,
  Compass,
  RotateCcw,
  Trophy,
  Heart,
  Snowflake,
  Flame,
  ArrowDown,
  ArrowUp,
  Crown,
  Feather,
  FlaskConical,
  Gift,
  PawPrint,
  Shield,
  Swords,
  Wifi,
} from 'lucide-react';
import type { GameSettings } from '../../types/game';
import { FpsCounter } from '../common/FpsCounter';
import { PatchNotesModal } from '../common/PatchNotesModal';
import { apiFetch } from '../../lib/appAuth';
import {
  GRADE_UNITS,
  SCHOOL_STAGES,
  formatSelectedUnitsSummary,
  getGradeLabel,
  getStageForGrade,
  type GradeId,
  type SchoolStage,
} from '../../types/curriculum';
import {
  ACHIEVEMENTS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  PETS,
  PLAYER_SKILLS,
  POTIONS,
  RPG_WORLDS,
  SHOP_ITEMS,
  buildQuest,
  computeHeroStats,
  getEnemiesForWorld,
  xpNeededForLevel,
  type HeroGender,
  type PotionId,
  type RpgEnemyTemplate,
  type RpgHeroSave,
} from '../../types/rpg';
import { loadRpgHero, resetRpgHero, saveRpgHero } from '../../utils/rpgStorage';
import {
  playChestOpenSound,
  playCoinSound,
  playEquipSound,
  playLevelUpSound,
  playTapSound,
  playTeleportSound,
  playVictorySound,
  playWhooshSound,
} from '../../utils/sound';
import { CuteHeroSprite, CutePetSprite } from './CuteSprite';
import { DailyAchievementsModal } from './DailyAchievementsModal';
import { ElderDialoguePanel } from './ElderDialoguePanel';
import { PortalModal } from './PortalModal';
import { RpgBattleModal } from './RpgBattleModal';
import {
  SayiKralligiWorld3D,
  type GraphicsQuality,
  type NearbyTargetInfo,
} from './world3d/SayiKralligiWorld3D';
import { useOnlineRoom } from '../../hooks/useOnlineRoom';
import { OnlineRoomModal } from '../online/OnlineRoomModal';
import { RoomChatPanel } from '../online/RoomChatPanel';
import { RpgAccountModal, RpgAdminModal } from './RpgAccountAdminModals';
import { ShopInterior3D, type ShopDepartment } from './ShopInterior3D';

const RPG_GFX_STORAGE_KEY = 'sayi_arenasi_rpg_gfx_v1';
const RPG_DAILY_CHEST_KEY = 'rpg_daily_chest_v1';
const RPG_WORLD_CHESTS_KEY = 'rpg_world_chests_v1';

function loadClaimedWorldChests(): number[] {
  try {
    const raw = window.localStorage.getItem(RPG_WORLD_CHESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function isDailyChestClaimedToday(): boolean {
  try {
    return window.localStorage.getItem(RPG_DAILY_CHEST_KEY) === getTodayDateKey();
  } catch {
    return false;
  }
}

function loadInitialGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(RPG_GFX_STORAGE_KEY);
    if (saved === 'fast' || saved === 'high') return saved;
  } catch {
    // ignore storage errors
  }
  return 'fast';
}

interface SayiKralligiGameProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onBackToLauncher: () => void;
}

export function SayiKralligiGame({
  settings,
  onUpdateSettings,
  onBackToLauncher,
}: SayiKralligiGameProps) {
  const [hero, setHero] = useState<RpgHeroSave>(() => loadRpgHero());
  const heroLatestRef = useRef<RpgHeroSave>(hero);
  heroLatestRef.current = hero;

  const [showCreator, setShowCreator] = useState<boolean>(() => !loadRpgHero().created);
  const [creatorStage, setCreatorStage] = useState<SchoolStage>(() =>
    getStageForGrade(loadRpgHero().grade)
  );

  // World UI state
  const [nearbyTarget, setNearbyTarget] = useState<NearbyTargetInfo | null>(null);
  const [activeBattle, setActiveBattle] = useState<RpgEnemyTemplate | null>(null);
  const [questDialogOpen, setQuestDialogOpen] = useState(false);
  const [shopInteriorOpen, setShopInteriorOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopDepartment>('armor');
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [dailyChestOpen, setDailyChestOpen] = useState(false);
  const [dailyChestClaimed, setDailyChestClaimed] = useState<boolean>(() => isDailyChestClaimedToday());
  const [dailyChestReward, setDailyChestReward] = useState<{ coins: number; xp: number; hpPotions: number; freezePotions: number } | null>(null);
  const [claimedWorldChests, setClaimedWorldChests] = useState<number[]>(() => loadClaimedWorldChests());
  const [forgeOpen, setForgeOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);
  const [gearUpgrade, setGearUpgrade] = useState<{ weapon: number; armor: number }>(() => {
    try {
      const raw = window.localStorage.getItem('rpg_gear_upgrade_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          weapon: Math.min(5, Math.max(0, Number(parsed.weapon) || 0)),
          armor: Math.min(5, Math.max(0, Number(parsed.armor) || 0)),
        };
      }
    } catch {
      // ignore
    }
    return { weapon: 0, armor: 0 };
  });
  const [bestiaryClaims, setBestiaryClaims] = useState<number[]>(() => {
    try {
      const raw = window.localStorage.getItem('rpg_bestiary_claims_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });
  const [titlesOpen, setTitlesOpen] = useState(false);
  const [activeTitle, setActiveTitle] = useState<string>(() => {
    try {
      return window.localStorage.getItem('rpg_title_v1') || 'Çaylak';
    } catch {
      return 'Çaylak';
    }
  });
  const [boostUntil, setBoostUntil] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('rpg_boost_until_v1')) || 0;
    } catch {
      return 0;
    }
  });
  const [boostTick, setBoostTick] = useState(0);
  const [bossRushActive, setBossRushActive] = useState(false);
  const [bossRushStreak, setBossRushStreak] = useState(0);
  const [bossRushBest, setBossRushBest] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('rpg_boss_rush_best_v1')) || 0;
    } catch {
      return 0;
    }
  });
  const [rpgSettingsOpen, setRpgSettingsOpen] = useState(false);

  useEffect(() => {
    if (boostUntil <= Date.now()) return;
    const id = window.setInterval(() => setBoostTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [boostUntil]);

  const boostRemainingSec = Math.max(0, Math.ceil((boostUntil - Date.now()) / 1000));
  void boostTick;
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [portalFlashing, setPortalFlashing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [flyMode, setFlyMode] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4 | 8>(1);
  const [noclip, setNoclip] = useState(false);
  const flyVertRef = useRef(0);
  const teleportRef = useRef<((x: number, z: number, y?: number) => void) | null>(null);
  const lastCloudUidRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() =>
    loadInitialGraphicsQuality()
  );

  const online = useOnlineRoom('sayi_kralligi', {
    displayName: hero.name || 'Kahraman',
    gender: hero.gender,
    hairStyle: hero.hairStyle,
    hairColor: hero.hairColor,
    outfitColor: hero.outfitColor,
    worldId: hero.currentWorld,
  });

  const isAdmin = Boolean(online.user?.isFounder);

  // Sync RPG Hero from built-in server when signed into a password account
  useEffect(() => {
    const u = online.user;
    if (!u || u.isAnonymous) {
      lastCloudUidRef.current = null;
      setCloudStatus('local');
      if (!u?.isFounder) {
        setFlyMode(false);
        setSpeedMult(1);
        setNoclip(false);
      }
      return;
    }
    if (lastCloudUidRef.current === u.uid) return;
    lastCloudUidRef.current = u.uid;
    let cancelled = false;
    setCloudStatus('syncing');
    void apiFetch<{ rpgProfile: Partial<RpgHeroSave> | null }>('/api/rpg-profile').then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setCloudStatus('error');
        return;
      }
      const remote = res.data.rpgProfile;
      if (remote && typeof remote === 'object' && remote.created) {
        const merged: RpgHeroSave = {
          ...heroLatestRef.current,
          ...remote,
          potions: {
            ...heroLatestRef.current.potions,
            ...(remote.potions ?? {}),
          },
        };
        heroLatestRef.current = merged;
        saveRpgHero(merged);
        setHero(merged);
        setShowCreator(false);
      }
      setCloudStatus('synced');
    });
    return () => {
      cancelled = true;
    };
  }, [online.user]);

  // Global G hotkey to toggle Kurucu Paneli (Ywf067 only)
  useEffect(() => {
    if (!isAdmin) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (typeof e.key !== 'string') return;
      if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setAdminModalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAdmin]);

  const handleSetGraphicsQuality = (q: GraphicsQuality) => {
    setGraphicsQuality(q);
    try {
      window.localStorage.setItem(RPG_GFX_STORAGE_KEY, q);
    } catch {
      // ignore storage errors
    }
    playTapSound(settings.soundEnabled);
    flashToast(
      q === 'fast'
        ? 'FPS Boost (Akıcı Tahta Modu) açıldı!'
        : 'Yüksek Kalite (Gölge & Yansıma) açıldı!'
    );
  };

  // Virtual joystick refs & knob state
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyCenterRef = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const updateHero = useCallback((updater: (prev: RpgHeroSave) => RpgHeroSave) => {
    setHero((prev) => {
      const next = updater(prev);
      heroLatestRef.current = next;
      saveRpgHero(next);
      if (online.user && !online.user.isAnonymous) {
        if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
        setCloudStatus('syncing');
        cloudSaveTimerRef.current = setTimeout(() => {
          void apiFetch('/api/rpg-profile', {
            method: 'PUT',
            body: JSON.stringify(heroLatestRef.current),
          }).then((res) => {
            setCloudStatus(res.ok ? 'synced' : 'error');
          });
        }, 550);
      }
      return next;
    });
  }, [online.user]);

  // Auto-save whenever leaving the window or closing the desktop app
  useEffect(() => {
    const flushSave = () => {
      saveRpgHero(heroLatestRef.current);
    };
    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('pagehide', flushSave);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('pagehide', flushSave);
      flushSave();
    };
  }, []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const handleClaimDailyChest = useCallback(() => {
    if (dailyChestClaimed) return;
    const rewardCoins = 220 + hero.level * 35;
    const rewardXp = 120 + hero.level * 25;
    const hpPotions = 2;
    const freezePotions = 1;
    try {
      window.localStorage.setItem(RPG_DAILY_CHEST_KEY, getTodayDateKey());
    } catch {
      // ignore storage errors
    }
    setDailyChestClaimed(true);
    setDailyChestReward({ coins: rewardCoins, xp: rewardXp, hpPotions, freezePotions });
    playChestOpenSound(settings.soundEnabled);
    updateHero((prev) => {
      let nextXp = prev.xp + rewardXp;
      let nextLevel = prev.level;
      let nextSp = prev.skillPoints;
      while (nextXp >= xpNeededForLevel(nextLevel)) {
        nextXp -= xpNeededForLevel(nextLevel);
        nextLevel += 1;
        nextSp += 1;
      }
      return {
        ...prev,
        coins: prev.coins + rewardCoins,
        xp: nextXp,
        level: nextLevel,
        skillPoints: nextSp,
        potions: {
          ...prev.potions,
          potion_hp: (prev.potions.potion_hp ?? 0) + hpPotions,
          potion_freeze: (prev.potions.potion_freeze ?? 0) + freezePotions,
        },
      };
    });
    flashToast(`Günlük sandık açıldı! +${rewardCoins} Altın, +${rewardXp} XP`);
  }, [dailyChestClaimed, flashToast, hero.level, settings.soundEnabled, updateHero]);

  const worldChestClaimed = claimedWorldChests.includes(hero.currentWorld);
  const handleClaimWorldChest = useCallback(() => {
    const wId = hero.currentWorld;
    if (claimedWorldChests.includes(wId)) return;
    const rewardCoins = 80 + wId * 18;
    const rewardXp = 45 + wId * 10;
    const nextClaimed = [...claimedWorldChests, wId];
    setClaimedWorldChests(nextClaimed);
    try {
      window.localStorage.setItem(RPG_WORLD_CHESTS_KEY, JSON.stringify(nextClaimed));
    } catch {
      // ignore storage errors
    }
    playChestOpenSound(settings.soundEnabled);
    updateHero((prev) => {
      let nextXp = prev.xp + rewardXp;
      let nextLevel = prev.level;
      let nextSp = prev.skillPoints;
      while (nextXp >= xpNeededForLevel(nextLevel)) {
        nextXp -= xpNeededForLevel(nextLevel);
        nextLevel += 1;
        nextSp += 1;
      }
      return {
        ...prev,
        coins: prev.coins + rewardCoins,
        xp: nextXp,
        level: nextLevel,
        skillPoints: nextSp,
      };
    });
    flashToast(`${wId}. Dünya Hazinesi! +${rewardCoins} Altın · +${rewardXp} XP`);
  }, [claimedWorldChests, flashToast, hero.currentWorld, settings.soundEnabled, updateHero]);

  const currentWorld = useMemo(
    () => RPG_WORLDS.find((w) => w.id === hero.currentWorld) ?? RPG_WORLDS[0],
    [hero.currentWorld]
  );

  const worldEnemies = useMemo(
    () => getEnemiesForWorld(currentWorld).filter((e) => !hero.defeatedEnemyIds.includes(e.id)),
    [currentWorld, hero.defeatedEnemyIds]
  );
  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const xpNeed = xpNeededForLevel(hero.level);
  const unitSummary = formatSelectedUnitsSummary(hero.grade, hero.selectedUnits);
  const questReady = hero.quest.progress >= hero.quest.targetCount;
  const readyBadgeCount = useMemo(() => {
    const dReady = hero.dailyQuests.filter((q) => !q.claimed && q.progress >= q.target).length;
    const aReady = ACHIEVEMENTS.filter(
      (a) => !hero.claimedAchievements.includes(a.id) && a.check(hero)
    ).length;
    return dReady + aReady;
  }, [hero]);

  const anyModalOpen = Boolean(
    showCreator ||
      activeBattle ||
      questDialogOpen ||
      shopInteriorOpen ||
      shopOpen ||
      skillsOpen ||
      dailyModalOpen ||
      portalOpen ||
      rpgSettingsOpen ||
      patchNotesOpen ||
      onlineModalOpen ||
      accountModalOpen ||
      adminModalOpen
  );

  const handleSelectTarget = useCallback(
    (target: NearbyTargetInfo) => {
      if (anyModalOpen) return;
      playTapSound(settings.soundEnabled);
      if (target.kind === 'elder') setQuestDialogOpen(true);
      else if (target.kind === 'shop') setShopInteriorOpen(true);
      else if (target.kind === 'portal') setPortalOpen(true);
      else if (target.kind === 'enemy' && target.enemy) setActiveBattle(target.enemy);
    },
    [anyModalOpen, settings.soundEnabled]
  );

  const handlePositionCommit = useCallback((x: number, z: number) => {
    const next = { ...heroLatestRef.current, lastX: x, lastZ: z };
    heroLatestRef.current = next;
    saveRpgHero(next);
  }, []);

  // Virtual Smartboard Joystick handlers
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyCenterRef.current) return;
    const dx = cx - joyCenterRef.current.x;
    const dy = cy - joyCenterRef.current.y;
    const maxR = 46;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyKnob({ x: kx, y: ky });
    joyVecRef.current = { x: kx / maxR, y: ky / maxR };
  };

  const handleJoyEnd = () => {
    joyCenterRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const handleBattleWin = (rewards: { xp: number; coins: number; sp: number; isBoss: boolean }) => {
    const foughtEnemyId = activeBattle?.id;
    const foughtWorldId = activeBattle?.worldId ?? hero.currentWorld;
    const mult = boostUntil > Date.now() ? 2 : 1;
    const finalXp = rewards.xp * mult;
    const finalCoins = rewards.coins * mult;
    setActiveBattle(null);

    if (bossRushActive && rewards.isBoss) {
      const nextStreak = bossRushStreak + 1;
      setBossRushStreak(nextStreak);
      if (nextStreak > bossRushBest) {
        setBossRushBest(nextStreak);
        try {
          window.localStorage.setItem('rpg_boss_rush_best_v1', String(nextStreak));
        } catch {
          // ignore
        }
      }
      const nextWorldId = Math.min(RPG_WORLDS.length, foughtWorldId + 1);
      const nextWorld = RPG_WORLDS.find((w) => w.id === nextWorldId) ?? RPG_WORLDS[0];
      const nextBoss = getEnemiesForWorld(nextWorld).find((e) => e.isBoss);
      if (nextBoss && nextStreak < 10) {
        window.setTimeout(() => {
          setActiveBattle(nextBoss);
          flashToast(`Boss Rush Seri: ${nextStreak}! Sıradaki: ${nextBoss.name}`);
        }, 450);
      } else {
        setBossRushActive(false);
        flashToast(`Boss Rush Tamamlandı! Seri: ${nextStreak}`);
      }
    }

    updateHero((prev) => {
      let xp = prev.xp + finalXp;
      let level = prev.level;
      let leveledUp = false;
      while (xp >= xpNeededForLevel(level)) {
        xp -= xpNeededForLevel(level);
        level += 1;
        leveledUp = true;
      }

      const nextQuest = { ...prev.quest };
      if (!nextQuest.claimed) {
        if (nextQuest.targetType === 'boss' && rewards.isBoss) {
          nextQuest.progress = Math.min(nextQuest.targetCount, nextQuest.progress + 1);
        } else if (nextQuest.targetType === 'monster' && !rewards.isBoss) {
          nextQuest.progress = Math.min(nextQuest.targetCount, nextQuest.progress + 1);
        }
      }

      let nextUnlocked = prev.unlockedWorld;
      let nextDefeatedBoss = prev.defeatedBossWorlds;
      let unlockedNewWorld = false;

      if (rewards.isBoss) {
        if (!nextDefeatedBoss.includes(foughtWorldId)) {
          nextDefeatedBoss = [...nextDefeatedBoss, foughtWorldId];
        }
        if (foughtWorldId >= nextUnlocked && foughtWorldId < RPG_WORLDS.length) {
          nextUnlocked = foughtWorldId + 1;
          unlockedNewWorld = true;
        }
      }

      if (unlockedNewWorld) {
        playLevelUpSound(settings.soundEnabled);
        const nw = RPG_WORLDS.find((w) => w.id === nextUnlocked);
        flashToast(`Yeni Dünya Açıldı: ${nextUnlocked}. ${nw?.name ?? ''}! Portaldan gidebilirsin!`);
      } else if (leveledUp) {
        playLevelUpSound(settings.soundEnabled);
        flashToast(`Seviye Atladın! Artık Seviye ${level} oldun!`);
      } else if (rewards.sp > 0) {
        playVictorySound(settings.soundEnabled);
        flashToast(`Boss yenildi! +${rewards.sp} Özel Yetenek Puanı kazandın!`);
      } else {
        playCoinSound(settings.soundEnabled);
        flashToast(`+${finalXp} XP · +${finalCoins} Altın kazandın!${mult === 2 ? ' (2×)' : ''}`);
      }

      const nextDailyQuests = prev.dailyQuests.map((dq) => {
        if (dq.claimed) return dq;
        if (dq.kind === 'win') {
          return { ...dq, progress: Math.min(dq.target, dq.progress + 1) };
        }
        if (dq.kind === 'boss' && rewards.isBoss) {
          return { ...dq, progress: Math.min(dq.target, dq.progress + 1) };
        }
        if (dq.kind === 'coins') {
          return { ...dq, progress: Math.min(dq.target, dq.progress + finalCoins) };
        }
        return dq;
      });

      const nextDefeatedEnemies =
        foughtEnemyId && !prev.defeatedEnemyIds.includes(foughtEnemyId)
          ? [...prev.defeatedEnemyIds, foughtEnemyId]
          : prev.defeatedEnemyIds;

      return {
        ...prev,
        level,
        xp,
        coins: prev.coins + finalCoins,
        skillPoints: prev.skillPoints + rewards.sp,
        monstersDefeated: prev.monstersDefeated + (rewards.isBoss ? 0 : 1),
        bossesDefeated: prev.bossesDefeated + (rewards.isBoss ? 1 : 0),
        unlockedWorld: nextUnlocked,
        defeatedBossWorlds: nextDefeatedBoss,
        defeatedEnemyIds: nextDefeatedEnemies,
        quest: nextQuest,
        dailyQuests: nextDailyQuests,
      };
    });
  };

  const claimQuest = () => {
    if (hero.quest.progress < hero.quest.targetCount) return;
    playVictorySound(settings.soundEnabled);
    updateHero((prev) => {
      let xp = prev.xp + prev.quest.xpReward;
      let level = prev.level;
      while (xp >= xpNeededForLevel(level)) {
        xp -= xpNeededForLevel(level);
        level += 1;
      }
      const unitWord = formatSelectedUnitsSummary(prev.grade, prev.selectedUnits);
      const nextChapter = prev.quest.chapter + 1;
      const wName = RPG_WORLDS.find((w) => w.id === prev.currentWorld)?.name;
      return {
        ...prev,
        level,
        xp,
        coins: prev.coins + prev.quest.coinReward,
        skillPoints: prev.skillPoints + prev.quest.spReward,
        quest: buildQuest(nextChapter, unitWord, wName),
      };
    });
    flashToast('Görev ödülü alındı! Bilge Dede yeni görev verdi.');
    setQuestDialogOpen(false);
  };

  const travelToWorld = (worldId: number) => {
    if (worldId > hero.unlockedWorld) return;
    playTeleportSound(settings.soundEnabled);
    setPortalOpen(false);
    setPortalFlashing(true);
    window.setTimeout(() => setPortalFlashing(false), 680);
    updateHero((prev) => ({
      ...prev,
      currentWorld: worldId,
      lastX: -3.5,
      lastZ: 1.5,
    }));
    const w = RPG_WORLDS.find((item) => item.id === worldId);
    if (w) flashToast(`${w.id}. Dünya: ${w.name} diyarına ışınlandın!`);
  };

  const buyOrEquipItem = (itemId: string) => {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    const owned = hero.ownedItems.includes(itemId);
    if (!owned && hero.coins < item.price) {
      flashToast('Yeterli altının yok! Canavar yenerek altın kazan.');
      return;
    }
    playEquipSound(settings.soundEnabled);
    updateHero((prev) => {
      const nextOwned = owned ? prev.ownedItems : [...prev.ownedItems, itemId];
      const nextCoins = owned ? prev.coins : prev.coins - item.price;
      return {
        ...prev,
        coins: nextCoins,
        ownedItems: nextOwned,
        equippedOutfit: item.slot === 'outfit' ? itemId : prev.equippedOutfit,
        equippedHat: item.slot === 'hat' ? itemId : prev.equippedHat,
        equippedWeapon: item.slot === 'weapon' ? itemId : prev.equippedWeapon,
      };
    });
    flashToast(owned ? `${item.name} giyildi!` : `${item.name} satın alındı ve giyildi!`);
  };

  const unlockSkill = (skillId: string) => {
    const sk = PLAYER_SKILLS.find((s) => s.id === skillId);
    if (!sk || hero.unlockedSkills.includes(skillId)) return;
    if (hero.skillPoints < sk.costSp) {
      flashToast('Yeterli Yetenek Puanın yok! Boss yenerek kazanabilirsin.');
      return;
    }
    playVictorySound(settings.soundEnabled);
    updateHero((prev) => ({
      ...prev,
      skillPoints: prev.skillPoints - sk.costSp,
      unlockedSkills: [...prev.unlockedSkills, skillId],
    }));
    flashToast(`${sk.name} yeteneği açıldı!`);
  };

  const buyOrEquipPet = (petId: string) => {
    const pet = PETS.find((p) => p.id === petId);
    if (!pet) return;
    const owned = hero.ownedPets.includes(petId);
    if (!owned && hero.coins < pet.price) {
      flashToast('Yeterli altının yok! Canavar yenerek altın kazan.');
      return;
    }
    playEquipSound(settings.soundEnabled);
    updateHero((prev) => ({
      ...prev,
      coins: owned ? prev.coins : prev.coins - pet.price,
      ownedPets: owned ? prev.ownedPets : [...prev.ownedPets, petId],
      equippedPet: prev.equippedPet === petId ? null : petId,
    }));
    flashToast(
      hero.equippedPet === petId
        ? `${pet.name} dinlenmeye çekildi.`
        : owned
        ? `${pet.name} artık seninle yürüyor!`
        : `${pet.name} satın alındı ve yanına geldi!`
    );
  };

  const buyPotion = (potId: PotionId) => {
    const pot = POTIONS.find((p) => p.id === potId);
    if (!pot) return;
    if (hero.coins < pot.price) {
      flashToast('Yeterli altının yok!');
      return;
    }
    playCoinSound(settings.soundEnabled);
    updateHero((prev) => ({
      ...prev,
      coins: prev.coins - pot.price,
      potions: {
        ...prev.potions,
        [potId]: (prev.potions[potId] ?? 0) + 1,
      },
    }));
    flashToast(`${pot.name} çantana eklendi!`);
  };

  const handleUsePotion = (potId: PotionId) => {
    playEquipSound(settings.soundEnabled);
    updateHero((prev) => ({
      ...prev,
      potions: {
        ...prev.potions,
        [potId]: Math.max(0, (prev.potions[potId] ?? 0) - 1),
      },
    }));
  };

  const claimDailyQuest = (questId: string) => {
    const dq = hero.dailyQuests.find((q) => q.id === questId);
    if (!dq || dq.claimed || dq.progress < dq.target) return;
    playVictorySound(settings.soundEnabled);
    updateHero((prev) => {
      let xp = prev.xp + dq.xpReward;
      let level = prev.level;
      while (xp >= xpNeededForLevel(level)) {
        xp -= xpNeededForLevel(level);
        level += 1;
      }
      return {
        ...prev,
        level,
        xp,
        coins: prev.coins + dq.coinReward,
        dailyQuests: prev.dailyQuests.map((item) =>
          item.id === questId ? { ...item, claimed: true } : item
        ),
      };
    });
    flashToast(`Günlük görev ödülü alındı: +${dq.xpReward} XP · +${dq.coinReward} Altın!`);
  };

  const claimAchievement = (achId: string) => {
    const ach = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!ach || hero.claimedAchievements.includes(achId) || !ach.check(hero)) return;
    playVictorySound(settings.soundEnabled);
    updateHero((prev) => ({
      ...prev,
      coins: prev.coins + ach.coinReward,
      claimedAchievements: [...prev.claimedAchievements, achId],
    }));
    flashToast(`Başarım ödülü: +${ach.coinReward} Altın!`);
  };

  const toggleUnit = (unitId: string) => {
    playTapSound(settings.soundEnabled);
    updateHero((prev) => {
      const exists = prev.selectedUnits.includes(unitId);
      const nextUnits = exists
        ? prev.selectedUnits.filter((u) => u !== unitId)
        : [...prev.selectedUnits, unitId];
      return { ...prev, selectedUnits: nextUnits };
    });
  };

  const handleResetGame = () => {
    playTapSound(settings.soundEnabled);
    const fresh = resetRpgHero();
    heroLatestRef.current = fresh;
    setHero(fresh);
    setConfirmReset(false);
    setRpgSettingsOpen(false);
    setCreatorStage(getStageForGrade(fresh.grade));
    setShowCreator(true);
    flashToast('Oyun sıfırlandı! Yeni karakterini oluştur.');
  };

  const handleExit = () => {
    saveRpgHero(heroLatestRef.current);
    onBackToLauncher();
  };

  // ====================================================
  // CHARACTER CREATOR (with Kız / Erkek Gender Picker!)
  // ====================================================
  if (showCreator) {
    const stageDef = SCHOOL_STAGES.find((s) => s.id === creatorStage) ?? SCHOOL_STAGES[2];
    const unitsForGrade = GRADE_UNITS[hero.grade];

    return (
      <div className="math-board-bg min-h-screen flex flex-col">
        <header className="w-full border-b border-slate-200 bg-white px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Oyun Merkezi</span>
          </button>
          <span className="font-display text-xl font-extrabold text-slate-900">
            Sayı Krallığı 3D
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setAccountModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-b-2 text-xs sm:text-sm font-extrabold text-white cursor-pointer ${
                online.user?.isFounder
                  ? 'bg-amber-500 border-amber-700 text-slate-950'
                  : online.user
                  ? 'bg-emerald-600 border-emerald-800'
                  : 'bg-blue-700 hover:bg-blue-800 border-blue-900'
              }`}
            >
              {online.user?.isFounder ? <Crown className="w-4 h-4" /> : <User className="w-4 h-4" />}
              <span>{online.user ? online.user.displayName : 'Hesap'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setOnlineModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-b-2 text-xs sm:text-sm font-extrabold text-white cursor-pointer ${
                online.roomCode
                  ? 'bg-emerald-600 border-emerald-800'
                  : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-900'
              }`}
            >
              <Wifi className="w-4 h-4" />
              <span>{online.roomCode ? `${online.roomCode} (${online.players.length})` : 'Çevrimiçi'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  inputMode: settings.inputMode === 'touch' ? 'desktop' : 'touch',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
            >
              {settings.inputMode === 'touch' ? (
                <>
                  <Hand className="w-4 h-4 text-blue-700" />
                  <span className="hidden sm:inline">Joystick</span>
                </>
              ) : (
                <>
                  <Keyboard className="w-4 h-4 text-blue-700" />
                  <span className="hidden sm:inline">Klavye</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Cute Preview */}
          <div className="lg:col-span-4 rounded-3xl bg-gradient-to-b from-sky-100 via-emerald-50 to-emerald-100 border-2 border-slate-200 p-6 flex flex-col items-center text-center gap-4">
            <div className="font-display text-2xl font-extrabold text-slate-900">
              {hero.name.trim() || 'Kahraman'}
            </div>
            <CuteHeroSprite
              gender={hero.gender}
              hairStyle={hero.hairStyle}
              hairColor={hero.hairColor}
              outfitColor={hero.outfitColor}
              equippedOutfit={hero.equippedOutfit}
              equippedHat={hero.equippedHat}
              equippedWeapon={hero.equippedWeapon}
              size={165}
            />
            <div className="text-sm font-semibold text-slate-700">
              {hero.gender === 'girl' ? 'Kız' : 'Erkek'} · {getGradeLabel(hero.grade)} · {unitSummary}
            </div>
            <div className="w-full pt-3 border-t border-emerald-200/80 grid grid-cols-3 gap-2 text-xs font-bold tabular-nums text-slate-700">
              <div>Can: {stats.maxHp}</div>
              <div>Güç: {stats.atk}</div>
              <div>Dünya: {hero.unlockedWorld}/{RPG_WORLDS.length}</div>
            </div>
          </div>

          {/* Customization Form */}
          <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col gap-6">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-slate-900">
                3D Karakterini Oluştur
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Kız veya erkek karakterini seç; ismini, saçını, rengini ve sınıfını belirle.
              </p>
            </div>

            {/* Gender Picker */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-slate-900">Karakter Türü</span>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'girl', label: 'Kız Kahraman', color: 'border-rose-600 bg-rose-50 text-rose-950' },
                    { id: 'boy', label: 'Erkek Kahraman', color: 'border-blue-700 bg-blue-50 text-blue-950' },
                  ] as { id: HeroGender; label: string; color: string }[]
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      playTapSound(settings.soundEnabled);
                      updateHero((prev) => ({
                        ...prev,
                        gender: g.id,
                        hairStyle:
                          g.id === 'girl' && prev.hairStyle === 'short'
                            ? 'long'
                            : g.id === 'boy' && (prev.hairStyle === 'buns' || prev.hairStyle === 'ponytail')
                            ? 'short'
                            : prev.hairStyle,
                      }));
                    }}
                    className={`tactile-key py-3.5 px-4 rounded-2xl border-2 font-display text-base font-extrabold cursor-pointer ${
                      hero.gender === g.id
                        ? g.color
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-slate-900">Karakter İsmi</span>
              <input
                type="text"
                maxLength={18}
                value={hero.name}
                onChange={(e) => updateHero((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Örn: Yusuf veya Elif"
                className="h-12 rounded-xl border-2 border-slate-200 px-4 text-base font-bold text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-slate-900">Saç Modeli</span>
              <div className="flex flex-wrap gap-2">
                {HAIR_STYLES.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => updateHero((prev) => ({ ...prev, hairStyle: hs.id }))}
                    className={`px-4 py-2 rounded-xl border-2 text-sm font-bold cursor-pointer ${
                      hero.hairStyle === hs.id
                        ? 'border-blue-700 bg-blue-50 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {hs.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-bold text-slate-900">Saç Rengi</span>
                <div className="flex flex-wrap gap-2">
                  {HAIR_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateHero((prev) => ({ ...prev, hairColor: c.hex }))}
                      aria-label={c.label}
                      className={`w-10 h-10 rounded-full border-[3px] cursor-pointer transition-transform ${
                        hero.hairColor === c.hex ? 'border-slate-900 scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-bold text-slate-900">Kıyafet Rengi</span>
                <div className="flex flex-wrap gap-2">
                  {OUTFIT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateHero((prev) => ({ ...prev, outfitColor: c.hex }))}
                      aria-label={c.label}
                      className={`w-10 h-10 rounded-full border-[3px] cursor-pointer transition-transform ${
                        hero.outfitColor === c.hex ? 'border-slate-900 scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* School Stage & Grade Picker */}
            <div className="flex flex-col gap-3 pt-2 border-t border-slate-200">
              <span className="text-sm font-bold text-slate-900">Kademe ve Sınıf</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SCHOOL_STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setCreatorStage(st.id);
                      const nextG = st.grades[0];
                      updateHero((prev) => ({ ...prev, grade: nextG, selectedUnits: [] }));
                    }}
                    className={`py-2.5 px-3 rounded-xl border-2 text-sm font-bold cursor-pointer ${
                      creatorStage === st.id
                        ? 'border-blue-700 bg-blue-50 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {st.title}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {stageDef.grades.map((g: GradeId) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => updateHero((prev) => ({ ...prev, grade: g, selectedUnits: [] }))}
                    className={`px-4 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                      hero.grade === g
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {getGradeLabel(g)}
                  </button>
                ))}
              </div>
            </div>

            {/* Multi-Unit Selection */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">
                  Ünite Seçimi (birden fazla seçebilirsin)
                </span>
                <span className="text-xs font-semibold text-blue-700">{unitSummary}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateHero((prev) => ({ ...prev, selectedUnits: [] }))}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
                    hero.selectedUnits.length === 0
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Tümü (Karışık)
                </button>
                {unitsForGrade.map((u) => {
                  const active = hero.selectedUnits.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleUnit(u.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {u.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playVictorySound(settings.soundEnabled);
                updateHero((prev) => ({
                  ...prev,
                  created: true,
                  name: prev.name.trim() || 'Kahraman',
                  quest: prev.created
                    ? prev.quest
                    : buildQuest(
                        1,
                        formatSelectedUnitsSummary(prev.grade, prev.selectedUnits),
                        RPG_WORLDS[0].name
                      ),
                }));
                setShowCreator(false);
              }}
              className="tactile-key w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-xl font-extrabold cursor-pointer"
            >
              3D Dünyaya Gir
            </button>
          </div>
        </main>
        {onlineModalOpen && (
          <OnlineRoomModal
            title="Sayı Krallığı 3D"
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
            onClose={() => setOnlineModalOpen(false)}
          />
        )}
        {accountModalOpen && (
          <RpgAccountModal
            user={online.user}
            hero={hero}
            isAdmin={isAdmin}
            cloudStatus={cloudStatus}
            authBusy={online.busy}
            authError={online.errorMsg}
            onClearError={() => online.setErrorMsg(null)}
            onLoginAsGuest={async (nick) => {
              const ok = await online.loginAsGuest(nick);
              if (ok) flashToast(`Hoş geldin, ${nick.trim()}!`);
              return ok;
            }}
            onLogin={online.loginWithPassword}
            onRegister={online.registerWithPassword}
            onLogout={online.signOutUser}
            onOpenAdmin={() => setAdminModalOpen(true)}
            onClose={() => setAccountModalOpen(false)}
          />
        )}
        {adminModalOpen && (
          <RpgAdminModal
            isAdmin={isAdmin}
            hero={hero}
            flyMode={flyMode}
            speedMult={speedMult}
            noclip={noclip}
            onToggleFly={() => {
              playWhooshSound(settings.soundEnabled);
              setFlyMode((p) => !p);
            }}
            onSetSpeedMult={(m) => {
              playTapSound(settings.soundEnabled);
              setSpeedMult(m);
            }}
            onToggleNoclip={() => {
              playWhooshSound(settings.soundEnabled);
              setNoclip((p) => !p);
            }}
            onTeleport={(tx, tz, label, ty) => {
              playTeleportSound(settings.soundEnabled);
              teleportRef.current?.(tx, tz, ty);
              if (typeof ty === 'number' && ty > 1) setFlyMode(true);
              flashToast(`${label} konumuna ışınlandın!`);
            }}
            onAddStats={(delta) => {
              if (!isAdmin) return;
              if (delta.level || delta.unlockedWorld) playLevelUpSound(settings.soundEnabled);
              else playCoinSound(settings.soundEnabled);
              updateHero((prev) => ({
                ...prev,
                coins: Math.max(0, prev.coins + (delta.coins ?? 0)),
                level: Math.max(1, prev.level + (delta.level ?? 0)),
                skillPoints: Math.max(0, prev.skillPoints + (delta.skillPoints ?? 0)),
                unlockedWorld: Math.max(1, Math.min(RPG_WORLDS.length, prev.unlockedWorld + (delta.unlockedWorld ?? 0))),
              }));
              flashToast('Kurucu eklemesi yapıldı!');
            }}
            onSetStats={(patch) => {
              if (!isAdmin) return;
              playLevelUpSound(settings.soundEnabled);
              updateHero((prev) => ({
                ...prev,
                coins: patch.coins !== undefined ? Math.max(0, patch.coins) : prev.coins,
                level: patch.level !== undefined ? Math.max(1, patch.level) : prev.level,
                skillPoints: patch.skillPoints !== undefined ? Math.max(0, patch.skillPoints) : prev.skillPoints,
                unlockedWorld:
                  patch.unlockedWorld !== undefined
                    ? Math.max(1, Math.min(RPG_WORLDS.length, patch.unlockedWorld))
                    : prev.unlockedWorld,
              }));
              flashToast('Değer güncellendi!');
            }}
            onUnlockAllWorlds={() => {
              if (!isAdmin) return;
              playLevelUpSound(settings.soundEnabled);
              updateHero((prev) => ({ ...prev, unlockedWorld: RPG_WORLDS.length }));
              flashToast(`${RPG_WORLDS.length} dünyanın tamamı açıldı!`);
            }}
            onUnlockAllItems={() => {
              if (!isAdmin) return;
              playEquipSound(settings.soundEnabled);
              updateHero((prev) => ({ ...prev, ownedItems: SHOP_ITEMS.map((i) => i.id) }));
              flashToast('Tüm eşyalar açıldı!');
            }}
            onUnlockAllPets={() => {
              if (!isAdmin) return;
              playEquipSound(settings.soundEnabled);
              updateHero((prev) => ({ ...prev, ownedPets: PETS.map((p) => p.id) }));
              flashToast('Tüm evcil hayvanlar açıldı!');
            }}
            onUnlockAllSkills={() => {
              if (!isAdmin) return;
              playLevelUpSound(settings.soundEnabled);
              updateHero((prev) => ({ ...prev, unlockedSkills: PLAYER_SKILLS.map((s) => s.id) }));
              flashToast('Tüm yetenekler açıldı!');
            }}
            onGrantPotions={() => {
              if (!isAdmin) return;
              playCoinSound(settings.soundEnabled);
              updateHero((prev) => {
                const next = { ...prev.potions };
                for (const p of POTIONS) next[p.id] = (next[p.id] ?? 0) + 10;
                return { ...prev, potions: next };
              });
              flashToast('Tüm iksirlerden +10 eklendi!');
            }}
            onRespawnEnemies={() => {
              if (!isAdmin) return;
              playWhooshSound(settings.soundEnabled);
              updateHero((prev) => ({ ...prev, defeatedEnemyIds: [] }));
              flashToast('Tüm düşmanlar yeniden doğdu!');
            }}
            onTravelWorld={(wId) => {
              playTeleportSound(settings.soundEnabled);
              updateHero((prev) => ({
                ...prev,
                unlockedWorld: Math.max(prev.unlockedWorld, wId),
                currentWorld: wId,
                lastX: -3.5,
                lastZ: 1.5,
              }));
              flashToast(`${wId}. dünyaya ışınlandın!`);
            }}
            onClose={() => setAdminModalOpen(false)}
          />
        )}
      </div>
    );
  }

  // ====================================================
  // FULLSCREEN 3D WORLD
  // ====================================================
  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden select-none bg-sky-200">
      {/* 100% Full-Viewport 3D Three.js Scene */}
      <SayiKralligiWorld3D
        hero={hero}
        world={currentWorld}
        enemies={worldEnemies}
        questReady={questReady}
        talkingToElder={questDialogOpen}
        paused={anyModalOpen}
        graphicsQuality={graphicsQuality}
        joyVecRef={joyVecRef}
        onNearbyChange={setNearbyTarget}
        onSelectTarget={handleSelectTarget}
        onPositionCommit={handlePositionCommit}
        remotePlayers={online.otherPlayers}
        onPoseSync={online.syncPose}
        flyMode={isAdmin && flyMode}
        speedMult={isAdmin ? speedMult : 1}
        noclip={isAdmin && noclip}
        flyVertRef={flyVertRef}
        teleportRef={teleportRef}
        mouseSensitivity={settings.mouseSensitivity ?? 1}
        petSpeedPct={stats.speedPct}
      />

      {/* Portal Warp Flash */}
      {portalFlashing && (
        <div
          className="animate-portal-flash pointer-events-none fixed inset-0 z-40"
          style={{
            background: `radial-gradient(circle, #ffffff 0%, ${currentWorld.portalColor} 55%, transparent 80%)`,
          }}
        />
      )}

      {/* Slim Floating Top Bar (zero backdrop-filter over WebGL!) */}
      <header className="fixed top-0 inset-x-0 z-20 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 pointer-events-none">
        {/* Left: Exit & Hero Stats */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-2xl bg-white/95 border border-slate-200 shadow-md px-2.5 sm:px-3.5 py-2 min-w-0">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden md:inline">Oyun Merkezi</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm font-bold tabular-nums min-w-0">
            <span className="font-display text-sm sm:text-base text-slate-900 truncate max-w-[90px] sm:max-w-[140px]">
              {hero.name}
            </span>
            <span className="text-blue-800 whitespace-nowrap">Sv.{hero.level}</span>
            <div className="hidden lg:flex items-center gap-1.5">
              <div className="w-20 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${Math.min(100, (hero.xp / xpNeed) * 100)}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500">
                {hero.xp}/{xpNeed}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-amber-700 whitespace-nowrap">
              <Coins className="w-4 h-4" />
              {hero.coins}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-purple-800 whitespace-nowrap">
              <Sparkles className="w-4 h-4" />
              {hero.skillPoints} YP
            </span>
            <button
              type="button"
              onClick={() => setTitlesOpen(true)}
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-extrabold text-indigo-800 cursor-pointer whitespace-nowrap"
              title="Ünvanını Değiştir"
            >
              <Crown className="w-3 h-3 text-amber-500" />
              {activeTitle}
            </button>
          </div>
        </div>

        {/* Center: Active World Indicator (clickable -> 100 World Portal!) */}
        <button
          type="button"
          onClick={() => setPortalOpen(true)}
          className="pointer-events-auto hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 border-2 border-white text-white text-xs sm:text-sm font-extrabold shadow-md cursor-pointer whitespace-nowrap"
        >
          <Compass className="w-4 h-4" />
          <span>
            {currentWorld.id}/{RPG_WORLDS.length} · {currentWorld.name}
          </span>
        </button>

        {/* Right: Quick Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-white/95 border border-slate-200 shadow-md p-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPortalOpen(true)}
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-xl bg-sky-50 border border-sky-300 text-sky-800 cursor-pointer"
            title="Dünya Portalı"
          >
            <Compass className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setAccountModalOpen(true);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs sm:text-sm font-extrabold cursor-pointer ${
              online.user?.isFounder
                ? 'bg-amber-400 hover:bg-amber-500 border-amber-700 text-slate-950'
                : online.user
                ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white'
                : 'bg-blue-700 hover:bg-blue-800 border-blue-900 text-white'
            }`}
            title="Hesap & Kurucu"
          >
            {online.user?.isFounder ? <Crown className="w-4 h-4" /> : <User className="w-4 h-4" />}
            <span className="hidden sm:inline max-w-[90px] truncate">
              {online.user ? online.user.displayName : 'Hesap'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setOnlineModalOpen(true);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs sm:text-sm font-extrabold cursor-pointer ${
              online.roomCode
                ? 'bg-emerald-600 border-emerald-800 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white'
            }`}
            title="Çevrimiçi Oda"
          >
            <Wifi className="w-4 h-4" />
            <span>
              {online.roomCode ? `${online.roomCode} (${online.players.length})` : 'Çevrimiçi'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setDailyChestOpen(true);
            }}
            className={`relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs sm:text-sm font-extrabold cursor-pointer ${
              dailyChestClaimed
                ? 'bg-slate-50 border-slate-200 text-slate-500'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 animate-pulse'
            }`}
            title="Günlük Sandık"
          >
            <Gift className="w-4 h-4" />
            <span className="hidden lg:inline">Sandık</span>
            {!dailyChestClaimed && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 border border-white" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setDailyModalOpen(true)}
            className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-xs sm:text-sm font-bold text-emerald-900 cursor-pointer"
            title="Günlük Görevler ve Başarımlar"
          >
            <Trophy className="w-4 h-4" />
            <span className="hidden lg:inline">Başarım</span>
            {readyBadgeCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold tabular-nums">
                {readyBadgeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setShopInteriorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs sm:text-sm font-bold text-amber-900 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Dükkan</span>
          </button>
          <button
            type="button"
            onClick={() => setSkillsOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-300 text-xs sm:text-sm font-bold text-purple-900 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">Yetenek</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCreatorStage(getStageForGrade(hero.grade));
              setShowCreator(true);
            }}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            title="Karakter & Sınıf"
          >
            <User className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setPatchNotesOpen(true);
            }}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 cursor-pointer"
            title="Güncelleme ve Yama Notları"
          >
            <ScrollText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              setRpgSettingsOpen(true);
            }}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            title="Ayarlar & Sıfırla"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Live FPS Counter, Quick Travel & Kurucu Bar (Top-Left below header) */}
      <div className="fixed top-18 left-3 sm:left-5 z-20 flex flex-col items-start gap-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="pointer-events-none">
            <FpsCounter />
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl bg-white/90 border border-slate-200 px-1.5 py-1 shadow-sm">
            <button
              type="button"
              onClick={() => {
                playTeleportSound(settings.soundEnabled);
                teleportRef.current?.(0, 6, 0.2);
                flashToast('Meydana ışınlandın!');
              }}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-[11px] font-extrabold text-slate-800 cursor-pointer"
              title="Meydana Hızlı Dönüş"
            >
              Meydan
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setShopInteriorOpen(true);
              }}
              className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-[11px] font-extrabold text-amber-900 cursor-pointer"
              title="Dükkana Gir"
            >
              Dükkan
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setPortalOpen(true);
              }}
              className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[11px] font-extrabold text-sky-900 cursor-pointer"
              title="100 Dünya Portalı"
            >
              Portal
            </button>
            <button
              type="button"
              onClick={handleClaimWorldChest}
              disabled={worldChestClaimed}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                worldChestClaimed
                  ? 'bg-emerald-50 text-emerald-700 cursor-default'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 animate-pulse'
              }`}
              title={`${currentWorld.id}. Dünya Bonus Hazine Sandığı (${claimedWorldChests.length}/${RPG_WORLDS.length})`}
            >
              <Gift className="w-3 h-3" />
              <span>{worldChestClaimed ? `Alındı (${claimedWorldChests.length})` : 'Hazine!'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setForgeOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-[11px] font-extrabold text-orange-900 cursor-pointer"
              title="Demirci (+1 .. +5 Geliştirme)"
            >
              <Hammer className="w-3 h-3" />
              <span>Demirci</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setBestiaryOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[11px] font-extrabold text-indigo-900 cursor-pointer"
              title="Canavar Ansiklopedisi"
            >
              <BookOpen className="w-3 h-3" />
              <span>Ansiklopedi</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const startWorld = RPG_WORLDS.find((w) => w.id === Math.max(1, hero.currentWorld)) ?? RPG_WORLDS[0];
                const boss = getEnemiesForWorld(startWorld).find((e) => e.isBoss);
                if (!boss) return;
                setBossRushActive(true);
                setBossRushStreak(0);
                setActiveBattle(boss);
                flashToast(`Boss Rush Başladı! Rekor: ${bossRushBest}`);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-extrabold text-white cursor-pointer"
              title={`Boss Rush Arenası (Rekor: ${bossRushBest})`}
            >
              <Flame className="w-3 h-3" />
              <span>Boss Rush</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (boostRemainingSec > 0) {
                  flashToast(`2× Güçlendirici zaten aktif! (${boostRemainingSec} sn)`);
                  return;
                }
                if (hero.coins < 150) {
                  flashToast('2× İksir için 150 Altın gerekli.');
                  return;
                }
                const until = Date.now() + 5 * 60 * 1000;
                setBoostUntil(until);
                try {
                  window.localStorage.setItem('rpg_boost_until_v1', String(until));
                } catch {
                  // ignore
                }
                updateHero((prev) => ({ ...prev, coins: Math.max(0, prev.coins - 150) }));
                playLevelUpSound(settings.soundEnabled);
                flashToast('5 dakikalık 2× XP & Altın aktif!');
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                boostRemainingSec > 0
                  ? 'bg-emerald-500 text-white animate-pulse'
                  : 'bg-purple-100 hover:bg-purple-200 text-purple-900'
              }`}
              title="5 dakika boyunca 2× XP ve Altın (150 Altın)"
            >
              <FlaskConical className="w-3 h-3" />
              <span>
                {boostRemainingSec > 0
                  ? `2× ${Math.floor(boostRemainingSec / 60)}:${String(boostRemainingSec % 60).padStart(2, '0')}`
                  : '2× İksir'}
              </span>
            </button>
          </div>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setAdminModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 border-b-2 border-purple-950 text-white text-[11px] font-extrabold shadow-md cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span>Kurucu (G)</span>
            </button>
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
                playTapSound(settings.soundEnabled);
                setSpeedMult(next);
                flashToast(`Hız: ${next}x`);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/95 border border-purple-300 text-purple-900 text-[11px] font-extrabold shadow-md cursor-pointer tabular-nums"
            >
              <span>Hız {speedMult}x</span>
            </button>
          </div>
        )}
      </div>

      {/* Compact Quest Tracker Chip (Top-Right below header) */}
      {!questDialogOpen && (
        <button
          type="button"
          onClick={() => setQuestDialogOpen(true)}
          className={`fixed top-18 right-3 sm:right-5 z-20 text-left rounded-2xl border-2 px-3.5 py-2 max-w-[255px] shadow-md cursor-pointer ${
            questReady
              ? 'bg-amber-50 border-amber-500 text-amber-950'
              : 'bg-white/95 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <ScrollText className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="truncate">{hero.quest.title}</span>
          </div>
          <div className="mt-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
            {questReady
              ? 'Tamamlandı! Bilge Dede’ye git!'
              : `${hero.quest.progress}/${hero.quest.targetCount} · ${getGradeLabel(hero.grade)}`}
          </div>
        </button>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Smartboard Virtual Joystick (ONLY in touch mode and when no modal open) */}
      {settings.inputMode === 'touch' && !anyModalOpen && (
        <div
          onPointerDown={handleJoyStart}
          onPointerMove={(e) => {
            if (joyCenterRef.current) updateJoy(e.clientX, e.clientY);
          }}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          className="smartboard-surface fixed bottom-5 left-5 z-20 w-32 h-32 rounded-full bg-white/80 border-4 border-slate-800/35 flex items-center justify-center shadow-xl touch-none"
          aria-label="Yön joystick"
        >
          <div
            className="w-14 h-14 rounded-full bg-blue-700 border-2 border-white shadow-md transition-transform duration-75"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      )}

      {/* Founder Touch Fly Altitude Controls */}
      {isAdmin && flyMode && !anyModalOpen && (
        <div className="fixed bottom-24 right-5 z-20 flex flex-col gap-2">
          <button
            type="button"
            onPointerDown={() => {
              flyVertRef.current = 1;
            }}
            onPointerUp={() => {
              flyVertRef.current = 0;
            }}
            onPointerLeave={() => {
              flyVertRef.current = 0;
            }}
            onPointerCancel={() => {
              flyVertRef.current = 0;
            }}
            className="w-14 h-14 rounded-full bg-sky-500 hover:bg-sky-400 border-b-4 border-sky-800 text-white shadow-xl flex flex-col items-center justify-center font-extrabold text-[10px] cursor-pointer touch-none"
            aria-label="Yukarı uç"
          >
            <ArrowUp className="w-4 h-4" />
            <span>Yukarı</span>
          </button>
          <button
            type="button"
            onPointerDown={() => {
              flyVertRef.current = -1;
            }}
            onPointerUp={() => {
              flyVertRef.current = 0;
            }}
            onPointerLeave={() => {
              flyVertRef.current = 0;
            }}
            onPointerCancel={() => {
              flyVertRef.current = 0;
            }}
            className="w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-900 text-white shadow-xl flex flex-col items-center justify-center font-extrabold text-[10px] cursor-pointer touch-none"
            aria-label="Aşağı in"
          >
            <ArrowDown className="w-4 h-4" />
            <span>Aşağı</span>
          </button>
        </div>
      )}

      {/* Interact Button / Desktop Controls Hint */}
      {!anyModalOpen &&
        (settings.inputMode === 'touch' ? (
          <button
            type="button"
            disabled={!nearbyTarget}
            onClick={() => nearbyTarget && handleSelectTarget(nearbyTarget)}
            className={`tactile-key fixed bottom-6 right-6 z-20 px-6 py-4 rounded-2xl border-b-4 font-display text-base sm:text-lg font-extrabold shadow-xl cursor-pointer ${
              nearbyTarget
                ? 'bg-amber-500 hover:bg-amber-600 border-amber-700 text-white'
                : 'bg-white/85 border-slate-300 text-slate-400 cursor-default'
            }`}
          >
            {nearbyTarget ? nearbyTarget.label : 'Yaklaş ve Dokun'}
          </button>
        ) : (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-white/95 border border-slate-200 shadow-md text-xs font-semibold text-slate-700 whitespace-nowrap">
            {nearbyTarget
              ? `[E / Space] ${nearbyTarget.label}`
              : 'WASD / Ok tuşlarıyla yürü · Karakterlere veya portala doğrudan tıklayabilirsin'}
          </div>
        ))}

      {/* Animated Bilge Dede Dialogue Panel */}
      <ElderDialoguePanel
        open={questDialogOpen}
        heroName={hero.name}
        worldName={currentWorld.name}
        quest={hero.quest}
        questReady={questReady}
        onClaim={claimQuest}
        onClose={() => setQuestDialogOpen(false)}
      />

      {/* 100-World Portal Modal */}
      <PortalModal
        open={portalOpen}
        currentWorld={hero.currentWorld}
        unlockedWorld={hero.unlockedWorld}
        defeatedBossWorlds={hero.defeatedBossWorlds}
        onSelectWorld={travelToWorld}
        onClose={() => setPortalOpen(false)}
      />

      {/* Daily Quests & Achievements Modal */}
      <DailyAchievementsModal
        open={dailyModalOpen}
        hero={hero}
        onClaimDaily={claimDailyQuest}
        onClaimAchievement={claimAchievement}
        onClose={() => setDailyModalOpen(false)}
      />

      {/* Battle Modal */}
      {activeBattle && (
        <RpgBattleModal
          hero={hero}
          enemy={activeBattle}
          settings={settings}
          bonusAtk={gearUpgrade.weapon * 12}
          bonusHp={gearUpgrade.armor * 35}
          onUsePotion={handleUsePotion}
          onWin={handleBattleWin}
          onClose={() => setActiveBattle(null)}
        />
      )}

      {/* Real-Time Firebase Online Room Modal */}
      {onlineModalOpen && (
        <OnlineRoomModal
          title="Sayı Krallığı 3D"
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
          onClose={() => setOnlineModalOpen(false)}
        />
      )}

      {accountModalOpen && (
        <RpgAccountModal
          user={online.user}
          hero={hero}
          isAdmin={isAdmin}
          cloudStatus={cloudStatus}
          authBusy={online.busy}
          authError={online.errorMsg}
          onClearError={() => online.setErrorMsg(null)}
          onLoginAsGuest={async (nick) => {
            const ok = await online.loginAsGuest(nick);
            if (ok) flashToast(`Hoş geldin, ${nick.trim()}!`);
            return ok;
          }}
          onLogin={online.loginWithPassword}
          onRegister={online.registerWithPassword}
          onLogout={online.signOutUser}
          onOpenAdmin={() => setAdminModalOpen(true)}
          onClose={() => setAccountModalOpen(false)}
        />
      )}

      {adminModalOpen && (
        <RpgAdminModal
          isAdmin={isAdmin}
          hero={hero}
          flyMode={flyMode}
          speedMult={speedMult}
          noclip={noclip}
          onToggleFly={() => {
            playWhooshSound(settings.soundEnabled);
            setFlyMode((p) => !p);
          }}
          onSetSpeedMult={(m) => {
            playTapSound(settings.soundEnabled);
            setSpeedMult(m);
          }}
          onToggleNoclip={() => {
            playWhooshSound(settings.soundEnabled);
            setNoclip((p) => !p);
          }}
          onTeleport={(tx, tz, label, ty) => {
            playTeleportSound(settings.soundEnabled);
            teleportRef.current?.(tx, tz, ty);
            if (typeof ty === 'number' && ty > 1) setFlyMode(true);
            flashToast(`${label} konumuna ışınlandın!`);
          }}
          onAddStats={(delta) => {
            if (!isAdmin) return;
            if (delta.level || delta.unlockedWorld) playLevelUpSound(settings.soundEnabled);
            else playCoinSound(settings.soundEnabled);
            updateHero((prev) => ({
              ...prev,
              coins: Math.max(0, prev.coins + (delta.coins ?? 0)),
              level: Math.max(1, prev.level + (delta.level ?? 0)),
              skillPoints: Math.max(0, prev.skillPoints + (delta.skillPoints ?? 0)),
              unlockedWorld: Math.max(1, Math.min(RPG_WORLDS.length, prev.unlockedWorld + (delta.unlockedWorld ?? 0))),
            }));
            flashToast('Kurucu eklemesi yapıldı!');
          }}
          onSetStats={(patch) => {
            if (!isAdmin) return;
            playLevelUpSound(settings.soundEnabled);
            updateHero((prev) => ({
              ...prev,
              coins: patch.coins !== undefined ? Math.max(0, patch.coins) : prev.coins,
              level: patch.level !== undefined ? Math.max(1, patch.level) : prev.level,
              skillPoints: patch.skillPoints !== undefined ? Math.max(0, patch.skillPoints) : prev.skillPoints,
              unlockedWorld:
                patch.unlockedWorld !== undefined
                  ? Math.max(1, Math.min(RPG_WORLDS.length, patch.unlockedWorld))
                  : prev.unlockedWorld,
            }));
            flashToast('Değer güncellendi!');
          }}
          onUnlockAllWorlds={() => {
            if (!isAdmin) return;
            playLevelUpSound(settings.soundEnabled);
            updateHero((prev) => ({ ...prev, unlockedWorld: RPG_WORLDS.length }));
            flashToast(`${RPG_WORLDS.length} dünyanın tamamı açıldı!`);
          }}
          onUnlockAllItems={() => {
            if (!isAdmin) return;
            playEquipSound(settings.soundEnabled);
            updateHero((prev) => ({ ...prev, ownedItems: SHOP_ITEMS.map((i) => i.id) }));
            flashToast('Tüm eşyalar açıldı!');
          }}
          onUnlockAllPets={() => {
            if (!isAdmin) return;
            playEquipSound(settings.soundEnabled);
            updateHero((prev) => ({ ...prev, ownedPets: PETS.map((p) => p.id) }));
            flashToast('Tüm evcil hayvanlar açıldı!');
          }}
          onUnlockAllSkills={() => {
            if (!isAdmin) return;
            playLevelUpSound(settings.soundEnabled);
            updateHero((prev) => ({ ...prev, unlockedSkills: PLAYER_SKILLS.map((s) => s.id) }));
            flashToast('Tüm yetenekler açıldı!');
          }}
          onGrantPotions={() => {
            if (!isAdmin) return;
            playCoinSound(settings.soundEnabled);
            updateHero((prev) => {
              const next = { ...prev.potions };
              for (const p of POTIONS) next[p.id] = (next[p.id] ?? 0) + 10;
              return { ...prev, potions: next };
            });
            flashToast('Tüm iksirlerden +10 eklendi!');
          }}
          onRespawnEnemies={() => {
            if (!isAdmin) return;
            playWhooshSound(settings.soundEnabled);
            updateHero((prev) => ({ ...prev, defeatedEnemyIds: [] }));
            flashToast('Tüm düşmanlar yeniden doğdu!');
          }}
          onTravelWorld={(wId) => {
            playTeleportSound(settings.soundEnabled);
            updateHero((prev) => ({
              ...prev,
              unlockedWorld: Math.max(prev.unlockedWorld, wId),
              currentWorld: wId,
              lastX: -3.5,
              lastZ: 1.5,
            }));
            flashToast(`${wId}. dünyaya ışınlandın!`);
          }}
          onClose={() => setAdminModalOpen(false)}
        />
      )}

      {/* Real-Time Room Chat Panel */}
      {online.roomCode && online.user && !anyModalOpen && (
        <RoomChatPanel
          roomCode={online.roomCode}
          currentUid={online.user.uid}
          messages={online.messages}
          onSendMessage={online.sendChatMessage}
          soundEnabled={settings.soundEnabled}
          bottomOffsetClass={settings.inputMode === 'touch' ? 'bottom-40' : 'bottom-16'}
        />
      )}

      {/* Grand Walkable 3D Shop House Interior */}
      {shopInteriorOpen && (
        <ShopInterior3D
          hero={hero}
          soundEnabled={settings.soundEnabled}
          onOpenDepartment={(dept) => {
            setShopTab(dept);
            setShopOpen(true);
          }}
          onExit={() => {
            setShopOpen(false);
            setShopInteriorOpen(false);
          }}
        />
      )}

      {/* Shop Modal (Zırhlar · Kılıçlar · Evcil Hayvan · İksirler) */}
      {shopOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => setShopOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {shopTab === 'armor'
                    ? 'Zırh & Kıyafet Bölümü'
                    : shopTab === 'weapon'
                    ? 'Kılıç & Silah Bölümü'
                    : shopTab === 'pets'
                    ? 'Evcil Hayvan Köşesi'
                    : 'İksir & Simya Barı'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {shopTab === 'armor'
                    ? 'Zırhlarını ve şapkalarını buradan seçip kuşan.'
                    : shopTab === 'weapon'
                    ? 'Saldırı gücünü artıracak kılıçları buradan al.'
                    : shopTab === 'pets'
                    ? '3D dünyada seni takip eden sevimli dostunu sahiplen.'
                    : 'Savaşta anında kullanacağın iksirleri stokla.'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-display text-lg font-extrabold text-amber-700 tabular-nums">
                  <Coins className="w-5 h-5" />
                  {hero.coins}
                </span>
                <button
                  type="button"
                  onClick={() => setShopOpen(false)}
                  className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 4-Department Shop Tabs */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setShopTab('armor')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
                  shopTab === 'armor' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Zırhlar</span>
              </button>
              <button
                type="button"
                onClick={() => setShopTab('weapon')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
                  shopTab === 'weapon' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Kılıçlar</span>
              </button>
              <button
                type="button"
                onClick={() => setShopTab('pets')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
                  shopTab === 'pets' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>Petler</span>
              </button>
              <button
                type="button"
                onClick={() => setShopTab('potions')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
                  shopTab === 'potions' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>İksirler</span>
              </button>
            </div>

            {(shopTab === 'armor' || shopTab === 'weapon') && (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SHOP_ITEMS.filter((item) =>
                  shopTab === 'armor'
                    ? item.slot === 'outfit' || item.slot === 'hat'
                    : item.slot === 'weapon'
                ).map((item) => {
                  const owned = hero.ownedItems.includes(item.id);
                  const equipped =
                    hero.equippedOutfit === item.id ||
                    hero.equippedHat === item.id ||
                    hero.equippedWeapon === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 ${
                        equipped ? 'border-emerald-600 bg-emerald-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <div className="font-display font-bold text-base text-slate-900">
                            {item.name}
                          </div>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-600">
                          {item.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => buyOrEquipItem(item.id)}
                        className={`py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                          equipped
                            ? 'bg-emerald-600 text-white'
                            : owned
                            ? 'bg-slate-900 text-white'
                            : 'bg-amber-500 hover:bg-amber-600 text-white'
                        }`}
                      >
                        {equipped ? 'Giyili' : owned ? 'Giy' : `${item.price} Altın · Satın Al`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {shopTab === 'pets' && (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PETS.map((pet) => {
                  const owned = hero.ownedPets.includes(pet.id);
                  const equipped = hero.equippedPet === pet.id;
                  return (
                    <div
                      key={pet.id}
                      className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 ${
                        equipped ? 'border-emerald-600 bg-emerald-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-slate-200 flex items-center justify-center shrink-0">
                          <CutePetSprite kind={pet.kind} size={46} />
                        </div>
                        <div>
                          <div className="font-display font-bold text-base text-slate-900">
                            {pet.name}
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-600">
                            {pet.description}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                              +%{pet.speedPct} Hız
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                              +{pet.bonusHp} Can
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-orange-100 text-orange-800 text-[10px] font-extrabold">
                              +{pet.bonusAtk} Vurma
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => buyOrEquipPet(pet.id)}
                        className={`py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                          equipped
                            ? 'bg-emerald-600 text-white'
                            : owned
                            ? 'bg-slate-900 text-white'
                            : 'bg-amber-500 hover:bg-amber-600 text-white'
                        }`}
                      >
                        {equipped ? 'Yanında (Çıkar)' : owned ? 'Yanına Al' : `${pet.price} Altın · Sahiplen`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {shopTab === 'potions' && (
              <div className="mt-5 flex flex-col gap-3">
                {POTIONS.map((pot) => {
                  const qty = hero.potions[pot.id] ?? 0;
                  const PotIcon =
                    pot.id === 'potion_hp'
                      ? Heart
                      : pot.id === 'potion_freeze'
                      ? Snowflake
                      : Flame;
                  return (
                    <div
                      key={pot.id}
                      className="rounded-2xl border-2 border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                          <PotIcon className="w-6 h-6" style={{ color: pot.color }} />
                        </div>
                        <div>
                          <div className="font-display font-bold text-base text-slate-900">
                            {pot.name}{' '}
                            <span className="ml-1 text-xs font-extrabold text-blue-700 tabular-nums">
                              (Çantanda: {qty})
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">{pot.description}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => buyPotion(pot.id)}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold cursor-pointer tabular-nums shrink-0"
                      >
                        {pot.price} Altın · +1 Al
                      </button>
                    </div>
                  );
                })}
                <p className="text-xs text-slate-500 pt-1">
                  İksirleri savaş ekranında soruların üstündeki tuşlardan kullanabilirsin.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Skill Tree Modal */}
      {skillsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => setSkillsOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  Yetenekler
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Her Boss kestiğinde +1 özel Yetenek Puanı kazanırsın.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-display text-lg font-extrabold text-purple-800 tabular-nums">
                  <Sparkles className="w-5 h-5" />
                  {hero.skillPoints} YP
                </span>
                <button
                  type="button"
                  onClick={() => setSkillsOpen(false)}
                  className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {PLAYER_SKILLS.map((sk) => {
                const unlocked = hero.unlockedSkills.includes(sk.id);
                return (
                  <div
                    key={sk.id}
                    className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-4 ${
                      unlocked ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: sk.color }} />
                        <span>{sk.name}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{sk.description}</p>
                    </div>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 shrink-0">
                        <Check className="w-4 h-4" />
                        Açık
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => unlockSkill(sk.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {sk.costSp} YP ile Aç
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* In-Game Settings & Safe Reset Modal */}
      {rpgSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => setRpgSettingsOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Oyun Ayarları
              </h2>
              <button
                type="button"
                onClick={() => setRpgSettingsOpen(false)}
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {/* Control Mode Toggle */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, inputMode: 'touch' })}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold cursor-pointer ${
                    settings.inputMode === 'touch'
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Hand className="w-4 h-4" />
                  <span>Akıllı Tahta</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, inputMode: 'desktop' })}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-bold cursor-pointer ${
                    settings.inputMode === 'desktop'
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Keyboard className="w-4 h-4" />
                  <span>Klavye</span>
                </button>
              </div>

              {/* Graphics Quality / FPS Boost Toggle */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">
                  Grafik Modu (Tahta için Akıcı önerilir)
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSetGraphicsQuality('fast')}
                    className={`py-2.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold cursor-pointer ${
                      graphicsQuality === 'fast'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Akıcı (FPS+)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetGraphicsQuality('high')}
                    className={`py-2.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold cursor-pointer ${
                      graphicsQuality === 'high'
                        ? 'border-blue-700 bg-blue-50 text-blue-950'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Yüksek Kalite
                  </button>
                </div>
              </div>

              {/* Mouse / Camera Sensitivity */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>Fare &amp; Kamera Hassasiyeti</span>
                  <span className="font-mono text-indigo-700 tabular-nums">
                    {(settings.mouseSensitivity ?? 1).toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  value={settings.mouseSensitivity ?? 1}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, mouseSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-blue-700" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                  Ses Efektleri
                </span>
                <span className={settings.soundEnabled ? 'text-emerald-700' : 'text-slate-500'}>
                  {settings.soundEnabled ? 'Açık' : 'Kapalı'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const prefix = `w${currentWorld.id}_`;
                  updateHero((prev) => ({
                    ...prev,
                    defeatedEnemyIds: prev.defeatedEnemyIds.filter((id) => !id.startsWith(prefix)),
                  }));
                  playTapSound(settings.soundEnabled);
                  setRpgSettingsOpen(false);
                  flashToast(`${currentWorld.name} dünyasındaki botlar yeniden çağrıldı!`);
                }}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-600" />
                  Bu Dünyanın Botlarını Yenile
                </span>
                <span className="text-xs font-semibold text-amber-700">Çağır</span>
              </button>

              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                İlerlemen, seviyen, altınların, açtığın dünyalar, yendiğin botlar ve karakter konumun oyundan çıktığında otomatik olarak kaydedilir.
              </p>

              {/* Safe Two-Step Reset */}
              <div className="pt-3 border-t border-slate-200">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-sm font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Oyunu Sıfırla</span>
                  </button>
                ) : (
                  <div className="rounded-xl bg-red-50 border-2 border-red-400 p-3.5 flex flex-col gap-2.5">
                    <div className="text-xs font-bold text-red-900">
                      Tüm ilerleme, altın ve açılan dünyalar silinecek. Emin misin?
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="flex-1 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        onClick={handleResetGame}
                        className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Evet, Sıfırla
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {dailyChestOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-amber-300 shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2 font-display font-extrabold text-lg">
                <Gift className="w-5 h-5" />
                <span>Günlük Hazine Sandığı</span>
              </div>
              <button
                type="button"
                onClick={() => setDailyChestOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-center space-y-4">
              {!dailyChestClaimed ? (
                <>
                  <div className="mx-auto w-20 h-20 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center text-amber-600 shadow-inner">
                    <Gift className="w-10 h-10" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">
                    Bugünkü ödülün hazır! Seviye {hero.level} bonusuyla altın, XP ve iksir kazan.
                  </p>
                  <button
                    type="button"
                    onClick={handleClaimDailyChest}
                    className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-700 text-slate-950 font-display font-extrabold text-base cursor-pointer"
                  >
                    Sandığı Aç
                  </button>
                </>
              ) : (
                <>
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-100 border-2 border-emerald-400 flex items-center justify-center text-emerald-700">
                    <Check className="w-8 h-8" />
                  </div>
                  <div className="text-base font-display font-extrabold text-emerald-900">
                    {dailyChestReward ? 'Ödülün Toplandı!' : 'Bugünkü Sandık Açıldı'}
                  </div>
                  {dailyChestReward ? (
                    <div className="grid grid-cols-2 gap-2 text-xs font-extrabold">
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                        +{dailyChestReward.coins} Altın
                      </div>
                      <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-sky-900">
                        +{dailyChestReward.xp} XP
                      </div>
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-900">
                        +{dailyChestReward.hpPotions} Can İksiri
                      </div>
                      <div className="rounded-xl bg-cyan-50 border border-cyan-200 p-2.5 text-cyan-900">
                        +{dailyChestReward.freezePotions} Buz İksiri
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs font-bold text-slate-500">
                      Yarın yeni hazine sandığın seni bekliyor olacak.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setDailyChestOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
                  >
                    Tamam
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <PatchNotesModal
        open={patchNotesOpen}
        gameId="oyun-2"
        onClose={() => setPatchNotesOpen(false)}
      />

      {/* Blacksmith +1..+5 Gear Upgrade Modal */}
      {forgeOpen && (() => {
        const wCost = 180 + gearUpgrade.weapon * 220;
        const aCost = 160 + gearUpgrade.armor * 200;
        const doUpgrade = (kind: 'weapon' | 'armor') => {
          const cur = gearUpgrade[kind];
          if (cur >= 5) return;
          const cost = kind === 'weapon' ? wCost : aCost;
          if (hero.coins < cost) {
            flashToast(`Yetersiz altın! ${cost} altın gerekli.`);
            return;
          }
          const next = { ...gearUpgrade, [kind]: cur + 1 };
          setGearUpgrade(next);
          try {
            window.localStorage.setItem('rpg_gear_upgrade_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          updateHero((prev) => ({ ...prev, coins: Math.max(0, prev.coins - cost) }));
          playLevelUpSound(settings.soundEnabled);
          flashToast(
            kind === 'weapon'
              ? `Silah +${next.weapon} oldu! (+${next.weapon * 12} Saldırı)`
              : `Zırh +${next.armor} oldu! (+${next.armor * 35} Can)`
          );
        };
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white border-2 border-orange-300 shadow-2xl p-5 text-slate-900 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-extrabold text-lg text-orange-900">
                  <Hammer className="w-5 h-5 text-orange-600" />
                  <span>Demirci Ocağı (+5)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setForgeOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <Coins className="w-4 h-4" /> Mevcut Altın: {hero.coins}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="font-extrabold text-sm flex items-center gap-1.5 text-slate-900">
                    <Swords className="w-4 h-4 text-rose-600" /> Silah +{gearUpgrade.weapon}
                  </div>
                  <div className="text-xs text-slate-600">Bonus: +{gearUpgrade.weapon * 12} Saldırı</div>
                  <button
                    type="button"
                    disabled={gearUpgrade.weapon >= 5}
                    onClick={() => doUpgrade('weapon')}
                    className={`w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                      gearUpgrade.weapon >= 5
                        ? 'bg-emerald-100 text-emerald-800 cursor-default'
                        : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                    }`}
                  >
                    {gearUpgrade.weapon >= 5 ? 'MAX (+5)' : `Geliştir (${wCost} Altın)`}
                  </button>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="font-extrabold text-sm flex items-center gap-1.5 text-slate-900">
                    <Shield className="w-4 h-4 text-sky-600" /> Zırh +{gearUpgrade.armor}
                  </div>
                  <div className="text-xs text-slate-600">Bonus: +{gearUpgrade.armor * 35} Maks Can</div>
                  <button
                    type="button"
                    disabled={gearUpgrade.armor >= 5}
                    onClick={() => doUpgrade('armor')}
                    className={`w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                      gearUpgrade.armor >= 5
                        ? 'bg-emerald-100 text-emerald-800 cursor-default'
                        : 'bg-sky-600 hover:bg-sky-500 text-white'
                    }`}
                  >
                    {gearUpgrade.armor >= 5 ? 'MAX (+5)' : `Geliştir (${aCost} Altın)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Monster Bestiary (Canavar Ansiklopedisi) Modal */}
      {bestiaryOpen && (() => {
        const defeatedSet = new Set(hero.defeatedEnemyIds);
        const totalDefeated = hero.defeatedEnemyIds.length;
        const milestones = [
          { count: 3, coins: 150, xp: 80 },
          { count: 10, coins: 400, xp: 200 },
          { count: 25, coins: 900, xp: 450 },
          { count: 50, coins: 2000, xp: 1000 },
        ];
        const previewWorlds = RPG_WORLDS.slice(0, Math.min(RPG_WORLDS.length, Math.max(5, hero.unlockedWorld + 1)));
        const claimMilestone = (m: { count: number; coins: number; xp: number }) => {
          if (totalDefeated < m.count || bestiaryClaims.includes(m.count)) return;
          const next = [...bestiaryClaims, m.count];
          setBestiaryClaims(next);
          try {
            window.localStorage.setItem('rpg_bestiary_claims_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          playChestOpenSound(settings.soundEnabled);
          updateHero((prev) => ({ ...prev, coins: prev.coins + m.coins, xp: prev.xp + m.xp }));
          flashToast(`Ansiklopedi Ödülü! +${m.coins} Altın · +${m.xp} XP`);
        };
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white border-2 border-indigo-300 shadow-2xl p-5 text-slate-900 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-extrabold text-lg text-indigo-900">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  <span>Canavar Ansiklopedisi</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBestiaryOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs font-extrabold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
                Toplam Yenilen Düşman / Boss: {totalDefeated}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {milestones.map((m) => {
                  const claimed = bestiaryClaims.includes(m.count);
                  const ready = totalDefeated >= m.count && !claimed;
                  return (
                    <button
                      key={m.count}
                      type="button"
                      disabled={!ready}
                      onClick={() => claimMilestone(m)}
                      className={`rounded-xl border p-2 text-[11px] font-extrabold text-center ${
                        claimed
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : ready
                          ? 'bg-amber-400 border-amber-600 text-slate-950 animate-pulse cursor-pointer'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <div>{m.count} Av</div>
                      <div className="text-[10px]">{claimed ? 'Alındı' : `${m.coins}A`}</div>
                    </button>
                  );
                })}
              </div>
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {previewWorlds.map((w) => {
                  const list = getEnemiesForWorld(w);
                  return (
                    <div key={w.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                      <div className="text-xs font-extrabold text-slate-800">
                        Dünya {w.id} · {w.name}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((en) => {
                          const done = defeatedSet.has(en.id);
                          return (
                            <span
                              key={en.id}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                                done
                                  ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                                  : 'bg-white border-slate-200 text-slate-500'
                              }`}
                            >
                              {done ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                              <span>{en.name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Hero Titles Modal */}
      {titlesOpen && (() => {
        const titleList = [
          { name: 'Çaylak', req: 'Başlangıç', unlocked: true },
          { name: 'Sayı Şövalyesi', req: 'Seviye 3+', unlocked: hero.level >= 3 },
          { name: 'Canavar Avcısı', req: '5+ düşman yen', unlocked: hero.defeatedEnemyIds.length >= 5 },
          { name: 'Zengin Tüccar', req: '1000+ Altın', unlocked: hero.coins >= 1000 },
          { name: 'Ejderha Fatihi', req: '10+ dünya aç', unlocked: hero.unlockedWorld >= 10 },
          { name: 'Boss Rush Efsanesi', req: 'Boss Rush 3+', unlocked: bossRushBest >= 3 },
          { name: '100 Dünya Kralı', req: '100. dünya aç', unlocked: hero.unlockedWorld >= 100 },
        ];
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white border-2 border-indigo-300 shadow-2xl p-5 text-slate-900 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-extrabold text-lg text-indigo-900">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <span>Kahraman Ünvanları</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTitlesOpen(false)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {titleList.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    disabled={!t.unlocked}
                    onClick={() => {
                      setActiveTitle(t.name);
                      try {
                        window.localStorage.setItem('rpg_title_v1', t.name);
                      } catch {
                        // ignore
                      }
                      playEquipSound(settings.soundEnabled);
                      setTitlesOpen(false);
                      flashToast(`Ünvan seçildi: ${t.name}`);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left ${
                      activeTitle === t.name
                        ? 'bg-indigo-600 border-indigo-700 text-white'
                        : t.unlocked
                        ? 'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-900 cursor-pointer'
                        : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-extrabold">{t.name}</div>
                      <div className={`text-[11px] ${activeTitle === t.name ? 'text-indigo-100' : 'text-slate-500'}`}>
                        {t.req}
                      </div>
                    </div>
                    {activeTitle === t.name ? (
                      <Check className="w-4 h-4" />
                    ) : !t.unlocked ? (
                      <Lock className="w-4 h-4" />
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
