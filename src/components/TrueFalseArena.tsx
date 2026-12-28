import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Flame, Clock } from 'lucide-react';
import type {
  Difficulty,
  GameResult,
  GameSettings,
  GradeLevel,
  MathTopic,
  TrueFalseQuestion,
} from '../types/game';
import { generateGradeTrueFalse } from '../utils/allGradesGenerator';
import {
  playCorrectSound,
  playTickSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';

interface TrueFalseArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

export function TrueFalseArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: TrueFalseArenaProps) {
  const [question, setQuestion] = useState<TrueFalseQuestion>(() =>
    generateGradeTrueFalse(grade, selectedUnits, difficulty)
  );
  const [timeLeft, setTimeLeft] = useState<number>(settings.roundDuration);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [locked, setLocked] = useState(false);
  const [qTimer, setQTimer] = useState<number>(settings.questionTimerSec);
  const finishedRef = useRef(false);

  useEffect(() => {
    setQTimer(settings.questionTimerSec);
  }, [question.id, settings.questionTimerSec]);

  const statsRef = useRef({ score: 0, correct: 0, wrong: 0, bestStreak: 0 });
  statsRef.current = { score, correct, wrong, bestStreak };

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (!finishedRef.current) {
            finishedRef.current = true;
            playVictorySound(settings.soundEnabled);
            const s = statsRef.current;
            window.setTimeout(() => {
              onFinish({
                grade,
                mode: 'truefalse',
                topic,
                difficulty,
                score: s.score,
                correctCount: s.correct,
                wrongCount: s.wrong,
                bestStreak: s.bestStreak,
                timeUsedSec: settings.roundDuration,
              });
            }, 180);
          }
          return 0;
        }
        if (prev <= 6) playTickSound(settings.soundEnabled);
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [difficulty, grade, isPaused, onFinish, settings.roundDuration, settings.soundEnabled, topic]);

  const answerChoice = useCallback(
    (choice: boolean) => {
      if (isPaused || finishedRef.current || locked) return;
      setLocked(true);
      const isRight = choice === question.isTrue;
      if (isRight) {
        const nextStreak = streak + 1;
        const earned = 100 + Math.min(3, Math.floor(nextStreak / 3)) * 50;
        playCorrectSound(settings.soundEnabled, nextStreak);
        setScore((s) => s + earned);
        setCorrect((c) => c + 1);
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setFeedback({ type: 'correct', text: `Doğru! +${earned}` });
      } else {
        recordWrongAnswer({
          prompt: question.statement,
          given: choice ? 'Doğru' : 'Yanlış',
          correct: question.isTrue ? 'Doğru' : 'Yanlış',
        });
        playWrongSound(settings.soundEnabled);
        setWrong((w) => w + 1);
        setStreak(0);
        setFeedback({ type: 'wrong', text: question.explanation });
      }
      window.setTimeout(() => {
        setQuestion(generateGradeTrueFalse(grade, selectedUnits, difficulty));
        setFeedback(null);
        setLocked(false);
      }, isRight ? 480 : 1150);
    },
    [difficulty, grade, isPaused, locked, question, selectedUnits, settings.soundEnabled, streak]
  );

  useEffect(() => {
    if (settings.questionTimerSec <= 0 || isPaused || finishedRef.current || locked) return;
    const t = window.setInterval(() => {
      setQTimer((prev) => {
        if (prev <= 1) {
          recordWrongAnswer({
            prompt: question.statement,
            given: 'Süre doldu',
            correct: question.isTrue ? 'Doğru' : 'Yanlış',
          });
          setWrong((w) => w + 1);
          setStreak(0);
          setQuestion(generateGradeTrueFalse(grade, selectedUnits, difficulty));
          return settings.questionTimerSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [difficulty, grade, isPaused, locked, question.isTrue, question.statement, selectedUnits, settings.questionTimerSec]);

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        answerChoice(true);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        answerChoice(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answerChoice, isPaused, settings.inputMode]);

  const bindPress = (fn: () => void) =>
    settings.inputMode === 'touch'
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
            e.preventDefault();
            fn();
          },
        }
      : {
          onClick: fn,
        };

  const progressPct = (timeLeft / settings.roundDuration) * 100;

  return (
    <div className="smartboard-surface flex flex-col gap-5 w-full max-w-4xl mx-auto flex-1 justify-center">
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Puan</div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                {score}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-slate-500">Doğru</div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums">
                {correct}
              </div>
            </div>
            <div className="h-8 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            <div className="hidden sm:block">
              <div className="text-xs font-medium text-slate-500">Seri</div>
              <div className="inline-flex items-center gap-1 font-display text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums">
                <Flame className="w-5 h-5" />
                <span>{streak}</span>
              </div>
            </div>
          </div>

          <div className={`flex items-center gap-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums ${timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'}`}>
            <Clock className="w-6 h-6" />
            <span>{timeLeft} sn</span>
          </div>
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-transform duration-300 origin-left ${
              timeLeft <= 10 ? 'bg-red-600' : 'bg-blue-700'
            }`}
            style={{ transform: `scaleX(${Math.max(0, progressPct / 100)})` }}
          />
        </div>
      </div>

      <div className="relative bg-white rounded-3xl border border-slate-200 px-6 py-12 sm:py-16 flex flex-col items-center justify-center text-center min-h-[220px]">
        <div className="text-xs font-semibold text-slate-500 mb-3">
          Bu eşitlik doğru mu, yanlış mı?
          {settings.questionTimerSec > 0 && (
            <span className={`ml-2 font-mono font-bold tabular-nums ${qTimer <= 3 ? 'text-red-600' : 'text-blue-700'}`}>
              ({qTimer} sn)
            </span>
          )}
        </div>
        <div
          className={`font-display font-extrabold text-slate-900 tabular-nums leading-tight ${
            settings.boardLargeText ? 'text-5xl sm:text-7xl' : 'text-4xl sm:text-6xl'
          }`}
        >
          {question.statement}
        </div>
        {feedback && (
          <div
            className={`animate-pop-in mt-6 inline-flex items-center gap-2 text-base sm:text-lg font-bold ${
              feedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {feedback.type === 'correct' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <XCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          disabled={locked}
          {...bindPress(() => answerChoice(true))}
          className="tactile-key flex flex-col items-center justify-center gap-2 rounded-3xl border-b-[6px] border-emerald-900 bg-emerald-600 hover:bg-emerald-700 text-white h-28 sm:h-36 cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="w-9 h-9" />
          <span className="font-display text-2xl sm:text-3xl font-extrabold">DOĞRU</span>
          {settings.inputMode === 'desktop' && (
            <span className="text-xs font-mono text-emerald-100">Tuş: ← veya A</span>
          )}
        </button>

        <button
          type="button"
          disabled={locked}
          {...bindPress(() => answerChoice(false))}
          className="tactile-key flex flex-col items-center justify-center gap-2 rounded-3xl border-b-[6px] border-red-900 bg-red-600 hover:bg-red-700 text-white h-28 sm:h-36 cursor-pointer disabled:opacity-60"
        >
          <XCircle className="w-9 h-9" />
          <span className="font-display text-2xl sm:text-3xl font-extrabold">YANLIŞ</span>
          {settings.inputMode === 'desktop' && (
            <span className="text-xs font-mono text-red-100">Tuş: → veya D</span>
          )}
        </button>
      </div>
    </div>
  );
}
