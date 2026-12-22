import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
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
} from 'lucide-react';
import type { GameSettings } from '../../types/game';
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
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  PLAYER_SKILLS,
  SHOP_ITEMS,
  buildQuest,
  computeHeroStats,
  xpNeededForLevel,
  type RpgEnemyTemplate,
  type RpgHeroSave,
} from '../../types/rpg';
import { loadRpgHero, saveRpgHero } from '../../utils/rpgStorage';
import { playCorrectSound, playTapSound, playVictorySound } from '../../utils/sound';
import { CuteEnemySprite, CuteHeroSprite, ShopkeeperSprite, WiseOldManSprite } from './CuteSprite';
import { RpgBattleModal } from './RpgBattleModal';

interface SayiKralligiGameProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onBackToLauncher: () => void;
}

const WORLD_W = 1000;
const WORLD_H = 580;

const NPC_ELDER = { x: 240, y: 295 };
const NPC_SHOP = { x: 240, y: 455 };

const BASE_ENEMIES: RpgEnemyTemplate[] = [
  {
    id: 'slime_1',
    name: 'Kesir Slime',
    kind: 'slime',
    isBoss: false,
    x: 560,
    y: 190,
    baseHp: 60,
    baseAtk: 14,
    xpReward: 28,
    coinReward: 24,
    thinkSec: 11,
  },
  {
    id: 'imp_1',
    name: 'Sayı Cini',
    kind: 'imp',
    isBoss: false,
    x: 680,
    y: 370,
    baseHp: 75,
    baseAtk: 16,
    xpReward: 34,
    coinReward: 28,
    thinkSec: 10,
  },
  {
    id: 'bot_1',
    name: 'İşlem Botu',
    kind: 'bot',
    isBoss: false,
    x: 560,
    y: 470,
    baseHp: 85,
    baseAtk: 18,
    xpReward: 40,
    coinReward: 32,
    thinkSec: 9.5,
  },
  {
    id: 'boss_1',
    name: 'Kızıl Ejder Boss',
    kind: 'boss',
    isBoss: true,
    x: 855,
    y: 290,
    baseHp: 145,
    baseAtk: 22,
    xpReward: 95,
    coinReward: 75,
    thinkSec: 8.5,
  },
];

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function SayiKralligiGame({
  settings,
  onUpdateSettings,
  onBackToLauncher,
}: SayiKralligiGameProps) {
  const [hero, setHero] = useState<RpgHeroSave>(() => loadRpgHero());
  const [showCreator, setShowCreator] = useState<boolean>(() => !loadRpgHero().created);
  const [creatorStage, setCreatorStage] = useState<SchoolStage>(() =>
    getStageForGrade(loadRpgHero().grade)
  );

  // Hero position in world coordinates
  const [pos, setPos] = useState({ x: 370, y: 315 });
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [walking, setWalking] = useState(false);

  // Modals / Panels
  const [activeBattle, setActiveBattle] = useState<RpgEnemyTemplate | null>(null);
  const [questDialogOpen, setQuestDialogOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Movement input refs
  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyCenterRef = useRef<{ x: number; y: number } | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;

  const updateHero = useCallback((updater: (prev: RpgHeroSave) => RpgHeroSave) => {
    setHero((prev) => {
      const next = updater(prev);
      saveRpgHero(next);
      return next;
    });
  }, []);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const xpNeed = xpNeededForLevel(hero.level);
  const unitSummary = formatSelectedUnitsSummary(hero.grade, hero.selectedUnits);

  const anyModalOpen = Boolean(
    showCreator || activeBattle || questDialogOpen || shopOpen || skillsOpen
  );

  // Nearby interactable target
  const nearbyTarget = useMemo(() => {
    if (dist(pos.x, pos.y, NPC_ELDER.x, NPC_ELDER.y) < 105) {
      return { kind: 'elder' as const, label: 'Bilge Dede ile Konuş' };
    }
    if (dist(pos.x, pos.y, NPC_SHOP.x, NPC_SHOP.y) < 105) {
      return { kind: 'shop' as const, label: 'Dükkana Gir' };
    }
    for (const enemy of BASE_ENEMIES) {
      if (dist(pos.x, pos.y, enemy.x, enemy.y) < (enemy.isBoss ? 120 : 100)) {
        return { kind: 'enemy' as const, enemy, label: `${enemy.name} ile Savaş` };
      }
    }
    return null;
  }, [pos.x, pos.y]);

  const handleInteract = useCallback(() => {
    if (!nearbyTarget || anyModalOpen) return;
    playTapSound(settings.soundEnabled);
    if (nearbyTarget.kind === 'elder') setQuestDialogOpen(true);
    else if (nearbyTarget.kind === 'shop') setShopOpen(true);
    else if (nearbyTarget.kind === 'enemy') setActiveBattle(nearbyTarget.enemy);
  }, [anyModalOpen, nearbyTarget, settings.soundEnabled]);

  // Smooth 60fps movement loop (keyboard + virtual joystick)
  useEffect(() => {
    if (anyModalOpen) {
      setWalking(false);
      return;
    }
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      let vx = joyVecRef.current.x;
      let vy = joyVecRef.current.y;

      const k = keysRef.current;
      if (k.has('arrowleft') || k.has('a')) vx -= 1;
      if (k.has('arrowright') || k.has('d')) vx += 1;
      if (k.has('arrowup') || k.has('w')) vy -= 1;
      if (k.has('arrowdown') || k.has('s')) vy += 1;

      const len = Math.hypot(vx, vy);
      if (len > 0.08) {
        const nx = vx / Math.max(1, len);
        const ny = vy / Math.max(1, len);
        const speed = 235;
        setFacing(nx < -0.05 ? 'left' : nx > 0.05 ? 'right' : facing);
        setWalking(true);
        setPos((prev) => ({
          x: Math.max(60, Math.min(WORLD_W - 60, prev.x + nx * speed * dt)),
          y: Math.max(95, Math.min(WORLD_H - 55, prev.y + ny * speed * dt)),
        }));
      } else {
        setWalking(false);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [anyModalOpen, facing]);

  // Keyboard listener
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (anyModalOpen) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      } else if (k === 'e' || k === 'enter' || k === ' ') {
        e.preventDefault();
        handleInteract();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [anyModalOpen, handleInteract]);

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
    const maxR = 42;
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
    setActiveBattle(null);
    updateHero((prev) => {
      let xp = prev.xp + rewards.xp;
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
      if (leveledUp) {
        flashToast(`Seviye Atladın! Artık Seviye ${level} oldun!`);
      } else if (rewards.sp > 0) {
        flashToast(`Boss yenildi! +${rewards.sp} Özel Yetenek Puanı kazandın!`);
      } else {
        flashToast(`+${rewards.xp} XP · +${rewards.coins} Altın kazandın!`);
      }
      return {
        ...prev,
        level,
        xp,
        coins: prev.coins + rewards.coins,
        skillPoints: prev.skillPoints + rewards.sp,
        monstersDefeated: prev.monstersDefeated + (rewards.isBoss ? 0 : 1),
        bossesDefeated: prev.bossesDefeated + (rewards.isBoss ? 1 : 0),
        quest: nextQuest,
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
      return {
        ...prev,
        level,
        xp,
        coins: prev.coins + prev.quest.coinReward,
        skillPoints: prev.skillPoints + prev.quest.spReward,
        quest: buildQuest(nextChapter, unitWord),
      };
    });
    flashToast('Görev ödülü alındı! Bilge Dede yeni görev verdi.');
    setQuestDialogOpen(false);
  };

  const buyOrEquipItem = (itemId: string) => {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    const owned = hero.ownedItems.includes(itemId);
    if (!owned && hero.coins < item.price) {
      flashToast('Yeterli altının yok! Canavar yenerek altın kazan.');
      return;
    }
    playCorrectSound(settings.soundEnabled, 1);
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

  const questReady = hero.quest.progress >= hero.quest.targetCount;

  // ====================================================
  // CHARACTER CREATOR (First Visit / Edit Hero)
  // ====================================================
  if (showCreator) {
    const stageDef = SCHOOL_STAGES.find((s) => s.id === creatorStage) ?? SCHOOL_STAGES[2];
    const unitsForGrade = GRADE_UNITS[hero.grade];

    return (
      <div className="math-board-bg min-h-screen flex flex-col">
        <header className="w-full border-b border-slate-200 bg-white/90 px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToLauncher}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Oyun Merkezi</span>
          </button>
          <span className="font-display text-xl font-extrabold text-slate-900">
            Sayı Krallığı
          </span>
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
                <span>Joystick</span>
              </>
            ) : (
              <>
                <Keyboard className="w-4 h-4 text-blue-700" />
                <span>Klavye</span>
              </>
            )}
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Cute Preview */}
          <div className="lg:col-span-4 rounded-3xl bg-gradient-to-b from-sky-100 via-emerald-50 to-emerald-100 border-2 border-slate-200 p-6 flex flex-col items-center text-center gap-4">
            <div className="font-display text-2xl font-extrabold text-slate-900">
              {hero.name.trim() || 'Kahraman'}
            </div>
            <CuteHeroSprite
              hairStyle={hero.hairStyle}
              hairColor={hero.hairColor}
              outfitColor={hero.outfitColor}
              equippedOutfit={hero.equippedOutfit}
              equippedHat={hero.equippedHat}
              equippedWeapon={hero.equippedWeapon}
              size={150}
            />
            <div className="text-sm font-semibold text-slate-700">
              {getGradeLabel(hero.grade)} · {unitSummary}
            </div>
            <div className="w-full pt-3 border-t border-emerald-200/80 grid grid-cols-3 gap-2 text-xs font-bold tabular-nums text-slate-700">
              <div>Can: {stats.maxHp}</div>
              <div>Güç: {stats.atk}</div>
              <div>Sv.{hero.level}</div>
            </div>
          </div>

          {/* Customization Form */}
          <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col gap-6">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-slate-900">
                Karakterini Oluştur
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                İsmini, saç modelini, rengini ve çalışacağın sınıf ile üniteleri seç.
              </p>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-slate-900">Karakter İsmi</span>
              <input
                type="text"
                maxLength={18}
                value={hero.name}
                onChange={(e) => updateHero((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Örn: Yusuf"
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
                <span className="text-sm font-bold text-slate-900">Başlangıç Kıyafet Rengi</span>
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

            {/* School Stage & Grade Picker (Anaokulu, 1–12) */}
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

            {/* Custom Multi-Unit Selection */}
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
                    : buildQuest(1, formatSelectedUnitsSummary(prev.grade, prev.selectedUnits)),
                }));
                setShowCreator(false);
              }}
              className="tactile-key w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-xl font-extrabold cursor-pointer"
            >
              Maceraya Başla
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ====================================================
  // PLAYABLE 2D STORYBOOK WORLD
  // ====================================================
  return (
    <div className="min-h-screen flex flex-col bg-emerald-100 text-slate-900 select-none">
      {/* Compact RPG Top HUD */}
      <header className="w-full bg-white border-b border-slate-200 px-3 sm:px-6 h-16 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToLauncher}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Oyun Merkezi</span>
          </button>

          <div className="flex items-center gap-3 text-xs sm:text-sm font-bold tabular-nums min-w-0">
            <span className="font-display text-base text-slate-900 truncate">{hero.name}</span>
            <span className="text-blue-800 whitespace-nowrap">Sv.{hero.level}</span>
            <div className="hidden md:flex items-center gap-1.5">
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
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs sm:text-sm font-bold text-amber-900 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Dükkan</span>
          </button>
          <button
            type="button"
            onClick={() => setSkillsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-300 text-xs sm:text-sm font-bold text-purple-900 cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer"
            title="Karakter & Sınıf"
          >
            <User className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 text-slate-700 cursor-pointer"
          >
            {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </header>

      {/* Main 2D Storybook Map */}
      <div className="relative flex-1 overflow-hidden flex items-center justify-center p-2 sm:p-4">
        <div
          className="relative w-full max-w-[1000px] aspect-[1000/580] rounded-3xl overflow-hidden border-4 border-emerald-800/30 shadow-xl"
          style={{
            background:
              'linear-gradient(180deg, #bae6fd 0%, #dbeafe 16%, #a7f3d0 17%, #86efac 58%, #4ade80 100%)',
          }}
        >
          {/* Cobblestone Path */}
          <svg
            viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Hills */}
            <ellipse cx="180" cy="120" rx="220" ry="70" fill="#6ee7b7" opacity="0.7" />
            <ellipse cx="820" cy="110" rx="260" ry="75" fill="#6ee7b7" opacity="0.7" />
            {/* Cozy path connecting village to monsters & Boss */}
            <path
              d="M 240 455 Q 240 360 240 300 Q 380 300 500 280 Q 640 260 855 290"
              stroke="#fde68a"
              strokeWidth="54"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M 520 275 Q 560 190 560 190 M 540 285 Q 640 350 680 370 M 520 300 Q 540 410 560 470"
              stroke="#fde68a"
              strokeWidth="42"
              fill="none"
              strokeLinecap="round"
            />
            {/* Village Cottage */}
            <g transform="translate(80, 120)">
              <rect x="0" y="50" width="120" height="75" rx="8" fill="#fef3c7" stroke="#78350f" strokeWidth="3" />
              <path d="M-12 56 L60 4 L132 56 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="3" strokeLinejoin="round" />
              <rect x="46" y="82" width="28" height="43" rx="4" fill="#92400e" />
              <rect x="14" y="70" width="22" height="22" rx="4" fill="#7dd3fc" stroke="#78350f" strokeWidth="2.5" />
              <rect x="84" y="70" width="22" height="22" rx="4" fill="#7dd3fc" stroke="#78350f" strokeWidth="2.5" />
            </g>
            {/* Shop Awning */}
            <g transform="translate(85, 370)">
              <rect x="0" y="34" width="108" height="58" rx="6" fill="#fef9c3" stroke="#92400e" strokeWidth="2.5" />
              <path d="M-8 38 L8 14 L100 14 L116 38 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
            </g>
            {/* Pine Trees */}
            {[
              [420, 115],
              [720, 125],
              [930, 140],
              [410, 505],
              [770, 505],
              [930, 470],
            ].map(([tx, ty], i) => (
              <g key={i} transform={`translate(${tx}, ${ty})`}>
                <rect x="-7" y="16" width="14" height="24" rx="3" fill="#78350f" />
                <polygon points="0,-36 -28,8 28,8" fill="#15803d" stroke="#14532d" strokeWidth="2" />
                <polygon points="0,-16 -32,20 32,20" fill="#16a34a" stroke="#14532d" strokeWidth="2" />
              </g>
            ))}
            {/* Cute Flowers */}
            {[
              [340, 210],
              [470, 390],
              [650, 210],
              [790, 430],
              [320, 470],
            ].map(([fx, fy], i) => (
              <g key={i} transform={`translate(${fx}, ${fy})`}>
                <circle r="7" fill={i % 2 === 0 ? '#fef08a' : '#f9a8d4'} />
                <circle r="3" fill="#f97316" />
              </g>
            ))}
          </svg>

          {/* Quest Tracker Card (Top Right of Map) */}
          <button
            type="button"
            onClick={() => setQuestDialogOpen(true)}
            className={`absolute top-3 right-3 z-10 text-left rounded-2xl border-2 px-3.5 py-2.5 max-w-[260px] shadow-md cursor-pointer ${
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
                : `İlerleme: ${hero.quest.progress}/${hero.quest.targetCount} · ${getGradeLabel(hero.grade)}`}
            </div>
          </button>

          {/* Bilge Dede (NPC) */}
          <button
            type="button"
            onClick={() => setQuestDialogOpen(true)}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
            style={{
              left: `${(NPC_ELDER.x / WORLD_W) * 100}%`,
              top: `${(NPC_ELDER.y / WORLD_H) * 100}%`,
            }}
          >
            <span className="mb-0.5 px-2 py-0.5 rounded-lg bg-white/95 border border-blue-200 text-[11px] font-extrabold text-blue-900 shadow-xs whitespace-nowrap">
              Bilge Dede {questReady ? '(!)' : '(?)'}
            </span>
            <WiseOldManSprite size={76} />
          </button>

          {/* Shopkeeper NPC */}
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
            style={{
              left: `${(NPC_SHOP.x / WORLD_W) * 100}%`,
              top: `${(NPC_SHOP.y / WORLD_H) * 100}%`,
            }}
          >
            <span className="mb-0.5 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-extrabold text-amber-900 shadow-xs whitespace-nowrap">
              Dükkan
            </span>
            <ShopkeeperSprite size={70} />
          </button>

          {/* Enemies & Boss */}
          {BASE_ENEMIES.map((enemy) => (
            <button
              key={enemy.id}
              type="button"
              onClick={() => setActiveBattle(enemy)}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer hover:scale-105 transition-transform focus:outline-none"
              style={{
                left: `${(enemy.x / WORLD_W) * 100}%`,
                top: `${(enemy.y / WORLD_H) * 100}%`,
              }}
            >
              <span
                className={`mb-0.5 px-2 py-0.5 rounded-lg text-[11px] font-extrabold shadow-xs whitespace-nowrap ${
                  enemy.isBoss
                    ? 'bg-red-700 text-white'
                    : 'bg-white/95 border border-slate-200 text-slate-800'
                }`}
              >
                {enemy.name}
              </span>
              <CuteEnemySprite kind={enemy.kind} size={enemy.isBoss ? 96 : 68} />
            </button>
          ))}

          {/* Player Hero */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 flex flex-col items-center"
            style={{
              left: `${(pos.x / WORLD_W) * 100}%`,
              top: `${(pos.y / WORLD_H) * 100}%`,
            }}
          >
            <span className="px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold mb-0.5 whitespace-nowrap">
              {hero.name}
            </span>
            <CuteHeroSprite
              hairStyle={hero.hairStyle}
              hairColor={hero.hairColor}
              outfitColor={hero.outfitColor}
              equippedOutfit={hero.equippedOutfit}
              equippedHat={hero.equippedHat}
              equippedWeapon={hero.equippedWeapon}
              size={76}
              facing={facing}
              walking={walking}
            />
          </div>

          {/* Toast */}
          {toast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg whitespace-nowrap">
              {toast}
            </div>
          )}

          {/* Smartboard Virtual Joystick (ONLY in touch mode) */}
          {settings.inputMode === 'touch' && (
            <div
              onPointerDown={handleJoyStart}
              onPointerMove={(e) => {
                if (joyCenterRef.current) updateJoy(e.clientX, e.clientY);
              }}
              onPointerUp={handleJoyEnd}
              onPointerCancel={handleJoyEnd}
              className="smartboard-surface absolute bottom-4 left-4 z-20 w-28 h-28 rounded-full bg-white/70 border-4 border-slate-700/35 flex items-center justify-center shadow-lg touch-none"
              aria-label="Yön joystick"
            >
              <div
                className="w-12 h-12 rounded-full bg-blue-700/90 border-2 border-white shadow-md transition-transform duration-75"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
          )}

          {/* Smartboard Interact Button / Keyboard Hint */}
          {settings.inputMode === 'touch' ? (
            <button
              type="button"
              disabled={!nearbyTarget}
              onClick={handleInteract}
              className={`tactile-key absolute bottom-5 right-5 z-20 px-6 py-4 rounded-2xl border-b-4 font-display text-base font-extrabold shadow-lg cursor-pointer ${
                nearbyTarget
                  ? 'bg-amber-500 hover:bg-amber-600 border-amber-700 text-white'
                  : 'bg-white/70 border-slate-300 text-slate-400 cursor-default'
              }`}
            >
              {nearbyTarget ? nearbyTarget.label : 'Yaklaş ve Dokun'}
            </button>
          ) : (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap">
              {nearbyTarget
                ? `[E / Space] ${nearbyTarget.label}`
                : 'WASD / Ok tuşları ile yürü · Karakterlere tıklayınca da açılır'}
            </div>
          )}
        </div>
      </div>

      {/* Bilge Dede Quest Modal */}
      {questDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setQuestDialogOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-md rounded-3xl bg-white border border-slate-200 p-7 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-4">
              <WiseOldManSprite size={68} />
              <div>
                <div className="text-xs font-bold text-blue-700">Bilge Dede</div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  {hero.quest.title}
                </h2>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-700 leading-relaxed">{hero.quest.description}</p>
            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between text-xs sm:text-sm font-bold tabular-nums">
              <span>İlerleme: {hero.quest.progress} / {hero.quest.targetCount}</span>
              <span className="text-amber-700">
                +{hero.quest.xpReward} XP · +{hero.quest.coinReward} Altın
                {hero.quest.spReward > 0 ? ` · +${hero.quest.spReward} YP` : ''}
              </span>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuestDialogOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 cursor-pointer"
              >
                Kapat
              </button>
              {questReady && (
                <button
                  type="button"
                  onClick={claimQuest}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Ödülü Al
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shop Modal */}
      {shopOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setShopOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">
                  Kıyafet ve Ekipman Dükkanı
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Can, XP ve altın kazancını artıran eşyaları altınla al.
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

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_ITEMS.map((item) => {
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
          </div>
        </div>
      )}

      {/* Skill Tree Modal */}
      {skillsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setSkillsOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-xl"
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
                      <div className="font-display font-bold text-base text-slate-900">
                        {sk.name}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{sk.description}</div>
                    </div>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 whitespace-nowrap">
                        <Check className="w-4 h-4" />
                        Açık
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => unlockSkill(sk.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{sk.costSp} YP · Aç</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Real-time First-to-Answer Battle Modal */}
      {activeBattle && (
        <RpgBattleModal
          hero={hero}
          enemy={activeBattle}
          settings={settings}
          onWin={handleBattleWin}
          onClose={() => setActiveBattle(null)}
        />
      )}
    </div>
  );
}
