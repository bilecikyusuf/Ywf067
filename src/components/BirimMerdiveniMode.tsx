import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, XCircle, Ruler, Scale, Droplets, Square, Box } from 'lucide-react';
import type { GameSettings } from '../types/game';
import { playCorrectSound, playTapSound, playWrongSound } from '../utils/sound';

type LadderCategory = 'length' | 'area' | 'volume' | 'mass' | 'liquid';

interface LadderDef {
  id: LadderCategory;
  label: string;
  factorPerStep: number;
  units: string[];
  color: string;
}

const LADDERS: LadderDef[] = [
  {
    id: 'length',
    label: 'Uzunluk',
    factorPerStep: 10,
    units: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'],
    color: '#2563eb',
  },
  {
    id: 'area',
    label: 'Alan',
    factorPerStep: 100,
    units: ['km²', 'hm²', 'dam²', 'm²', 'dm²', 'cm²', 'mm²'],
    color: '#7c3aed',
  },
  {
    id: 'volume',
    label: 'Hacim',
    factorPerStep: 1000,
    units: ['km³', 'hm³', 'dam³', 'm³', 'dm³', 'cm³', 'mm³'],
    color: '#d97706',
  },
  {
    id: 'mass',
    label: 'Kütle',
    factorPerStep: 10,
    units: ['kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'],
    color: '#059669',
  },
  {
    id: 'liquid',
    label: 'Sıvı Ölçme',
    factorPerStep: 10,
    units: ['kL', 'hL', 'daL', 'L', 'dL', 'cL', 'mL'],
    color: '#0284c7',
  },
];

function formatNumberTr(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1e9 || (Math.abs(n) > 0 && Math.abs(n) < 1e-6)) {
    return n.toExponential(2);
  }
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 6 });
}

interface BirimMerdiveniModeProps {
  settings: GameSettings;
}

