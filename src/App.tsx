import { useCallback, useEffect, useState } from 'react';
import {
  Play,
  RotateCcw,
  Pause,
  Home,
  Settings,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Trophy,
  Users,
  Timer,
  Layers,
  Bell,
  Grid3X3,
  CheckCircle2,
  Hand,
  Keyboard,
  ArrowRight,
  GraduationCap,
  BookOpenCheck,
  Box,
  ArrowUpDown,
  Gamepad2,
  ScrollText,
} from 'lucide-react';
import {
  GRADE_UNITS,
  SCHOOL_STAGES,
  formatSelectedUnitsSummary,
  getGradeLabel,
  getStageForGrade,
  type SchoolStage,
} from './types/curriculum';
import {
  DIFFICULTY_LABELS,
  GRADE_INFO,
  MODE_LABELS,
  formatTeamName,
  getTopicLabel,
  type Difficulty,
  type GameMode,
  type GameResult,
  type GameScreen,
  type GameSettings,
  type GradeLevel,
  type HighScoreEntry,
  type MathTopic,
} from './types/game';
import {
  clearHighScores,
  loadGrade,
  loadHighScores,
  loadSettings,
  saveGrade,
  saveHighScore,
  saveSettings,
} from './utils/storage';
import { playTapSound } from './utils/sound';
import { getWrongLog, resetWrongLog } from './utils/wrongTracker';
import { TugArena } from './components/TugArena';
import { BuzzerArena } from './components/BuzzerArena';
import { XoxArena } from './components/XoxArena';
import { SoloArena } from './components/SoloArena';
import { TrueFalseArena } from './components/TrueFalseArena';
import { CardTfArena } from './components/CardTfArena';
import { MatchArena } from './components/MatchArena';
import { SnakeMathArena } from './components/SnakeMathArena';
import { GorunumlerMode } from './components/geometry/GorunumlerMode';
import { BirimMerdiveniMode } from './components/BirimMerdiveniMode';
import { SettingsModal } from './components/SettingsModal';
import { HelpModal } from './components/HelpModal';
import { ScoresModal } from './components/ScoresModal';
import { PatchNotesModal } from './components/common/PatchNotesModal';
import {
  TournamentModal,
  advanceTournamentWinner,
  createTournamentBracket,
  type TournamentMode,
  type TournamentState,
} from './components/TournamentModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineGate } from './components/common/OnlineGate';
import { GameLauncher } from './components/GameLauncher';
import { SayiKralligiGame } from './components/rpg/SayiKralligiGame';
import { SerbestDunyaGame } from './components/serbest/SerbestDunyaGame';
import { EscapeRoomGame } from './components/escape/EscapeRoomGame';
import { LAUNCHER_BRAND, type LauncherGameId } from './types/launcher';
import heroImage from './assets/images/math_arena_hero_1797873394015.jpg';

function getInitialLaunchParams(): { screen: GameScreen; isStandalone: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const gameParam = params.get('game');
    const isStandalone = params.get('standalone') === '1';
    if (gameParam === 'sayi-arenasi') return { screen: 'GRADE_SELECT', isStandalone };
    if (gameParam === 'oyun-2') return { screen: 'SAYI_KRALLIGI', isStandalone };
    if (gameParam === 'oyun-3') return { screen: 'SERBEST_DUNYA', isStandalone };
    if (gameParam === 'oyun-4') return { screen: 'ESCAPE_ROOM', isStandalone };
  } catch {
    // ignore URL parse errors
  }
  return { screen: 'LAUNCHER', isStandalone: false };
}

const ALL_MODES: GameMode[] = [
  'tug',
  'buzzer',
  'xox',
  'solo',
  'truefalse',
  'cardtf',
  'match',
  'snake',
  'views',
  'ladder',
];

