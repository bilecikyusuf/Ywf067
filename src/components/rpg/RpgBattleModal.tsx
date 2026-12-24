import { useCallback, useEffect, useRef, useState } from 'react';
import { Shield, Zap, Heart, Snowflake, Coins, X, Flame } from 'lucide-react';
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
  playCorrectSound,
  playTapSound,
  playVictorySound,
  playWrongSound,
} from '../../utils/sound';
import { CuteEnemySprite, CuteHeroSprite, CutePetSprite } from './CuteSprite';

interface RpgBattleModalProps {
  hero: RpgHeroSave;
  enemy: RpgEnemyTemplate;
  settings: GameSettings;
  onUsePotion: (id: PotionId) => void;
  onWin: (rewards: { xp: number; coins: number; sp: number; isBoss: boolean }) => void;
  onClose: () => void;
}

export function RpgBattleModal({
  hero,
  enemy,
  settings,
  onUsePotion,
  onWin,
  onClose,
}: RpgBattleModalProps) {
  const heroStats = computeHeroStats(hero);
  const equippedPetDef = hero.equippedPet ? PETS.find((p) => p.id === hero.equippedPet) : null;
  const scaleFactor = 1 + (hero.level - 1) * 0.22;
  const enemyMaxHp = Math.round(enemy.baseHp * scaleFactor);
  const enemyAtk = Math.round(enemy.baseAtk * (1 + (hero.level - 1) * 0.16));
  const baseThinkSec = Math.max(4.5, enemy.thinkSec - (hero.level - 1) * 0.35);

  const difficulty: Difficulty =
    hero.level <= 2 ? 'easy' : hero.level <= 5 ? 'medium' : 'hard';

  const [heroHp, setHeroHp] = useState(heroStats.maxHp);
  const [enemyHp, setEnemyHp] = useState(enemyMaxHp);
  const [question, setQuestion] = useState<MathQuestion>(() =>
    generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false)
  );
  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    hero.unlockedSkills[0] ?? 'star_strike'
  );
  const [slowNext, setSlowNext] = useState(false);
  const [powerNext, setPowerNext] = useState(false);
  const [enemyProgress, setEnemyProgress] = useState(0); // 0..100
  const [banner, setBanner] = useState<{ text: string; tone: 'hero' | 'enemy' | 'info' } | null>(
    null
  );
  const [heroHurt, setHeroHurt] = useState(false);
  const [enemyHurt, setEnemyHurt] = useState(false);
  const [heroLunge, setHeroLunge] = useState(false);
  const [enemyLunge, setEnemyLunge] = useState(false);
  const [arenaShake, setArenaShake] = useState(false);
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
      playWrongSound(settings.soundEnabled);
      playAttackSound(settings.soundEnabled);
      setEnemyLunge(true);
      setHeroHurt(true);
      setArenaShake(true);
      spawnVfx('hero', `-${dmg}`, '#ef4444', 'hit', skill.name);
      setTimeout(() => setEnemyLunge(false), 340);
      setTimeout(() => setHeroHurt(false), 360);
      setTimeout(() => setArenaShake(false), 320);

      setBanner({
        tone: 'enemy',
        text:
          reason === 'wrong'
            ? `Yanlış! ${enemy.name} "${skill.name}" kullandı (−${dmg} Can)`
            : `${enemy.name} daha hızlı bildi! "${skill.name}" (−${dmg} Can)`,
      });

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
        setOutcome('lose');
        return;
      }

      setLocked(true);
      setTimeout(() => {
        if (finishedRef.current) return;
        setQuestion(generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false));
        enemyProgressRef.current = 0;
        setEnemyProgress(0);
        setSlowNext(false);
        setLocked(false);
      }, 1100);
    },
    [difficulty, enemy.name, enemyAtk, enemyMaxHp, hero.grade, hero.selectedUnits, settings.soundEnabled, spawnVfx]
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
        const powerMult = powerNext ? 2 : 1;
        const dmg = Math.round(heroStats.atk * skill.damageMult * powerMult);
        if (powerNext) setPowerNext(false);
        playCorrectSound(settings.soundEnabled, powerMult === 2 ? 4 : 2);
        playAttackSound(settings.soundEnabled);
        setHeroLunge(true);
        setEnemyHurt(true);
        setArenaShake(true);
        spawnVfx(
          'enemy',
          `-${dmg}`,
          powerMult === 2 ? '#f59e0b' : skill.color || '#2563eb',
          powerMult === 2 ? 'crit' : skill.slowEnemy ? 'ice' : 'hit',
          powerMult === 2 ? 'KRİTİK 2×!' : skill.name
        );
        setTimeout(() => setHeroLunge(false), 340);
        setTimeout(() => setEnemyHurt(false), 360);
        setTimeout(() => setArenaShake(false), 300);

        if (skill.heal > 0) {
          const healed = Math.min(heroStats.maxHp, heroHpRef.current + skill.heal);
          heroHpRef.current = healed;
          setHeroHp(healed);
          spawnVfx('hero', `+${skill.heal}`, '#10b981', 'heal', 'Şifa!');
        }
        if (skill.slowEnemy) {
          setSlowNext(true);
        }
        if (skill.coinBonusPct > 0) {
          setExtraCoinPct((c) => Math.min(100, c + skill.coinBonusPct));
          spawnVfx('hero', `+${skill.coinBonusPct}%`, '#f59e0b', 'heal', 'Altın');
        }

        setBanner({
          tone: 'hero',
          text: `${powerMult === 2 ? '2× Güçlü ' : ''}${skill.name}! ${enemy.name} −${dmg} Can${skill.heal > 0 ? ` · +${skill.heal} Şifa` : ''}`,
        });

        const nextEnemyHp = Math.max(0, enemyHpRef.current - dmg);
        enemyHpRef.current = nextEnemyHp;
        setEnemyHp(nextEnemyHp);
        if (nextEnemyHp <= 0 && !finishedRef.current) {
          finishedRef.current = true;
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

        setLocked(true);
        setTimeout(() => {
          if (finishedRef.current) return;
          setQuestion(generateGradeQuestion(hero.grade, hero.selectedUnits, difficulty, false));
          enemyProgressRef.current = 0;
          setEnemyProgress(0);
          setLocked(false);
        }, 700);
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
      hero.grade,
      hero.level,
      hero.selectedUnits,
      heroStats.atk,
      heroStats.coinBonusPct,
      heroStats.maxHp,
      heroStats.xpBonusPct,
      locked,
      outcome,
      powerNext,
      question.answerLabel,
      selectedSkillId,
      settings.soundEnabled,
      spawnVfx,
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
      const healed = Math.min(heroStats.maxHp, heroHpRef.current + 60);
      heroHpRef.current = healed;
      setHeroHp(healed);
      spawnVfx('hero', '+60', '#10b981', 'heal', 'Can İksiri');
      setBanner({ tone: 'hero', text: 'Can İksiri içildi! +60 Can yenilendi.' });
    } else if (id === 'potion_freeze') {
      setSlowNext(true);
      enemyProgressRef.current = Math.max(0, enemyProgressRef.current - 35);
      setEnemyProgress(enemyProgressRef.current);
      spawnVfx('enemy', 'BUZ!', '#0ea5e9', 'ice', 'Yavaşladı');
      setBanner({ tone: 'info', text: 'Buz İksiri! Rakip yavaşladı.' });
    } else if (id === 'potion_power') {
      setPowerNext(true);
      spawnVfx('hero', '2× GÜÇ!', '#f59e0b', 'crit', 'Hazır');
      setBanner({ tone: 'hero', text: 'Güç İksiri! Sıradaki doğru cevabın 2× hasar vuracak!' });
    }
  };

  // Desktop keyboard shortcuts 1-4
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
  const enemyHpPct = Math.max(0, Math.min(100, (enemyHp / enemyMaxHp) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="animate-pop-in w-full max-w-4xl max-h-[94vh] overflow-y-auto rounded-3xl bg-white border-2 border-slate-200 shadow-2xl p-5 sm:p-7 flex flex-col gap-5">
        {/* Top Battle Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="text-sm font-bold text-slate-700">
            {enemy.isBoss ? 'Boss Savaşı' : 'Canavar Düellosu'} · İlk bilen saldırır!
          </div>
          {outcome === 'playing' && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Kaç</span>
            </button>
          )}
        </div>

        {/* Sprites + HP Bars + Impact VFX Stage */}
        <div
          className={`relative grid grid-cols-2 gap-4 sm:gap-8 rounded-3xl bg-gradient-to-b from-sky-50 via-emerald-50/70 to-emerald-100/70 border border-slate-200 p-4 sm:p-6 overflow-hidden ${
            arenaShake ? 'animate-shake' : ''
          }`}
        >
          {/* Hero Side */}
          <div className="relative flex flex-col items-center gap-2">
            <div className="w-full max-w-[230px]">
              <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-900 mb-1">
                <span className="truncate">{hero.name}</span>
                <span className="tabular-nums text-emerald-700">
                  {heroHp}/{heroStats.maxHp}
                </span>
              </div>
              <div className="h-3.5 rounded-full bg-slate-200 overflow-hidden border border-slate-300">
                <div
                  className="h-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${heroHpPct}%` }}
                />
              </div>
            </div>
            <div
              className={`relative flex items-end justify-center gap-2 ${
                heroLunge ? 'animate-lunge-right' : ''
              }`}
            >
              {powerNext && (
                <div
                  className="pointer-events-none absolute -inset-3 rounded-full bg-amber-300/35 ring-4 ring-amber-400/70 animate-pulse"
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
                size={104}
                hurt={heroHurt}
              />

              {/* Hero impact bursts */}
              {bursts
                .filter((b) => b.side === 'hero')
                .map((b) => (
                  <div key={b.id} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span
                      className="animate-ring-burst absolute left-1/2 top-1/2 w-20 h-20 rounded-full border-4"
                      style={{ borderColor: b.color }}
                    />
                    {Array.from({ length: 8 }).map((_, i) => (
                      <span
                        key={i}
                        className="animate-spark-fly absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full"
                        style={
                          {
                            backgroundColor: b.color,
                            '--ang': `${i * 45}deg`,
                            '--dist': `${48 + (i % 2) * 18}px`,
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
                    className="animate-dmg-float pointer-events-none absolute left-1/2 top-2 z-20 flex flex-col items-center whitespace-nowrap"
                  >
                    {p.sub && (
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-white/95 border border-slate-200 shadow-sm text-slate-800 mb-0.5">
                        {p.sub}
                      </span>
                    )}
                    <span
                      className="font-display text-4xl sm:text-5xl font-black drop-shadow-[0_2px_0_rgba(255,255,255,0.95)] tabular-nums"
                      style={{ color: p.color }}
                    >
                      {p.text}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* Enemy Side */}
          <div className="relative flex flex-col items-center gap-2">
            <div className="w-full max-w-[230px]">
              <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-900 mb-1">
                <span className="truncate">{enemy.name}</span>
                <span className="tabular-nums text-red-700">
                  {enemyHp}/{enemyMaxHp}
                </span>
              </div>
              <div className="h-3.5 rounded-full bg-slate-200 overflow-hidden border border-slate-300">
                <div
                  className="h-full bg-red-600 transition-all duration-200"
                  style={{ width: `${enemyHpPct}%` }}
                />
              </div>
              {/* Enemy race thinking bar */}
              {outcome === 'playing' && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                    {slowNext ? 'Yavaşladı' : 'Hamle hızı'}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-amber-100 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        slowNext ? 'bg-sky-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${enemyProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className={`relative ${enemyLunge ? 'animate-lunge-left' : ''}`}>
              {slowNext && (
                <div
                  className="pointer-events-none absolute -inset-2 rounded-full bg-sky-300/35 ring-4 ring-sky-400/75"
                  aria-hidden="true"
                />
              )}
              <CuteEnemySprite
                kind={enemy.kind}
                tint={enemy.tint}
                size={enemy.isBoss ? 112 : 98}
                hurt={enemyHurt}
              />

              {/* Enemy impact slash + shockwave + sparks */}
              {bursts
                .filter((b) => b.side === 'enemy')
                .map((b) => (
                  <div key={b.id} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span
                      className="animate-ring-burst absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4"
                      style={{ borderColor: b.color }}
                    />
                    {(b.kind === 'hit' || b.kind === 'crit') && (
                      <span
                        className="animate-slash-sweep absolute left-1/2 top-1/2 w-28 h-2.5 rounded-full shadow-md"
                        style={{ backgroundColor: b.kind === 'crit' ? '#fbbf24' : '#ffffff' }}
                      />
                    )}
                    {Array.from({ length: b.kind === 'crit' ? 12 : 9 }).map((_, i) => (
                      <span
                        key={i}
                        className="animate-spark-fly absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full"
                        style={
                          {
                            backgroundColor: i % 2 === 0 ? b.color : '#fef08a',
                            '--ang': `${(360 / (b.kind === 'crit' ? 12 : 9)) * i}deg`,
                            '--dist': `${b.kind === 'crit' ? 76 : 56 + (i % 2) * 16}px`,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                ))}

              {/* Enemy floating damage popups */}
              {popups
                .filter((p) => p.side === 'enemy')
                .map((p) => (
                  <div
                    key={p.id}
                    className="animate-dmg-float pointer-events-none absolute left-1/2 top-2 z-20 flex flex-col items-center whitespace-nowrap"
                  >
                    {p.sub && (
                      <span
                        className="text-[11px] font-extrabold px-2 py-0.5 rounded-full border shadow-sm mb-0.5"
                        style={{
                          backgroundColor: p.color === '#f59e0b' ? '#fef3c7' : '#ffffff',
                          borderColor: p.color,
                          color: '#0f172a',
                        }}
                      >
                        {p.sub}
                      </span>
                    )}
                    <span
                      className="font-display text-4xl sm:text-5xl font-black drop-shadow-[0_2px_0_rgba(255,255,255,0.95)] tabular-nums"
                      style={{ color: p.color }}
                    >
                      {p.text}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Action Feedback Banner */}
        {banner && (
          <div
            className={`text-center py-2 px-4 rounded-xl text-sm font-bold ${
              banner.tone === 'hero'
                ? 'bg-emerald-50 text-emerald-800'
                : banner.tone === 'enemy'
                ? 'bg-red-50 text-red-800'
                : 'bg-blue-50 text-blue-800'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Battle States */}
        {outcome === 'playing' && (
          <>
            {/* Player Skill Bar + Potions */}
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
                        ? 'border-blue-700 bg-blue-50 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" style={{ color: skill.color }} />
                    <span>{skill.name}</span>
                  </button>
                );
              })}

              <span className="hidden sm:inline-block w-px h-6 bg-slate-200 mx-1" aria-hidden="true" />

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
                        ? 'border-amber-500 bg-amber-50 text-amber-950'
                        : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-800'
                    }`}
                    title={pot.description}
                  >
                    <PotIcon className="w-3.5 h-3.5 shrink-0" style={{ color: pot.color }} />
                    <span>{pot.name.replace(' İksiri', '')}</span>
                    <span className="tabular-nums px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[11px]">
                      {qty}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Question Card */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-center">
              {question.promptSub && (
                <div className="text-xs font-bold text-blue-700 mb-1">{question.promptSub}</div>
              )}
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
                {question.prompt}
              </div>
            </div>

            {/* Options */}
            <div className="smartboard-surface grid grid-cols-2 gap-3">
              {question.options.map((opt, idx) => (
                <button
                  key={`${question.id}_${opt.label}_${idx}`}
                  type="button"
                  disabled={locked}
                  onClick={() => handleAnswer(opt)}
                  className="tactile-key flex items-center justify-center gap-2 py-5 px-4 rounded-2xl bg-white hover:bg-blue-50 border-2 border-b-4 border-slate-300 hover:border-blue-600 font-display text-xl sm:text-2xl font-extrabold text-slate-900 cursor-pointer disabled:opacity-60"
                >
                  {settings.inputMode === 'desktop' && (
                    <span className="text-xs font-mono text-slate-400">{idx + 1}.</span>
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {outcome === 'win' && rewardPack && (
          <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-6 text-center">
            <h3 className="font-display text-3xl font-extrabold text-emerald-900">
              Kazandın!
            </h3>
            <p className="mt-1 text-sm text-emerald-800">
              {enemy.name} yenildi. Ödüllerini topladın!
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
          <div className="rounded-3xl bg-red-50 border-2 border-red-300 p-6 text-center">
            <h3 className="font-display text-3xl font-extrabold text-red-900">
              Yenildin!
            </h3>
            <p className="mt-1 text-sm text-red-800">
              Dükkandan yeni kıyafet alarak veya yetenek açarak daha güçlü dön!
            </p>
            <button
              type="button"
              onClick={onClose}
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
