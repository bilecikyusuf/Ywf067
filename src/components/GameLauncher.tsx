import { useEffect, useState } from 'react';
import {
  Play,
  Info,
  Maximize2,
  Minimize2,
  Hand,
  Keyboard,
  ArrowRight,
  X,
  Gamepad2,
  Wrench,
} from 'lucide-react';
import { LAUNCHER_GAMES, type LauncherGameEntry, type LauncherGameId } from '../types/launcher';
import type { GameSettings, GradeLevel } from '../types/game';
import { getGradeLabel } from '../types/curriculum';
import { playLaunchSound, playTapSound } from '../utils/sound';
import heroImage from '../assets/images/math_arena_hero_1797873394015.jpg';
import secondGameImage from '../assets/images/sayi_kralligi_cover_1797962091297.jpg';
import thirdGameImage from '../assets/images/serbest_dunya_cover_1798115310455.jpg';

const COVER_MAP: Partial<Record<LauncherGameId, string>> = {
  'sayi-arenasi': heroImage,
  'oyun-2': secondGameImage,
  'oyun-3': thirdGameImage,
};

interface GameLauncherProps {
  grade: GradeLevel;
  settings: GameSettings;
  scoresCount: number;
  isFullscreen: boolean;
  onLaunchGame: (id: LauncherGameId) => void;
  onOpenSettings: () => void;
  onOpenScores: () => void;
  onOpenHelp: () => void;
  onToggleFullscreen: () => void;
}

