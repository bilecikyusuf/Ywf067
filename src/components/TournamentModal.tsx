import { useState } from 'react';
import { Trophy, X, Play, RotateCcw, Users } from 'lucide-react';
import { MODE_LABELS, type GameMode } from '../types/game';

export type TournamentMode = Extract<GameMode, 'tug' | 'buzzer' | 'xox'>;

export interface BracketMatch {
  id: string;
  round: number;
  index: number;
  teamA: string;
  teamB: string;
  winner: string | null;
}

export interface TournamentState {
  mode: TournamentMode;
  teamCount: 4 | 8;
  rounds: BracketMatch[][];
  champion: string | null;
  activePos: { round: number; index: number } | null;
}

const DEFAULT_TEAMS = [
  'Yıldızlar',
  'Kartallar',
  'Şimşekler',
  'Aslanlar',
  'Kaplanlar',
  'Atmacalar',
  'Bozkurtlar',
  'Fırtına',
];

export function createTournamentBracket(
  teams: string[],
  mode: TournamentMode
): TournamentState {
  const count: 4 | 8 = teams.length === 8 ? 8 : 4;
  const clean = teams.map((t, i) => t.trim() || `${i + 1}. Takım`);
  const rounds: BracketMatch[][] = [];
  let matchesInRound = count / 2;
  let r = 0;
  while (matchesInRound >= 1) {
    const roundMatches: BracketMatch[] = [];
    for (let i = 0; i < matchesInRound; i++) {
      roundMatches.push({
        id: `r${r}_m${i}`,
        round: r,
        index: i,
        teamA: r === 0 ? clean[i * 2] : '',
        teamB: r === 0 ? clean[i * 2 + 1] : '',
        winner: null,
      });
    }
    rounds.push(roundMatches);
    matchesInRound = Math.floor(matchesInRound / 2);
    r += 1;
  }

  return {
    mode,
    teamCount: count,
    rounds,
    champion: null,
    activePos: { round: 0, index: 0 },
  };
}

export function advanceTournamentWinner(
  state: TournamentState,
  roundIdx: number,
  matchIdx: number,
  winnerName: string
): TournamentState {
  const nextRounds = state.rounds.map((r) => r.map((m) => ({ ...m })));
  nextRounds[roundIdx][matchIdx].winner = winnerName;

  if (roundIdx + 1 < nextRounds.length) {
    const nextMatchIdx = Math.floor(matchIdx / 2);
    if (matchIdx % 2 === 0) {
      nextRounds[roundIdx + 1][nextMatchIdx].teamA = winnerName;
    } else {
      nextRounds[roundIdx + 1][nextMatchIdx].teamB = winnerName;
    }
  }

  const isFinal = roundIdx === nextRounds.length - 1;
  if (isFinal) {
    return {
      ...state,
      rounds: nextRounds,
      champion: winnerName,
      activePos: null,
    };
  }

  // Pick next ready match
  let nextPos: { round: number; index: number } | null = null;
  for (let ri = 0; ri < nextRounds.length; ri++) {
    for (let mi = 0; mi < nextRounds[ri].length; mi++) {
      const m = nextRounds[ri][mi];
      if (!m.winner && m.teamA && m.teamB) {
        nextPos = { round: ri, index: mi };
        break;
      }
    }
    if (nextPos) break;
  }

  return {
    ...state,
    rounds: nextRounds,
    activePos: nextPos,
  };
}

function getRoundLabel(totalRounds: number, roundIdx: number): string {
  const fromEnd = totalRounds - 1 - roundIdx;
  if (fromEnd === 0) return 'Final';
  if (fromEnd === 1) return 'Yarı Final';
  return 'Çeyrek Final';
}

interface TournamentModalProps {
  open: boolean;
  tournament: TournamentState | null;
  onCreate: (teams: string[], mode: TournamentMode) => void;
  onPlayMatch: (roundIdx: number, matchIdx: number, teamA: string, teamB: string) => void;
  onReset: () => void;
  onClose: () => void;
}

