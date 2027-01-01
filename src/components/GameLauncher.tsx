import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Maximize2,
  Minimize2,
  Hand,
  Keyboard,
  X,
  Gamepad2,
  KeyRound,
  Download,
  CheckCircle2,
  Trash2,
  Sparkles,
  Trophy,
  HelpCircle,
  Settings,
  ScrollText,
  Image as ImageIcon,
  HardDrive,
  Info,
  ExternalLink,
  Users,
  Server,
  Dices,
  Music,
  Search,
  Plus,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  GLOBAL_PATCH_NOTES,
  LAUNCHER_BRAND,
  LAUNCHER_GAMES,
  LAUNCHER_VERSION,
  type GameSceneSlot,
  type LauncherGameEntry,
  type LauncherGameId,
} from '../types/launcher';
import type { GameSettings, GradeLevel } from '../types/game';
import { getGradeLabel } from '../types/curriculum';
import { playLaunchSound, playTapSound } from '../utils/sound';
import {
  launcherMusic,
  loadLauncherMusicMode,
  saveLauncherMusicMode,
  type LauncherMusicMode,
} from '../utils/launcherMusic';
import {
  PatchNotesList,
  PatchNotesModal,
  SystemRequirementsCard,
} from './common/PatchNotesModal';
import { SocialAndServersPanel } from './launcher/SocialAndServersPanel';
import {
  LAUNCHER_AVATARS,
  LauncherProfilePanel,
  loadSelectedAvatarId,
  renderAvatarIcon,
  saveSelectedAvatarId,
} from './launcher/LauncherProfileWidgets';
import novaplayIcon from '../assets/images/novaplay_app_icon_1798569335146.jpg';
import novaplayHubBanner from '../assets/images/novaplay_hub_banner_1798569337710.jpg';
import heroImage from '../assets/images/math_arena_hero_1797873394015.jpg';
import secondGameImage from '../assets/images/sayi_kralligi_cover_1797962091297.jpg';
import thirdGameImage from '../assets/images/serbest_dunya_cover_1798115310455.jpg';
import escapeCoverImg from '../assets/images/escape_room_cover_1798569336411.jpg';

const COVER_MAP: Partial<Record<LauncherGameId, string>> = {
  'sayi-arenasi': heroImage,
  'oyun-2': secondGameImage,
  'oyun-3': thirdGameImage,
  'oyun-4': escapeCoverImg,
};

const INSTALLED_STORAGE_KEY = 'sayi_arenasi_launcher_installed_v2';

