import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Flame, Clock, Snowflake } from 'lucide-react';
import type {
  Difficulty,
  GameResult,
  GameSettings,
  GradeLevel,
  MathQuestion,
  MathTopic,
  QuestionOption,
} from '../types/game';
import { generateGradeQuestion } from '../utils/allGradesGenerator';
import {
  playCorrectSound,
  playIceSpellSound,
  playTickSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';
import { TouchKeypad } from './TouchKeypad';

interface SoloArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

export function SoloArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: SoloArenaProps) {
  const requireKeypad = settings.answerMode === 'keypad';
  const [question, setQuestion] = useState<MathQuestion>(() => generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
  const [inputVal, setInputVal] = useState('');
  const [timeLeft, setTimeLeft] = useState<number>(settings.roundDuration);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string; id: number } | null>(null);
  const [shake, setShake] = useState(false);
  const [qTimer, setQTimer] = useState<number>(settings.questionTimerSec);
  const [freezeUsed, setFreezeUsed] = useState(false);
  const [freezeFlash, setFreezeFlash] = useState(false);
  const [fiftyUsed, setFiftyUsed] = useState(false);
  const [eliminatedLabels, setEliminatedLabels] = useState<string[]>([]);
  const [dailyDone, setDailyDone] = useState<number>(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const raw = JSON.parse(window.localStorage.getItem('sayi_daily_challenge_v1') || '{}');
      return raw.date === today ? Number(raw.count) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const finishedRef = useRef(false);
  const feedbackSeq = useRef(0);

  useEffect(() => {
    setEliminatedLabels([]);
  }, [question.id]);

  const handleFiftyFifty = useCallback(() => {
    if (fiftyUsed || isPaused || finishedRef.current || settings.answerMode !== 'multiple') return;
    const wrongs = question.options.filter((o) => o.label !== question.answerLabel);
    if (wrongs.length < 2) return;
    const shuffled = [...wrongs].sort(() => Math.random() - 0.5).slice(0, 2);
    setEliminatedLabels(shuffled.map((o) => o.label));
    setFiftyUsed(true);
    playCorrectSound(settings.soundEnabled, 1);
  }, [fiftyUsed, isPaused, question.answerLabel, question.options, settings.answerMode, settings.soundEnabled]);

  const handleTimeFreeze = useCallback(() => {
    if (freezeUsed || isPaused || finishedRef.current) return;
    setFreezeUsed(true);
    setFreezeFlash(true);
    setTimeLeft((t) => t + 5);
    if (settings.questionTimerSec > 0) {
      setQTimer((t) => t + 5);
    }
    playIceSpellSound(settings.soundEnabled);
    window.setTimeout(() => setFreezeFlash(false), 900);
  }, [freezeUsed, isPaused, settings.questionTimerSec, settings.soundEnabled]);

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
                mode: 'solo',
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

  const handleResult = useCallback(
    (isCorrect: boolean, givenLabel = '') => {
      if (isPaused || finishedRef.current) return;
      const fid = ++feedbackSeq.current;
      if (isCorrect) {
        const nextStreak = streak + 1;
        const multiplier = Math.min(3, 1 + Math.floor(nextStreak / 3));
        const hardMult = difficulty === 'hard' ? 2 : 1;
        const earned = 100 * multiplier * hardMult;
        playCorrectSound(settings.soundEnabled, nextStreak);
        setCorrect((c) => c + 1);
        setDailyDone((prev) => {
          const next = prev + 1;
          try {
            const today = new Date().toISOString().slice(0, 10);
            window.localStorage.setItem('sayi_daily_challenge_v1', JSON.stringify({ date: today, count: next }));
          } catch {
            // ignore
          }
          return next;
        });
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setScore((s) => s + earned);
        setFeedback({
          type: 'correct',
          text:
            multiplier * hardMult > 1
              ? `Doğru! +${earned} (${multiplier * hardMult}x)`
              : `Doğru! +${earned}`,
          id: fid,
        });
        setInputVal('');
        setQuestion(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
        window.setTimeout(() => setFeedback((f) => (f?.id === fid ? null : f)), 800);
      } else {
        recordWrongAnswer({
          prompt: question.prompt,
          given: givenLabel || 'Süre doldu',
          correct: question.answerLabel,
        });
        playWrongSound(settings.soundEnabled);
        setWrong((w) => w + 1);
        setStreak(0);
        setShake(true);
        setFeedback({ type: 'wrong', text: `Yanlış! Doğru cevap: ${question.answerLabel}`, id: fid });
        setInputVal('');
        if (givenLabel === 'Süre doldu') {
          setQuestion(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
        }
        window.setTimeout(() => setShake(false), 300);
        window.setTimeout(() => setFeedback((f) => (f?.id === fid ? null : f)), 1200);
      }
    },
    [difficulty, grade, isPaused, question.answerLabel, question.prompt, requireKeypad, selectedUnits, settings.soundEnabled, streak, topic]
  );

  useEffect(() => {
    if (settings.questionTimerSec <= 0 || isPaused || finishedRef.current) return;
    const t = window.setInterval(() => {
      setQTimer((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => handleResult(false, 'Süre doldu'), 0);
          return settings.questionTimerSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [handleResult, isPaused, settings.questionTimerSec]);

  const pickOption = useCallback(
    (opt: QuestionOption) => handleResult(opt.label === question.answerLabel, opt.label),
    [handleResult, question.answerLabel]
  );

  const submitKeypad = useCallback(() => {
    if (!inputVal || inputVal === '-') return;
    const parsed = Number(inputVal);
    if (Number.isNaN(parsed)) return;
    handleResult(parsed === question.answer, inputVal);
  }, [handleResult, inputVal, question.answer]);

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (settings.answerMode === 'multiple') {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1 && question.options[idx]) {
          e.preventDefault();
          pickOption(question.options[idx]);
        }
      } else {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          setInputVal((v) => (v.replace('-', '').length < 5 ? v + e.key : v));
        } else if (e.key === '-') {
          e.preventDefault();
          setInputVal((v) => (v.startsWith('-') ? v.slice(1) : '-' + v));
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          setInputVal((v) => v.slice(0, -1));
        } else if (e.key === 'Enter' && inputVal.length > 0 && inputVal !== '-') {
          e.preventDefault();
          submitKeypad();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputVal, isPaused, pickOption, question, settings.answerMode, settings.inputMode, submitKeypad]);

  const progressPct = (timeLeft / settings.roundDuration) * 100;
  const multiplier = Math.min(3, 1 + Math.floor(streak / 3));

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
                {multiplier > 1 && <span className="text-base ml-0.5">({multiplier}x)</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-extrabold border ${
                dailyDone >= 10
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-800'
              }`}
              title="Günlük 10 Doğru Meydan Okuması"
            >
              Günlük: {Math.min(10, dailyDone)}/10{dailyDone >= 10 ? ' ✓' : ''}
            </span>
            {difficulty === 'hard' && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-rose-600 text-white text-xs font-black shadow-xs">
                2x ZOR
              </span>
            )}
            {settings.answerMode === 'multiple' && (
              <button
                type="button"
                onClick={handleFiftyFifty}
                disabled={fiftyUsed}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  fiftyUsed
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900 shadow-xs'
                }`}
                title="İki yanlış şıkkı eler (maçta 1 kez)"
              >
                <span>{fiftyUsed ? '%50 Kullanıldı' : '%50 Joker'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleTimeFreeze}
              disabled={freezeUsed}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                freezeUsed
                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-800 shadow-xs'
              }`}
              title="Maçta bir kez +5 saniye ekler"
            >
              <Snowflake className="w-4 h-4" />
              <span>{freezeUsed ? 'Kullanıldı' : '+5sn Joker'}</span>
            </button>
            <div
              className={`flex items-center gap-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums transition-colors ${
                freezeFlash ? 'text-sky-600' : timeLeft <= 10 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              <Clock className="w-6 h-6" />
              <span>{timeLeft} sn</span>
            </div>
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

      <div
        className={`relative bg-white rounded-3xl border border-slate-200 px-6 py-10 sm:py-14 flex flex-col items-center justify-center min-h-[200px] ${
          shake ? 'animate-shake' : ''
        }`}
      >
        {settings.questionTimerSec > 0 && (
          <div
            className={`mb-2 text-xs font-mono font-bold tabular-nums ${
              qTimer <= 3 ? 'text-red-600' : 'text-blue-700'
            }`}
          >
            Soru süresi: {qTimer} sn
          </div>
        )}
        <div
          className={`font-display font-extrabold text-slate-900 text-center tabular-nums leading-tight ${
            question.prompt.length > 26
              ? 'text-3xl sm:text-4xl'
              : settings.boardLargeText
              ? 'text-5xl sm:text-7xl'
              : 'text-4xl sm:text-6xl'
          }`}
        >
          {question.prompt}
        </div>
        {question.promptSub && (
          <div className="mt-2 text-lg sm:text-xl font-semibold text-blue-800">{question.promptSub}</div>
        )}

        {feedback && settings.showFeedbackText && (
          <div
            key={feedback.id}
            className={`animate-pop-in mt-5 inline-flex items-center gap-2 text-base sm:text-lg font-bold ${
              feedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {feedback.type === 'correct' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <XCircle className="w-5 h-5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {settings.answerMode === 'multiple' ? (
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
          {question.options.map((opt, idx) => {
            const pressProps =
              settings.inputMode === 'touch'
                ? {
                    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
                      e.preventDefault();
                      pickOption(opt);
                    },
                  }
                : {
                    onClick: () => pickOption(opt),
                  };

            const isEliminated = eliminatedLabels.includes(opt.label);
            return (
              <button
                key={`${question.id}_${opt.label}_${idx}`}
                type="button"
                disabled={isEliminated}
                {...(isEliminated ? {} : pressProps)}
                className={`tactile-key relative flex items-center justify-center rounded-2xl border border-b-4 font-display font-bold tabular-nums shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  settings.boardLargeText ? 'h-24 sm:h-28 text-4xl sm:text-5xl' : 'h-20 sm:h-24 text-3xl sm:text-4xl'
                } ${
                  isEliminated
                    ? 'border-slate-200 bg-slate-100 text-slate-300 line-through opacity-50 cursor-not-allowed'
                    : `border-slate-200 border-b-slate-300 bg-white text-slate-900 cursor-pointer ${
                        settings.inputMode === 'desktop' ? 'hover:bg-blue-50 hover:border-blue-400' : ''
                      }`
                }`}
              >
                {settings.inputMode === 'desktop' && (
                  <kbd className="absolute top-3 left-3.5 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                    {idx + 1}
                  </kbd>
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="max-w-md w-full mx-auto">
          <TouchKeypad
            value={inputVal}
            onChange={setInputVal}
            onSubmit={submitKeypad}
            accent="slate"
            inputMode={settings.inputMode}
            soundEnabled={settings.soundEnabled}
            disabled={isPaused}
          />
          {settings.inputMode === 'desktop' && (
            <p className="mt-2.5 text-center text-xs text-slate-600">
              Klavye kısayolu: Rakamları yaz, <strong>−</strong> ile işaret değiştir, <strong>Enter</strong> ile gönder.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
