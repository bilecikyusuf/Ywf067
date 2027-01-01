import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Flame,
  Heart,
  Music,
  Shield,
  Snowflake,
  Swords,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { Difficulty, GameSettings, MathQuestion, QuestionOption } from '../../types/game';
import {
  ENEMY_SKILLS,
  PETS,
  PLAYER_SKILLS,
  POTIONS,
  computeHeroStats,
  type PotionId,
  type RpgEnemyTemplate,
  type RpgHeroSave,
} from '../../types/rpg';
import { generateGradeQuestion } from '../../utils/allGradesGenerator';
import {
  playAttackSound,
  playBossIntroSound,
  playCorrectSound,
  playCritSound,
  playFireballSound,
  playHealSound,
  playIceSpellSound,
  playRoundStartSound,
  playTapSound,
  playVictorySound,
  playWrongSound,
  startBossMusic,
  stopBossMusic,
} from '../../utils/sound';
import { CuteEnemySprite, CuteHeroSprite, CutePetSprite } from './CuteSprite';

interface RpgBattleModalProps {
  hero: RpgHeroSave;
  enemy: RpgEnemyTemplate;
  settings: GameSettings;
  bonusAtk?: number;
  bonusHp?: number;
  onUsePotion: (id: PotionId) => void;
  onWin: (rewards: { xp: number; coins: number; sp: number; isBoss: boolean }) => void;
  onClose: () => void;
}

interface BattleLogEntry {
  id: number;
  side: 'hero' | 'enemy' | 'info';
  attacker: string;
  target: string;
  skillName: string;
  amountText: string;
}

interface FlyingProjectile {
  id: number;
  dir: 'right' | 'left';
  color: string;
  glow: string;
  kind: 'fire' | 'ice' | 'bolt' | 'slash';
  label: string;
}