function loadInstalledSet(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(INSTALLED_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, boolean>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function saveInstalledSet(map: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(INSTALLED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

interface GameLauncherProps {
  grade: GradeLevel;
  settings: GameSettings;
  scoresCount: number;
  isFullscreen: boolean;
  onLaunchGame: (id: LauncherGameId) => void;
  onJoinServer?: (gameId: LauncherGameId, roomCode: string) => void;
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
  onJoinServer,
  onOpenSettings,
  onOpenScores,
  onOpenHelp,
  onToggleFullscreen,
}: GameLauncherProps) {
  const [selectedId, setSelectedId] = useState<'home' | 'friends' | 'servers' | 'profile' | LauncherGameId>('home');
  const [avatarId, setAvatarId] = useState<string>(() => loadSelectedAvatarId());
  const [launcherTheme, setLauncherTheme] = useState<'night' | 'ocean' | 'ember'>(() => {
    try {
      const t = window.localStorage.getItem('novaplay_theme_v1');
      if (t === 'night' || t === 'ocean' || t === 'ember') return t;
    } catch {
      // ignore
    }
    return 'night';
  });
  const [musicMode, setMusicMode] = useState<LauncherMusicMode>(() => loadLauncherMusicMode());
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [goalInput, setGoalInput] = useState('');
  const [goals, setGoals] = useState<Array<{ id: string; text: string; done: boolean }>>(() => {
    try {
      const raw = window.localStorage.getItem('novaplay_goals_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
      } else if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cmdOpen]);

  const saveGoals = (next: Array<{ id: string; text: string; done: boolean }>) => {
    setGoals(next);
    try {
      window.localStorage.setItem('novaplay_goals_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    return () => {
      launcherMusic.stop();
    };
  }, []);

  const cycleMusicMode = () => {
    const order: LauncherMusicMode[] = ['off', 'lofi', 'epic'];
    const next = order[(order.indexOf(musicMode) + 1) % order.length];
    setMusicMode(next);
    saveLauncherMusicMode(next);
    launcherMusic.setMode(next);
    showToast(
      next === 'lofi'
        ? 'Müzik: Lo-Fi Rahatlatıcı açıldı'
        : next === 'epic'
        ? 'Müzik: Epik Macera açıldı'
        : 'Müzik kapatıldı'
    );
  };
  const [galleryFilter, setGalleryFilter] = useState<'all' | LauncherGameId>('all');
  const [failedImages, setFailedImages] = useState<Partial<Record<LauncherGameId, boolean>>>({});
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [globalNotesOpen, setGlobalNotesOpen] = useState(false);
  const [previewSlot, setPreviewSlot] = useState<{
    slot: GameSceneSlot;
    game: LauncherGameEntry;
  } | null>(null);
  const [installed, setInstalled] = useState<Record<string, boolean>>(() => loadInstalledSet());
  const [installingId, setInstallingId] = useState<LauncherGameId | null>(null);
  const [installPct, setInstallPct] = useState(0);
  const [shortcutToast, setShortcutToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const installTimerRef = useRef<number | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setShortcutToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setShortcutToast(null);
      toastTimerRef.current = null;
    }, 3600);
  };

  const isHome = selectedId === 'home';
  const isFriends = selectedId === 'friends';
  const isServers = selectedId === 'servers';
  const isProfile = selectedId === 'profile';
  const isSocialTab = isFriends || isServers;
  const activeAvatar = LAUNCHER_AVATARS.find((a) => a.id === avatarId) ?? LAUNCHER_AVATARS[0];
  const installedCount = Object.values(installed).filter(Boolean).length;
  const selected: LauncherGameEntry =
    LAUNCHER_GAMES.find((g) => g.id === selectedId) ?? LAUNCHER_GAMES[0];
  const isSelectedInstalled = Boolean(installed[selected.id]);

  const allScreenshots = LAUNCHER_GAMES.flatMap((game) =>
    game.scenes
      .filter((s) => Boolean(s.imageSrc))
      .map((slot) => ({ slot, game }))
  );
  const filteredScreenshots =
    galleryFilter === 'all'
      ? allScreenshots
      : allScreenshots.filter((item) => item.game.id === galleryFilter);

  useEffect(() => {
    return () => {
      if (installTimerRef.current !== null) window.clearInterval(installTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const selectGame = (id: 'home' | 'friends' | 'servers' | 'profile' | LauncherGameId) => {
    playTapSound(settings.soundEnabled);
    setSelectedId(id);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const createDesktopShortcut = async (id: LauncherGameId, title: string, fromInstall = false) => {
    if (!window.novaPlayAPI?.createGameShortcut) {
      if (fromInstall) {
        showToast(`${title} kuruldu. Masaüstü kısayolu kurulu ${LAUNCHER_BRAND} uygulamasında otomatik oluşturulur.`);
      } else {
        showToast(`Masaüstü kısayolu kurulu ${LAUNCHER_BRAND} uygulamasında otomatik oluşturulur.`);
      }
      return;
    }
    try {
      const res = await window.novaPlayAPI.createGameShortcut(id, title);
      if (res?.ok) {
        showToast(
          fromInstall
            ? `${title} kuruldu ve doğrudan masaüstü kısayolu oluşturuldu!`
            : `${title} için masaüstü kısayolu oluşturuldu!`
        );
      } else {
        showToast(res?.error || 'Kısayol oluşturulamadı.');
      }
    } catch {
      showToast('Kısayol oluşturulurken bir hata oluştu.');
    }
  };

  const startInstall = (id: LauncherGameId) => {
    if (installingId) return;
    playTapSound(settings.soundEnabled);
    setInstallingId(id);
    setInstallPct(0);
    let pct = 0;
    installTimerRef.current = window.setInterval(() => {
      pct = Math.min(100, pct + Math.round(8 + Math.random() * 14));
      setInstallPct(pct);
      if (pct >= 100) {
        if (installTimerRef.current !== null) {
          window.clearInterval(installTimerRef.current);
          installTimerRef.current = null;
        }
        setInstalled((prev) => {
          const next = { ...prev, [id]: true };
          saveInstalledSet(next);
          return next;
        });
        setInstallingId(null);
        playLaunchSound(settings.soundEnabled);
        const game = LAUNCHER_GAMES.find((g) => g.id === id);
        if (game) {
          void createDesktopShortcut(id, game.title, true);
        }
      }
    }, 110);
  };

  const uninstallGame = (id: LauncherGameId) => {
    if (installingId === id) return;
    playTapSound(settings.soundEnabled);
    const game = LAUNCHER_GAMES.find((g) => g.id === id);
    setInstalled((prev) => {
      const next = { ...prev, [id]: false };
      saveInstalledSet(next);
      return next;
    });
    if (game && window.novaPlayAPI?.removeGameShortcut) {
      void window.novaPlayAPI.removeGameShortcut(id, game.title);
    }
  };

  const handlePrimaryAction = (game: LauncherGameEntry = selected) => {
    if (game.status === 'coming_soon') {
      playTapSound(settings.soundEnabled);
      setComingSoonOpen(true);
      return;
    }
    if (!installed[game.id]) {
      startInstall(game.id);
      return;
    }
    playLaunchSound(settings.soundEnabled);
    onLaunchGame(game.id);
  };

  useEffect(() => {
    if (settings.inputMode !== 'desktop' || comingSoonOpen || globalNotesOpen || previewSlot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.key !== 'string') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedId((prev) => {
          if (prev === 'home' || prev === 'friends' || prev === 'servers' || prev === 'profile') return LAUNCHER_GAMES[0].id;
          const idx = LAUNCHER_GAMES.findIndex((g) => g.id === prev);
          return LAUNCHER_GAMES[(idx + 1) % LAUNCHER_GAMES.length].id;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedId((prev) => {
          if (prev === 'home' || prev === 'friends' || prev === 'servers' || prev === 'profile') return LAUNCHER_GAMES[LAUNCHER_GAMES.length - 1].id;
          const idx = LAUNCHER_GAMES.findIndex((g) => g.id === prev);
          return LAUNCHER_GAMES[(idx - 1 + LAUNCHER_GAMES.length) % LAUNCHER_GAMES.length].id;
        });
      } else if (e.key === 'Enter' && selectedId !== 'home' && selectedId !== 'friends' && selectedId !== 'servers' && selectedId !== 'profile') {
        const target = LAUNCHER_GAMES.find((g) => g.id === selectedId);
        if (target) {
          e.preventDefault();
          handlePrimaryAction(target);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const themeBg =
    launcherTheme === 'ocean'
      ? 'bg-[#071828]'
      : launcherTheme === 'ember'
      ? 'bg-[#1a0d16]'
      : 'bg-[#0b1020]';
  const themeRail =
    launcherTheme === 'ocean'
      ? 'bg-[#04101c]'
      : launcherTheme === 'ember'
      ? 'bg-[#120810]'
      : 'bg-[#070a15]';

  return (
    <div className={`h-screen flex ${themeBg} text-white select-none overflow-hidden transition-colors duration-300`}>
      {/* Riot Client–Style Left Vertical Game Rail */}
      <aside className={`hidden md:flex flex-col items-center gap-3 w-[74px] py-4 ${themeRail} border-r border-white/10 shrink-0 transition-colors duration-300`}>
        <button
          type="button"
          onClick={() => selectGame('home')}
          className={`w-11 h-11 rounded-2xl overflow-hidden bg-slate-900 hover:brightness-110 flex items-center justify-center shadow-lg mb-2 cursor-pointer transition-all border-2 ${
            isHome
              ? 'border-white scale-105 shadow-[0_0_20px_rgba(56,189,248,0.45)]'
              : 'border-white/20 opacity-90 hover:opacity-100'
          }`}
          title={`Ana Bölge · ${LAUNCHER_BRAND} v${LAUNCHER_VERSION}`}
          aria-label="Ana Bölge"
        >
          <img
            src={novaplayIcon}
            alt={LAUNCHER_BRAND}
            className="w-full h-full object-cover"
          />
        </button>

        <div className="w-8 h-px bg-white/10 mb-1" />

        {LAUNCHER_GAMES.map((game) => {
          const active = game.id === selectedId;
          const isLocked = game.status === 'coming_soon';
          const isReady = Boolean(installed[game.id]);
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => selectGame(game.id)}
              title={game.title}
              className={`relative w-12 h-12 rounded-2xl overflow-hidden cursor-pointer transition-all border-2 ${
                active
                  ? 'border-white scale-105 shadow-[0_0_20px_rgba(255,255,255,0.25)]'
                  : 'border-white/15 opacity-75 hover:opacity-100 hover:border-white/40'
              }`}
            >
              {isLocked ? (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-400 via-orange-500 to-amber-600">
                  <KeyRound className="w-6 h-6 text-white drop-shadow" strokeWidth={2.4} />
                </div>
              ) : COVER_MAP[game.id] && !failedImages[game.id] ? (
                <img
                  src={COVER_MAP[game.id]}
                  alt={game.coverAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                  <Gamepad2 className="w-5 h-5" />
                </div>
              )}
              {!isLocked && game.statusLabel.startsWith('BETA') && (
                <span className="absolute top-0.5 left-0.5 px-1 rounded bg-amber-500 text-[8px] font-mono font-black text-slate-950 leading-tight">
                  BETA
                </span>
              )}
              {!isLocked && isReady && (
                <span className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-950" />
              )}
            </button>
          );
        })}

        <div className="mt-auto flex flex-col items-center gap-2 pt-3 border-t border-white/10 w-full">
          <button
            type="button"
            onClick={() => selectGame('profile')}
            title="Profil, Avatar & Rozetler"
            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${activeAvatar.bg} border-2 flex items-center justify-center text-white cursor-pointer transition-all ${
              isProfile ? 'border-white scale-105' : `${activeAvatar.border} opacity-90 hover:opacity-100`
            }`}
          >
            {renderAvatarIcon(activeAvatar.icon, 'w-5 h-5')}
          </button>
          <button
            type="button"
            onClick={() => selectGame('friends')}
            title="Arkadaşlar & Çevrimiçi Oyuncular"
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
              isFriends
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                : 'hover:bg-white/10 text-emerald-300 hover:text-white'
            }`}
          >
            <Users className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => selectGame('servers')}
            title="Açık Sunucular"
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
              isServers
                ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                : 'hover:bg-white/10 text-sky-300 hover:text-white'
            }`}
          >
            <Server className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setGlobalNotesOpen(true);
            }}
            title="Genel Güncelleme & Yama Notları"
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-sky-300 hover:text-white cursor-pointer"
          >
            <ScrollText className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenScores}
            title="Skorlar"
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <Trophy className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            title="Nasıl Oynanır"
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Ayarlar"
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Main Selected-Game Area */}
      <div className="flex-1 min-w-0 flex flex-col h-screen">
        {/* Sleek Top Header */}
        <header className="h-16 px-4 sm:px-8 border-b border-white/10 bg-[#0b1020]/95 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
              {isHome
                ? LAUNCHER_BRAND
                : isProfile
                ? 'Profil & Rozetler'
                : isFriends
                ? 'Arkadaşlar'
                : isServers
                ? 'Sunucular'
                : selected.title}
            </span>
            <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-sky-300 tabular-nums shrink-0">
              v{LAUNCHER_VERSION}
            </span>
            <span className="hidden sm:inline text-xs font-semibold text-slate-400 truncate">
              {isHome
                ? '· Ana Bölge'
                : isFriends
                ? '· Çevrimiçi Oyuncular'
                : isServers
                ? '· Açık Sunucu Listesi'
                : `· ${LAUNCHER_BRAND}`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-xl bg-white/6 border border-white/10" title="Başlatıcı Teması">
              {(
                [
                  { id: 'night', label: 'Gece', dot: 'bg-indigo-500' },
                  { id: 'ocean', label: 'Okyanus', dot: 'bg-cyan-400' },
                  { id: 'ember', label: 'Alev', dot: 'bg-rose-500' },
                ] as const
              ).map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    setLauncherTheme(th.id);
                    try {
                      window.localStorage.setItem('novaplay_theme_v1', th.id);
                    } catch {
                      // ignore
                    }
                    playTapSound(settings.soundEnabled);
                  }}
                  aria-label={`${th.label} teması`}
                  className={`w-4 h-4 rounded-full ${th.dot} cursor-pointer transition-transform ${
                    launcherTheme === th.id ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setCmdQuery('');
                setCmdOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
              title="Hızlı Komut Arama (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px] text-slate-400">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={cycleMusicMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                musicMode === 'lofi'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : musicMode === 'epic'
                  ? 'bg-purple-500/25 border-purple-400/45 text-purple-200'
                  : 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/12'
              }`}
              title="Arka Plan Müziği (Kapalı / Lo-Fi / Epik)"
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {musicMode === 'lofi' ? 'Lo-Fi' : musicMode === 'epic' ? 'Epik' : 'Müzik'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(settings.soundEnabled);
                setGlobalNotesOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-bold text-sky-200 cursor-pointer"
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Yama Notları</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex md:hidden items-center justify-center w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-white cursor-pointer"
              aria-label="Ayarlar"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-100 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Küçült' : 'Tam Ekran'}</span>
            </button>
          </div>
        </header>

        {/* Compact Mobile Game Switcher (keeps mobile usable without bottom library grid) */}
        <nav className="flex md:hidden items-center gap-2 px-4 py-2.5 bg-[#070a15] border-b border-white/10 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => selectGame('home')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer shrink-0 ${
              isHome
                ? 'bg-blue-600 border-sky-300 text-white'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <img
              src={novaplayIcon}
              alt={LAUNCHER_BRAND}
              className="w-4 h-4 rounded-sm object-cover"
            />
            <span>Ana Bölge</span>
          </button>
          {LAUNCHER_GAMES.map((game) => {
            const active = game.id === selectedId;
            const isLocked = game.status === 'coming_soon';
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => selectGame(game.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer shrink-0 ${
                  active
                    ? isLocked
                      ? 'bg-orange-500 border-orange-300 text-white'
                      : 'bg-sky-500 border-sky-300 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                {isLocked ? (
                  <KeyRound className="w-3.5 h-3.5" />
                ) : (
                  <span className="font-mono text-[10px] opacity-80">{game.index}</span>
                )}
                <span>{game.title}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => selectGame('friends')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer shrink-0 ${
              isFriends
                ? 'bg-emerald-600 border-emerald-300 text-white'
                : 'bg-white/5 border-white/10 text-emerald-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Arkadaşlar</span>
          </button>
          <button
            type="button"
            onClick={() => selectGame('servers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer shrink-0 ${
              isServers
                ? 'bg-sky-600 border-sky-300 text-white'
                : 'bg-white/5 border-white/10 text-sky-300'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>Sunucular</span>
          </button>
        </nav>

        {/* Scrollable Content: Ana Bölge, Friends/Servers OR Selected Game Page */}
        <div
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 sm:py-7"
        >
          <main className="flex flex-col gap-6 sm:gap-8 max-w-6xl w-full mx-auto pb-8">
            {isProfile ? (
              <LauncherProfilePanel
                avatarId={avatarId}
                onSelectAvatar={(id) => {
                  setAvatarId(id);
                  saveSelectedAvatarId(id);
                  showToast('Avatarın güncellendi!');
                }}
                scoresCount={scoresCount}
                installedCount={installedCount}
              />
            ) : isSocialTab ? (
              <SocialAndServersPanel
                mode={isFriends ? 'friends' : 'servers'}
                onJoinServer={(gameId, roomCode) => {
                  if (onJoinServer) {
                    onJoinServer(gameId, roomCode);
                  } else {
                    onLaunchGame(gameId);
                  }
                }}
              />
            ) : isHome ? (
              <>
                {/* Ana Bölge Welcome Banner */}
                <section className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#0e152b] shadow-2xl p-6 sm:p-10">
                  <img
                    src={novaplayHubBanner}
                    alt={`${LAUNCHER_BRAND} arka planı`}
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#070a15]/95 via-[#0b1124]/80 to-[#070a15]/55 pointer-events-none" />
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                    <div className="max-w-2xl">
                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-extrabold text-sky-300 mb-3">
                        <img
                          src={novaplayIcon}
                          alt={LAUNCHER_BRAND}
                          className="w-4 h-4 rounded-sm object-cover"
                        />
                        <span>Ana Bölge · v{LAUNCHER_VERSION}</span>
                      </div>
                      <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                        {LAUNCHER_BRAND}
                      </h1>
                      <p className="mt-2.5 text-sm sm:text-base text-slate-200 leading-relaxed">
                        Tüm oyunlardan gerçek ekran görüntüleri, güncel yama notları ve doğrudan masaüstü kısayollarıyla hızlı başlatma tek yerde. Sol menüden istediğin oyunu seçip yükleyebilir veya oynayabilirsin.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => selectGame('sayi-arenasi')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 border-b-4 border-sky-800 text-sm font-extrabold text-white cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Oyunlara Geç</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const ready = LAUNCHER_GAMES.filter((g) => g.status === 'ready');
                          if (ready.length === 0) return;
                          const pick = ready[Math.floor(Math.random() * ready.length)];
                          playLaunchSound(settings.soundEnabled);
                          showToast(`Rastgele seçim: ${pick.title}`);
                          selectGame(pick.id);
                          window.setTimeout(() => onLaunchGame(pick.id), 220);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-700 text-sm font-extrabold text-slate-950 cursor-pointer"
                        title="Hazır oyunlardan birini rastgele açar"
                      >
                        <Dices className="w-4 h-4" />
                        <span>Bugün Ne Oynasam?</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(settings.soundEnabled);
                          setGlobalNotesOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold text-slate-100 cursor-pointer"
                      >
                        <ScrollText className="w-4 h-4 text-sky-300" />
                        <span>Yama Notları</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Personal Quick Goals & Notes Board */}
                <section className="rounded-3xl bg-[#111830] border border-white/10 p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                      <span>Hızlı Hedefler & Not Panosu</span>
                    </h2>
                    <span className="text-[11px] font-bold text-slate-400">
                      {goals.filter((g) => g.done).length}/{goals.length} tamamlandı
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && goalInput.trim()) {
                          saveGoals([{ id: `${Date.now()}`, text: goalInput.trim(), done: false }, ...goals].slice(0, 10));
                          setGoalInput('');
                        }
                      }}
                      placeholder="Hedef yaz (ör: Oda 10'u 3★ bitir)..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#0b1020] border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!goalInput.trim()) return;
                        saveGoals([{ id: `${Date.now()}`, text: goalInput.trim(), done: false }, ...goals].slice(0, 10));
                        setGoalInput('');
                        playTapSound(settings.soundEnabled);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ekle</span>
                    </button>
                  </div>
                  {goals.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {goals.map((g) => (
                        <div
                          key={g.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#0b1020] border border-white/10 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              saveGoals(goals.map((it) => (it.id === g.id ? { ...it, done: !it.done } : it)))
                            }
                            className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                          >
                            {g.done ? (
                              <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs font-semibold truncate ${
                                g.done ? 'line-through text-slate-500' : 'text-slate-100'
                              }`}
                            >
                              {g.text}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => saveGoals(goals.filter((it) => it.id !== g.id))}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                            aria-label="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* All Games Screenshots Showcase */}
                <section className="rounded-3xl bg-[#111830] border border-white/10 p-5 sm:p-6 flex flex-col gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-amber-300" />
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                        Oyunlardan Ekran Görüntüleri
                      </h2>
                      <span className="font-mono text-xs font-bold text-slate-400 tabular-nums">
                        ({filteredScreenshots.length})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGalleryFilter('all')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border ${
                          galleryFilter === 'all'
                            ? 'bg-sky-500 border-sky-300 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        Tümü
                      </button>
                      {LAUNCHER_GAMES.filter((g) => g.status === 'ready').map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => setGalleryFilter(game.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border ${
                            galleryFilter === game.id
                              ? 'bg-sky-500 border-sky-300 text-white'
                              : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {game.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredScreenshots.map(({ slot, game }) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setPreviewSlot({ slot, game })}
                        className="group rounded-2xl overflow-hidden border border-white/10 bg-[#0c1224] flex flex-col text-left cursor-pointer hover:border-sky-400/50 hover:-translate-y-0.5 transition-all"
                      >
                        <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden">
                          <img
                            src={slot.imageSrc}
                            alt={slot.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/85 border border-white/15 text-[10px] font-extrabold text-sky-200">
                            {game.title}
                          </span>
                        </div>
                        <div className="p-3.5">
                          <div className="text-sm font-extrabold text-white truncate">
                            {slot.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {slot.caption}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Quick Jump Cards for All Games */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {LAUNCHER_GAMES.map((game) => {
                    const isLocked = game.status === 'coming_soon';
                    const isReady = Boolean(installed[game.id]);
                    return (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => selectGame(game.id)}
                        className="group rounded-2xl overflow-hidden border border-white/10 bg-[#111830] hover:border-white/35 text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col"
                      >
                        <div className="relative aspect-[16/9] w-full bg-slate-800 overflow-hidden">
                          {isLocked ? (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-400 via-orange-500 to-amber-600">
                              <KeyRound
                                className="w-12 h-12 text-white -rotate-12 group-hover:scale-110 transition-transform"
                                strokeWidth={2.4}
                              />
                            </div>
                          ) : COVER_MAP[game.id] && !failedImages[game.id] ? (
                            <img
                              src={COVER_MAP[game.id]}
                              alt={game.coverAlt}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-800 text-sky-400">
                              <Gamepad2 className="w-9 h-9" />
                            </div>
                          )}
                          <span
                            className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              isLocked
                                ? 'bg-orange-950/85 text-orange-100'
                                : isReady
                                ? 'bg-emerald-600/95 text-white'
                                : 'bg-sky-600/95 text-white'
                            }`}
                          >
                            {isLocked ? 'YAKINDA' : isReady ? 'YÜKLÜ' : 'YÜKLE'}
                          </span>
                        </div>
                        <div className="p-3.5 flex flex-col gap-0.5">
                          <div className="font-mono text-[10px] font-bold text-slate-400">
                            {game.index} · {isLocked ? 'Kilitli' : game.sizeLabel}
                          </div>
                          <div className="font-display text-base font-extrabold text-white truncate">
                            {game.title}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </section>

                {/* Global Patch Notes inside Ana Bölge */}
                <section className="rounded-3xl bg-[#111830] border border-white/10 p-5 sm:p-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ScrollText className="w-5 h-5 text-sky-300" />
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                        Güncelleme ve Yama Notları
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-white/10 text-sky-300 tabular-nums">
                      v{LAUNCHER_VERSION}
                    </span>
                  </div>
                  <PatchNotesList notes={GLOBAL_PATCH_NOTES} />
                </section>
              </>
            ) : (
            <>
            {/* 1. Selected Game Hero Banner */}
            <section className="relative rounded-3xl overflow-hidden border border-white/15 bg-slate-900 shadow-2xl min-h-[340px] sm:min-h-[400px] flex flex-col justify-end">
              {selected.status === 'coming_soon' ? (
                <div className="absolute inset-0 bg-gradient-to-br from-orange-500 via-orange-600 to-amber-700 flex items-center justify-center">
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_70%_30%,#fff_0%,transparent_55%)]" />
                  <div className="relative sm:ml-64 flex items-center justify-center">
                    <div className="w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-white/15 border-4 border-white/30 flex items-center justify-center shadow-2xl">
                      <KeyRound
                        className="w-24 h-24 sm:w-32 sm:h-32 text-white drop-shadow-[0_10px_25px_rgba(0,0,0,0.35)] -rotate-12"
                        strokeWidth={2.2}
                      />
                    </div>
                  </div>
                </div>
              ) : COVER_MAP[selected.id] && !failedImages[selected.id] ? (
                <img
                  key={selected.id}
                  src={COVER_MAP[selected.id]}
                  alt={selected.coverAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((prev) => ({ ...prev, [selected.id]: true }))}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-blue-900 via-slate-900 to-indigo-950" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#070a15] via-[#070a15]/75 to-transparent sm:bg-gradient-to-r sm:from-[#070a15]/95 sm:via-[#070a15]/70 sm:to-transparent" />

              <div className="relative z-10 p-6 sm:p-10 max-w-2xl flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                  <span className="font-mono px-2 py-0.5 rounded-md bg-white/15 text-white">
                    {selected.index}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md ${
                      selected.status === 'coming_soon'
                        ? 'bg-orange-400/25 text-orange-200 border border-orange-300/40'
                        : isSelectedInstalled
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    }`}
                  >
                    {selected.status === 'coming_soon' ? (
                      <KeyRound className="w-3.5 h-3.5" />
                    ) : isSelectedInstalled ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {selected.status === 'coming_soon'
                        ? selected.statusLabel
                        : selected.statusLabel.startsWith('BETA')
                        ? isSelectedInstalled
                          ? 'Yüklü · BETA'
                          : `BETA · ${selected.sizeLabel}`
                        : isSelectedInstalled
                        ? 'Yüklü · Tam Sürüm'
                        : `İndirilebilir · ${selected.sizeLabel}`}
                    </span>
                  </span>
                  <span className="text-slate-300">{selected.meta}</span>
                </div>

                <div>
                  <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight drop-shadow">
                    {selected.title}
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-base text-slate-200/95 leading-relaxed">
                    {selected.summary}
                  </p>
                </div>

                {installingId === selected.id ? (
                  <div className="pt-2 flex flex-col gap-2 max-w-sm">
                    <div className="flex items-center justify-between text-xs font-extrabold text-sky-200">
                      <span>Başlatıcı üzerinden yükleniyor...</span>
                      <span className="font-mono tabular-nums">%{installPct}</span>
                    </div>
                    <div className="h-3 rounded-full bg-white/15 overflow-hidden border border-white/20">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-100"
                        style={{ width: `${installPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handlePrimaryAction(selected)}
                      className={`tactile-key inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl border-b-4 text-white font-display text-xl font-extrabold cursor-pointer shadow-xl ${
                        selected.status === 'coming_soon'
                          ? 'bg-orange-500 hover:bg-orange-600 border-orange-800'
                          : isSelectedInstalled
                          ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-800'
                          : 'bg-sky-500 hover:bg-sky-600 border-sky-800'
                      }`}
                    >
                      {selected.status === 'coming_soon' ? (
                        <>
                          <KeyRound className="w-5 h-5" />
                          <span>Çok Yakında</span>
                        </>
                      ) : isSelectedInstalled ? (
                        <>
                          <Play className="w-5 h-5 fill-current" />
                          <span>OYNA</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-5 h-5" />
                          <span>YÜKLE ({selected.sizeLabel})</span>
                        </>
                      )}
                    </button>

                    {selected.status === 'ready' && isSelectedInstalled && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound(settings.soundEnabled);
                            void createDesktopShortcut(selected.id, selected.title, false);
                          }}
                          title="Başlatıcı olmadan doğrudan açan masaüstü kısayolu oluştur"
                          className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-white/10 hover:bg-sky-500/25 border border-white/15 text-xs font-bold text-slate-100 hover:text-sky-200 cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Kısayol</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => uninstallGame(selected.id)}
                          title={`${LAUNCHER_BRAND}'den kaldır`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-white/10 hover:bg-rose-500/25 border border-white/15 text-xs font-bold text-slate-200 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Kaldır</span>
                        </button>
                      </>
                    )}

                    <div className="text-xs text-slate-300/90 flex items-center gap-2">
                      {settings.inputMode === 'touch' ? (
                        <Hand className="w-4 h-4 text-sky-300" />
                      ) : (
                        <Keyboard className="w-4 h-4 text-sky-300" />
                      )}
                      <span>
                        {getGradeLabel(grade)}
                        {scoresCount > 0 ? ` · ${scoresCount} skor` : ''}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 2. About the Selected Game & Controls */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-sky-300" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    {selected.title} Hakkında
                  </h2>
                </div>
                <div className="flex flex-col gap-3 text-sm sm:text-base text-slate-200/90 leading-relaxed">
                  {selected.fullDescription.map((para) => (
                    <p key={para}>{para}</p>
                  ))}
                </div>
                <ul className="flex flex-col gap-2 pt-2 border-t border-white/10 text-xs sm:text-sm text-slate-200/95">
                  {selected.highlights.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Keyboard className="w-5 h-5 text-emerald-300" />
                  <h2 className="font-display text-xl font-extrabold text-white">
                    Kontroller & Bilgi
                  </h2>
                </div>
                <ul className="flex flex-col gap-2.5 text-xs sm:text-sm text-slate-200/90">
                  {selected.controlsSummary.map((ctrl) => (
                    <li
                      key={ctrl}
                      className="rounded-xl bg-[#0c1224] border border-white/10 px-3.5 py-2.5 leading-snug"
                    >
                      {ctrl}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-3 border-t border-white/10 flex flex-col gap-1.5 text-xs text-slate-400">
                  <div className="flex items-center justify-between">
                    <span>Boyut</span>
                    <span className="font-mono font-bold text-slate-200">{selected.sizeLabel}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Sürüm</span>
                    <span className="font-mono font-bold text-sky-300">v{LAUNCHER_VERSION}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Durum</span>
                    <span className={`font-bold ${selected.statusLabel.startsWith('BETA') ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {selected.statusLabel}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Selected Game In-Game Screenshots Gallery */}
            <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-amber-300" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    Oyun İçi Görseller
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-400">
                  {selected.title}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {selected.scenes.map((slot) => {
                  const imgSrc =
                    slot.imageSrc ||
                    (slot.useCover && !failedImages[selected.id] ? COVER_MAP[selected.id] : undefined);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!imgSrc}
                      onClick={() => imgSrc && setPreviewSlot({ slot, game: selected })}
                      className={`group rounded-2xl overflow-hidden border border-white/10 bg-[#0c1224] flex flex-col text-left transition-all ${
                        imgSrc ? 'cursor-pointer hover:border-sky-400/50 hover:-translate-y-0.5' : 'cursor-default'
                      }`}
                    >
                      <div className="relative aspect-[16/9] w-full bg-slate-900 flex items-center justify-center overflow-hidden">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={slot.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : selected.status === 'coming_soon' ? (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-500/35 to-amber-700/35">
                            <KeyRound className="w-10 h-10 text-orange-300 -rotate-12" />
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-1.5 text-slate-500 px-3 text-center">
                            <ImageIcon className="w-8 h-8 opacity-70" />
                            <span className="text-[11px] font-bold">Ekran görüntüsü alanı</span>
                          </div>
                        )}
                      </div>
                      <div className="p-3.5">
                        <div className="text-sm font-extrabold text-white truncate">{slot.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{slot.caption}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. Selected Game Update & Patch Notes */}
            <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-sky-300" />
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    Güncelleme ve Yama Notları
                  </h2>
                </div>
                <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-white/10 text-sky-300 tabular-nums">
                  v{LAUNCHER_VERSION}
                </span>
              </div>
              <PatchNotesList notes={selected.patchNotes} />
            </section>

            {/* 5. System Requirements (at the very bottom of every game!) */}
            <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <HardDrive className="w-5 h-5 text-emerald-300" />
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  Sistem Gereksinimleri
                </h2>
              </div>
              <SystemRequirementsCard
                minimum={selected.systemRequirements.minimum}
                recommended={selected.systemRequirements.recommended}
              />
            </section>
            </>
            )}
          </main>
        </div>
      </div>

      {/* Screenshot Lightbox */}
      {previewSlot && (previewSlot.slot.imageSrc || previewSlot.slot.useCover) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewSlot(null)}
        >
          <div
            className="animate-pop-in relative w-full max-w-5xl rounded-3xl overflow-hidden bg-[#0b1020] border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewSlot.slot.imageSrc || COVER_MAP[previewSlot.game.id]}
              alt={previewSlot.slot.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain bg-black"
            />
            <div className="px-5 py-3.5 flex items-center justify-between gap-4 border-t border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-400/30 shrink-0">
                    {previewSlot.game.title}
                  </span>
                  <div className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                    {previewSlot.slot.title}
                  </div>
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">{previewSlot.slot.caption}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedId !== previewSlot.game.id && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = previewSlot.game.id;
                      setPreviewSlot(null);
                      selectGame(targetId);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Oyuna Git
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewSlot(null)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-xl border border-white/15 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Patch Notes Modal */}
      <PatchNotesModal
        open={globalNotesOpen}
        gameId="global"
        onClose={() => setGlobalNotesOpen(false)}
      />

      {/* 4th Game Coming Soon Modal */}
      {comingSoonOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setComingSoonOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-md rounded-3xl bg-[#111830] border-2 border-orange-400/50 p-7 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-400 to-amber-600 flex items-center justify-center shadow-lg">
                  <KeyRound className="w-6 h-6 text-white -rotate-12" strokeWidth={2.4} />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-orange-300">04 · Kilitli Oyun</div>
                  <h2 className="font-display text-2xl font-extrabold text-white">Yeni Oyun Geliyor</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComingSoonOpen(false)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-xl border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              4. oyun hazırlanıyor! Açıldığında doğrudan bu başlatıcıdan tek tıkla yükleyip oynayabileceksin.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setComingSoonOpen(false)}
                className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-extrabold cursor-pointer"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortcut / Install Feedback Toast */}
      {shortcutToast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-md px-5 py-3 rounded-xl bg-[#0e172a] border border-sky-400/50 text-sm font-bold text-white shadow-2xl flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{shortcutToast}</span>
        </div>
      )}
      {/* Ctrl+K Quick Command Search Modal */}
      {cmdOpen && (() => {
        const items: Array<{ label: string; sub: string; run: () => void }> = [
          ...LAUNCHER_GAMES.map((g) => ({
            label: g.title,
            sub: `Oyun · ${g.statusLabel}`,
            run: () => {
              selectGame(g.id);
              onLaunchGame(g.id);
            },
          })),
          { label: 'Profil & Şans Çarkı', sub: 'Avatar, başarımlar ve istatistikler', run: () => selectGame('profile') },
          { label: 'Arkadaşlar & 1v1 Düello', sub: 'Sosyal panel', run: () => selectGame('friends') },
          { label: 'Açık Sunucular', sub: 'Canlı odalar', run: () => selectGame('servers') },
          { label: 'Yama Notları', sub: `Sürüm v${LAUNCHER_VERSION}`, run: () => setGlobalNotesOpen(true) },
          { label: 'Müzik Değiştir', sub: 'Kapalı / Lo-Fi / Epik', run: () => cycleMusicMode() },
          { label: 'Ayarlar', sub: 'Ses ve görünüm', run: () => onOpenSettings() },
        ];
        const q = cmdQuery.trim().toLowerCase();
        const filtered = q ? items.filter((it) => `${it.label} ${it.sub}`.toLowerCase().includes(q)) : items;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
            onClick={() => setCmdOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-[#111830] border border-sky-400/35 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10">
                <Search className="w-4 h-4 text-sky-300" />
                <input
                  autoFocus
                  type="text"
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Oyun, menü veya özellik ara..."
                  className="flex-1 bg-transparent text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto p-2 space-y-1">
                {filtered.map((it) => (
                  <button
                    key={it.label}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      playTapSound(settings.soundEnabled);
                      it.run();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-sky-500/20 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-white">{it.label}</div>
                      <div className="text-[11px] text-slate-400">{it.sub}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-sky-300 opacity-70" />
                  </button>
                ))}
                {filtered.length === 0 && (
                  <div className="text-center text-xs text-slate-400 py-6">Sonuç bulunamadı.</div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