export function TournamentModal({
  open,
  tournament,
  onCreate,
  onPlayMatch,
  onReset,
  onClose,
}: TournamentModalProps) {
  const [teamCount, setTeamCount] = useState<4 | 8>(4);
  const [selectedMode, setSelectedMode] = useState<TournamentMode>('tug');
  const [names, setNames] = useState<string[]>(DEFAULT_TEAMS);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Sınıf Turnuvası"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Turnuva Modu
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                4 veya 8 takımlı eleme tablosuyla sınıf şampiyonunu belirleyin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!tournament ? (
          <div className="mt-6 flex flex-col gap-6">
            {/* Team count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-bold text-slate-900">Takım Sayısı</span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                  {([4, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setTeamCount(cnt)}
                      className={`py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
                        teamCount === cnt ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {cnt} Takım
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-bold text-slate-900">Yarışma Modu</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100">
                  {(['tug', 'buzzer', 'xox'] as TournamentMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMode(m)}
                      className={`py-2.5 px-2 rounded-lg text-xs font-bold cursor-pointer truncate ${
                        selectedMode === m ? 'bg-white text-blue-800 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {MODE_LABELS[m].title}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Team Names */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="w-4 h-4 text-blue-700" />
                <span>Takım İsimleri</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: teamCount }, (_, i) => (
                  <label key={i} className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {i + 1}. Takım
                    </span>
                    <input
                      type="text"
                      maxLength={18}
                      value={names[i]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNames((prev) => prev.map((n, idx) => (idx === i ? val : n)));
                      }}
                      className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-700 focus:bg-white"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCreate(names.slice(0, teamCount), selectedMode)}
              className="tactile-key w-full py-4 rounded-2xl bg-blue-700 hover:bg-blue-800 border-b-4 border-blue-950 text-white font-display text-lg font-extrabold cursor-pointer"
            >
              Turnuvayı Oluştur ve Başla
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-6">
            {tournament.champion && (
              <div className="rounded-3xl bg-amber-50 border-2 border-amber-400 p-6 text-center">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                  Turnuva Şampiyonu
                </div>
                <div className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-amber-950">
                  {tournament.champion}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-slate-600">
              <span>
                Mod: <strong className="text-slate-900">{MODE_LABELS[tournament.mode].title}</strong> · {tournament.teamCount} Takımlı Eleme
              </span>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Yeni Turnuva</span>
              </button>
            </div>

            {/* Elimination Bracket Grid */}
            <div className={`grid gap-4 ${tournament.rounds.length === 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
              {tournament.rounds.map((roundMatches, rIdx) => (
                <div key={rIdx} className="flex flex-col gap-3">
                  <div className="text-center text-xs font-extrabold uppercase tracking-wide text-blue-800 bg-blue-50 py-1.5 rounded-lg">
                    {getRoundLabel(tournament.rounds.length, rIdx)}
                  </div>
                  <div className="flex flex-col justify-around gap-3 flex-1">
                    {roundMatches.map((m, mIdx) => {
                      const ready = !m.winner && Boolean(m.teamA && m.teamB);
                      return (
                        <div
                          key={m.id}
                          className={`rounded-2xl border-2 p-3.5 flex flex-col gap-2 ${
                            m.winner
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : ready
                              ? 'border-blue-600 bg-blue-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center justify-between text-sm font-bold">
                            <span className={m.winner === m.teamA ? 'text-emerald-800' : 'text-slate-900'}>
                              {m.teamA || 'Bekleniyor...'}
                            </span>
                            {m.winner === m.teamA && (
                              <span className="text-[10px] font-extrabold text-emerald-700">Tur Atladı</span>
                            )}
                          </div>
                          <div className="h-px bg-slate-200" />
                          <div className="flex items-center justify-between text-sm font-bold">
                            <span className={m.winner === m.teamB ? 'text-emerald-800' : 'text-slate-900'}>
                              {m.teamB || 'Bekleniyor...'}
                            </span>
                            {m.winner === m.teamB && (
                              <span className="text-[10px] font-extrabold text-emerald-700">Tur Atladı</span>
                            )}
                          </div>

                          {ready && (
                            <button
                              type="button"
                              onClick={() => onPlayMatch(rIdx, mIdx, m.teamA, m.teamB)}
                              className="tactile-key mt-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Maçı Başlat</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