export default function App() {
  const [launchInit] = useState(() => getInitialLaunchParams());
  const isStandalone = launchInit.isStandalone;
  // Open in NovaPlay launcher by default, or jump straight into a game when opened via its standalone desktop shortcut
  const [screen, setScreen] = useState<GameScreen>(launchInit.screen);
  const [grade, setGrade] = useState<GradeLevel>(() => loadGrade());
  const [selectedStage, setSelectedStage] = useState<SchoolStage>(() => getStageForGrade(loadGrade()));
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [mode, setMode] = useState<GameMode>('tug');
  const [topic, setTopic] = useState<MathTopic>('mixed');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [scores, setScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [result, setResult] = useState<GameResult | null>(null);
  const [runKey, setRunKey] = useState(0);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [activeTourMatch, setActiveTourMatch] = useState<{
    round: number;
    index: number;
    teamA: string;
    teamB: string;
  } | null>(null);
  const [showWrongReport, setShowWrongReport] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(null);

  const blueName = formatTeamName(settings.teamBlueName, 'Mavi Takım');
  const redName = formatTeamName(settings.teamRedName, 'Kırmızı Takım');
  const unitSummary = formatSelectedUnitsSummary(grade, selectedUnits);

  const updateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  useEffect(() => {
    const gameKey =
      screen === 'PLAYING'
        ? 'sayi-arenasi'
        : screen === 'SAYI_KRALLIGI'
        ? 'oyun-2'
        : screen === 'SERBEST_DUNYA'
        ? 'oyun-3'
        : screen === 'ESCAPE_ROOM'
        ? 'oyun-4'
        : null;
    if (!gameKey) return;
    const id = window.setInterval(() => {
      try {
        const cur = JSON.parse(window.localStorage.getItem('novaplay_playtime_v1') || '{}') || {};
        cur[gameKey] = (Number(cur[gameKey]) || 0) + 10;
        window.localStorage.setItem('novaplay_playtime_v1', JSON.stringify(cur));
      } catch {
        // ignore storage errors
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [screen]);

  const exitToLauncherOrClose = useCallback(() => {
    if (isStandalone) {
      window.close();
      return;
    }
    setScreen('LAUNCHER');
  }, [isStandalone]);

  const launchGame = useCallback(
    (id: LauncherGameId) => {
      playTapSound(settings.soundEnabled);
      setPendingRoomCode(null);
      if (id === 'sayi-arenasi') {
        setSelectedStage(getStageForGrade(grade));
        setScreen('GRADE_SELECT');
      } else if (id === 'oyun-2') {
        setScreen('SAYI_KRALLIGI');
      } else if (id === 'oyun-3') {
        setScreen('SERBEST_DUNYA');
      } else if (id === 'oyun-4') {
        setScreen('ESCAPE_ROOM');
      }
    },
    [grade, settings.soundEnabled]
  );

  const handleJoinServer = useCallback(
    (id: LauncherGameId, roomCode: string) => {
      playTapSound(settings.soundEnabled);
      setPendingRoomCode(roomCode);
      if (id === 'oyun-2') {
        setScreen('SAYI_KRALLIGI');
      } else if (id === 'oyun-3') {
        setScreen('SERBEST_DUNYA');
      } else if (id === 'oyun-4') {
        setScreen('ESCAPE_ROOM');
      } else {
        setScreen('GRADE_SELECT');
      }
    },
    [settings.soundEnabled]
  );

  const chooseGrade = (nextGrade: GradeLevel) => {
    playTapSound(settings.soundEnabled);
    setGrade(nextGrade);
    setSelectedStage(getStageForGrade(nextGrade));
    setSelectedUnits([]);
    saveGrade(nextGrade);
    setTopic('mixed');
    setScreen('TITLE_MENU');
  };

  const toggleUnit = (unitId: string) => {
    playTapSound(settings.soundEnabled);
    setSelectedUnits((prev) =>
      prev.includes(unitId) ? prev.filter((u) => u !== unitId) : [...prev, unitId]
    );
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen restrictions
    }
  };

  useEffect(() => {
    if (screen !== 'PLAYING' && screen !== 'PAUSED') return;
    if (settingsOpen || helpOpen || scoresOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        (settings.inputMode === 'desktop' &&
          e.code === 'Space' &&
          mode !== 'match' &&
          mode !== 'snake' &&
          mode !== 'views' &&
          mode !== 'ladder')
      ) {
        e.preventDefault();
        setScreen((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, mode, scoresOpen, screen, settings.inputMode, settingsOpen]);

  const startGame = (nextMode?: GameMode, keepTournament = false) => {
    playTapSound(settings.soundEnabled);
    if (!keepTournament) setActiveTourMatch(null);
    if (nextMode) setMode(nextMode);
    resetWrongLog();
    setShowWrongReport(false);
    setResult(null);
    setRunKey((k) => k + 1);
    setScreen('PLAYING');
  };

  const handleFinish = useCallback(
    (gameResult: GameResult) => {
      setResult(gameResult);
      setScreen('GAME_OVER');
      const totalAttempts = gameResult.correctCount + gameResult.wrongCount;
      const accuracy = totalAttempts > 0 ? Math.round((gameResult.correctCount / totalAttempts) * 100) : 0;
      const isTeam = MODE_LABELS[gameResult.mode].isTeam;
      const winnerLabel =
        gameResult.winner === 'blue'
          ? blueName
          : gameResult.winner === 'red'
          ? redName
          : 'Berabere';

      if (activeTourMatch && tournament) {
        const matchWinner =
          gameResult.winner === 'red' ? activeTourMatch.teamB : activeTourMatch.teamA;
        setTournament(
          advanceTournamentWinner(
            tournament,
            activeTourMatch.round,
            activeTourMatch.index,
            matchWinner
          )
        );
      }

      const entry: HighScoreEntry = {
        id: `score_${Date.now()}`,
        grade: gameResult.grade,
        mode: gameResult.mode,
        topic: gameResult.topic,
        unitSummary,
        difficulty: gameResult.difficulty,
        score: gameResult.score,
        accuracy,
        date: new Date().toLocaleDateString('tr-TR'),
        winner: isTeam ? winnerLabel : undefined,
      };
      setScores(saveHighScore(entry));
    },
    [activeTourMatch, blueName, redName, tournament, unitSummary]
  );

  const handleClearScores = () => {
    clearHighScores();
    setScores([]);
  };

  const handleCreateTournament = (teams: string[], tMode: TournamentMode) => {
    playTapSound(settings.soundEnabled);
    setTournament(createTournamentBracket(teams, tMode));
  };

  const handlePlayTourMatch = (round: number, index: number, teamA: string, teamB: string) => {
    if (!tournament) return;
    setActiveTourMatch({ round, index, teamA, teamB });
    updateSettings({ ...settings, teamBlueName: teamA, teamRedName: teamB });
    setTournamentOpen(false);
    startGame(tournament.mode, true);
  };

  const isPaused = screen === 'PAUSED' || settingsOpen || helpOpen || scoresOpen || tournamentOpen;

  const modeIcons: Record<GameMode, typeof Users> = {
    tug: Users,
    buzzer: Bell,
    xox: Grid3X3,
    solo: Timer,
    truefalse: CheckCircle2,
    cardtf: BookOpenCheck,
    match: Layers,
    snake: Gamepad2,
    views: Box,
    ladder: ArrowUpDown,
  };

  return (
    <OnlineGate>
    <div
      className={`math-board-bg min-h-screen flex flex-col text-slate-900 ${
        settings.boardLargeText ? 'board-large-text' : ''
      }`}
    >
      {screen === 'LAUNCHER' ? (
        <GameLauncher
          grade={grade}
          settings={settings}
          scoresCount={scores.length}
          isFullscreen={isFullscreen}
          onLaunchGame={launchGame}
          onJoinServer={handleJoinServer}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenScores={() => setScoresOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      ) : screen === 'SAYI_KRALLIGI' ? (
        <SayiKralligiGame
          settings={settings}
          onUpdateSettings={updateSettings}
          onBackToLauncher={exitToLauncherOrClose}
        />
      ) : screen === 'SERBEST_DUNYA' ? (
        <SerbestDunyaGame
          settings={settings}
          onBackToLauncher={exitToLauncherOrClose}
        />
      ) : screen === 'ESCAPE_ROOM' ? (
        <EscapeRoomGame
          settings={settings}
          isStandalone={isStandalone}
          initialRoomCode={pendingRoomCode}
          onConsumeRoomCode={() => setPendingRoomCode(null)}
          onBackToLauncher={exitToLauncherOrClose}
        />
      ) : (
        <>
          {/* Top Bar */}
          {screen === 'GRADE_SELECT' || screen === 'TITLE_MENU' ? (
            <header className="w-full border-b border-slate-200/90 bg-white/90 backdrop-blur-xs">
              <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-8">
                <button
                  type="button"
                  onClick={exitToLauncherOrClose}
                  className="font-display text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sayı Arenası
                </button>

                <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
                  {!isStandalone && (
                    <button
                      type="button"
                      onClick={() => setScreen('LAUNCHER')}
                      className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {LAUNCHER_BRAND}
                    </button>
                  )}
                  {screen === 'TITLE_MENU' && (
                    <button
                      type="button"
                      onClick={() => setScreen('GRADE_SELECT')}
                      className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sınıf Değiştir
                    </button>
                  )}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nasıl Oynanır
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ayarlar
              </button>
              <button
                type="button"
                onClick={() => setScoresOpen(true)}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Skorlar
              </button>
              <button
                type="button"
                onClick={() => setPatchNotesOpen(true)}
                className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Yama Notları
              </button>
            </nav>

            <button
              type="button"
              onClick={() => (screen === 'GRADE_SELECT' ? chooseGrade(grade) : startGame())}
              className="tactile-key px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 border-b-[3px] border-blue-900 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {screen === 'GRADE_SELECT' ? `${getGradeLabel(grade)} ile Devam Et` : 'Oyuna Başla'}
            </button>
          </div>
        </header>
      ) : (
        <header className="w-full border-b border-slate-200 bg-white shrink-0">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  playTapSound(settings.soundEnabled);
                  setScreen('TITLE_MENU');
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-bold text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="w-4 h-4" />
                <span className="hidden sm:inline">Ana Menü</span>
              </button>
              <div className="hidden md:flex items-center gap-2 text-sm text-slate-600 truncate">
                <span className="font-semibold text-blue-800">{getGradeLabel(grade)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-display font-bold text-slate-900">{MODE_LABELS[mode].title}</span>
                <span aria-hidden="true">·</span>
                <span>{formatSelectedUnitsSummary(grade, selectedUnits)}</span>
                <span aria-hidden="true">·</span>
                <span>{DIFFICULTY_LABELS[difficulty]}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => updateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                aria-label={settings.soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                {settings.soundEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5 text-slate-400" />}
              </button>
              <button
                type="button"
                onClick={() => setPatchNotesOpen(true)}
                aria-label="Yama Notları"
                title="Güncelleme ve Yama Notları"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sky-700 cursor-pointer"
              >
                <ScrollText className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Ayarlar"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <Settings className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
                className="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                {isFullscreen ? <Minimize2 className="w-4.5 h-4.5" /> : <Maximize2 className="w-4.5 h-4.5" />}
              </button>
              {(screen === 'PLAYING' || screen === 'PAUSED') && (
                <button
                  type="button"
                  onClick={() => setScreen((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  {screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{screen === 'PAUSED' ? 'Devam Et' : 'Duraklat'}</span>
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 flex flex-col px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* GRADE SELECTION ENTRY GATE */}
        {screen === 'GRADE_SELECT' && (
          <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col items-center justify-center gap-8 py-6">
            <div className="text-center max-w-2xl">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 mb-4">
                <GraduationCap className="w-8 h-8" />
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance]">
                Hangi sınıftasın?
              </h1>
              <p className="mt-3 text-base sm:text-lg text-slate-600">
                Sınıfını seç; oyun modları, konular ve sorular seviyene göre otomatik hazırlansın.
              </p>
            </div>

            {/* School Stage Tabs: Anaokulu · İlkokul · Ortaokul · Lise */}
            <div className="w-full max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-white border border-slate-200">
              {SCHOOL_STAGES.map((st) => {
                const active = selectedStage === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      playTapSound(settings.soundEnabled);
                      setSelectedStage(st.id);
                    }}
                    className={`py-3 px-3 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div>{st.title}</div>
                    <div className={`text-[11px] font-medium ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                      {st.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className={`smartboard-surface grid gap-4 w-full ${
              selectedStage === 'preschool'
                ? 'max-w-md grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}>
              {(SCHOOL_STAGES.find((s) => s.id === selectedStage)?.grades ?? [7]).map((g) => {
                const isLast = grade === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => chooseGrade(g)}
                    className={`tactile-key group flex flex-col justify-between text-left rounded-3xl border-2 border-b-[5px] p-6 sm:p-7 min-h-[190px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      isLast
                        ? 'border-blue-700 bg-blue-50/70 hover:bg-blue-50'
                        : 'border-slate-200 bg-white hover:border-blue-400'
                    }`}
                  >
                    <div>
                      <div className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900 group-hover:text-blue-700 tabular-nums">
                        {g === 0 ? 'Anaokulu' : `${g}.`}
                      </div>
                      {g !== 0 && (
                        <div className="mt-1 font-display text-2xl font-bold text-slate-900">
                          Sınıf
                        </div>
                      )}
                      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                        {GRADE_INFO[g].summary}
                      </p>
                    </div>
                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-blue-700">
                      <span>{isLast ? 'Seçili · Gir' : 'Seç ve Gir'}</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-2 font-semibold hover:text-slate-900 cursor-pointer"
              >
                {settings.inputMode === 'touch' ? (
                  <Hand className="w-4 h-4 text-blue-700" />
                ) : (
                  <Keyboard className="w-4 h-4 text-blue-700" />
                )}
                <span>
                  {settings.inputMode === 'touch' ? 'Akıllı Tahta (Dokunmatik)' : 'Fare ve Klavye'}
                </span>
                <span className="text-blue-700 underline underline-offset-4">Ayarlar</span>
              </button>
              {!isStandalone && (
                <button
                  type="button"
                  onClick={() => setScreen('LAUNCHER')}
                  className="font-semibold hover:text-slate-900 cursor-pointer md:hidden"
                >
                  {LAUNCHER_BRAND}
                </button>
              )}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="font-semibold hover:text-slate-900 cursor-pointer md:hidden"
              >
                Nasıl Oynanır
              </button>
            </div>
          </div>
        )}

        {screen === 'TITLE_MENU' && (
          <div className="max-w-7xl w-full mx-auto flex flex-col gap-10">
            {/* Hero Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-blue-800 mb-2">
                    <span>{GRADE_INFO[grade].curriculum}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <button
                      type="button"
                      onClick={() => setScreen('GRADE_SELECT')}
                      className="underline underline-offset-4 hover:text-blue-950 cursor-pointer"
                    >
                      Sınıf Değiştir
                    </button>
                  </div>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.2rem] font-extrabold tracking-tight text-slate-900 leading-[1.08] [text-wrap:balance]">
                    Akıllı tahtada sınıfça matematik yarışı.
                  </h1>
                  <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-xl">
                    Dokunmatik ekran için büyük tuşlar ve yoğun çarpma–bölme soruları. Takım isimlerini kendin belirle, istediğin modu başlat.
                  </p>
                </div>

                {/* Quick Setup Deck */}
                <div className="flex flex-col gap-4 rounded-2xl bg-white border border-slate-200 p-5">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-slate-500">Oyun Modu</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ALL_MODES.map((m) => {
                        const Icon = modeIcons[m];
                        const active = mode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              playTapSound(settings.soundEnabled);
                              setMode(m);
                            }}
                            className={`tactile-key flex items-center justify-start gap-2 px-3 py-2.5 rounded-xl border-2 text-left text-xs sm:text-sm font-bold cursor-pointer ${
                              active
                                ? 'border-blue-700 bg-blue-50 text-blue-950'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-500'}`} />
                            <span className="truncate">{MODE_LABELS[m].title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {MODE_LABELS[mode].isTeam && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-blue-800">Mavi Takım İsmi</span>
                        <input
                          type="text"
                          maxLength={20}
                          value={settings.teamBlueName}
                          onChange={(e) => updateSettings({ ...settings, teamBlueName: e.target.value })}
                          placeholder="Mavi Takım"
                          className="h-10 rounded-xl border border-blue-200 bg-blue-50/50 px-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-700 focus:bg-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-red-800">Kırmızı Takım İsmi</span>
                        <input
                          type="text"
                          maxLength={20}
                          value={settings.teamRedName}
                          onChange={(e) => updateSettings({ ...settings, teamRedName: e.target.value })}
                          placeholder="Kırmızı Takım"
                          className="h-10 rounded-xl border border-red-200 bg-red-50/50 px-3 text-sm font-bold text-slate-900 focus:outline-none focus:border-red-600 focus:bg-white"
                        />
                      </label>
                    </div>
                  )}

                  <div className="flex flex-col gap-3 pt-1">
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-500">
                          Ünite Seçimi ({getGradeLabel(grade)}) — istediğin kadar seç
                        </span>
                        <span className="text-xs font-semibold text-blue-700">{unitSummary}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound(settings.soundEnabled);
                            setSelectedUnits([]);
                            setTopic('mixed');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            selectedUnits.length === 0
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          Karışık (Tümü)
                        </button>
                        {GRADE_UNITS[grade].map((u) => {
                          const active = selectedUnits.includes(u.id);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => toggleUnit(u.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              {u.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-bold text-slate-500">Zorluk</span>
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 max-w-xs">
                        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              playTapSound(settings.soundEnabled);
                              setDifficulty(d);
                            }}
                            className={`flex-1 py-1.5 rounded-md text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap ${
                              difficulty === d
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {DIFFICULTY_LABELS[d]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => startGame()}
                    className="tactile-key inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-blue-700 hover:bg-blue-800 border-b-4 border-blue-950 text-white font-display text-xl font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Oyunu Başlat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTournamentOpen(true)}
                    className="tactile-key inline-flex items-center justify-center gap-2 px-5 py-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-b-4 border-amber-400 text-amber-950 font-display text-base font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <Trophy className="w-5 h-5 text-amber-600" />
                    <span>Turnuva Modu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-3 text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    {settings.inputMode === 'touch' ? (
                      <Hand className="w-4.5 h-4.5 text-blue-700" />
                    ) : (
                      <Keyboard className="w-4.5 h-4.5 text-blue-700" />
                    )}
                    <span>
                      {settings.inputMode === 'touch' ? 'Akıllı Tahta (Dokunmatik)' : 'Fare ve Klavye'}
                    </span>
                    <span className="text-blue-700 underline underline-offset-4">Değiştir</span>
                  </button>
                </div>

                <div className="flex flex-wrap md:hidden items-center gap-5 text-sm font-semibold text-slate-600 pt-1">
                  {!isStandalone && (
                    <button type="button" onClick={() => setScreen('LAUNCHER')} className="cursor-pointer hover:text-slate-900">
                      {LAUNCHER_BRAND}
                    </button>
                  )}
                  <button type="button" onClick={() => setScreen('GRADE_SELECT')} className="cursor-pointer hover:text-slate-900">
                    Sınıf Değiştir
                  </button>
                  <button type="button" onClick={() => setHelpOpen(true)} className="cursor-pointer hover:text-slate-900">
                    Nasıl Oynanır
                  </button>
                  <button type="button" onClick={() => setSettingsOpen(true)} className="cursor-pointer hover:text-slate-900">
                    Ayarlar
                  </button>
                  <button type="button" onClick={() => setScoresOpen(true)} className="cursor-pointer hover:text-slate-900">
                    Skorlar
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[280px] sm:min-h-[360px] rounded-3xl overflow-hidden border border-slate-200 bg-white">
                  {!heroImgFailed ? (
                    <img
                      src={heroImage}
                      alt="Akıllı tahtada halat çekme matematik yarışı yapan öğrenciler illüstrasyonu"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover lg:h-full"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-blue-50 via-white to-red-50">
                      <Users className="w-16 h-16 text-blue-700 mb-4" />
                      <div className="font-display text-2xl font-extrabold text-slate-900">
                        Sayı Arenası
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {blueName} ve {redName} akıllı tahtada yarışmaya hazır.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* All 6 Game Modes Grid */}
            <section className="flex flex-col gap-4 border-t border-slate-200 pt-8">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-2xl font-bold text-slate-900">Tüm Oyun Modları</h2>
                <span className="text-xs sm:text-sm text-slate-600">
                  {getGradeLabel(grade)} · 3 Takım Modu · 7 Tek Oyunculu / Etkinlik Modu
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ALL_MODES.map((m, idx) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => startGame(m)}
                    className="group flex flex-col items-start text-left rounded-2xl bg-white border border-slate-200 hover:border-blue-300 p-5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-500 mb-2">
                      <span>{String(idx + 1).padStart(2, '0')}.</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">
                        {m === 'views' || m === 'ladder'
                          ? '3B / Etkinlik'
                          : MODE_LABELS[m].isTeam
                          ? '2 Takım'
                          : 'Tek Oyunculu'}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {MODE_LABELS[m].title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {MODE_LABELS[m].subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {(screen === 'PLAYING' || screen === 'PAUSED') && (
          <div className="relative flex-1 flex flex-col min-h-0">
            {mode === 'tug' && (
              <TugArena
                key={`tug_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'buzzer' && (
              <BuzzerArena
                key={`buzzer_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'xox' && (
              <XoxArena
                key={`xox_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'solo' && (
              <SoloArena
                key={`solo_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'truefalse' && (
              <TrueFalseArena
                key={`tf_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'cardtf' && (
              <CardTfArena
                key={`cardtf_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'match' && (
              <MatchArena
                key={`match_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'snake' && (
              <SnakeMathArena
                key={`snake_${grade}_${selectedUnits.join('_')}_${runKey}`}
                grade={grade}
                topic={topic}
                selectedUnits={selectedUnits}
                difficulty={difficulty}
                settings={settings}
                isPaused={isPaused}
                onFinish={handleFinish}
              />
            )}
            {mode === 'views' && (
              <GorunumlerMode key={`views_${runKey}`} settings={settings} />
            )}
            {mode === 'ladder' && (
              <BirimMerdiveniMode key={`ladder_${runKey}`} settings={settings} />
            )}

            {screen === 'PAUSED' && !settingsOpen && !helpOpen && !scoresOpen && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                <div className="animate-pop-in w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-7 text-center shadow-xl">
                  <h2 className="font-display text-3xl font-extrabold text-slate-900">
                    Oyun Duraklatıldı
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Hazır olduğunda kaldığın yerden devam edebilirsin.
                  </p>
                  <div className="mt-6 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => setScreen('PLAYING')}
                      className="tactile-key flex items-center justify-center gap-2 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 border-b-[3px] border-blue-950 text-white font-bold cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      <span>Devam Et</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame()}
                      className="flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Baştan Başlat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('TITLE_MENU')}
                      className="py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Ana Menüye Dön
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {screen === 'GAME_OVER' && result && (
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="animate-pop-in w-full max-w-xl rounded-3xl bg-white border border-slate-200 p-7 sm:p-10 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 mb-5">
                <Trophy className="w-9 h-9" />
              </div>

              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
                {MODE_LABELS[result.mode].isTeam
                  ? result.winner === 'blue'
                    ? `${blueName} Kazandı!`
                    : result.winner === 'red'
                    ? `${redName} Kazandı!`
                    : 'Berabere Bitti!'
                  : result.mode === 'match'
                  ? 'Tüm Kartlar Eşleşti!'
                  : 'Süre Doldu!'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {getGradeLabel(result.grade)} · {MODE_LABELS[result.mode].title} · {unitSummary || getTopicLabel(result.grade, result.topic)} · {DIFFICULTY_LABELS[result.difficulty]}
              </p>

              {MODE_LABELS[result.mode].isTeam ? (
                <div className="mt-7 grid grid-cols-2 gap-4">
                  <div className={`rounded-2xl border-2 p-4 ${result.winner === 'blue' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="text-sm font-bold text-blue-900 truncate">{blueName}</div>
                    <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-slate-900">
                      {result.blueScore ?? 0}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      {result.blueCorrect ?? 0} doğru cevap
                    </div>
                  </div>
                  <div className={`rounded-2xl border-2 p-4 ${result.winner === 'red' ? 'border-red-600 bg-red-50' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="text-sm font-bold text-red-900 truncate">{redName}</div>
                    <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-slate-900">
                      {result.redScore ?? 0}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      {result.redCorrect ?? 0} doğru cevap
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-7 grid grid-cols-3 gap-3 border-y border-slate-200 py-5">
                  <div>
                    <div className="text-xs font-medium text-slate-500">Toplam Puan</div>
                    <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                      {result.score}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      {result.mode === 'match' ? 'Hamle' : 'Doğru'}
                    </div>
                    <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums">
                      {result.mode === 'match' ? result.moves : result.correctCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      {result.mode === 'match' ? 'Süre' : 'En İyi Seri'}
                    </div>
                    <div className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums">
                      {result.mode === 'match' ? `${result.timeUsedSec} sn` : result.bestStreak}
                    </div>
                  </div>
                </div>
              )}

              {/* Expandable Wrong-Answer Summary Report */}
              {(() => {
                const wrongList = getWrongLog();
                if (wrongList.length === 0) return null;
                return (
                  <div className="mt-6 text-left">
                    <button
                      type="button"
                      onClick={() => setShowWrongReport((v) => !v)}
                      className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs sm:text-sm font-bold text-red-900 cursor-pointer"
                    >
                      <span>Yanlış Çözülen Sorular Karnesi ({wrongList.length})</span>
                      <span>{showWrongReport ? 'Gizle' : 'İncele'}</span>
                    </button>
                    {showWrongReport && (
                      <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                        {wrongList.map((item) => (
                          <div key={item.id} className="px-3.5 py-2.5 text-xs flex flex-col gap-0.5">
                            <div className="font-bold text-slate-900 flex items-center justify-between gap-2">
                              <span>{item.prompt}</span>
                              {item.actor && (
                                <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                                  {item.actor}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-3">
                              <span className="text-red-700">Verilen: {item.given}</span>
                              <span className="text-emerald-700 font-bold">Doğru: {item.correct}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                {activeTourMatch && tournament ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTourMatch(null);
                      setScreen('TITLE_MENU');
                      setTournamentOpen(true);
                    }}
                    className="tactile-key w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 border-b-[3px] border-amber-700 text-white font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Trophy className="w-4.5 h-4.5" />
                    <span>Turnuva Tablosuna Dön</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startGame()}
                    className="tactile-key w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 border-b-[3px] border-blue-950 text-white font-bold cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4.5 h-4.5" />
                    <span>Tekrar Oyna</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTourMatch(null);
                    setScreen('TITLE_MENU');
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold cursor-pointer whitespace-nowrap"
                >
                  <Home className="w-4.5 h-4.5" />
                  <span>Ana Menü</span>
                </button>
              </div>
            </div>
          </div>
        )}
          </main>
        </>
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ScoresModal
        open={scoresOpen}
        scores={scores}
        onClear={handleClearScores}
        onClose={() => setScoresOpen(false)}
      />
      <TournamentModal
        open={tournamentOpen}
        tournament={tournament}
        onCreate={handleCreateTournament}
        onPlayMatch={handlePlayTourMatch}
        onReset={() => setTournament(null)}
        onClose={() => setTournamentOpen(false)}
      />
      <PatchNotesModal
        open={patchNotesOpen}
        gameId="sayi-arenasi"
        onClose={() => setPatchNotesOpen(false)}
      />
      <OfflineIndicator />
    </div>
    </OnlineGate>
  );
}
