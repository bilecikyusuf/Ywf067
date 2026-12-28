import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X, ArrowLeft, Layers } from 'lucide-react';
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
  playTapSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';

interface CardTfArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

interface DeckCard {
  id: number;
  title: string;
  questions: TrueFalseQuestion[];
  answers: (boolean | null)[];
  completed: boolean;
  correctCount: number;
}

const DECK_COUNT = 6;

export function CardTfArena({
  grade,
  topic,
  selectedUnits,
  difficulty,
  settings,
  isPaused,
  onFinish,
}: CardTfArenaProps) {
  const questionsPerCard = difficulty === 'easy' ? 4 : 5;

  const [deck, setDeck] = useState<DeckCard[]>(() =>
    Array.from({ length: DECK_COUNT }, (_, idx) => {
      const qs = Array.from({ length: questionsPerCard }, () =>
        generateGradeTrueFalse(grade, selectedUnits, difficulty)
      );
      return {
        id: idx + 1,
        title: `Kart ${idx + 1}`,
        questions: qs,
        answers: qs.map(() => null),
        completed: false,
        correctCount: 0,
      };
    })
  );

  const [activeCardIdx, setActiveCardIdx] = useState<number | null>(null);
  const [activeQIdx, setActiveQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [totalWrong, setTotalWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [locked, setLocked] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isPaused]);

  const activeCard = activeCardIdx !== null ? deck[activeCardIdx] : null;
  const activeQ = activeCard ? activeCard.questions[activeQIdx] : null;
  const completedCount = deck.filter((c) => c.completed).length;

  const openCard = (idx: number) => {
    if (isPaused || finishedRef.current || deck[idx].completed) return;
    playTapSound(settings.soundEnabled);
    setActiveCardIdx(idx);
    const firstUnanswered = deck[idx].answers.findIndex((a) => a === null);
    setActiveQIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
    setFeedback(null);
    setLocked(false);
  };

  const handleAnswer = useCallback(
    (choice: boolean) => {
      if (isPaused || finishedRef.current || locked || activeCardIdx === null || !activeCard || !activeQ) return;
      setLocked(true);
      const isRight = choice === activeQ.isTrue;

      const nextDeck = deck.map((card, cIdx) => {
        if (cIdx !== activeCardIdx) return card;
        const answers = [...card.answers];
        answers[activeQIdx] = isRight;
        const correctCount = answers.filter((a) => a === true).length;
        const completed = answers.every((a) => a !== null);
        return { ...card, answers, correctCount, completed };
      });
      setDeck(nextDeck);

      const nextScore = isRight ? score + 100 : score;
      const nextCorrect = isRight ? totalCorrect + 1 : totalCorrect;
      const nextWrong = isRight ? totalWrong : totalWrong + 1;
      const nextStreak = isRight ? streak + 1 : 0;
      const nextBest = Math.max(bestStreak, nextStreak);

      setScore(nextScore);
      setTotalCorrect(nextCorrect);
      setTotalWrong(nextWrong);
      setStreak(nextStreak);
      setBestStreak(nextBest);

      if (isRight) {
        playCorrectSound(settings.soundEnabled, nextStreak);
        setFeedback({ type: 'correct', text: 'Doğru! +100' });
      } else {
        recordWrongAnswer({
          prompt: activeQ.statement,
          given: choice ? 'Doğru' : 'Yanlış',
          correct: activeQ.isTrue ? 'Doğru' : 'Yanlış',
        });
        playWrongSound(settings.soundEnabled);
        setFeedback({ type: 'wrong', text: activeQ.explanation });
      }

      const updatedCard = nextDeck[activeCardIdx];
      window.setTimeout(() => {
        setFeedback(null);
        setLocked(false);
        if (updatedCard.completed) {
          const allDone = nextDeck.every((c) => c.completed);
          if (allDone) {
            finishedRef.current = true;
            playVictorySound(settings.soundEnabled);
            onFinish({
              grade,
              mode: 'cardtf',
              topic,
              difficulty,
              score: nextScore,
              correctCount: nextCorrect,
              wrongCount: nextWrong,
              bestStreak: nextBest,
              timeUsedSec: elapsedSec,
              moves: DECK_COUNT,
            });
          } else {
            setActiveCardIdx(null);
            setActiveQIdx(0);
          }
        } else {
          setActiveQIdx((q) => Math.min(updatedCard.questions.length - 1, q + 1));
        }
      }, isRight ? 520 : 1200);
    },
    [
      activeCard,
      activeCardIdx,
      activeQ,
      activeQIdx,
      bestStreak,
      deck,
      difficulty,
      elapsedSec,
      grade,
      isPaused,
      locked,
      onFinish,
      score,
      settings.soundEnabled,
      streak,
      topic,
      totalCorrect,
      totalWrong,
    ]
  );

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeCardIdx !== null) {
        if (typeof e.key !== 'string') return;
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') {
          e.preventDefault();
          handleAnswer(true);
        } else if (k === 'arrowright' || k === 'd') {
          e.preventDefault();
          handleAnswer(false);
        } else if (k === 'escape') {
          e.preventDefault();
          setActiveCardIdx(null);
        }
      } else {
        const n = Number(e.key);
        if (n >= 1 && n <= DECK_COUNT) {
          e.preventDefault();
          openCard(n - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="smartboard-surface max-w-5xl w-full mx-auto flex-1 flex flex-col gap-5 py-2">
      {/* Compact Stats Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white border border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-4 text-sm text-slate-600 tabular-nums">
          <span>
            Tamamlanan Kart: <strong className="text-slate-900">{completedCount}/{DECK_COUNT}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Kart Başına: <strong className="text-slate-900">{questionsPerCard} Soru</strong>
          </span>
        </div>
        <div className="flex items-center gap-5 text-sm font-bold tabular-nums">
          <span className="text-emerald-700">Doğru: {totalCorrect}</span>
          <span className="text-red-700">Yanlış: {totalWrong}</span>
          <span className="font-display text-xl text-slate-900">{score} puan</span>
        </div>
      </div>

      {/* Card Grid View */}
      {!activeCard ? (
        <div className="flex-1 flex flex-col gap-4">
          <div className="text-center">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Bir kart seç ve içindeki {questionsPerCard} soruyu çöz
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Her kartta Doğru / Yanlış olarak cevaplayacağın {questionsPerCard} ifade yer alır.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 flex-1">
            {deck.map((card, idx) => (
              <button
                key={card.id}
                type="button"
                disabled={card.completed}
                onClick={() => openCard(idx)}
                className={`tactile-key flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-b-[5px] p-6 min-h-[160px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  card.completed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 cursor-default'
                    : 'border-blue-200 bg-white hover:border-blue-600 hover:bg-blue-50/40 text-slate-900'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-12 h-12 rounded-2xl ${
                    card.completed ? 'bg-emerald-600 text-white' : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {card.completed ? <Check className="w-7 h-7" /> : <Layers className="w-6 h-6" />}
                </div>
                <div className="font-display text-2xl font-extrabold">{card.title}</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-600 tabular-nums">
                  {card.completed
                    ? `Bitti · ${card.correctCount}/${card.questions.length} doğru`
                    : `${card.questions.length} Doğru / Yanlış`}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Active Card Question View */
        <div className="flex-1 flex flex-col justify-between gap-6 rounded-3xl bg-white border-2 border-blue-200 p-6 sm:p-9">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setActiveCardIdx(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kartlara Dön</span>
            </button>

            <div className="flex items-center gap-2">
              {activeCard.questions.map((q, idx) => {
                const ans = activeCard.answers[idx];
                const isCur = idx === activeQIdx;
                return (
                  <span
                    key={q.id}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums border ${
                      ans === true
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : ans === false
                        ? 'bg-red-600 border-red-700 text-white'
                        : isCur
                        ? 'bg-blue-700 border-blue-800 text-white'
                        : 'bg-slate-100 border-slate-200 text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="text-center my-auto py-4">
            <div className="text-sm font-semibold text-blue-700 mb-3 tabular-nums">
              {activeCard.title} · Soru {activeQIdx + 1} / {activeCard.questions.length}
            </div>
            <div className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 leading-tight [text-wrap:balance]">
              {activeQ?.statement}
            </div>
            <div className="mt-5 min-h-[28px]">
              {feedback && (
                <div
                  className={`inline-block px-4 py-1.5 rounded-xl text-sm font-bold ${
                    feedback.type === 'correct'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-red-50 text-red-800'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              disabled={locked}
              onClick={() => handleAnswer(true)}
              className="tactile-key flex items-center justify-center gap-3 py-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-[5px] border-emerald-800 text-white font-display text-2xl font-extrabold cursor-pointer disabled:opacity-60"
            >
              <Check className="w-7 h-7" />
              <span>Doğru</span>
              {settings.inputMode === 'desktop' && (
                <span className="text-xs font-mono opacity-80 hidden sm:inline">[← / A]</span>
              )}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => handleAnswer(false)}
              className="tactile-key flex items-center justify-center gap-3 py-6 rounded-2xl bg-red-600 hover:bg-red-700 border-b-[5px] border-red-800 text-white font-display text-2xl font-extrabold cursor-pointer disabled:opacity-60"
            >
              <X className="w-7 h-7" />
              <span>Yanlış</span>
              {settings.inputMode === 'desktop' && (
                <span className="text-xs font-mono opacity-80 hidden sm:inline">[→ / D]</span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
