import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Play,
  RotateCcw,
  Heart,
  Flame,
  Sparkles,
} from 'lucide-react';
import type { Difficulty, GameResult, GameSettings, GradeLevel, MathTopic } from '../types/game';
import { generateGradeQuestion } from '../utils/allGradesGenerator';
import { playCorrectSound, playTapSound, playVictorySound, playWrongSound } from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';

type SnakeTheme = 'nature' | 'pastel' | 'cyber';
type SnakeSpeed = 'slow' | 'normal' | 'fast';
type SnakeQuestionMode = 'times' | 'grade';

interface Point {
  x: number;
  y: number;
}

interface FoodOrb {
  id: string;
  x: number;
  y: number;
  label: string;
  isCorrect: boolean;
  color: string;
}

interface SnakeQuestion {
  prompt: string;
  answerLabel: string;
  options: { label: string; isCorrect: boolean }[];
}

const COLS = 16;
const ROWS = 12;

const THEMES: Record<
  SnakeTheme,
  {
    label: string;
    bg: string;
    gridAlt: string;
    border: string;
    head: string;
    body: string;
    text: string;
  }
> = {
  nature: {
    label: 'Doğa',
    bg: '#ecfdf5',
    gridAlt: '#d1fae5',
    border: '#10b981',
    head: '#047857',
    body: '#10b981',
    text: '#064e3b',
  },
  pastel: {
    label: 'Pastel',
    bg: '#fdf4ff',
    gridAlt: '#f5d0fe',
    border: '#a855f7',
    head: '#7e22ce',
    body: '#c084fc',
    text: '#581c87',
  },
  cyber: {
    label: 'Siber Gece',
    bg: '#0f172a',
    gridAlt: '#1e293b',
    border: '#38bdf8',
    head: '#06b6d4',
    body: '#38bdf8',
    text: '#e0f2fe',
  },
};

const ORB_COLORS = ['#ef4444', '#2563eb', '#d97706', '#9333ea'];

function buildTimesTableQuestion(difficulty: Difficulty): SnakeQuestion {
  const max = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 12;
  const a = 2 + Math.floor(Math.random() * (max - 1));
  const b = 2 + Math.floor(Math.random() * (max - 1));
  const ans = a * b;
  const set = new Set<number>([ans]);
  while (set.size < 4) {
    const delta = (Math.floor(Math.random() * 5) + 1) * (Math.random() > 0.5 ? 1 : -1);
    const cand = ans + delta;
    if (cand > 0) set.add(cand);
  }
  const options = Array.from(set)
    .sort(() => Math.random() - 0.5)
    .map((n) => ({ label: String(n), isCorrect: n === ans }));
  return {
    prompt: `${a} × ${b} = ?`,
    answerLabel: String(ans),
    options,
  };
}

function buildSnakeQuestion(
  qMode: SnakeQuestionMode,
  grade: GradeLevel,
  selectedUnits: string[] | undefined,
  difficulty: Difficulty,
  topic: MathTopic
): SnakeQuestion {
  if (qMode === 'times') return buildTimesTableQuestion(difficulty);
  const gq = generateGradeQuestion(grade, selectedUnits, difficulty, false, topic);
  return {
    prompt: gq.prompt,
    answerLabel: gq.answerLabel,
    options: gq.options.slice(0, 4).map((o) => ({
      label: o.label,
      isCorrect: o.label === gq.answerLabel,
    })),
  };
}

function spawnOrbs(snake: Point[], q: SnakeQuestion): FoodOrb[] {
  const used = new Set<string>(snake.map((p) => `${p.x},${p.y}`));
  const orbs: FoodOrb[] = [];
  q.options.forEach((opt, idx) => {
    let x = 2;
    let y = 2;
    for (let tries = 0; tries < 60; tries++) {
      x = 1 + Math.floor(Math.random() * (COLS - 2));
      y = 1 + Math.floor(Math.random() * (ROWS - 2));
      if (!used.has(`${x},${y}`)) break;
    }
    used.add(`${x},${y}`);
    orbs.push({
      id: `orb_${Date.now()}_${idx}`,
      x,
      y,
      label: opt.label,
      isCorrect: opt.isCorrect,
      color: ORB_COLORS[idx % ORB_COLORS.length],
    });
  });
  return orbs;
}

interface SnakeMathArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