export function BirimMerdiveniMode({ settings }: BirimMerdiveniModeProps) {
  const [catId, setCatId] = useState<LadderCategory>('length');
  const [tab, setTab] = useState<'explore' | 'quiz'>('explore');
  const [fromIdx, setFromIdx] = useState(3); // m
  const [toIdx, setToIdx] = useState(5); // cm
  const [inputVal, setInputVal] = useState('5');

  // Quiz state
  const [quizScore, setQuizScore] = useState(0);
  const [quizSeed, setQuizSeed] = useState(1);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const ladder = LADDERS.find((l) => l.id === catId) ?? LADDERS[0];
  const stepDiff = toIdx - fromIdx; // >0 down (multiply), <0 up (divide)
  const numericInput = Number(inputVal.replace(',', '.')) || 0;
  const multiplier = Math.pow(ladder.factorPerStep, Math.abs(stepDiff));
  const result = stepDiff >= 0 ? numericInput * multiplier : numericInput / multiplier;

  const quiz = useMemo(() => {
    const pick = (n: number, mod: number) => Math.abs((n * 37 + 13) % mod);
    const f = 1 + pick(quizSeed, 4); // 1..4
    const delta = pick(quizSeed + 3, 2) === 0 ? 1 : -1;
    const dist = 1 + pick(quizSeed + 5, 2); // 1 or 2 steps
    const t = Math.max(0, Math.min(ladder.units.length - 1, f + delta * dist));
    const safeT = t === f ? Math.min(ladder.units.length - 1, f + 1) : t;
    const val = safeT > f ? 2 + pick(quizSeed + 7, 8) : (2 + pick(quizSeed + 7, 8)) * Math.pow(ladder.factorPerStep, Math.abs(safeT - f));
    const diff = safeT - f;
    const mult = Math.pow(ladder.factorPerStep, Math.abs(diff));
    const ans = diff >= 0 ? val * mult : val / mult;

    const candidates = [
      ans,
      ans * ladder.factorPerStep,
      Math.max(0.01, ans / ladder.factorPerStep),
      ans * 2,
    ];
    const unique = Array.from(new Set(candidates.map((x) => formatNumberTr(x))));
    while (unique.length < 4) unique.push(formatNumberTr(ans + unique.length * 10));
    const shuffled = unique.sort((a, b) => a.localeCompare(b));

    return {
      val,
      fromUnit: ladder.units[f],
      toUnit: ladder.units[safeT],
      answerLabel: formatNumberTr(ans),
      options: shuffled,
      steps: Math.abs(diff),
      down: diff > 0,
    };
  }, [ladder, quizSeed]);

  const handleAnswer = (label: string) => {
    if (quizFeedback) return;
    if (label === quiz.answerLabel) {
      playCorrectSound(settings.soundEnabled, 2);
      setQuizScore((s) => s + 100);
      setQuizFeedback({
        ok: true,
        text: `Doğru! ${quiz.steps} basamak ${quiz.down ? 'aşağı (×' : 'yukarı (÷'}${Math.pow(ladder.factorPerStep, quiz.steps).toLocaleString('tr-TR')})`,
      });
    } else {
      playWrongSound(settings.soundEnabled);
      setQuizFeedback({
        ok: false,
        text: `Doğru cevap: ${quiz.answerLabel} ${quiz.toUnit}`,
      });
    }
    window.setTimeout(() => {
      setQuizFeedback(null);
      setQuizSeed((s) => s + 1);
    }, 1400);
  };

  const catIcons: Record<LadderCategory, typeof Ruler> = {
    length: Ruler,
    area: Square,
    volume: Box,
    mass: Scale,
    liquid: Droplets,
  };

  return (
    <div className="smartboard-surface max-w-6xl w-full mx-auto flex-1 flex flex-col gap-5">
      {/* Category Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {LADDERS.map((l) => {
            const Icon = catIcons[l.id];
            const active = l.id === catId;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  playTapSound(settings.soundEnabled);
                  setCatId(l.id);
                  setFromIdx(3);
                  setToIdx(5);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                style={active ? { backgroundColor: l.color } : undefined}
              >
                <Icon className="w-4 h-4" />
                <span>{l.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
          <button
            type="button"
            onClick={() => setTab('explore')}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              tab === 'explore' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Merdiven
          </button>
          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              tab === 'quiz' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Alıştırma ({quizScore})
          </button>
        </div>
      </div>

      {tab === 'explore' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch flex-1">
          {/* Interactive Visual Staircase */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-600">
              <span>Her basamakta ×{ladder.factorPerStep} / ÷{ladder.factorPerStep}</span>
              <span className="inline-flex items-center gap-2">
                <span className="text-emerald-700 inline-flex items-center gap-0.5">
                  <ArrowDown className="w-3.5 h-3.5" /> ×{ladder.factorPerStep}
                </span>
                <span className="text-red-700 inline-flex items-center gap-0.5">
                  <ArrowUp className="w-3.5 h-3.5" /> ÷{ladder.factorPerStep}
                </span>
              </span>
            </div>

            <div className="flex flex-col gap-2 py-2">
              {ladder.units.map((u, idx) => {
                const isFrom = idx === fromIdx;
                const isTo = idx === toIdx;
                const inRange =
                  idx >= Math.min(fromIdx, toIdx) && idx <= Math.max(fromIdx, toIdx);
                return (
                  <div
                    key={u}
                    className="flex items-center gap-2"
                    style={{ paddingLeft: `${idx * 7}%` }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(settings.soundEnabled);
                        setFromIdx(idx);
                      }}
                      className={`tactile-key flex-1 min-w-[110px] max-w-[230px] flex items-center justify-between px-4 py-2.5 rounded-2xl border-2 text-left cursor-pointer transition-colors ${
                        isFrom
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : isTo
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : inRange
                          ? 'border-amber-400 bg-amber-50 text-amber-950'
                          : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <span className="font-display text-lg font-extrabold">{u}</span>
                      <span className="text-[11px] font-bold opacity-85">
                        {isFrom ? 'Başlangıç' : isTo ? 'Hedef' : ''}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(settings.soundEnabled);
                        setToIdx(idx);
                      }}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 text-[11px] font-bold text-slate-600 cursor-pointer shrink-0"
                    >
                      Hedef
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Converter & Explanation Card */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Canlı Dönüştürücü
              </h2>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">
                  Değer ({ladder.units[fromIdx]})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  className="h-14 rounded-2xl border-2 border-blue-200 bg-blue-50/40 px-4 font-display text-2xl font-extrabold text-slate-900 tabular-nums focus:outline-none focus:border-blue-700 focus:bg-white"
                />
              </label>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm font-semibold text-slate-700 leading-relaxed">
                {stepDiff === 0 ? (
                  <span>Aynı basamaktasın — değer değişmez.</span>
                ) : stepDiff > 0 ? (
                  <span>
                    <strong>{ladder.units[fromIdx]}</strong> → <strong>{ladder.units[toIdx]}</strong> için{' '}
                    <strong>{stepDiff} basamak aşağı</strong> inersin. Sayıyı{' '}
                    <strong className="text-emerald-700">×{multiplier.toLocaleString('tr-TR')}</strong> ile çarp!
                  </span>
                ) : (
                  <span>
                    <strong>{ladder.units[fromIdx]}</strong> → <strong>{ladder.units[toIdx]}</strong> için{' '}
                    <strong>{Math.abs(stepDiff)} basamak yukarı</strong> çıkarsın. Sayıyı{' '}
                    <strong className="text-red-700">÷{multiplier.toLocaleString('tr-TR')}</strong> ile böl!
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-6 text-center">
              <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                Sonuç
              </div>
              <div className="mt-1 font-display text-4xl font-extrabold text-emerald-950 tabular-nums break-words">
                {formatNumberTr(result)} {ladder.units[toIdx]}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-2xl w-full mx-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col gap-6 text-center">
          <div className="text-xs font-bold text-slate-500">
            {ladder.label} Dönüştürme · Puan: {quizScore}
          </div>
          <div className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900 tabular-nums">
            {quiz.val} {quiz.fromUnit} = ? {quiz.toUnit}
          </div>

          {quizFeedback && (
            <div
              className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${
                quizFeedback.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
              }`}
            >
              {quizFeedback.ok ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              <span>{quizFeedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            {quiz.options.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={Boolean(quizFeedback)}
                onClick={() => handleAnswer(opt)}
                className="tactile-key py-5 rounded-2xl bg-white hover:bg-blue-50 border-2 border-b-4 border-slate-200 hover:border-blue-600 font-display text-2xl font-extrabold text-slate-900 tabular-nums cursor-pointer disabled:opacity-60"
              >
                {opt} {quiz.toUnit}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
