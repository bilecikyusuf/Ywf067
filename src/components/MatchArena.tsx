import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Layers } from 'lucide-react';
import type {
  Difficulty,
  GameResult,
  GameSettings,
  GradeLevel,
  MatchCard,
  MathTopic,
} from '../types/game';
import { generateMatchDeckForUnits } from '../utils/allGradesGenerator';
import {
  playMatchSound,
  playTapSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';

interface MatchArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

const PAIR_COUNT = 6;

export function MatchArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: MatchArenaProps) {
  const [cards, setCards] = useState<MatchCard[]>(() => generateMatchDeckForUnits(grade, selectedUnits, difficulty, PAIR_COUNT));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mismatchIds, setMismatchIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const finishedRef = useRef(false);

  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const handleCardSelect = useCallback(
    (card: MatchCard) => {
      if (isPaused || finishedRef.current || card.matched || mismatchIds.length > 0) return;
      if (selectedIds.includes(card.id)) {
        setSelectedIds((prev) => prev.filter((id) => id !== card.id));
        playTapSound(settings.soundEnabled);
        return;
      }
      playTapSound(settings.soundEnabled);

      const nextSelected = [...selectedIds, card.id];
      setSelectedIds(nextSelected);

      if (nextSelected.length === 2) {
        const [firstId, secondId] = nextSelected;
        const first = cards.find((c) => c.id === firstId);
        const second = cards.find((c) => c.id === secondId);
        setMoves((m) => m + 1);

        if (first && second && first.pairId === second.pairId && first.id !== second.id) {
          playMatchSound(settings.soundEnabled);
          const nextCards = cards.map((c) =>
            c.pairId === first.pairId ? { ...c, matched: true } : c
          );
          setCards(nextCards);
          setSelectedIds([]);

          const allMatched = nextCards.every((c) => c.matched);
          if (allMatched && !finishedRef.current) {
            finishedRef.current = true;
            playVictorySound(settings.soundEnabled);
            const finalMoves = moves + 1;
            const speedBonus = Math.max(0, 600 - elapsedSec * 5);
            const accuracyScore = Math.max(200, PAIR_COUNT * 150 - wrong * 40);
            window.setTimeout(() => {
              onFinish({
                grade,
                mode: 'match',
                topic,
                difficulty,
                score: speedBonus + accuracyScore,
                correctCount: PAIR_COUNT,
                wrongCount: wrong,
                bestStreak: PAIR_COUNT,
                timeUsedSec: elapsedSec,
                moves: finalMoves,
              });
            }, 350);
          }
        } else {
          playWrongSound(settings.soundEnabled);
          setWrong((w) => w + 1);
          setMismatchIds(nextSelected);
          window.setTimeout(() => {
            setMismatchIds([]);
            setSelectedIds([]);
          }, 580);
        }
      }
    },
    [cards, difficulty, elapsedSec, grade, isPaused, mismatchIds.length, moves, onFinish, selectedIds, settings.soundEnabled, topic, wrong]
  );

  // Desktop arrow-key + Enter navigation
  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const cols = 4;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusIndex((i) => (i + 1) % cards.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusIndex((i) => (i - 1 + cards.length) % cards.length);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusIndex((i) => (i + cols) % cards.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusIndex((i) => (i - cols + cards.length) % cards.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const card = cards[focusIndex];
        if (card) handleCardSelect(card);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cards, focusIndex, handleCardSelect, isPaused, settings.inputMode]);

  return (
    <div className="smartboard-surface flex flex-col gap-5 w-full max-w-5xl mx-auto flex-1 justify-center">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-6">
          <div className="inline-flex items-center gap-2 text-slate-900 font-bold tabular-nums">
            <Layers className="w-5 h-5 text-blue-700" />
            <span>
              Eşleşen: {matchedPairs}/{PAIR_COUNT}
            </span>
          </div>
          <div className="text-slate-600 font-medium tabular-nums">
            Hamle: <strong className="text-slate-900">{moves}</strong>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
          <Clock className="w-5 h-5" />
          <span>{elapsedSec} sn</span>
        </div>
      </div>

      <p className="text-sm text-slate-600 text-center">
        {settings.inputMode === 'desktop'
          ? 'İşlem kartı ile doğru sonuç kartını tıkla (veya ok tuşları ve Enter ile seç).'
          : 'Tahtada bir işlem kartına ve onun doğru sonucuna dokunarak eşleştir.'}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {cards.map((card, idx) => {
          const isSelected = selectedIds.includes(card.id);
          const isMismatch = mismatchIds.includes(card.id);
          const isKbFocused = settings.inputMode === 'desktop' && focusIndex === idx;

          const pressProps =
            settings.inputMode === 'touch'
              ? {
                  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
                    e.preventDefault();
                    handleCardSelect(card);
                  },
                }
              : {
                  onClick: () => {
                    setFocusIndex(idx);
                    handleCardSelect(card);
                  },
                };

          let stateClasses = 'bg-white border-slate-200 border-b-slate-300 text-slate-900';
          if (card.matched) {
            stateClasses = 'bg-emerald-50 border-emerald-200 text-emerald-800 opacity-65';
          } else if (isMismatch) {
            stateClasses = 'bg-red-50 border-red-400 border-b-red-500 text-red-900 animate-shake';
          } else if (isSelected) {
            stateClasses = 'bg-blue-700 border-blue-800 border-b-blue-950 text-white';
          } else if (card.kind === 'answer') {
            stateClasses = 'bg-amber-50/70 border-amber-200 border-b-amber-300 text-slate-900';
          }

          return (
            <button
              key={card.id}
              type="button"
              disabled={card.matched}
              {...pressProps}
              className={`tactile-key relative flex flex-col items-center justify-center rounded-2xl border border-b-4 px-3 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-default ${
                settings.boardLargeText ? 'min-h-[116px] sm:min-h-[136px]' : 'min-h-[96px] sm:min-h-[118px]'
              } ${stateClasses} ${isKbFocused && !card.matched ? 'ring-2 ring-blue-600 ring-offset-2' : ''} ${
                settings.inputMode === 'desktop' && !card.matched && !isSelected
                  ? 'hover:border-blue-400'
                  : ''
              }`}
            >
              <span
                className={`font-sans text-xs font-semibold mb-1.5 ${
                  isSelected ? 'text-blue-100' : card.matched ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {card.matched ? 'Eşleşti' : card.kind === 'expression' ? 'İşlem' : 'Sonuç'}
              </span>
              <span
                className={`font-display font-extrabold tabular-nums leading-snug ${
                  card.label.length > 9
                    ? 'text-lg sm:text-xl'
                    : settings.boardLargeText
                    ? 'text-3xl sm:text-4xl'
                    : 'text-2xl sm:text-3xl'
                }`}
              >
                {card.label}
              </span>
              {card.matched && (
                <CheckCircle2 className="absolute top-2.5 right-2.5 w-5 h-5 text-emerald-600" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