export function SnakeMathArena({
  grade,
  topic,
  selectedUnits,
  difficulty,
  settings,
  isPaused,
  onFinish,
}: SnakeMathArenaProps) {
  const [theme, setTheme] = useState<SnakeTheme>('nature');
  const [speed, setSpeed] = useState<SnakeSpeed>('normal');
  const [portalWalls, setPortalWalls] = useState(true);
  const [qMode, setQMode] = useState<SnakeQuestionMode>('times');
  const [started, setStarted] = useState(false);

  const initialSnake: Point[] = [
    { x: 6, y: 6 },
    { x: 5, y: 6 },
    { x: 4, y: 6 },
  ];

  const [snake, setSnake] = useState<Point[]>(initialSnake);
  const [question, setQuestion] = useState<SnakeQuestion>(() =>
    buildSnakeQuestion('times', grade, selectedUnits, difficulty, topic)
  );
  const [orbs, setOrbs] = useState<FoodOrb[]>(() => spawnOrbs(initialSnake, question));
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const snakeRef = useRef<Point[]>(initialSnake);
  const orbsRef = useRef<FoodOrb[]>(orbs);
  const questionRef = useRef<SnakeQuestion>(question);
  const statsRef = useRef({ score: 0, correct: 0, wrong: 0, lives: 3, streak: 0, bestStreak: 0 });
  const finishedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  snakeRef.current = snake;
  orbsRef.current = orbs;
  questionRef.current = question;
  statsRef.current = { score, correct, wrong, lives, streak, bestStreak };

  const themeCfg = THEMES[theme];
  const tickMs = speed === 'slow' ? 280 : speed === 'fast' ? 145 : 210;

  const changeDir = useCallback((nx: number, ny: number) => {
    const cur = dirRef.current;
    if (cur.x === -nx && cur.y === -ny) return; // Prevent 180-degree self-hit
    nextDirRef.current = { x: nx, y: ny };
  }, []);

  const endGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    playVictorySound(settings.soundEnabled);
    const s = statsRef.current;
    window.setTimeout(() => {
      onFinish({
        grade,
        mode: 'snake',
        topic,
        difficulty,
        score: s.score,
        correctCount: s.correct,
        wrongCount: s.wrong,
        bestStreak: s.bestStreak,
        timeUsedSec: elapsedSec,
      });
    }, 300);
  }, [difficulty, elapsedSec, grade, onFinish, settings.soundEnabled, topic]);

  const startFreshRun = () => {
    playTapSound(settings.soundEnabled);
    const q = buildSnakeQuestion(qMode, grade, selectedUnits, difficulty, topic);
    const startSnake: Point[] = [
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    finishedRef.current = false;
    setSnake(startSnake);
    setQuestion(q);
    setOrbs(spawnOrbs(startSnake, q));
    setScore(0);
    setCorrect(0);
    setWrong(0);
    setLives(3);
    setStreak(0);
    setBestStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setStarted(true);
  };

  // Elapsed timer
  useEffect(() => {
    if (!started || isPaused || finishedRef.current) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isPaused, started]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        changeDir(0, -1);
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        changeDir(0, 1);
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        changeDir(-1, 0);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        changeDir(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changeDir]);

  // Main Snake game tick
  useEffect(() => {
    if (!started || isPaused || finishedRef.current) return;

    const timer = window.setInterval(() => {
      const dir = nextDirRef.current;
      dirRef.current = dir;
      const curSnake = snakeRef.current;
      const head = curSnake[0];
      let nx = head.x + dir.x;
      let ny = head.y + dir.y;

      if (portalWalls) {
        if (nx < 0) nx = COLS - 1;
        else if (nx >= COLS) nx = 0;
        if (ny < 0) ny = ROWS - 1;
        else if (ny >= ROWS) ny = 0;
      } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        playWrongSound(settings.soundEnabled);
        endGame();
        return;
      }

      // Self collision check
      if (curSnake.some((p) => p.x === nx && p.y === ny)) {
        playWrongSound(settings.soundEnabled);
        const nextLives = statsRef.current.lives - 1;
        setLives(nextLives);
        if (nextLives <= 0) {
          endGame();
          return;
        }
        setStreak(0);
        setFeedback({ ok: false, text: 'Kuyruğuna çarptın! −1 Can' });
        const resetSnake = [
          { x: 6, y: 6 },
          { x: 5, y: 6 },
          { x: 4, y: 6 },
        ];
        dirRef.current = { x: 1, y: 0 };
        nextDirRef.current = { x: 1, y: 0 };
        setSnake(resetSnake);
        window.setTimeout(() => setFeedback(null), 900);
        return;
      }

      const eaten = orbsRef.current.find((o) => o.x === nx && o.y === ny);
      const grown = [{ x: nx, y: ny }, ...curSnake];

      if (eaten) {
        if (eaten.isCorrect) {
          const ns = statsRef.current.streak + 1;
          const pts = 100 + Math.min(3, Math.floor(ns / 3)) * 50;
          playCorrectSound(settings.soundEnabled, ns);
          setCorrect((c) => c + 1);
          setStreak(ns);
          setBestStreak((b) => Math.max(b, ns));
          setScore((sc) => sc + pts);
          setSnake(grown);
          setFeedback({ ok: true, text: `Doğru! +${pts} (${ns} seri)` });
          const nextQ = buildSnakeQuestion(qMode, grade, selectedUnits, difficulty, topic);
          setQuestion(nextQ);
          setOrbs(spawnOrbs(grown, nextQ));
          window.setTimeout(() => setFeedback(null), 850);
        } else {
          playWrongSound(settings.soundEnabled);
          recordWrongAnswer({
            prompt: questionRef.current.prompt,
            given: eaten.label,
            correct: questionRef.current.answerLabel,
          });
          const nw = statsRef.current.wrong + 1;
          const nl = statsRef.current.lives - 1;
          setWrong(nw);
          setLives(nl);
          setStreak(0);
          setFeedback({
            ok: false,
            text: `Yanlış (${eaten.label})! Doğrusu ${questionRef.current.answerLabel}`,
          });
          grown.pop();
          setSnake(grown);
          if (nl <= 0) {
            endGame();
            return;
          }
          const nextQ = buildSnakeQuestion(qMode, grade, selectedUnits, difficulty, topic);
          setQuestion(nextQ);
          setOrbs(spawnOrbs(grown, nextQ));
          window.setTimeout(() => setFeedback(null), 1100);
        }
      } else {
        grown.pop();
        setSnake(grown);
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [difficulty, endGame, grade, isPaused, portalWalls, qMode, selectedUnits, settings.soundEnabled, started, tickMs, topic]);

  return (
    <div className="smartboard-surface max-w-5xl w-full mx-auto flex-1 flex flex-col gap-4">
      {/* Top Question & HUD Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
            {question.prompt}
          </div>
          {feedback && (
            <span
              className={`hidden sm:inline-block px-3 py-1 rounded-xl text-xs font-extrabold ${
                feedback.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-sm font-bold tabular-nums">
          <span className="inline-flex items-center gap-1 text-red-600">
            {Array.from({ length: 3 }, (_, i) => (
              <Heart
                key={i}
                className={`w-5 h-5 ${i < lives ? 'fill-red-500 text-red-500' : 'text-slate-300'}`}
              />
            ))}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-600">
            <Flame className="w-4 h-4" />
            {streak}
          </span>
          <span className="font-display text-2xl text-slate-900">{score}</span>
        </div>
      </div>

      {/* Pre-start Setup Strip (Theme, Speed, Portal Mode, Question Type) */}
      {!started && (
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(['times', 'grade'] as SnakeQuestionMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setQMode(m)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    qMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {m === 'times' ? 'Çarpım Tablosu' : 'Sınıf Soruları'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(['nature', 'pastel', 'cyber'] as SnakeTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    theme === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {THEMES[t].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  ['slow', 'Yavaş'],
                  ['normal', 'Normal'],
                  ['fast', 'Hızlı'],
                ] as [SnakeSpeed, string][]
              ).map(([s, lbl]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    speed === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPortalWalls((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 cursor-pointer ${
                portalWalls
                  ? 'border-sky-500 bg-sky-50 text-sky-900'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Portal Duvar: {portalWalls ? 'Açık' : 'Kapalı'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={startFreshRun}
            className="tactile-key inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-lg font-extrabold cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Başlat</span>
          </button>
        </div>
      )}

      {/* Snake Playfield */}
      <div
        className="relative w-full aspect-[16/12] max-h-[540px] mx-auto rounded-3xl overflow-hidden border-4 shadow-md touch-none"
        style={{ backgroundColor: themeCfg.bg, borderColor: themeCfg.border }}
        onPointerDown={(e) => {
          touchStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!touchStartRef.current) return;
          const dx = e.clientX - touchStartRef.current.x;
          const dy = e.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.hypot(dx, dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) changeDir(dx > 0 ? 1 : -1, 0);
          else changeDir(0, dy > 0 ? 1 : -1);
        }}
      >
        {/* Subtle checkerboard cells */}
        <div
          className="absolute inset-0 grid"
          style={{
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gridTemplateRows: `repeat(${ROWS}, 1fr)`,
          }}
        >
          {Array.from({ length: ROWS * COLS }, (_, i) => {
            const x = i % COLS;
            const y = Math.floor(i / COLS);
            const alt = (x + y) % 2 === 1;
            return (
              <div
                key={i}
                style={{ backgroundColor: alt ? themeCfg.gridAlt : 'transparent' }}
              />
            );
          })}
        </div>

        {/* Food Orbs with Answer Labels */}
        {orbs.map((orb) => (
          <div
            key={orb.id}
            className="absolute flex items-center justify-center rounded-full text-white font-display font-extrabold text-xs sm:text-sm md:text-base shadow-md border-2 border-white select-none"
            style={{
              width: `${100 / COLS}%`,
              height: `${100 / ROWS}%`,
              left: `${(orb.x / COLS) * 100}%`,
              top: `${(orb.y / ROWS) * 100}%`,
              backgroundColor: orb.color,
              transform: 'scale(1.12)',
            }}
          >
            <span className="truncate px-0.5 tabular-nums">{orb.label}</span>
          </div>
        ))}

        {/* Snake Segments */}
        {snake.map((seg, idx) => (
          <div
            key={idx}
            className="absolute transition-all duration-75"
            style={{
              width: `${100 / COLS}%`,
              height: `${100 / ROWS}%`,
              left: `${(seg.x / COLS) * 100}%`,
              top: `${(seg.y / ROWS) * 100}%`,
              padding: idx === 0 ? '1px' : '3px',
            }}
          >
            <div
              className={`w-full h-full flex items-center justify-center ${
                idx === 0 ? 'rounded-xl shadow' : 'rounded-lg'
              }`}
              style={{ backgroundColor: idx === 0 ? themeCfg.head : themeCfg.body }}
            >
              {idx === 0 && (
                <div className="flex gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
              )}
            </div>
          </div>
        ))}

        {!started && (
          <div className="absolute inset-0 bg-slate-900/25 flex items-center justify-center p-4">
            <button
              type="button"
              onClick={startFreshRun}
              className="tactile-key px-9 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-900 text-white font-display text-2xl font-extrabold shadow-2xl cursor-pointer"
            >
              Oyunu Başlat
            </button>
          </div>
        )}
      </div>

      {/* Mobile / Smartboard Touch D-Pad + Restart */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="text-xs font-semibold text-slate-600">
          Klavye: Ok tuşları / WASD · Akıllı tahta: Parmağınla kaydır veya yön tuşlarını kullan
        </span>

        <div className="flex items-center gap-2">
          <div className="grid grid-cols-3 gap-1.5">
            <div />
            <button
              type="button"
              onPointerDown={() => changeDir(0, -1)}
              aria-label="Yukarı"
              className="w-12 h-12 rounded-xl bg-white border-2 border-slate-300 flex items-center justify-center active:bg-blue-100 cursor-pointer"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => changeDir(-1, 0)}
              aria-label="Sol"
              className="w-12 h-12 rounded-xl bg-white border-2 border-slate-300 flex items-center justify-center active:bg-blue-100 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={() => changeDir(0, 1)}
              aria-label="Aşağı"
              className="w-12 h-12 rounded-xl bg-white border-2 border-slate-300 flex items-center justify-center active:bg-blue-100 cursor-pointer"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={() => changeDir(1, 0)}
              aria-label="Sağ"
              className="w-12 h-12 rounded-xl bg-white border-2 border-slate-300 flex items-center justify-center active:bg-blue-100 cursor-pointer"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          {started && (
            <button
              type="button"
              onClick={startFreshRun}
              className="ml-2 inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yeniden</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
