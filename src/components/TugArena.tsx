import { useEffect, useState, useCallback, useRef } from 'react';
import { CheckCircle2, XCircle, Flame, Users } from 'lucide-react';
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
  playRopePullSound,
  playVictorySound,
  playWrongSound,
} from '../utils/sound';
import { recordWrongAnswer } from '../utils/wrongTracker';
import { TouchKeypad } from './TouchKeypad';

interface TugArenaProps {
  grade: GradeLevel;
  topic: MathTopic;
  selectedUnits?: string[];
  difficulty: Difficulty;
  settings: GameSettings;
  isPaused: boolean;
  onFinish: (result: GameResult) => void;
}

interface TeamFeedback {
  type: 'correct' | 'wrong';
  text: string;
  id: number;
}

const BLUE_KEYS = ['A', 'S', 'D', 'F'];
const RED_KEYS = ['←', '↑', '↓', '→'];

export function TugArena({ grade, topic, selectedUnits, difficulty, settings, isPaused, onFinish }: TugArenaProps) {
  const target = settings.tugTarget;
  const requireKeypad = settings.answerMode === 'keypad';
  const blueName = formatTeamName(settings.teamBlueName, 'Mavi Takım');
  const redName = formatTeamName(settings.teamRedName, 'Kırmızı Takım');

  // ropePos < 0 means blue is winning; ropePos > 0 means red is winning
  const [ropePos, setRopePos] = useState(0);
  const [blueQ, setBlueQ] = useState<MathQuestion>(() => generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
  const [redQ, setRedQ] = useState<MathQuestion>(() => generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
  const [blueInput, setBlueInput] = useState('');
  const [redInput, setRedInput] = useState('');
  const [blueStats, setBlueStats] = useState({ correct: 0, wrong: 0, streak: 0, bestStreak: 0, score: 0 });
  const [redStats, setRedStats] = useState({ correct: 0, wrong: 0, streak: 0, bestStreak: 0, score: 0 });
  const [blueLock, setBlueLock] = useState(false);
  const [redLock, setRedLock] = useState(false);
  const [blueFeedback, setBlueFeedback] = useState<TeamFeedback | null>(null);
  const [redFeedback, setRedFeedback] = useState<TeamFeedback | null>(null);
  const [blueShake, setBlueShake] = useState(false);
  const [redShake, setRedShake] = useState(false);
  const [pullAnim, setPullAnim] = useState<TeamId | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [blueQTimer, setBlueQTimer] = useState<number>(settings.questionTimerSec);
  const [redQTimer, setRedQTimer] = useState<number>(settings.questionTimerSec);
  const finishedRef = useRef(false);
  const feedbackSeq = useRef(0);

  useEffect(() => {
    setBlueQTimer(settings.questionTimerSec);
  }, [blueQ.id, settings.questionTimerSec]);

  useEffect(() => {
    setRedQTimer(settings.questionTimerSec);
  }, [redQ.id, settings.questionTimerSec]);

  useEffect(() => {
    if (isPaused || finishedRef.current) return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPaused]);

  const finishMatch = useCallback(
    (winner: TeamId, bStats = blueStats, rStats = redStats) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      playVictorySound(settings.soundEnabled);
      window.setTimeout(() => {
        onFinish({
          grade,
          mode: 'tug',
          topic,
          difficulty,
          winner,
          blueScore: bStats.score,
          redScore: rStats.score,
          blueCorrect: bStats.correct,
          redCorrect: rStats.correct,
          score: Math.max(bStats.score, rStats.score),
          correctCount: bStats.correct + rStats.correct,
          wrongCount: bStats.wrong + rStats.wrong,
          bestStreak: Math.max(bStats.bestStreak, rStats.bestStreak),
          timeUsedSec: elapsedSec,
        });
      }, 360);
    },
    [blueStats, difficulty, elapsedSec, grade, onFinish, redStats, settings.soundEnabled, topic]
  );

  const evaluateAnswer = useCallback(
    (team: TeamId, isCorrect: boolean, givenLabel = '') => {
      if (isPaused || finishedRef.current) return;
      if (team === 'blue' && blueLock) return;
      if (team === 'red' && redLock) return;

      const fid = ++feedbackSeq.current;

      if (isCorrect) {
        playRopePullSound(settings.soundEnabled);
        setPullAnim(team);
        window.setTimeout(() => setPullAnim(null), 260);

        const prevTeamStats = team === 'blue' ? blueStats : redStats;
        const newStreak = prevTeamStats.streak + 1;
        const bonus = newStreak >= 3 ? 150 : 100;
        const nextTeamStats = {
          correct: prevTeamStats.correct + 1,
          wrong: prevTeamStats.wrong,
          streak: newStreak,
          bestStreak: Math.max(prevTeamStats.bestStreak, newStreak),
          score: prevTeamStats.score + bonus,
        };

        playCorrectSound(settings.soundEnabled, newStreak);

        const nextBlue = team === 'blue' ? nextTeamStats : blueStats;
        const nextRed = team === 'red' ? nextTeamStats : redStats;

        if (team === 'blue') {
          setBlueStats(nextTeamStats);
          setBlueFeedback({ type: 'correct', text: newStreak >= 3 ? `Doğru! ${newStreak}x Seri` : 'Doğru! +1 Çekiş', id: fid });
          setBlueInput('');
          setBlueQ(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
          window.setTimeout(() => setBlueFeedback((f) => (f?.id === fid ? null : f)), 750);
        } else {
          setRedStats(nextTeamStats);
          setRedFeedback({ type: 'correct', text: newStreak >= 3 ? `Doğru! ${newStreak}x Seri` : 'Doğru! +1 Çekiş', id: fid });
          setRedInput('');
          setRedQ(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
          window.setTimeout(() => setRedFeedback((f) => (f?.id === fid ? null : f)), 750);
        }

        setRopePos((prev) => {
          const next = team === 'blue' ? prev - 1 : prev + 1;
          if (Math.abs(next) >= target) {
            finishMatch(next <= -target ? 'blue' : 'red', nextBlue, nextRed);
          }
          return Math.max(-target, Math.min(target, next));
        });
      } else {
        // Log wrong answer for post-game report
        const wrongQ = team === 'blue' ? blueQ : redQ;
        recordWrongAnswer({
          prompt: wrongQ.prompt,
          given: givenLabel || 'Süre doldu',
          correct: wrongQ.answerLabel,
          actor: team === 'blue' ? blueName : redName,
        });
        // Wrong answer gives +1 pull and +100 bonus score to the opponent!
        playWrongSound(settings.soundEnabled);
        playRopePullSound(settings.soundEnabled);
        const oppTeam: TeamId = team === 'blue' ? 'red' : 'blue';
        setPullAnim(oppTeam);
        window.setTimeout(() => setPullAnim(null), 260);

        const nextBlue =
          team === 'blue'
            ? { ...blueStats, wrong: blueStats.wrong + 1, streak: 0 }
            : { ...blueStats, score: blueStats.score + 100 };
        const nextRed =
          team === 'red'
            ? { ...redStats, wrong: redStats.wrong + 1, streak: 0 }
            : { ...redStats, score: redStats.score + 100 };

        setBlueStats(nextBlue);
        setRedStats(nextRed);

        if (team === 'blue') {
          setBlueFeedback({ type: 'wrong', text: `Yanlış! ${redName} +1`, id: fid });
          setRedFeedback({ type: 'correct', text: '+1 Rakip Hatası', id: fid });
          setBlueShake(true);
          setBlueLock(true);
          setBlueInput('');
          setBlueQ(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
          window.setTimeout(() => setBlueShake(false), 300);
          window.setTimeout(() => {
            setBlueLock(false);
            setBlueFeedback((f) => (f?.id === fid ? null : f));
            setRedFeedback((f) => (f?.id === fid ? null : f));
          }, 700);
        } else {
          setRedFeedback({ type: 'wrong', text: `Yanlış! ${blueName} +1`, id: fid });
          setBlueFeedback({ type: 'correct', text: '+1 Rakip Hatası', id: fid });
          setRedShake(true);
          setRedLock(true);
          setRedInput('');
          setRedQ(generateGradeQuestion(grade, selectedUnits, difficulty, requireKeypad, topic));
          window.setTimeout(() => setRedShake(false), 300);
          window.setTimeout(() => {
            setRedLock(false);
            setRedFeedback((f) => (f?.id === fid ? null : f));
            setBlueFeedback((f) => (f?.id === fid ? null : f));
          }, 700);
        }

        setRopePos((prev) => {
          const next = team === 'blue' ? prev + 1 : prev - 1;
          if (Math.abs(next) >= target) {
            finishMatch(next <= -target ? 'blue' : 'red', nextBlue, nextRed);
          }
          return Math.max(-target, Math.min(target, next));
        });
      }
    },
    [
      blueLock,
      blueName,
      blueQ,
      blueStats,
      difficulty,
      finishMatch,
      grade,
      isPaused,
      redLock,
      redName,
      redQ,
      redStats,
      requireKeypad,
      selectedUnits,
      settings.soundEnabled,
      target,
      topic,
    ]
  );

  // Optional Teacher Per-Question Countdown Timer
  useEffect(() => {
    if (settings.questionTimerSec <= 0 || isPaused || finishedRef.current) return;
    const t = window.setInterval(() => {
      if (!blueLock) {
        setBlueQTimer((prev) => {
          if (prev <= 1) {
            window.setTimeout(() => evaluateAnswer('blue', false, 'Süre doldu'), 0);
            return settings.questionTimerSec;
          }
          return prev - 1;
        });
      }
      if (!redLock) {
        setRedQTimer((prev) => {
          if (prev <= 1) {
            window.setTimeout(() => evaluateAnswer('red', false, 'Süre doldu'), 0);
            return settings.questionTimerSec;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [blueLock, evaluateAnswer, isPaused, redLock, settings.questionTimerSec]);

  const handleOptionPick = useCallback(
    (team: TeamId, opt: QuestionOption) => {
      const q = team === 'blue' ? blueQ : redQ;
      evaluateAnswer(team, opt.label === q.answerLabel, opt.label);
    },
    [blueQ, evaluateAnswer, redQ]
  );

  const handleKeypadSubmit = useCallback(
    (team: TeamId) => {
      const raw = team === 'blue' ? blueInput : redInput;
      const parsed = Number(raw);
      if (Number.isNaN(parsed)) return;
      const q = team === 'blue' ? blueQ : redQ;
      evaluateAnswer(team, parsed === q.answer, raw);
    },
    [blueInput, blueQ, evaluateAnswer, redInput, redQ]
  );

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || settings.answerMode !== 'multiple' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      const k = e.key.toLowerCase();
      const blueMap: Record<string, number> = { a: 0, s: 1, d: 2, f: 3 };
      const redMap: Record<string, number> = {
        arrowleft: 0,
        arrowup: 1,
        arrowdown: 2,
        arrowright: 3,
      };
      if (k in blueMap) {
        e.preventDefault();
        const opt = blueQ.options[blueMap[k]];
        if (opt) handleOptionPick('blue', opt);
      } else if (k in redMap) {
        e.preventDefault();
        const opt = redQ.options[redMap[k]];
        if (opt) handleOptionPick('red', opt);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blueQ, handleOptionPick, isPaused, redQ, settings.answerMode, settings.inputMode]);

  const progressRatio = ropePos / target;
  const knotOffsetPx = progressRatio * 280;

  const renderChoiceButton = (team: TeamId, opt: QuestionOption, idx: number) => {
    const isBlue = team === 'blue';
    const keyHint = isBlue ? BLUE_KEYS[idx] : RED_KEYS[idx];
    const locked = isBlue ? blueLock : redLock;

    const pressProps =
      settings.inputMode === 'touch'
        ? {
            onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
              e.preventDefault();
              handleOptionPick(team, opt);
            },
          }
        : {
            onClick: () => handleOptionPick(team, opt),
          };

    return (
      <button
        key={`${team}_${opt.label}_${idx}`}
        type="button"
        disabled={locked}
        {...pressProps}
        className={`tactile-key smartboard-surface relative flex items-center justify-center rounded-2xl border border-b-4 bg-white font-display font-bold tabular-nums text-slate-900 shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-55 ${
          settings.boardLargeText ? 'h-20 sm:h-24 text-3xl sm:text-4xl' : 'h-16 sm:h-20 text-2xl sm:text-3xl'
        } ${
          isBlue
            ? 'border-blue-200 border-b-blue-300 focus-visible:outline-blue-700 ' +
              (settings.inputMode === 'desktop' ? 'hover:bg-blue-50 hover:border-blue-400' : '')
            : 'border-red-200 border-b-red-300 focus-visible:outline-red-600 ' +
              (settings.inputMode === 'desktop' ? 'hover:bg-red-50 hover:border-red-400' : '')
        }`}
      >
        {settings.inputMode === 'desktop' && (
          <kbd
            className={`absolute top-2 left-2.5 px-1.5 py-0.5 rounded-md text-xs font-mono font-semibold border ${
              isBlue
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            {keyHint}
          </kbd>
        )}
        <span>{opt.label}</span>
      </button>
    );
  };

  const blueInitial = blueName.charAt(0).toUpperCase() || 'M';
  const redInitial = redName.charAt(0).toUpperCase() || 'K';

  return (
    <div className="smartboard-surface flex flex-col gap-4 w-full max-w-7xl mx-auto flex-1 min-h-0">
      {/* Live Animated SVG Tug-of-War Stage */}
      <section className="relative bg-white rounded-2xl border border-slate-200 px-4 pt-3 pb-2 overflow-hidden shrink-0">
        <div className="flex items-center justify-between gap-4 mb-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-700 text-white font-display font-bold text-sm shrink-0">
              {blueInitial}
            </span>
            <div className="leading-tight min-w-0">
              <div className="text-sm sm:text-base font-bold text-blue-900 truncate">{blueName}</div>
              <div className="text-xs text-slate-600 tabular-nums">
                {blueStats.correct} doğru · {blueStats.score} puan
              </div>
            </div>
          </div>

          <div className="text-center shrink-0">
            <div className="text-xs font-semibold text-slate-600">
              Hedef: {target} çekiş farkı
            </div>
            <div className="text-sm font-bold text-slate-900 tabular-nums">
              {ropePos === 0
                ? 'Eşitlik'
                : ropePos < 0
                ? `${blueName} önde (${Math.abs(ropePos)}/${target})`
                : `${redName} önde (${Math.abs(ropePos)}/${target})`}
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-right min-w-0">
            <div className="leading-tight min-w-0">
              <div className="text-sm sm:text-base font-bold text-red-800 truncate">{redName}</div>
              <div className="text-xs text-slate-600 tabular-nums">
                {redStats.correct} doğru · {redStats.score} puan
              </div>
            </div>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-600 text-white font-display font-bold text-sm shrink-0">
              {redInitial}
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 1000 132"
          className="w-full h-24 sm:h-28 lg:h-32 overflow-visible"
          role="img"
          aria-label="Canlı halat çekme göstergesi"
        >
          <line x1="20" y1="108" x2="980" y2="108" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />

          <rect x="180" y="96" width="40" height="12" rx="4" fill="#1D4ED8" opacity="0.2" />
          <line x1="220" y1="22" x2="220" y2="112" stroke="#1D4ED8" strokeWidth="3" strokeDasharray="6 6" />
          <text x="220" y="16" textAnchor="middle" fill="#1E40AF" fontSize="13" fontWeight="700">
            {blueName.toLocaleUpperCase('tr-TR').slice(0, 14)}
          </text>

          <line x1="500" y1="24" x2="500" y2="112" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="5 5" />

          <rect x="780" y="96" width="40" height="12" rx="4" fill="#DC2626" opacity="0.2" />
          <line x1="780" y1="22" x2="780" y2="112" stroke="#DC2626" strokeWidth="3" strokeDasharray="6 6" />
          <text x="780" y="16" textAnchor="middle" fill="#991B1B" fontSize="13" fontWeight="700">
            {redName.toLocaleUpperCase('tr-TR').slice(0, 14)}
          </text>

          <g
            style={{
              transform: `translateX(${knotOffsetPx}px)`,
              transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <line x1="120" y1="68" x2="880" y2="68" stroke="#92400E" strokeWidth="9" strokeLinecap="round" />
            <line
              x1="120"
              y1="68"
              x2="880"
              y2="68"
              stroke="#F59E0B"
              strokeWidth="9"
              strokeDasharray="14 14"
              strokeLinecap="round"
            />

            {/* Blue Team Pullers */}
            <g
              style={{
                transform: pullAnim === 'blue' ? 'translateX(-8px) rotate(-3deg)' : 'translateX(0)',
                transformOrigin: '360px 108px',
                transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle cx="348" cy="40" r="11" fill="#1D4ED8" />
              <line x1="348" y1="51" x2="334" y2="82" stroke="#1D4ED8" strokeWidth="10" strokeLinecap="round" />
              <line x1="334" y1="82" x2="322" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="334" y1="82" x2="352" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="345" y1="58" x2="380" y2="68" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" />

              <circle cx="290" cy="42" r="10.5" fill="#2563EB" />
              <line x1="290" y1="52" x2="277" y2="82" stroke="#2563EB" strokeWidth="9.5" strokeLinecap="round" />
              <line x1="277" y1="82" x2="265" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="277" y1="82" x2="294" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="286" y1="59" x2="318" y2="68" stroke="#2563EB" strokeWidth="6" strokeLinecap="round" />
            </g>

            {/* Red Team Pullers */}
            <g
              style={{
                transform: pullAnim === 'red' ? 'translateX(8px) rotate(3deg)' : 'translateX(0)',
                transformOrigin: '640px 108px',
                transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle cx="652" cy="40" r="11" fill="#DC2626" />
              <line x1="652" y1="51" x2="666" y2="82" stroke="#DC2626" strokeWidth="10" strokeLinecap="round" />
              <line x1="666" y1="82" x2="678" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="666" y1="82" x2="648" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="655" y1="58" x2="620" y2="68" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />

              <circle cx="710" cy="42" r="10.5" fill="#EF4444" />
              <line x1="710" y1="52" x2="723" y2="82" stroke="#EF4444" strokeWidth="9.5" strokeLinecap="round" />
              <line x1="723" y1="82" x2="735" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="723" y1="82" x2="706" y2="106" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
              <line x1="714" y1="59" x2="682" y2="68" stroke="#EF4444" strokeWidth="6" strokeLinecap="round" />
            </g>

            <circle cx="500" cy="68" r="11" fill="#F59E0B" stroke="#78350F" strokeWidth="3.5" />
            <path d="M495 79 L488 106 L500 99 L512 106 L505 79 Z" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          </g>
        </svg>
      </section>

      {/* Split Two-Team Interactive Play Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
        {/* BLUE TEAM PANEL */}
        <section
          className={`relative flex flex-col justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5 ${
            blueShake ? 'animate-shake' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-blue-900 font-display font-bold text-lg min-w-0">
              <Users className="w-5 h-5 text-blue-700 shrink-0" />
              <span className="truncate">{blueName}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-blue-900 tabular-nums shrink-0">
              {settings.questionTimerSec > 0 && (
                <span className={`font-mono font-bold ${blueQTimer <= 3 ? 'text-red-600' : 'text-blue-800'}`}>
                  {blueQTimer} sn
                </span>
              )}
              {blueStats.streak >= 2 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Flame className="w-4 h-4" />
                  {blueStats.streak} seri
                </span>
              )}
              <span className="font-medium text-slate-600">
                {settings.inputMode === 'desktop' && settings.answerMode === 'multiple'
                  ? 'Tuşlar: A S D F'
                  : 'Sol taraf'}
              </span>
            </div>
          </div>

          <div className="relative flex flex-col items-center justify-center rounded-2xl bg-white border border-blue-200 px-4 py-6 sm:py-8 min-h-[120px] sm:min-h-[144px]">
            <div
              className={`font-display font-extrabold text-slate-900 text-center tabular-nums leading-tight ${
                blueQ.prompt.length > 24
                  ? 'text-2xl sm:text-3xl'
                  : settings.boardLargeText
                  ? 'text-4xl sm:text-5xl'
                  : 'text-3xl sm:text-4xl'
              }`}
            >
              {blueQ.prompt}
            </div>
            {blueQ.promptSub && (
              <div className="mt-1 text-base font-semibold text-blue-800">{blueQ.promptSub}</div>
            )}

            {blueFeedback && settings.showFeedbackText && (
              <div
                key={blueFeedback.id}
                className={`animate-pop-in absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 text-sm font-bold ${
                  blueFeedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {blueFeedback.type === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>{blueFeedback.text}</span>
              </div>
            )}
          </div>

          {settings.answerMode === 'multiple' ? (
            <div className="grid grid-cols-2 gap-3">
              {blueQ.options.map((opt, idx) => renderChoiceButton('blue', opt, idx))}
            </div>
          ) : (
            <TouchKeypad
              value={blueInput}
              onChange={setBlueInput}
              onSubmit={() => handleKeypadSubmit('blue')}
              accent="blue"
              inputMode={settings.inputMode}
              soundEnabled={settings.soundEnabled}
              disabled={blueLock || isPaused}
              compact
            />
          )}
        </section>

        {/* RED TEAM PANEL */}
        <section
          className={`relative flex flex-col justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/60 p-4 sm:p-5 ${
            redShake ? 'animate-shake' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-red-900 font-display font-bold text-lg min-w-0">
              <Users className="w-5 h-5 text-red-600 shrink-0" />
              <span className="truncate">{redName}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-red-900 tabular-nums shrink-0">
              {settings.questionTimerSec > 0 && (
                <span className={`font-mono font-bold ${redQTimer <= 3 ? 'text-red-600' : 'text-red-800'}`}>
                  {redQTimer} sn
                </span>
              )}
              {redStats.streak >= 2 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Flame className="w-4 h-4" />
                  {redStats.streak} seri
                </span>
              )}
              <span className="font-medium text-slate-600">
                {settings.inputMode === 'desktop' && settings.answerMode === 'multiple'
                  ? 'Tuşlar: ← ↑ ↓ →'
                  : 'Sağ taraf'}
              </span>
            </div>
          </div>

          <div className="relative flex flex-col items-center justify-center rounded-2xl bg-white border border-red-200 px-4 py-6 sm:py-8 min-h-[120px] sm:min-h-[144px]">
            <div
              className={`font-display font-extrabold text-slate-900 text-center tabular-nums leading-tight ${
                redQ.prompt.length > 24
                  ? 'text-2xl sm:text-3xl'
                  : settings.boardLargeText
                  ? 'text-4xl sm:text-5xl'
                  : 'text-3xl sm:text-4xl'
              }`}
            >
              {redQ.prompt}
            </div>
            {redQ.promptSub && (
              <div className="mt-1 text-base font-semibold text-red-800">{redQ.promptSub}</div>
            )}

            {redFeedback && settings.showFeedbackText && (
              <div
                key={redFeedback.id}
                className={`animate-pop-in absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 text-sm font-bold ${
                  redFeedback.type === 'correct' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {redFeedback.type === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>{redFeedback.text}</span>
              </div>
            )}
          </div>

          {settings.answerMode === 'multiple' ? (
            <div className="grid grid-cols-2 gap-3">
              {redQ.options.map((opt, idx) => renderChoiceButton('red', opt, idx))}
            </div>
          ) : (
            <TouchKeypad
              value={redInput}
              onChange={setRedInput}
              onSubmit={() => handleKeypadSubmit('red')}
              accent="red"
              inputMode={settings.inputMode}
              soundEnabled={settings.soundEnabled}
              disabled={redLock || isPaused}
              compact
            />
          )}
        </section>
      </div>
    </div>
  );
}