export function GameLauncher({
  grade,
  settings,
  scoresCount,
  isFullscreen,
  onLaunchGame,
  onOpenSettings,
  onOpenScores,
  onOpenHelp,
  onToggleFullscreen,
}: GameLauncherProps) {
  const [selectedId, setSelectedId] = useState<LauncherGameId>('sayi-arenasi');
  const [failedImages, setFailedImages] = useState<Partial<Record<LauncherGameId, boolean>>>({});
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  const selected: LauncherGameEntry =
    LAUNCHER_GAMES.find((g) => g.id === selectedId) ?? LAUNCHER_GAMES[0];

  const handlePrimaryAction = (game: LauncherGameEntry = selected) => {
    if (game.status === 'ready') {
      playLaunchSound(settings.soundEnabled);
      onLaunchGame(game.id);
    } else {
      playTapSound(settings.soundEnabled);
      setComingSoonOpen(true);
    }
  };

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || comingSoonOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedId((prev) => {
          const idx = LAUNCHER_GAMES.findIndex((g) => g.id === prev);
          return LAUNCHER_GAMES[(idx + 1) % LAUNCHER_GAMES.length].id;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedId((prev) => {
          const idx = LAUNCHER_GAMES.findIndex((g) => g.id === prev);
          return LAUNCHER_GAMES[(idx - 1 + LAUNCHER_GAMES.length) % LAUNCHER_GAMES.length].id;
        });
      } else if (e.key === 'Enter') {
        const target = LAUNCHER_GAMES.find((g) => g.id === selectedId);
        if (target) {
          e.preventDefault();
          if (target.status === 'ready') {
            playLaunchSound(settings.soundEnabled);
            onLaunchGame(target.id);
          } else {
            playTapSound(settings.soundEnabled);
            setComingSoonOpen(true);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [comingSoonOpen, onLaunchGame, selectedId, settings.inputMode, settings.soundEnabled]);

  return (
    <div className="math-board-bg min-h-screen flex flex-col text-slate-900">
      {/* Strict 3-zone Top Bar */}
      <header className="w-full border-b border-slate-200/90 bg-white/90 backdrop-blur-xs shrink-0">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-8">
          <span className="font-display text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Oyun Merkezi
          </span>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a
              href="#oyun-kutuphanesi"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Oyunlar
            </a>
            <button
              type="button"
              onClick={onOpenScores}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Skorlar
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nasıl Oynanır
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ayarlar
            </button>
          </nav>

          <button
            type="button"
            onClick={() => handlePrimaryAction(selected)}
            className={`tactile-key px-5 py-2.5 rounded-xl border-b-[3px] text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              selected.status === 'ready'
                ? 'bg-blue-700 hover:bg-blue-800 border-blue-900'
                : 'bg-slate-800 hover:bg-slate-900 border-slate-950'
            }`}
          >
            {selected.status === 'ready' ? 'Oyna' : 'Bilgi Al'}
          </button>
        </div>
      </header>

      {/* Main Launcher Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-6 sm:py-8 flex flex-col gap-8">
        {/* Featured Selected Game Showcase */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex">
            <div className="relative w-full min-h-[260px] sm:min-h-[360px] rounded-3xl overflow-hidden border border-slate-200 bg-white">
              {COVER_MAP[selected.id] && !failedImages[selected.id] ? (
                <img
                  key={selected.id}
                  src={COVER_MAP[selected.id]}
                  alt={selected.coverAlt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [selected.id]: true }))
                  }
                  className="animate-pop-in w-full h-full object-cover lg:h-full"
                />
              ) : selected.id === 'oyun-3' ? (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 select-none">
                  <Wrench className="w-32 h-32 sm:w-40 sm:h-40 text-white drop-shadow-md -rotate-12" strokeWidth={2.2} />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-blue-50 via-white to-red-50">
                  <Gamepad2 className="w-16 h-16 text-blue-700 mb-4" />
                  <div className="font-display text-2xl font-extrabold text-slate-900">
                    {selected.title}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
                <span className="font-mono tabular-nums text-slate-700">
                  {selected.index}.
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    selected.status === 'ready'
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }
                >
                  {selected.statusLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{selected.meta}</span>
              </div>

              <div>
                <h1 className="font-display text-4xl sm:text-[2.75rem] font-extrabold tracking-tight text-slate-900 leading-[1.08] [text-wrap:balance]">
                  {selected.title}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {selected.summary}
                </p>
              </div>

              <ul className="flex flex-col gap-2.5 pt-2 border-t border-slate-200 text-sm text-slate-700">
                {selected.highlights.map((line) => (
                  <li key={line} className="leading-snug">
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={() => handlePrimaryAction(selected)}
                className={`tactile-key w-full inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl border-b-4 text-white font-display text-xl font-bold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  selected.status === 'ready'
                    ? 'bg-blue-700 hover:bg-blue-800 border-blue-950 focus-visible:outline-blue-700'
                    : 'bg-slate-800 hover:bg-slate-900 border-slate-950 focus-visible:outline-slate-800'
                }`}
              >
                {selected.status === 'ready' ? (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    <span>Oyunu Başlat</span>
                  </>
                ) : (
                  <>
                    <Info className="w-5 h-5" />
                    <span>Detayları Gör</span>
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  {settings.inputMode === 'touch' ? (
                    <Hand className="w-4 h-4 text-blue-700" />
                  ) : (
                    <Keyboard className="w-4 h-4 text-blue-700" />
                  )}
                  <span>
                    {settings.inputMode === 'touch'
                      ? 'Akıllı Tahta (Dokunmatik)'
                      : 'Fare ve Klavye'}
                  </span>
                </button>
                <span className="tabular-nums text-slate-500">
                  Son sınıf: {getGradeLabel(grade)}
                  {scoresCount > 0 ? ` · ${scoresCount} skor` : ''}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Game Shelf / Library */}
        <section
          id="oyun-kutuphanesi"
          className="smartboard-surface flex flex-col gap-4 border-t border-slate-200 pt-7"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Oyunlarım
              </h2>
              <span className="text-sm text-slate-500 tabular-nums">
                3 oyun hazır · v1.6.3
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4" />
                  <span>Tam Ekrandan Çık</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4" />
                  <span>Tam Ekran</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {LAUNCHER_GAMES.map((game) => {
              const active = game.id === selectedId;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => {
                    if (active && game.status === 'ready') {
                      playLaunchSound(settings.soundEnabled);
                      onLaunchGame(game.id);
                    } else if (active && game.status === 'coming_soon') {
                      playTapSound(settings.soundEnabled);
                      setComingSoonOpen(true);
                    } else {
                      playTapSound(settings.soundEnabled);
                      setSelectedId(game.id);
                    }
                  }}
                  className={`tactile-key group flex items-center gap-4 rounded-2xl p-3.5 sm:p-4 text-left cursor-pointer border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    active
                      ? 'border-blue-700 bg-white'
                      : 'border-slate-200 bg-white/85 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="w-32 sm:w-40 aspect-[16/9] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    {COVER_MAP[game.id] && !failedImages[game.id] ? (
                      <img
                        src={COVER_MAP[game.id]}
                        alt={game.coverAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [game.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : game.id === 'oyun-3' ? (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-400 via-orange-500 to-amber-500 select-none">
                        <Wrench className="w-12 h-12 text-white drop-shadow-sm -rotate-12" strokeWidth={2.2} />
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-blue-50 text-blue-700">
                        <Gamepad2 className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <span className="font-mono tabular-nums">{game.index}.</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          game.status === 'ready'
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                        }
                      >
                        {game.statusLabel}
                      </span>
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
                      {game.title}
                    </div>
                    <div className="text-xs sm:text-sm text-slate-600 truncate">
                      {game.meta}
                    </div>
                  </div>

                  <div
                    className={`hidden sm:flex items-center justify-center w-11 h-11 rounded-xl shrink-0 transition-colors ${
                      active
                        ? game.status === 'ready'
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                    }`}
                  >
                    <ArrowRight className="w-5 h-5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Mobile Quick Nav */}
        <div className="flex md:hidden flex-wrap items-center justify-center gap-5 pt-2 text-sm font-semibold text-slate-600">
          <button type="button" onClick={onOpenScores} className="cursor-pointer hover:text-slate-900">
            Skorlar
          </button>
          <button type="button" onClick={onOpenHelp} className="cursor-pointer hover:text-slate-900">
            Nasıl Oynanır
          </button>
          <button type="button" onClick={onOpenSettings} className="cursor-pointer hover:text-slate-900">
            Ayarlar
          </button>
        </div>
      </main>

      {/* Coming Soon Slot Modal (zero dead clicks) */}
      {comingSoonOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game2-title"
          onClick={() => setComingSoonOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-md rounded-3xl bg-white border border-slate-200 p-7 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-orange-600">
                  03 · Bakımda
                </div>
                <h2
                  id="game2-title"
                  className="mt-1 font-display text-2xl font-extrabold text-slate-900"
                >
                  Bakımda
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setComingSoonOpen(false)}
                aria-label="Kapat"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              3. oyun şu an bakımda. Hazır olduğunda burada açılacak.
            </p>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setComingSoonOpen(false)}
                className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
