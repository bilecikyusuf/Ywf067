import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, XCircle, RotateCw } from 'lucide-react';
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

interface BuzzerArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

const TOTAL_ROUNDS = 10;

export function BuzzerArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: BuzzerArenaProps) {
  const blueName = formatTeamName(settings.teamBlueName, 'Mavi Takım');
  const redName = formatTeamName(settings.teamRedName, 'Kırmızı Takım');

  const [round, setRound] = useState(1);
  const [question, setQuestion] = useState<MathQuestion>(() => generateGradeQuestion(grade, selectedUnits, difficulty, false, topic));
  const [activeTeam, setActiveTeam] = useState<TeamId | null>(null);
  const [blockedTeam, setBlockedTeam] = useState<TeamId | null>(null);
  const [blueScore, setBlueScore] = useState(0);
  const [redScore, setRedScore] = useState(0);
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

  const advanceRound = useCallback(
    (bScore: number, rScore: number, bCorrect: number, rCorrect: number, totalWrong: number) => {
      if (round >= TOTAL_ROUNDS) {
        if (finishedRef.current) return;
        finishedRef.current = true;
        playVictorySound(settings.soundEnabled);
        const winner: TeamId | 'draw' =
          bScore > rScore ? 'blue' : rScore > bScore ? 'red' : 'draw';
        window.setTimeout(() => {
          onFinish({
            grade,
            mode: 'buzzer',
            topic,
            difficulty,
            winner,
            blueScore: bScore,
            redScore: rScore,
            blueCorrect: bCorrect,
            redCorrect: rCorrect,
            score: Math.max(bScore, rScore),
            correctCount: bCorrect + rCorrect,
            wrongCount: totalWrong,
            bestStreak: Math.max(bCorrect, rCorrect),
            timeUsedSec: elapsedSec,
          });
        }, 700);
        return;
      }
      window.setTimeout(() => {
        setRound((r) => r + 1);
        setQuestion(generateGradeQuestion(grade, selectedUnits, difficulty, false, topic));
        setActiveTeam(null);
        setBlockedTeam(null);
        setFeedback(null);
      }, 950);
    },
    [difficulty, elapsedSec, grade, onFinish, round, selectedUnits, settings.soundEnabled, topic]
  );

  const handleBuzz = useCallback(
    (team: TeamId) => {
      if (isPaused || finishedRef.current || activeTeam || feedback || blockedTeam === team) return;
      playTapSound(settings.soundEnabled);
      setActiveTeam(team);
    },
    [activeTeam, blockedTeam, feedback, isPaused, settings.soundEnabled]
  );

  const handleOption = useCallback(
    (opt: QuestionOption) => {
      if (isPaused || finishedRef.current || !activeTeam || feedback) return;
      const isCorrect = opt.label === question.answerLabel;
      const teamName = activeTeam === 'blue' ? blueName : redName;

      if (isCorrect) {
        playCorrectSound(settings.soundEnabled, 2);
        const nb = activeTeam === 'blue' ? blueScore + 20 : blueScore;
        const nr = activeTeam === 'red' ? redScore + 20 : redScore;
        const nbc = activeTeam === 'blue' ? blueCorrect + 1 : blueCorrect;
        const nrc = activeTeam === 'red' ? redCorrect + 1 : redCorrect;
        setBlueScore(nb);
        setRedScore(nr);
        setBlueCorrect(nbc);
        setRedCorrect(nrc);
        setFeedback({ type: 'correct', text: `${teamName} bildi! +20 puan` });
        advanceRound(nb, nr, nbc, nrc, wrongCount);
      } else {
        recordWrongAnswer({
          prompt: question.prompt,
          given: opt.label,
          correct: question.answerLabel,
          actor: teamName,
        });
        playWrongSound(settings.soundEnabled);
        const nw = wrongCount + 1;
        setWrongCount(nw);
        const nb = activeTeam === 'blue' ? Math.max(0, blueScore - 5) : blueScore;
        const nr = activeTeam === 'red' ? Math.max(0, redScore - 5) : redScore;
        setBlueScore(nb);
        setRedScore(nr);

        if (blockedTeam) {
          // Both teams tried and failed
          setFeedback({ type: 'wrong', text: `Doğru cevap: ${question.answerLabel}` });
          advanceRound(nb, nr, blueCorrect, redCorrect, nw);
        } else {
          // Hand the chance over to the other team
          const other: TeamId = activeTeam === 'blue' ? 'red' : 'blue';
          const otherName = other === 'blue' ? blueName : redName;
          setBlockedTeam(activeTeam);
          setActiveTeam(null);
          setFeedback({ type: 'wrong', text: `Yanlış! Şimdi ${otherName} cevap verebilir.` });
          window.setTimeout(() => setFeedback(null), 900);
        }
      }
    },
    [
      activeTeam,
      advanceRound,
      blockedTeam,
      blueCorrect,
      blueName,
      blueScore,
      feedback,
      isPaused,
      question.answerLabel,
      question.prompt,
      redCorrect,
      redName,
      redScore,
      settings.soundEnabled,
      wrongCount,
    ]
  );

  // Keyboard shortcuts in desktop mode
  useEffect(() => {
    if (settings.inputMode !== 'desktop' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      if (!activeTeam) {
        if (k === 'a') {
          e.preventDefault();
          handleBuzz('blue');
        } else if (k === 'l') {
          e.preventDefault();
          handleBuzz('red');
        }
      } else {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1 && question.options[idx]) {
          e.preventDefault();
          handleOption(question.options[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTeam, handleBuzz, handleOption, isPaused, question.options, settings.inputMode]);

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
    <div className="smartboard-surface flex flex-col gap-5 w-full max-w-6xl mx-auto flex-1 justify-center">
      {/* Scoreboard */}
      <div className="grid grid-cols-3 items-center gap-3 bg-white rounded-2xl border border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-700 text-white font-display font-bold shrink-0">
            {blueName.charAt(0).toUpperCase() || 'M'}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold text-blue-900 truncate">{blueName}</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">{blueScore}</div>
          </div>
        </div>

        <div className="text-center">
          <div className="text-xs font-semibold text-slate-500">Soru</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {round} / {TOTAL_ROUNDS}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 text-right min-w-0">
          <div className="min-w-0">
            <div className="text-sm font-bold text-red-900 truncate">{redName}</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">{redScore}</div>
          </div>
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-red-600 text-white font-display font-bold shrink-0">
            {redName.charAt(0).toUpperCase() || 'K'}
          </span>
        </div>
      </div>

      {/* Shared Big Question Card */}
      <div className="relative bg-white rounded-3xl border border-slate-200 px-6 py-10 sm:py-12 flex flex-col items-center justify-center text-center min-h-[190px]">
        <div className="text-xs font-semibold text-slate-500 mb-3">
          {!activeTeam
            ? 'Soruyu ilk çözen takım kendi ziline bassın!'
            : `${activeTeam === 'blue' ? blueName : redName} cevaplıyor — doğru şıkkı seç!`}
        </div>
        <div
          className={`font-display font-extrabold text-slate-900 tabular-nums leading-tight ${
            question.prompt.length > 26
              ? 'text-3xl sm:text-4xl'
              : settings.boardLargeText
              ? 'text-5xl sm:text-6xl'
              : 'text-4xl sm:text-5xl'
          }`}
        >
          {question.prompt}
        </div>
        {question.promptSub && (
          <div className="mt-2 text-lg font-semibold text-blue-800">{question.promptSub}</div>
        )}

        {feedback && (
          <div
            className={`animate-pop-in mt-5 inline-flex items-center gap-2 text-base sm:text-lg font-bold ${
              feedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {feedback.type === 'correct' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Either Buzzers OR 4 Answer Choices */}
      {!activeTeam ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            disabled={blockedTeam === 'blue' || Boolean(feedback && feedback.type === 'correct')}
            {...bindPress(() => handleBuzz('blue'))}
            className="tactile-key flex flex-col items-center justify-center gap-2 rounded-3xl border-b-[6px] border-blue-950 bg-blue-700 hover:bg-blue-800 text-white h-36 sm:h-44 cursor-pointer disabled:opacity-40"
          >
            <Bell className="w-9 h-9" />
            <span className="font-display text-2xl sm:text-3xl font-extrabold truncate max-w-[90%]">
              {blueName}
            </span>
            <span className="text-sm font-semibold text-blue-100">
              {settings.inputMode === 'desktop' ? 'Zile bas (Tuş: A)' : 'Bilen dokunsun!'}
            </span>
          </button>

          <button
            type="button"
            disabled={blockedTeam === 'red' || Boolean(feedback && feedback.type === 'correct')}
            {...bindPress(() => handleBuzz('red'))}
            className="tactile-key flex flex-col items-center justify-center gap-2 rounded-3xl border-b-[6px] border-red-900 bg-red-600 hover:bg-red-700 text-white h-36 sm:h-44 cursor-pointer disabled:opacity-40"
          >
            <Bell className="w-9 h-9" />
            <span className="font-display text-2xl sm:text-3xl font-extrabold truncate max-w-[90%]">
              {redName}
            </span>
            <span className="text-sm font-semibold text-red-100">
              {settings.inputMode === 'desktop' ? 'Zile bas (Tuş: L)' : 'Bilen dokunsun!'}
            </span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            {question.options.map((opt, idx) => (
              <button
                key={`${question.id}_${opt.label}_${idx}`}
                type="button"
                disabled={Boolean(feedback)}
                {...bindPress(() => handleOption(opt))}
                className={`tactile-key relative flex items-center justify-center rounded-2xl border-2 border-b-4 bg-white font-display font-bold tabular-nums text-slate-900 h-20 sm:h-24 text-2xl sm:text-4xl cursor-pointer disabled:opacity-55 ${
                  activeTeam === 'blue'
                    ? 'border-blue-300 hover:bg-blue-50'
                    : 'border-red-300 hover:bg-red-50'
                }`}
              >
                {settings.inputMode === 'desktop' && (
                  <kbd className="absolute top-3 left-3.5 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                    {idx + 1}
                  </kbd>
                )}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
          {!feedback && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setActiveTeam(null)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer py-1.5 px-3"
              >
                <RotateCw className="w-4 h-4" />
                <span>Zili sıfırla</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
