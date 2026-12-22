import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import {
  formatTeamName,
  type Difficulty,
  type GameResult,
  type GameSettings,
  type GradeLevel,
  type MathQuestion,
  type MathTopic,
  type QuestionOption,
  type TeamId,
} from '../types/game';
import { generateGradeQuestion } from '../utils/allGradesGenerator';
import {
  playCorrectSound,
  playTapSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';

interface XoxArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

interface XoxCell {
  owner: TeamId | null;
  question: MathQuestion;
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: XoxCell[]): TeamId | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a].owner && board[a].owner === board[b].owner && board[a].owner === board[c].owner) {
      return board[a].owner;
    }
  }
  return null;
}

export function XoxArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: XoxArenaProps) {
  const blueName = formatTeamName(settings.teamBlueName, 'Mavi Takım');
  const redName = formatTeamName(settings.teamRedName, 'Kırmızı Takım');

  const [board, setBoard] = useState<XoxCell[]>(() =>
    Array.from({ length: 9 }, () => ({ owner: null, question: generateGradeQuestion(grade, selectedUnits, difficulty, false, topic) }))
  );
  const [turn, setTurn] = useState<TeamId>('blue');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [blueCorrect, setBlueCorrect] = useState(0);
  const [redCorrect, setRedCorrect] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isPaused]);

  const activeCell = selectedIdx !== null ? board[selectedIdx] : null;

  const openCell = useCallback(
    (idx: number) => {
      if (isPaused || finishedRef.current || selectedIdx !== null || board[idx].owner) return;
      playTapSound(settings.soundEnabled);
      setSelectedIdx(idx);
      setFeedback(null);
    },
    [board, isPaused, selectedIdx, settings.soundEnabled]
  );

  const answerCell = useCallback(
    (opt: QuestionOption) => {
      if (isPaused || finishedRef.current || selectedIdx === null || feedback) return;
      const cell = board[selectedIdx];
      const isCorrect = opt.label === cell.question.answerLabel;
      const currentName = turn === 'blue' ? blueName : redName;
      const nextTurn: TeamId = turn === 'blue' ? 'red' : 'blue';

      if (isCorrect) {
        playCorrectSound(settings.soundEnabled, 2);
        const nextBoard = board.map((c, i) => (i === selectedIdx ? { ...c, owner: turn } : c));
        setBoard(nextBoard);
        const nbc = turn === 'blue' ? blueCorrect + 1 : blueCorrect;
        const nrc = turn === 'red' ? redCorrect + 1 : redCorrect;
        setBlueCorrect(nbc);
        setRedCorrect(nrc);
        setFeedback({ type: 'correct', text: `${currentName} kareyi kazandı!` });

        const winner = checkWinner(nextBoard);
        const isFull = nextBoard.every((c) => c.owner !== null);
        if (winner || isFull) {
          finishedRef.current = true;
          playVictorySound(settings.soundEnabled);
          window.setTimeout(() => {
            onFinish({
              grade,
              mode: 'xox',
              topic,
              difficulty,
              winner: winner ?? 'draw',
              blueScore: nbc * 100 + (winner === 'blue' ? 300 : 0),
              redScore: nrc * 100 + (winner === 'red' ? 300 : 0),
              blueCorrect: nbc,
              redCorrect: nrc,
              score: Math.max(nbc, nrc) * 100 + (winner ? 300 : 0),
              correctCount: nbc + nrc,
              wrongCount,
              bestStreak: Math.max(nbc, nrc),
              timeUsedSec: elapsedSec,
            });
          }, 800);
          return;
        }

        window.setTimeout(() => {
          setSelectedIdx(null);
          setFeedback(null);
          setTurn(nextTurn);
        }, 700);
      } else {
        recordWrongAnswer({
          prompt: cell.question.prompt,
          given: opt.label,
          correct: cell.question.answerLabel,
          actor: currentName,
        });
        playWrongSound(settings.soundEnabled);
        setWrongCount((w) => w + 1);
        setFeedback({
          type: 'wrong',
          text: `Yanlış! Doğrusu ${cell.question.answerLabel}. Sıra diğer takımda.`,
        });
        // Refresh the question so the next team gets a fresh challenge
        setBoard((prev) =>
          prev.map((c, i) =>
            i === selectedIdx ? { ...c, question: generateGradeQuestion(grade, selectedUnits, difficulty, false, topic) } : c
          )
        );
        window.setTimeout(() => {
          setSelectedIdx(null);
          setFeedback(null);
          setTurn(nextTurn);
        }, 1200);
      }
    },
    [
      blueCorrect,
      blueName,
      board,
      difficulty,
      elapsedSec,
      feedback,
      grade,
      isPaused,
      onFinish,
      redCorrect,
      redName,
      selectedIdx,
      settings.soundEnabled,
      topic,
      turn,
      wrongCount,
    ]
  );

  // Desktop keyboard shortcuts (1-9 pick cell, 1-4 answer when modal open)
  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedIdx === null) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < 9) {
          e.preventDefault();
          openCell(idx);
        }
      } else if (activeCell) {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1 && activeCell.question.options[idx]) {
          e.preventDefault();
          answerCell(activeCell.question.options[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCell, answerCell, isPaused, openCell, selectedIdx, settings.inputMode]);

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

  return (
    <div className="smartboard-surface flex flex-col gap-5 w-full max-w-4xl mx-auto flex-1 justify-center">
      {/* Turn Indicator Header */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 transition-colors ${
            turn === 'blue' ? 'border-blue-700 bg-blue-50' : 'border-slate-200 bg-white opacity-70'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-700 text-white font-display font-extrabold text-lg shrink-0">
              X
            </span>
            <span className="font-display font-bold text-blue-950 truncate">{blueName}</span>
          </div>
          <span className="text-xs font-bold text-blue-800 whitespace-nowrap ml-2">
            {turn === 'blue' ? 'Sıra Sizde' : `${blueCorrect} kare`}
          </span>
        </div>

        <div
          className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 transition-colors ${
            turn === 'red' ? 'border-red-600 bg-red-50' : 'border-slate-200 bg-white opacity-70'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-red-600 text-white font-display font-extrabold text-lg shrink-0">
              O
            </span>
            <span className="font-display font-bold text-red-950 truncate">{redName}</span>
          </div>
          <span className="text-xs font-bold text-red-800 whitespace-nowrap ml-2">
            {turn === 'red' ? 'Sıra Sizde' : `${redCorrect} kare`}
          </span>
        </div>
      </div>

      {/* 3x3 Strategic Math Grid */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-2xl mx-auto">
        {board.map((cell, idx) => {
          const isOwned = cell.owner !== null;
          return (
            <button
              key={idx}
              type="button"
              disabled={isOwned || selectedIdx !== null}
              {...bindPress(() => openCell(idx))}
              className={`tactile-key relative flex flex-col items-center justify-center rounded-2xl border-2 border-b-4 aspect-square p-2 sm:p-3 text-center cursor-pointer disabled:cursor-default ${
                cell.owner === 'blue'
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : cell.owner === 'red'
                  ? 'border-red-600 bg-red-600 text-white'
                  : turn === 'blue'
                  ? 'border-slate-200 bg-white hover:border-blue-400 text-slate-900'
                  : 'border-slate-200 bg-white hover:border-red-400 text-slate-900'
              }`}
            >
              {!isOwned && settings.inputMode === 'desktop' && (
                <kbd className="absolute top-2 left-2.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-mono font-semibold text-slate-600">
                  {idx + 1}
                </kbd>
              )}
              {cell.owner === 'blue' ? (
                <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none">X</span>
              ) : cell.owner === 'red' ? (
                <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none">O</span>
              ) : (
                <span
                  className={`font-display font-extrabold tabular-nums leading-snug ${
                    cell.question.prompt.length > 18
                      ? 'text-sm sm:text-lg'
                      : 'text-lg sm:text-2xl'
                  }`}
                >
                  {cell.question.prompt.replace(' = ?', '')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="text-center text-sm text-slate-600">
        {turn === 'blue' ? blueName : redName} bir kare seçsin ve soruyu çözsün. Yan yana, alt alta veya çapraz 3’lü yapan kazanır!
      </p>

      {/* Active Question Drawer Modal */}
      {activeCell && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-pop-in w-full max-w-xl rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className={`font-display font-bold text-lg ${turn === 'blue' ? 'text-blue-900' : 'text-red-900'}`}>
                {turn === 'blue' ? `${blueName} (X)` : `${redName} (O)`} · Kare #{(selectedIdx ?? 0) + 1}
              </div>
              {!feedback && (
                <button
                  type="button"
                  onClick={() => setSelectedIdx(null)}
                  aria-label="Kapat"
                  className="flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="py-7 text-center">
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums leading-tight">
                {activeCell.question.prompt}
              </div>
              {activeCell.question.promptSub && (
                <div className="mt-1.5 text-base font-semibold text-blue-800">{activeCell.question.promptSub}</div>
              )}
              {feedback && (
                <div
                  className={`animate-pop-in mt-4 inline-flex items-center gap-2 font-bold ${
                    feedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {feedback.type === 'correct' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                  <span>{feedback.text}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {activeCell.question.options.map((opt, idx) => (
                <button
                  key={`${activeCell.question.id}_${opt.label}_${idx}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  {...bindPress(() => answerCell(opt))}
                  className={`tactile-key relative flex items-center justify-center rounded-2xl border-2 border-b-4 bg-white font-display font-bold tabular-nums text-slate-900 h-18 sm:h-20 text-2xl sm:text-3xl cursor-pointer disabled:opacity-55 ${
                    turn === 'blue' ? 'border-blue-200 hover:bg-blue-50' : 'border-red-200 hover:bg-red-50'
                  }`}
                >
                  {settings.inputMode === 'desktop' && (
                    <kbd className="absolute top-2 left-2.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-xs font-mono text-slate-700">
                      {idx + 1}
                    </kbd>
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