export function RpgBattleModal({
  hero,
  enemy,
  settings,
  bonusAtk = 0,
  bonusHp = 0,
  onUsePotion,
  onWin,
  onClose,
}: RpgBattleModalProps) {
  const baseHeroStats = computeHeroStats(hero);
  const heroStats = {
    ...baseHeroStats,
    atk: baseHeroStats.atk + bonusAtk,
    maxHp: baseHeroStats.maxHp + bonusHp,
  };
  const equippedPetDef = hero.equippedPet ? PETS.find((p) => p.id === hero.equippedPet) : null;
  const scaleFactor = 1 + (hero.level - 1) * 0.22;
  const enemyMaxHp = Math.round(enemy.baseHp * scaleFactor);
  const enemyAtk = Math.round(enemy.baseAtk * (1 + (hero.level - 1) * 0.16));
  const baseThinkSec = Math.max(4.5, enemy.thinkSec - (hero.level - 1) * 0.35);

  const difficulty: Difficulty =
    hero.level <= 2 ? 'easy' : hero.level <= 5 ? 'medium' : 'hard';

  const [heroHp, setHeroHp] = useState(heroStats.maxHp);
  const [heroTrailHp, setHeroTrailHp] = useState(heroStats.maxHp);
  const [enemyHp, setEnemyHp] = useState(enemyMaxHp);
  const [enemyTrailHp, setEnemyTrailHp] = useState(enemyMaxHp);
  const [roundNum, setRoundNum] = useState(1);
  const [streak, setStreak] = useState(0);
  const [question, setQuestion] = useState<MathQuestion>(() =>
    generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false)
  );
  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    hero.unlockedSkills[0] ?? 'star_strike'
  );
  const [slowNext, setSlowNext] = useState(false);
  const [powerNext, setPowerNext] = useState(false);
  const [superCharge, setSuperCharge] = useState(0);
  const [enemyProgress, setEnemyProgress] = useState(0);
  const [lastHitCallout, setLastHitCallout] = useState<BattleLogEntry | null>(null);
  const [battleLog, setBattleLog] = useState<BattleLogEntry[]>([]);
  const isFinalBoss = enemy.isBoss && enemy.worldId === 100;
  const [roundBanner, setRoundBanner] = useState<string | null>(
    isFinalBoss
      ? `100. DÜNYA · FİNAL BOSS · ${enemy.name.toUpperCase()}`
      : enemy.isBoss
      ? `BOSS SAVAŞI · ${enemy.name.toUpperCase()}`
      : 'RAUND 1 · BAŞLA!'
  );
  const [heroHurt, setHeroHurt] = useState(false);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [heroLunge, setHeroLunge] = useState(false);
  const [enemyLunge, setEnemyLunge] = useState(false);
  const [arenaShake, setArenaShake] = useState(false);
  const [screenFlashColor, setScreenFlashColor] = useState<string | null>(null);
  const [musicOn, setMusicOn] = useState(settings.soundEnabled);
  const [projectiles, setProjectiles] = useState<FlyingProjectile[]>([]);
  const [popups, setPopups] = useState<
    { id: number; side: 'hero' | 'enemy'; text: string; sub?: string; color: string }[]
  >([]);
  const [bursts, setBursts] = useState<
    { id: number; side: 'hero' | 'enemy'; color: string; kind: 'hit' | 'heal' | 'ice' | 'crit' }[]
  >([]);
  const [locked, setLocked] = useState(false);
  const [outcome, setOutcome] = useState<'playing' | 'win' | 'lose'>('playing');
  const [extraCoinPct, setExtraCoinPct] = useState(0);
  const [rewardPack, setRewardPack] = useState<{ xp: number; coins: number; sp: number } | null>(
    null
  );

  const vfxIdRef = useRef(1);
  const finishedRef = useRef(false);
  const lastTickRef = useRef<number>(Date.now());
  const heroHpRef = useRef<number>(heroStats.maxHp);
  const enemyHpRef = useRef<number>(enemyMaxHp);
  const enemyProgressRef = useRef<number>(0);

  // Boss Suspense Music & Dramatic Round Intro!
  useEffect(() => {
    if (enemy.isBoss) {
      playBossIntroSound(settings.soundEnabled);
      if (musicOn && settings.soundEnabled) {
        startBossMusic(true);
      }
      if (isFinalBoss) {
        setScreenFlashColor('rgba(251, 191, 36, 0.45)');
        window.setTimeout(() => setScreenFlashColor(null), 500);
        setArenaShake(true);
        window.setTimeout(() => setArenaShake(false), 600);
      }
    } else {
      playRoundStartSound(settings.soundEnabled);
    }
    const hideTimer = window.setTimeout(() => setRoundBanner(null), isFinalBoss ? 2500 : 1550);
    return () => {
      window.clearTimeout(hideTimer);
      stopBossMusic();
    };
  }, [enemy.isBoss, isFinalBoss, musicOn, settings.soundEnabled]);

  useEffect(() => {
    if (outcome !== 'playing') {
      stopBossMusic();
    }
  }, [outcome]);

  // Trailing damage ghost bars for juicy fighting-game HP drain
  useEffect(() => {
    const t = window.setTimeout(() => setHeroTrailHp(heroHp), 360);
    return () => window.clearTimeout(t);
  }, [heroHp]);

  useEffect(() => {
    const t = window.setTimeout(() => setEnemyTrailHp(enemyHp), 360);
    return () => window.clearTimeout(t);
  }, [enemyHp]);

  const flashScreen = useCallback((color: string) => {
    setScreenFlashColor(color);
    window.setTimeout(() => setScreenFlashColor((cur) => (cur === color ? null : cur)), 270);
  }, []);

  const pushLog = useCallback((entry: Omit<BattleLogEntry, 'id'>) => {
    const full: BattleLogEntry = { ...entry, id: vfxIdRef.current++ };
    setLastHitCallout(full);
    setBattleLog((prev) => [full, ...prev].slice(0, 3));
  }, []);

  const spawnProjectile = useCallback(
    (
      dir: 'right' | 'left',
      color: string,
      glow: string,
      kind: FlyingProjectile['kind'],
      label: string
    ) => {
      const id = vfxIdRef.current++;
      setProjectiles((prev) => [...prev.slice(-3), { id, dir, color, glow, kind, label }]);
      window.setTimeout(() => {
        setProjectiles((prev) => prev.filter((p) => p.id !== id));
      }, 450);
    },
    []
  );

  const spawnVfx = useCallback(
    (
      side: 'hero' | 'enemy',
      text: string,
      color: string,
      kind: 'hit' | 'heal' | 'ice' | 'crit',
      sub?: string
    ) => {
      const id = vfxIdRef.current++;
      setPopups((prev) => [...prev.slice(-5), { id, side, text, sub, color }]);
      setBursts((prev) => [...prev.slice(-4), { id, side, color, kind }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 980);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 560);
    },
    []
  );

  const triggerEnemyAttack = useCallback(
    (reason: 'wrong' | 'timeout') => {
      if (finishedRef.current) return;
      const skill = ENEMY_SKILLS[Math.floor(Math.random() * ENEMY_SKILLS.length)];
      const dmg = Math.max(6, Math.round(enemyAtk * skill.damageMult));
      setStreak(0);
      playWrongSound(settings.soundEnabled);
      playFireballSound(settings.soundEnabled);

      setEnemyLunge(true);
      spawnProjectile('left', enemy.tint || '#ef4444', '#fca5a5', 'fire', skill.name);
      window.setTimeout(() => setEnemyLunge(false), 340);

      // Impact hits hero right as projectile lands!
      window.setTimeout(() => {
        if (finishedRef.current) return;
        playAttackSound(settings.soundEnabled);
        setHeroHurt(true);
        setArenaShake(true);
        flashScreen('rgba(239,68,68,0.34)');
        spawnVfx('hero', `-${dmg}`, '#ef4444', 'hit', `${enemy.name}: ${skill.name}`);
        pushLog({
          side: 'enemy',
          attacker: enemy.name,
          target: hero.name,
          skillName: skill.name,
          amountText: `-${dmg} Can${reason === 'timeout' ? ' (Hızlı!)' : ''}`,
        });

        window.setTimeout(() => setHeroHurt(false), 360);
        window.setTimeout(() => setArenaShake(false), 320);

        if (skill.healSelf > 0) {
          const healed = Math.min(enemyMaxHp, enemyHpRef.current + skill.healSelf);
          enemyHpRef.current = healed;
          setEnemyHp(healed);
          spawnVfx('enemy', `+${skill.healSelf}`, '#10b981', 'heal', 'Yenileme');
        }

        const nextHeroHp = Math.max(0, heroHpRef.current - dmg);
        heroHpRef.current = nextHeroHp;
        setHeroHp(nextHeroHp);
        if (nextHeroHp <= 0) {
          finishedRef.current = true;
          stopBossMusic();
          setOutcome('lose');
        }
      }, 240);

      setLocked(true);
      window.setTimeout(() => {
        if (finishedRef.current) return;
        setRoundNum((r) => r + 1);
        setQuestion(generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false));
        enemyProgressRef.current = 0;
        setEnemyProgress(0);
        setSlowNext(false);
        setLocked(false);
      }, 1180);
    },
    [
      difficulty,
      enemy.name,
      enemy.tint,
      enemyAtk,
      enemyMaxHp,
      flashScreen,
      hero.grade,
      hero.name,
      hero.selectedUnits,
      pushLog,
      settings.soundEnabled,
      spawnProjectile,
      spawnVfx,
    ]
  );

  // Real-time enemy first-to-answer timer
  useEffect(() => {
    if (outcome !== 'playing' || locked) return;
    lastTickRef.current = Date.now();
    const durationMs = (slowNext ? baseThinkSec * 1.65 : baseThinkSec) * 1000;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      const next = enemyProgressRef.current + (dt / durationMs) * 100;
      if (next >= 100) {
        enemyProgressRef.current = 100;
        setEnemyProgress(100);
        window.clearInterval(timer);
        triggerEnemyAttack('timeout');
      } else {
        enemyProgressRef.current = next;
        setEnemyProgress(next);
      }
    }, 80);

    return () => window.clearInterval(timer);
  }, [baseThinkSec, locked, outcome, question.id, slowNext, triggerEnemyAttack]);

  const handleAnswer = useCallback(
    (opt: QuestionOption) => {
      if (outcome !== 'playing' || locked || finishedRef.current) return;
      if (opt.label === question.answerLabel) {
        const skill =
          PLAYER_SKILLS.find((s) => s.id === selectedSkillId) ?? PLAYER_SKILLS[0];
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setSuperCharge((c) => Math.min(100, c + 34));
        const powerMult = powerNext ? 2 : 1;
        const streakBonus = 1 + Math.min(nextStreak - 1, 5) * 0.06;
        const dmg = Math.round(heroStats.atk * skill.damageMult * powerMult * streakBonus);
        const isCrit = powerMult === 2 || nextStreak >= 3;
        if (powerNext) setPowerNext(false);

        playCorrectSound(settings.soundEnabled, isCrit ? 5 : 2);
        if (skill.slowEnemy) playIceSpellSound(settings.soundEnabled);
        else if (skill.id === 'fire_wave') playFireballSound(settings.soundEnabled);
        else if (isCrit) playCritSound(settings.soundEnabled);
        else playAttackSound(settings.soundEnabled);

        const projKind: FlyingProjectile['kind'] = skill.slowEnemy
          ? 'ice'
          : skill.id === 'fire_wave'
          ? 'fire'
          : isCrit
          ? 'bolt'
          : 'slash';
        const projColor = isCrit ? '#f59e0b' : skill.color || '#38bdf8';

        setHeroLunge(true);
        spawnProjectile('right', projColor, '#fef08a', projKind, skill.name);
        window.setTimeout(() => setHeroLunge(false), 340);

        if (skill.heal > 0) {
          playHealSound(settings.soundEnabled);
          const healed = Math.min(heroStats.maxHp, heroHpRef.current + skill.heal);
          heroHpRef.current = healed;
          setHeroHp(healed);
          spawnVfx('hero', `+${skill.heal}`, '#10b981', 'heal', 'Şifa!');
        }
        if (skill.slowEnemy) setSlowNext(true);
        if (skill.coinBonusPct > 0) {
          setExtraCoinPct((c) => Math.min(100, c + skill.coinBonusPct));
          spawnVfx('hero', `+${skill.coinBonusPct}%`, '#f59e0b', 'heal', 'Altın');
        }

        setLocked(true);
        window.setTimeout(() => {
          if (finishedRef.current) return;
          setEnemyHurt(true);
          setArenaShake(true);
          flashScreen(isCrit ? 'rgba(250,204,21,0.34)' : 'rgba(56,189,248,0.22)');
          spawnVfx(
            'enemy',
            `-${dmg}`,
            isCrit ? '#f59e0b' : skill.color || '#2563eb',
            isCrit ? 'crit' : skill.slowEnemy ? 'ice' : 'hit',
            isCrit ? `KRİTİK! ${skill.name}` : skill.name
          );
          pushLog({
            side: 'hero',
            attacker: hero.name,
            target: enemy.name,
            skillName: skill.name,
            amountText: `-${dmg} Can${isCrit ? ' (KRİTİK!)' : ''}`,
          });
          window.setTimeout(() => setEnemyHurt(false), 360);
          window.setTimeout(() => setArenaShake(false), 300);

          const nextEnemyHp = Math.max(0, enemyHpRef.current - dmg);
          enemyHpRef.current = nextEnemyHp;
          setEnemyHp(nextEnemyHp);
          if (nextEnemyHp <= 0 && !finishedRef.current) {
            finishedRef.current = true;
            stopBossMusic();
            playVictorySound(settings.soundEnabled);
            const xpEarned = Math.round(
              enemy.xpReward * (1 + (hero.level - 1) * 0.15) * (1 + heroStats.xpBonusPct / 100)
            );
            const coinsEarned = Math.round(
              enemy.coinReward *
                (1 + (hero.level - 1) * 0.12) *
                (1 + (heroStats.coinBonusPct + extraCoinPct + skill.coinBonusPct) / 100)
            );
            const spEarned = enemy.isBoss ? 1 : 0;
            setRewardPack({ xp: xpEarned, coins: coinsEarned, sp: spEarned });
            setOutcome('win');
            return;
          }

          window.setTimeout(() => {
            if (finishedRef.current) return;
            setRoundNum((r) => r + 1);
            setQuestion(generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false));
            enemyProgressRef.current = 0;
            setEnemyProgress(0);
            setLocked(false);
          }, 520);
        }, 240);
      } else {
        triggerEnemyAttack('wrong');
      }
    },
    [
      difficulty,
      enemy.coinReward,
      enemy.isBoss,
      enemy.name,
      enemy.xpReward,
      extraCoinPct,
      flashScreen,
      hero.grade,
      hero.level,
      hero.name,
      hero.selectedUnits,
      heroStats.atk,
      heroStats.coinBonusPct,
      heroStats.maxHp,
      heroStats.xpBonusPct,
      locked,
      outcome,
      powerNext,
      pushLog,
      question.answerLabel,
      selectedSkillId,
      settings.soundEnabled,
      spawnProjectile,
      spawnVfx,
      streak,
      triggerEnemyAttack,
    ]
  );

  const handlePotionClick = (id: PotionId) => {
    if (outcome !== 'playing' || locked || finishedRef.current) return;
    const count = hero.potions[id] ?? 0;
    if (count <= 0) return;
    playTapSound(settings.soundEnabled);
    onUsePotion(id);
    if (id === 'potion_hp') {
      playHealSound(settings.soundEnabled);
      const healed = Math.min(heroStats.maxHp, heroHpRef.current + 60);
      heroHpRef.current = healed;
      setHeroHp(healed);
      spawnVfx('hero', '+60', '#10b981', 'heal', 'Can İksiri');
      pushLog({
        side: 'info',
        attacker: hero.name,
        target: hero.name,
        skillName: 'Can İksiri',
        amountText: '+60 Can',
      });
    } else if (id === 'potion_freeze') {
      playIceSpellSound(settings.soundEnabled);
      setSlowNext(true);
      enemyProgressRef.current = Math.max(0, enemyProgressRef.current - 35);
      setEnemyProgress(enemyProgressRef.current);
      spawnVfx('enemy', 'BUZ!', '#0ea5e9', 'ice', 'Yavaşladı');
      pushLog({
        side: 'info',
        attacker: hero.name,
        target: enemy.name,
        skillName: 'Buz İksiri',
        amountText: 'Yavaşlattı!',
      });
    } else if (id === 'potion_power') {
      playCritSound(settings.soundEnabled);
      setPowerNext(true);
      spawnVfx('hero', '2× GÜÇ!', '#f59e0b', 'crit', 'Hazır');
      pushLog({
        side: 'info',
        attacker: hero.name,
        target: hero.name,
        skillName: 'Güç İksiri',
        amountText: '2× Hasar Hazır!',
      });
    }
  };

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || outcome !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0 && question.options[idx]) {
        e.preventDefault();
        handleAnswer(question.options[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAnswer, outcome, question.options, settings.inputMode]);

  const heroHpPct = Math.max(0, Math.min(100, (heroHp / heroStats.maxHp) * 100));
  const heroTrailPct = Math.max(heroHpPct, Math.min(100, (heroTrailHp / heroStats.maxHp) * 100));
  const enemyHpPct = Math.max(0, Math.min(100, (enemyHp / enemyMaxHp) * 100));
  const enemyTrailPct = Math.max(enemyHpPct, Math.min(100, (enemyTrailHp / enemyMaxHp) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-5 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`animate-pop-in w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-3xl shadow-2xl p-4 sm:p-6 flex flex-col gap-3.5 border-2 ${
          enemy.isBoss
            ? 'bg-slate-950 border-red-600/80 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top Battle Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black tracking-wide ${
                enemy.isBoss
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              {enemy.isBoss ? 'BOSS SAVAŞI' : 'DÜELLO'} · RAUND {roundNum}
            </span>
            {streak >= 2 && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black shadow ${
                  streak >= 5
                    ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 text-slate-950 animate-pulse'
                    : streak >= 3
                    ? 'bg-orange-400 text-slate-950'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {streak}× SERİ (+%{Math.min(streak - 1, 5) * 6} HASAR)
              </span>
            )}
            <button
              type="button"
              disabled={superCharge < 100 || outcome !== 'playing' || locked}
              onClick={() => {
                if (superCharge < 100 || outcome !== 'playing' || locked || finishedRef.current) return;
                setSuperCharge(0);
                const superDmg = Math.round(heroStats.atk * 2.6);
                playCritSound(settings.soundEnabled);
                playFireballSound(settings.soundEnabled);
                setHeroLunge(true);
                spawnProjectile('right', '#facc15', '#f97316', 'bolt', 'SÜPER VURUŞ!');
                window.setTimeout(() => setHeroLunge(false), 360);
                setLocked(true);
                window.setTimeout(() => {
                  if (finishedRef.current) return;
                  setEnemyHurt(true);
                  setArenaShake(true);
                  flashScreen('rgba(250,204,21,0.45)');
                  spawnVfx('enemy', `-${superDmg}`, '#facc15', 'crit', 'SÜPER VURUŞ!');
                  pushLog({
                    side: 'hero',
                    attacker: hero.name,
                    target: enemy.name,
                    skillName: 'Süper Vuruş',
                    amountText: `-${superDmg} Can (DEV!)`,
                  });
                  window.setTimeout(() => setEnemyHurt(false), 380);
                  window.setTimeout(() => setArenaShake(false), 320);
                  const nextEnemyHp = Math.max(0, enemyHpRef.current - superDmg);
                  enemyHpRef.current = nextEnemyHp;
                  setEnemyHp(nextEnemyHp);
                  if (nextEnemyHp <= 0 && !finishedRef.current) {
                    finishedRef.current = true;
                    stopBossMusic();
                    playVictorySound(settings.soundEnabled);
                    const xpEarned = Math.round(
                      enemy.xpReward * (1 + (hero.level - 1) * 0.15) * (1 + heroStats.xpBonusPct / 100)
                    );
                    const coinsEarned = Math.round(
                      enemy.coinReward *
                        (1 + (hero.level - 1) * 0.12) *
                        (1 + (heroStats.coinBonusPct + extraCoinPct) / 100)
                    );
                    setRewardPack({ xp: xpEarned, coins: coinsEarned, sp: enemy.isBoss ? 1 : 0 });
                    setOutcome('win');
                    return;
                  }
                  setLocked(false);
                }, 260);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-black transition ${
                superCharge >= 100
                  ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-rose-500 border-yellow-200 text-slate-950 shadow-lg animate-pulse cursor-pointer'
                  : 'bg-slate-900/60 border-white/15 text-amber-200 cursor-default'
              }`}
              title="Her doğru cevap +34% doldurur"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{superCharge >= 100 ? 'SÜPER VURUŞ!' : `Süper %${superCharge}`}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            {enemy.isBoss && settings.soundEnabled && (
              <button
                type="button"
                onClick={() => {
                  setMusicOn((v) => {
                    const next = !v;
                    if (next) startBossMusic(true);
                    else stopBossMusic();
                    return next;
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 cursor-pointer"
                title="Boss Müziği"
              >
                {musicOn ? <Music className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                <span className="hidden sm:inline">{musicOn ? 'Müzik Açık' : 'Sessiz'}</span>
              </button>
            )}
            {outcome === 'playing' && (
              <button
                type="button"
                onClick={() => {
                  stopBossMusic();
                  onClose();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  enemy.isBoss
                    ? 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <X className="w-4 h-4" />
                <span>Kaç</span>
              </button>
            )}
          </div>
        </div>

        {/* DRAMATIC EXPLOSIVE VS ARENA STAGE */}
        <div
          className={`relative rounded-3xl p-4 sm:p-6 overflow-hidden border-2 ${
            enemy.isBoss
              ? 'bg-gradient-to-b from-slate-950 via-red-950/90 to-slate-900 border-red-500/60'
              : 'bg-gradient-to-b from-indigo-900 via-sky-700 to-emerald-700 border-sky-400/50'
          } ${arenaShake ? 'animate-shake' : ''}`}
        >
          {/* Ambient rising embers / arena sparks */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, i) => (
              <span
                key={i}
                className="animate-ember-rise absolute bottom-0 rounded-full"
                style={
                  {
                    left: `${6 + i * 8}%`,
                    width: `${4 + (i % 3) * 2}px`,
                    height: `${4 + (i % 3) * 2}px`,
                    backgroundColor: enemy.isBoss
                      ? i % 2 === 0
                        ? '#f87171'
                        : '#fbbf24'
                      : i % 2 === 0
                      ? '#fde047'
                      : '#7dd3fc',
                    '--dur': `${2.4 + (i % 4) * 0.65}s`,
                    '--drift': `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 8)}px`,
                    animationDelay: `${i * 0.25}s`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Ground Perspective Arena Floor */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-30"
            style={{
              backgroundImage: enemy.isBoss
                ? 'radial-gradient(ellipse at center, #ef4444 0%, transparent 72%)'
                : 'radial-gradient(ellipse at center, #34d399 0%, transparent 72%)',
            }}
            aria-hidden="true"
          />

          {/* Hit Flash Overlay */}
          {screenFlashColor && (
            <div
              className="animate-hit-flash pointer-events-none absolute inset-0 z-20"
              style={{ backgroundColor: screenFlashColor }}
            />
          )}

          {/* 100. Dünya Final Boss Aura Ring */}
          {isFinalBoss && (
            <div
              className="pointer-events-none absolute right-6 sm:right-14 bottom-4 w-44 h-44 sm:w-56 sm:h-56 rounded-full border-4 border-amber-300/60 shadow-[0_0_60px_rgba(251,191,36,0.55)] animate-pulse"
              aria-hidden="true"
            />
          )}

          {/* Boss / Round Intro Banner */}
          {roundBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 flex justify-center px-3">
              <div
                className={`animate-boss-banner px-6 py-3 rounded-2xl font-display font-black tracking-wider shadow-2xl border-2 text-center ${
                  isFinalBoss
                    ? 'text-xl sm:text-3xl bg-gradient-to-r from-red-900 via-amber-600 to-red-900 border-amber-200 text-amber-50 shadow-[0_0_40px_rgba(251,191,36,0.75)]'
                    : enemy.isBoss
                    ? 'text-2xl sm:text-3xl bg-red-700/95 border-amber-300 text-amber-200'
                    : 'text-2xl sm:text-3xl bg-slate-900/90 border-sky-300 text-white'
                }`}
              >
                {isFinalBoss && (
                  <div className="text-[10px] sm:text-xs tracking-[0.3em] text-amber-200 mb-0.5">
                    SON SAVAŞ · EFSANEVİ MEYDAN OKUMA
                  </div>
                )}
                {roundBanner}
              </div>
            </div>
          )}

          {/* Flying Projectiles Across Arena (CLEARLY shows who fired at whom!) */}
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
            {projectiles.map((p) => (
              <div
                key={p.id}
                className={`absolute flex items-center gap-1.5 ${
                  p.dir === 'right' ? 'animate-proj-right' : 'animate-proj-left'
                }`}
                style={{ top: '54%' }}
              >
                {p.dir === 'left' && (
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center font-black text-white shadow-2xl border-2 border-white"
                    style={{
                      backgroundColor: p.color,
                      boxShadow: `0 0 26px 8px ${p.glow}`,
                    }}
                  >
                    {p.kind === 'ice' ? '❄️' : p.kind === 'fire' ? '🔥' : '⚡'}
                  </span>
                )}
                <span
                  className="h-3 w-16 sm:w-24 rounded-full opacity-85"
                  style={{
                    background:
                      p.dir === 'right'
                        ? `linear-gradient(to left, ${p.color}, transparent)`
                        : `linear-gradient(to right, ${p.color}, transparent)`,
                  }}
                />
                {p.dir === 'right' && (
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center font-black text-white shadow-2xl border-2 border-white"
                    style={{
                      backgroundColor: p.color,
                      boxShadow: `0 0 26px 8px ${p.glow}`,
                    }}
                  >
                    {p.kind === 'ice' ? '❄️' : p.kind === 'fire' ? '🔥' : p.kind === 'bolt' ? '⚡' : '⚔️'}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Center VS Badge */}
          <div
            className="pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-slate-950/70 border-2 border-amber-300/80 flex items-center justify-center font-display text-sm font-black text-amber-300 shadow-xl"
            aria-hidden="true"
          >
            VS
          </div>

          {/* Hero & Enemy Columns */}
          <div className="relative z-10 grid grid-cols-2 gap-4 sm:gap-10">
            {/* Hero Side */}
            <div className="relative flex flex-col items-center gap-2.5">
              <div className="w-full max-w-[240px]">
                <div className="flex items-center justify-between text-xs sm:text-sm font-extrabold text-white mb-1 drop-shadow">
                  <span className="truncate">{hero.name} (Sen)</span>
                  <span className="tabular-nums text-emerald-300">
                    {heroHp}/{heroStats.maxHp}
                  </span>
                </div>
                <div className="relative h-4 rounded-full bg-slate-900/80 overflow-hidden border border-white/30">
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-300 transition-all duration-300"
                    style={{ width: `${heroTrailPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-150"
                    style={{ width: `${heroHpPct}%` }}
                  />
                </div>
              </div>

              <div
                className={`relative flex items-end justify-center gap-2 ${
                  heroLunge ? 'animate-lunge-right' : heroHurt ? 'animate-recoil-left' : ''
                }`}
              >
                {powerNext && (
                  <div
                    className="pointer-events-none absolute -inset-3 rounded-full bg-amber-300/35 ring-4 ring-amber-400/80 animate-pulse"
                    aria-hidden="true"
                  />
                )}
                {equippedPetDef && (
                  <div className="flex flex-col items-center -mb-0.5" title={equippedPetDef.name}>
                    <CutePetSprite kind={equippedPetDef.kind} size={46} />
                  </div>
                )}
                <CuteHeroSprite
                  gender={hero.gender}
                  hairStyle={hero.hairStyle}
                  hairColor={hero.hairColor}
                  outfitColor={hero.outfitColor}
                  equippedOutfit={hero.equippedOutfit}
                  equippedHat={hero.equippedHat}
                  equippedWeapon={hero.equippedWeapon}
                  size={108}
                  hurt={heroHurt}
                />

                {/* Hero impact bursts */}
                {bursts
                  .filter((b) => b.side === 'hero')
                  .map((b) => (
                    <div key={b.id} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span
                        className="animate-ring-burst absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4"
                        style={{ borderColor: b.color }}
                      />
                      {Array.from({ length: 10 }).map((_, i) => (
                        <span
                          key={i}
                          className="animate-spark-fly absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full"
                          style={
                            {
                              backgroundColor: b.color,
                              '--ang': `${i * 36}deg`,
                              '--dist': `${54 + (i % 2) * 18}px`,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  ))}

                {/* Hero floating numbers */}
                {popups
                  .filter((p) => p.side === 'hero')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="animate-dmg-float pointer-events-none absolute left-1/2 top-0 z-20 flex flex-col items-center whitespace-nowrap"
                    >
                      {p.sub && (
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slate-950/90 border border-white/40 shadow text-white mb-0.5">
                          {p.sub}
                        </span>
                      )}
                      <span
                        className="font-display text-4xl sm:text-5xl font-black drop-shadow-[0_3px_0_rgba(15,23,42,0.9)] tabular-nums"
                        style={{ color: p.color }}
                      >
                        {p.text}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Enemy Side */}
            <div className="relative flex flex-col items-center gap-2.5">
              <div className="w-full max-w-[240px]">
                <div className="flex items-center justify-between text-xs sm:text-sm font-extrabold text-white mb-1 drop-shadow">
                  <span className="truncate">
                    {enemy.isBoss ? '👑 ' : ''}
                    {enemy.name}
                  </span>
                  <span className="tabular-nums text-red-300">
                    {enemyHp}/{enemyMaxHp}
                  </span>
                </div>
                <div className="relative h-4 rounded-full bg-slate-900/80 overflow-hidden border border-white/30">
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-300 transition-all duration-300"
                    style={{ width: `${enemyTrailPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 to-rose-400 transition-all duration-150"
                    style={{ width: `${enemyHpPct}%` }}
                  />
                </div>
                {outcome === 'playing' && (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="text-[10px] font-extrabold text-amber-200 whitespace-nowrap">
                      {slowNext ? '❄️ Yavaşladı' : 'Atış hızı'}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-900/75 overflow-hidden border border-white/20">
                      <div
                        className={`h-full transition-all duration-75 ${
                          slowNext ? 'bg-sky-400' : 'bg-gradient-to-r from-amber-400 to-red-500'
                        }`}
                        style={{ width: `${enemyProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                className={`relative ${
                  enemyLunge ? 'animate-lunge-left' : enemyHurt ? 'animate-recoil-right' : ''
                }`}
              >
                {enemy.isBoss && (
                  <div
                    className="pointer-events-none absolute -inset-3 rounded-full bg-red-500/25 ring-4 ring-red-400/70 animate-pulse"
                    aria-hidden="true"
                  />
                )}
                {slowNext && (
                  <div
                    className="pointer-events-none absolute -inset-2 rounded-full bg-sky-300/35 ring-4 ring-sky-400/80"
                    aria-hidden="true"
                  />
                )}
                <CuteEnemySprite
                  kind={enemy.kind}
                  tint={enemy.tint}
                  size={enemy.isBoss ? 116 : 102}
                  hurt={enemyHurt}
                />

                {bursts
                  .filter((b) => b.side === 'enemy')
                  .map((b) => (
                    <div key={b.id} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span
                        className="animate-ring-burst absolute left-1/2 top-1/2 w-28 h-28 rounded-full border-4"
                        style={{ borderColor: b.color }}
                      />
                      {(b.kind === 'hit' || b.kind === 'crit') && (
                        <span
                          className="animate-slash-sweep absolute left-1/2 top-1/2 w-32 h-3 rounded-full shadow-lg"
                          style={{ backgroundColor: b.kind === 'crit' ? '#fbbf24' : '#ffffff' }}
                        />
                      )}
                      {Array.from({ length: b.kind === 'crit' ? 14 : 10 }).map((_, i) => (
                        <span
                          key={i}
                          className="animate-spark-fly absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full"
                          style={
                            {
                              backgroundColor: i % 2 === 0 ? b.color : '#fef08a',
                              '--ang': `${(360 / (b.kind === 'crit' ? 14 : 10)) * i}deg`,
                              '--dist': `${b.kind === 'crit' ? 86 : 62 + (i % 2) * 18}px`,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  ))}

                {popups
                  .filter((p) => p.side === 'enemy')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="animate-dmg-float pointer-events-none absolute left-1/2 top-0 z-20 flex flex-col items-center whitespace-nowrap"
                    >
                      {p.sub && (
                        <span
                          className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border shadow mb-0.5"
                          style={{
                            backgroundColor: p.color === '#f59e0b' ? '#fef3c7' : '#0f172a',
                            borderColor: p.color,
                            color: p.color === '#f59e0b' ? '#0f172a' : '#ffffff',
                          }}
                        >
                          {p.sub}
                        </span>
                      )}
                      <span
                        className="font-display text-4xl sm:text-5xl font-black drop-shadow-[0_3px_0_rgba(15,23,42,0.9)] tabular-nums"
                        style={{ color: p.color }}
                      >
                        {p.text}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* CRYSTAL-CLEAR "KIM KIME VURDU" HIT CALLOUT + MINI BATTLE LOG */}
        {lastHitCallout && (
          <div
            className={`rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-2 text-xs sm:text-sm font-extrabold ${
              lastHitCallout.side === 'hero'
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : lastHitCallout.side === 'enemy'
                ? 'bg-red-50 border-red-400 text-red-950'
                : 'bg-sky-50 border-sky-300 text-sky-950'
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span>{lastHitCallout.side === 'hero' ? '⚔️' : lastHitCallout.side === 'enemy' ? '💥' : '✨'}</span>
              <span className="font-black">{lastHitCallout.attacker}</span>
              <span className="opacity-65">→</span>
              <span className="font-black">{lastHitCallout.target}</span>
              <span className="px-2 py-0.5 rounded-lg bg-white/80 text-[11px] border border-black/10">
                {lastHitCallout.skillName}
              </span>
            </div>
            <span className="font-display text-sm sm:text-base font-black tabular-nums">
              {lastHitCallout.amountText}
            </span>
          </div>
        )}

        {battleLog.length > 1 && (
          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {battleLog.slice(1).map((entry) => (
              <span
                key={entry.id}
                className={`px-2.5 py-1 rounded-lg border ${
                  enemy.isBoss
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                {entry.attacker} → {entry.target}: {entry.amountText}
              </span>
            ))}
          </div>
        )}

        {/* Battle Controls */}
        {outcome === 'playing' && (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {PLAYER_SKILLS.filter((s) => hero.unlockedSkills.includes(s.id)).map((skill) => {
                const active = selectedSkillId === skill.id;
                const Icon =
                  skill.id === 'heal_light'
                    ? Heart
                    : skill.id === 'time_freeze'
                    ? Snowflake
                    : skill.id === 'gold_lightning'
                    ? Coins
                    : skill.id === 'fire_wave'
                    ? Zap
                    : Shield;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => setSelectedSkillId(skill.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-600 text-white shadow'
                        : enemy.isBoss
                        ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" style={{ color: active ? '#fef08a' : skill.color }} />
                    <span>{skill.name}</span>
                  </button>
                );
              })}

              <span className="hidden sm:inline-block w-px h-6 bg-slate-500/30 mx-1" aria-hidden="true" />

              {POTIONS.map((pot) => {
                const qty = hero.potions[pot.id] ?? 0;
                const PotIcon =
                  pot.id === 'potion_hp'
                    ? Heart
                    : pot.id === 'potion_freeze'
                    ? Snowflake
                    : Flame;
                const isArmed =
                  (pot.id === 'potion_power' && powerNext) ||
                  (pot.id === 'potion_freeze' && slowNext);
                return (
                  <button
                    key={pot.id}
                    type="button"
                    disabled={qty <= 0 || locked}
                    onClick={() => handlePotionClick(pot.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default ${
                      isArmed
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : enemy.isBoss
                        ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-800'
                    }`}
                    title={pot.description}
                  >
                    <PotIcon className="w-3.5 h-3.5 shrink-0" style={{ color: pot.color }} />
                    <span>{pot.name.replace(' İksiri', '')}</span>
                    <span className="tabular-nums px-1.5 py-0.5 rounded-md bg-white text-slate-900 border border-slate-300 text-[11px]">
                      {qty}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className={`rounded-2xl border-2 p-4 sm:p-5 text-center ${
                enemy.isBoss
                  ? 'bg-slate-900 border-red-500/40 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              {question.promptSub && (
                <div className={`text-xs font-bold mb-1 ${enemy.isBoss ? 'text-amber-300' : 'text-blue-700'}`}>
                  {question.promptSub}
                </div>
              )}
              <div className="font-display text-3xl sm:text-4xl font-extrabold">
                {question.prompt}
              </div>
            </div>

            <div className="smartboard-surface grid grid-cols-2 gap-3">
              {question.options.map((opt, idx) => (
                <button
                  key={`${question.id}_${opt.label}_${idx}`}
                  type="button"
                  disabled={locked}
                  onClick={() => handleAnswer(opt)}
                  className={`tactile-key flex items-center justify-center gap-2 py-4 sm:py-5 px-4 rounded-2xl border-2 border-b-4 font-display text-xl sm:text-2xl font-extrabold cursor-pointer disabled:opacity-60 ${
                    enemy.isBoss
                      ? 'bg-slate-900 hover:bg-red-900/60 border-slate-600 hover:border-amber-400 text-white'
                      : 'bg-white hover:bg-blue-50 border-slate-300 hover:border-blue-600 text-slate-900'
                  }`}
                >
                  {settings.inputMode === 'desktop' && (
                    <span className="text-xs font-mono opacity-55">{idx + 1}.</span>
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {outcome === 'win' && rewardPack && (
          <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-6 text-center text-emerald-950">
            <h3 className="font-display text-3xl font-extrabold text-emerald-900">
              Zafer!
            </h3>
            <p className="mt-1 text-sm text-emerald-800">
              {enemy.name} yenildi! Ödüllerin hesabına eklendi.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-lg font-extrabold tabular-nums">
              <span className="text-blue-800">+{rewardPack.xp} XP</span>
              <span className="text-amber-700">+{rewardPack.coins} Altın</span>
              {rewardPack.sp > 0 && (
                <span className="text-purple-800">+{rewardPack.sp} Yetenek Puanı!</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onWin({ ...rewardPack, isBoss: enemy.isBoss })}
              className="tactile-key mt-6 px-8 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-lg font-bold cursor-pointer"
            >
              Haritaya Dön
            </button>
          </div>
        )}

        {outcome === 'lose' && (
          <div className="rounded-3xl bg-red-50 border-2 border-red-300 p-6 text-center text-red-950">
            <h3 className="font-display text-3xl font-extrabold text-red-900">
              Yenildin!
            </h3>
            <p className="mt-1 text-sm text-red-800">
              Büyük Dükkan Evinden yeni zırh ve kılıç alarak daha güçlü dön!
            </p>
            <button
              type="button"
              onClick={() => {
                stopBossMusic();
                onClose();
              }}
              className="tactile-key mt-6 px-8 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border-b-4 border-slate-950 text-white font-display text-lg font-bold cursor-pointer"
            >
              Köye Dön
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
