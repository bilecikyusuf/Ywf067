import { useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Undo2,
  Redo2,
  Trash2,
  Eye,
  EyeOff,
  Blocks,
  Layers,
  Trophy,
  Crosshair,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Hash,
  CircleDot,
} from 'lucide-react';
import type { GameSettings } from '../../types/game';
import { playCorrectSound, playTapSound, playVictorySound, playWrongSound } from '../../utils/sound';
import {
  GRID_SIZE,
  NET_GRID,
  NET_PRESETS,
  PRESET_SHAPES,
  analyzeCubeNet,
  computeOrthoViews,
  netKey,
  voxelKey,
  type NetCell,
  type OrthoViewData,
  type OrthoViewId,
  type Voxel,
} from './cubeMath';
import {
  CubeViewsScene3D,
  getCubeEdgeColor,
  getCubeFaceColor,
  type CameraPreset,
  type CubeColorTheme,
} from './CubeViewsScene3D';
import { CubeNetFold3D } from './CubeNetFold3D';
import {
  GEOMETRY_UNITS,
  GRADE_BANDS,
  generateGeometryQuestion,
  type GeometryGradeBand,
  type GeometryUnitId,
  type QuizQuestion,
} from './geometryQuizBank';

interface GorunumlerModeProps {
  settings: GameSettings;
}

type SubTab = 'build' | 'net' | 'quiz';

const VIEW_ORDER: OrthoViewId[] = ['front', 'right', 'top', 'back', 'left', 'bottom'];

const VIEW_ACCENT: Record<OrthoViewId, { bg: string; label: string }> = {
  front: { bg: '#e11d48', label: 'ÖN YÜZ' },
  back: { bg: '#475569', label: 'ARKA YÜZ' },
  right: { bg: '#0d9488', label: 'SAĞ YAN' },
  left: { bg: '#f59e0b', label: 'SOL YAN' },
  top: { bg: '#0284c7', label: 'TEPEDEN' },
  bottom: { bg: '#6366f1', label: 'TABANDAN' },
};

export function GorunumlerMode({ settings }: GorunumlerModeProps) {
  const [subTab, setSubTab] = useState<SubTab>('build');

  // --- 1. Küp Atölyesi ---
  const [voxels, setVoxels] = useState<Voxel[]>(PRESET_SHAPES[0].voxels);
  const [history, setHistory] = useState<Voxel[][]>([]);
  const [future, setFuture] = useState<Voxel[][]>([]);
  const [tool, setTool] = useState<'add' | 'remove'>('add');
  const [presetCam, setPresetCam] = useState<CameraPreset>('3d');
  const [zoom, setZoom] = useState(1);
  const [hiddenViews, setHiddenViews] = useState<Set<OrthoViewId>>(new Set());
  const [isometricDots, setIsometricDots] = useState(false);
  const [showTopNumbers, setShowTopNumbers] = useState(true);
  const [cubeTheme, setCubeTheme] = useState<CubeColorTheme>('layer');
  const [taskText, setTaskText] = useState(PRESET_SHAPES[0].taskPrompt);

  // --- 2. Açınım & Katlama ---
  const [netCells, setNetCells] = useState<NetCell[]>(NET_PRESETS[0].cells);
  const [foldProgress, setFoldProgress] = useState(0);

  // --- 3. Hızlı Test (Unlimited Grade & Unit Quiz) ---
  const [quizGrade, setQuizGrade] = useState<GeometryGradeBand>('all');
  const [quizUnit, setQuizUnit] = useState<GeometryUnitId>('all');
  const [recentQuizIds, setRecentQuizIds] = useState<string[]>([]);
  const [currentQuiz, setCurrentQuiz] = useState<QuizQuestion>(() =>
    generateGeometryQuestion('all', 'all', [])
  );
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizWrongCount, setQuizWrongCount] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const views = useMemo(() => computeOrthoViews(voxels), [voxels]);
  const netAnalysis = useMemo(() => analyzeCubeNet(netCells), [netCells]);

  const maxHeight = useMemo(
    () => (voxels.length === 0 ? 0 : Math.max(...voxels.map((v) => v.y + 1))),
    [voxels]
  );

  const commitVoxels = (next: Voxel[]) => {
    setHistory((h) => [...h.slice(-24), voxels]);
    setFuture([]);
    setVoxels(next);
  };

  const handleAddVoxel = (v: Voxel) => {
    const key = voxelKey(v);
    if (voxels.some((item) => voxelKey(item) === key)) return;
    playTapSound(settings.soundEnabled);
    commitVoxels([...voxels, v]);
  };

  const handleRemoveVoxel = (v: Voxel) => {
    const key = voxelKey(v);
    playTapSound(settings.soundEnabled);
    commitVoxels(voxels.filter((item) => voxelKey(item) !== key));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [voxels, ...f]);
    setVoxels(prev);
    playTapSound(settings.soundEnabled);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, voxels]);
    setVoxels(next);
    playTapSound(settings.soundEnabled);
  };

  const toggleViewVisibility = (id: OrthoViewId) => {
    playTapSound(settings.soundEnabled);
    setHiddenViews((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleNetCell = (r: number, c: number) => {
    playTapSound(settings.soundEnabled);
    setFoldProgress(0);
    setNetCells((prev) => {
      const k = netKey(r, c);
      if (prev.some((cell) => netKey(cell.r, cell.c) === k)) {
        return prev.filter((cell) => netKey(cell.r, cell.c) !== k);
      }
      return [...prev, { r, c }];
    });
  };

  const nextQuizQuestion = (
    grade: GeometryGradeBand = quizGrade,
    unit: GeometryUnitId = quizUnit,
    historyIds: string[] = recentQuizIds
  ) => {
    const updatedHistory = [...historyIds, currentQuiz.id].slice(-20);
    const next = generateGeometryQuestion(grade, unit, updatedHistory);
    setRecentQuizIds(updatedHistory);
    setCurrentQuiz(next);
    setQuizFeedback(null);
  };

  const handleSelectGrade = (grade: GeometryGradeBand) => {
    playTapSound(settings.soundEnabled);
    setQuizGrade(grade);
    const next = generateGeometryQuestion(grade, quizUnit, recentQuizIds);
    setRecentQuizIds((prev) => [...prev, next.id].slice(-20));
    setCurrentQuiz(next);
    setQuizFeedback(null);
  };

  const handleSelectUnit = (unit: GeometryUnitId) => {
    playTapSound(settings.soundEnabled);
    setQuizUnit(unit);
    const next = generateGeometryQuestion(quizGrade, unit, recentQuizIds);
    setRecentQuizIds((prev) => [...prev, next.id].slice(-20));
    setCurrentQuiz(next);
    setQuizFeedback(null);
  };

  const answerQuiz = (ok: boolean, explain: string) => {
    if (quizFeedback) return;
    if (ok) {
      playCorrectSound(settings.soundEnabled, Math.min(4, quizStreak + 1));
      setQuizCorrectCount((c) => c + 1);
      setQuizStreak((s) => s + 1);
      setQuizScore((s) => s + 100 + quizStreak * 20);
      setQuizFeedback({ ok: true, text: `Doğru! ${explain}` });
    } else {
      playWrongSound(settings.soundEnabled);
      setQuizWrongCount((c) => c + 1);
      setQuizStreak(0);
      setQuizFeedback({ ok: false, text: `Yanlış. ${explain}` });
    }
  };

  const renderProjectionCard = (view: OrthoViewData) => {
    const isHidden = hiddenViews.has(view.id);
    const meta = VIEW_ACCENT[view.id];
    const isTopView = view.id === 'top';

    return (
      <div
        key={view.id}
        className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col shadow-2xs"
      >
        <div
          className="px-2.5 py-1.5 flex items-center justify-between text-white"
          style={{ backgroundColor: meta.bg }}
        >
          <span className="text-[11px] font-black tracking-wide">{meta.label}</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold opacity-90 tabular-nums">{view.squareCount}</span>
            <button
              type="button"
              onClick={() => toggleViewVisibility(view.id)}
              aria-label={isHidden ? `${view.title} göster` : `${view.title} gizle`}
              className="w-6 h-6 rounded-md bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
            >
              {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="p-2 bg-slate-100/80 flex-1 flex items-center justify-center">
          <div className="relative aspect-square w-full max-w-[136px] grid grid-cols-5 grid-rows-5 gap-[2px] p-[2px] rounded-lg bg-slate-300/70">
            {isHidden ? (
              <div className="col-span-5 row-span-5 flex flex-col items-center justify-center text-slate-500 text-[11px] font-bold gap-1 bg-slate-200 rounded-md">
                <EyeOff className="w-4 h-4" />
                <span>Gizli</span>
              </div>
            ) : (
              view.grid.flatMap((row, rIdx) =>
                row.map((val, cIdx) => {
                  const colorIdx = val > 0 ? Math.min(val - 1, 4) : 0;
                  const fill =
                    val > 0
                      ? cubeTheme === 'layer' && isTopView
                        ? getCubeFaceColor(colorIdx, cubeTheme)
                        : getCubeFaceColor(0, cubeTheme)
                      : '#ffffff';
                  const border =
                    val > 0
                      ? cubeTheme === 'layer' && isTopView
                        ? getCubeEdgeColor(colorIdx, cubeTheme)
                        : getCubeEdgeColor(0, cubeTheme)
                      : '#e2e8f0';
                  return (
                    <div
                      key={`${rIdx}_${cIdx}`}
                      className="rounded-[4px] flex items-center justify-center text-[11px] font-black tabular-nums border"
                      style={{
                        backgroundColor: fill,
                        borderColor: border,
                        color: '#ffffff',
                      }}
                    >
                      {isTopView && showTopNumbers && val > 0 ? val : ''}
                    </div>
                  );
                })
              )
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="smartboard-surface max-w-7xl w-full mx-auto flex-1 flex flex-col gap-4">
      {/* Original Sayı Arenası Segmented Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-2 shadow-sm">
        <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setSubTab('build');
            }}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              subTab === 'build'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Blocks className="w-4 h-4" />
            <span>Küp Atölyesi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setSubTab('net');
            }}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              subTab === 'net'
                ? 'bg-teal-400 text-slate-950 shadow-xs'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Açınım & Katlama</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(settings.soundEnabled);
              setSubTab('quiz');
            }}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              subTab === 'quiz'
                ? 'bg-sky-400 text-slate-950 shadow-xs'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Hızlı Test</span>
          </button>
        </div>

        <div className="hidden md:flex items-center gap-4 px-3 text-xs font-bold text-slate-300 tabular-nums">
          {subTab === 'build' ? (
            <>
              <span>Blok: <strong className="text-amber-300">{voxels.length}</strong></span>
              <span>En Yüksek Kat: <strong className="text-sky-300">{maxHeight}</strong></span>
              <span>Taban: <strong className="text-teal-300">{GRID_SIZE}×{GRID_SIZE}</strong></span>
            </>
          ) : subTab === 'net' ? (
            <span>Kare Sayısı: <strong className="text-teal-300">{netAnalysis.count}/6</strong></span>
          ) : (
            <span>Puan: <strong className="text-sky-300">{quizScore}</strong></span>
          )}
        </div>
      </div>

      {/* ======================================================
          TAB 1: KÜP ATÖLYESİ (Flipped Original Studio Layout)
          ====================================================== */}
      {subTab === 'build' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1">
          {/* LEFT: 6 Bakış Kartları + Preset & Stats */}
          <div className="lg:col-span-5 order-2 lg:order-1 flex flex-col gap-3">
            {/* Quick Shape Presets & Hide-All */}
            <div className="rounded-2xl bg-white border-2 border-slate-200 p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-black text-slate-900">
                  Yön Bakışları (6 Yüz)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setHiddenViews((prev) =>
                      prev.size === VIEW_ORDER.length ? new Set() : new Set(VIEW_ORDER)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  {hiddenViews.size === VIEW_ORDER.length ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Tümünü Aç</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Tümünü Kapat</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                {VIEW_ORDER.map((id) => renderProjectionCard(views[id]))}
              </div>
            </div>

            {/* Active Classroom Prompt Card */}
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-xs sm:text-sm text-amber-950 font-semibold">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-700 mb-0.5">
                Sınıf Sorusu
              </div>
              {taskText}
            </div>

            {/* Preset Shape Chips */}
            <div className="rounded-2xl bg-white border-2 border-slate-200 p-3 flex flex-col gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Hazır Modeller
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      playTapSound(settings.soundEnabled);
                      commitVoxels(s.voxels);
                      setTaskText(s.taskPrompt);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-100 hover:text-sky-900 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Big Hero 3D Block Stage with Floating Tool Dock */}
          <div className="lg:col-span-7 order-1 lg:order-2 rounded-3xl bg-white border-2 border-slate-200 overflow-hidden flex flex-col shadow-xs">
            {/* Stage Header */}
            <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Blocks className="w-4 h-4 text-amber-400" />
                <span className="font-display text-sm sm:text-base font-extrabold">
                  3B Blok Sahnesi
                </span>
              </div>

              {/* Block Color Style Switcher */}
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-800 p-1">
                {(
                  [
                    ['layer', 'Katman'],
                    ['ocean', 'Okyanus'],
                    ['wood', 'Ahşap'],
                  ] as [CubeColorTheme, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playTapSound(settings.soundEnabled);
                      setCubeTheme(id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      cubeTheme === id
                        ? 'bg-white text-slate-900'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport + Side Tool Dock */}
            <div className="relative flex-1 min-h-[380px] bg-gradient-to-b from-sky-50 via-white to-amber-50/50">
              <CubeViewsScene3D
                voxels={voxels}
                tool={tool}
                preset={presetCam}
                zoom={zoom}
                isometricDots={isometricDots}
                cubeTheme={cubeTheme}
                onAddVoxel={handleAddVoxel}
                onRemoveVoxel={handleRemoveVoxel}
              />

              {/* Vertical Left Floating Tool Rail */}
              <div className="absolute top-3 left-3 flex flex-col gap-1.5 rounded-2xl bg-slate-900/90 p-1.5 shadow-md">
                <button
                  type="button"
                  onClick={() => setTool('add')}
                  aria-label="Blok koy"
                  title="Blok koy"
                  className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-black cursor-pointer ${
                    tool === 'add'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Koy</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('remove')}
                  aria-label="Blok sil"
                  title="Blok sil"
                  className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-black cursor-pointer ${
                    tool === 'remove'
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Minus className="w-4 h-4" />
                  <span>Sil</span>
                </button>
                <div className="h-px bg-slate-700 my-0.5" />
                <button
                  type="button"
                  disabled={history.length === 0}
                  onClick={handleUndo}
                  aria-label="Geri al"
                  className="w-11 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={future.length === 0}
                  onClick={handleRedo}
                  aria-label="İleri al"
                  className="w-11 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(settings.soundEnabled);
                    commitVoxels([]);
                  }}
                  aria-label="Sahneyi boşalt"
                  className="w-11 h-9 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Right Vertical Zoom & Toggle Buttons */}
              <div className="absolute top-3 right-3 flex flex-col gap-1.5 rounded-2xl bg-white/95 border border-slate-200 p-1.5 shadow-sm">
                <button
                  type="button"
                  aria-label="Yakınlaştır"
                  onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Merkeze al"
                  onClick={() => {
                    setPresetCam('3d');
                    setZoom(1);
                  }}
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <Crosshair className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Uzaklaştır"
                  onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <div className="h-px bg-slate-200 my-0.5" />
                <button
                  type="button"
                  title="Noktalı zemin"
                  onClick={() => setIsometricDots((v) => !v)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                    isometricDots ? 'bg-teal-600 text-white' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <CircleDot className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Tepeden sayıları göster"
                  onClick={() => setShowTopNumbers((v) => !v)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                    showTopNumbers ? 'bg-sky-600 text-white' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Hash className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Camera Compass Strip */}
            <div className="px-3 py-2.5 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['3d', 'İzo 3B'],
                    ['front', 'Ön'],
                    ['back', 'Arka'],
                    ['right', 'Sağ'],
                    ['left', 'Sol'],
                    ['top', 'Tepe'],
                    ['bottom', 'Taban'],
                  ] as [CameraPreset, string][]
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPresetCam(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      presetCam === id
                        ? 'bg-slate-900 text-amber-300'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-bold text-slate-500">
                Çevirmek için sürükle · Dokunarak blok koy/sil
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================
          TAB 2: AÇINIM & KATLAMA
          ====================================================== */}
      {subTab === 'net' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-stretch">
          {/* Left: 2D Glued Square Builder */}
          <div className="lg:col-span-6 rounded-3xl bg-white border-2 border-slate-200 p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  Kareleri Yapıştır (Açınım Kur)
                </h2>
                <p className="text-xs text-slate-600">
                  6 kareyi kenarlarından birbirine yapıştır, sonra sağda katlayıp kapanan küp yap!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNetCells([]);
                  setFoldProgress(0);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Temizle</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NET_PRESETS.map((np) => (
                <button
                  key={np.id}
                  type="button"
                  onClick={() => {
                    playTapSound(settings.soundEnabled);
                    setNetCells(np.cells);
                    setFoldProgress(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-100 hover:text-teal-900 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  {np.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-6 gap-1.5 max-w-md w-full mx-auto aspect-square p-2.5 rounded-2xl bg-slate-900 border-2 border-slate-800">
              {Array.from({ length: NET_GRID }, (_, r) =>
                Array.from({ length: NET_GRID }, (_, c) => {
                  const active = netCells.some((cell) => cell.r === r && cell.c === c);
                  return (
                    <button
                      key={`${r}_${c}`}
                      type="button"
                      onClick={() => toggleNetCell(r, c)}
                      aria-label={`Satır ${r + 1}, Sütun ${c + 1}`}
                      className={`rounded-xl border-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-400 border-teal-100 shadow-xs'
                          : 'bg-slate-800 border-slate-700 hover:border-teal-500'
                      }`}
                    />
                  );
                })
              )}
            </div>

            <div
              className={`rounded-2xl border-2 px-4 py-3 flex items-start gap-2.5 text-sm font-bold ${
                netAnalysis.isValidCube
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              {netAnalysis.isValidCube ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div>{netAnalysis.message}</div>
                <div className="text-xs font-semibold opacity-80 tabular-nums mt-0.5">
                  Yerleştirilen kare: {netAnalysis.count}/6
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live 3D Folding Cube Viewport */}
          <div className="lg:col-span-6 rounded-3xl bg-white border-2 border-slate-200 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                3B Katlama Sahnesi
              </h2>
              <button
                type="button"
                onClick={() => {
                  const nextVal = foldProgress > 0.5 ? 0 : 1;
                  setFoldProgress(nextVal);
                  if (nextVal === 1 && netAnalysis.isValidCube) {
                    playVictorySound(settings.soundEnabled);
                  } else {
                    playTapSound(settings.soundEnabled);
                  }
                }}
                className={`tactile-key px-5 py-2.5 rounded-xl border-b-4 text-sm font-extrabold text-white cursor-pointer ${
                  foldProgress > 0.5
                    ? 'bg-slate-800 border-slate-950'
                    : 'bg-teal-600 hover:bg-teal-700 border-teal-800'
                }`}
              >
                {foldProgress > 0.5 ? 'Açınımı Aç' : 'Katla & Kapat'}
              </button>
            </div>

            <div className="flex-1 min-h-[300px] rounded-2xl bg-gradient-to-b from-teal-50 via-white to-sky-50 border border-slate-200 overflow-hidden">
              <CubeNetFold3D analysis={netAnalysis} foldProgress={foldProgress} />
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 tabular-nums">
                <span>Katlama Oranı (Düz → Kapalı Küp)</span>
                <span>%{Math.round(foldProgress * 100)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(foldProgress * 100)}
                onChange={(e) => setFoldProgress(Number(e.target.value) / 100)}
                className="w-full accent-teal-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* ======================================================
          TAB 3: HIZLI TEST (All Grades & Units, Unlimited Unique)
          ====================================================== */}
      {subTab === 'quiz' && (
        <div className="max-w-4xl w-full mx-auto flex flex-col gap-4">
          {/* Grade & Unit Filter Bar */}
          <div className="rounded-2xl bg-white border-2 border-slate-200 p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 mr-1">
                Kademe:
              </span>
              {GRADE_BANDS.map((gb) => (
                <button
                  key={gb.id}
                  type="button"
                  onClick={() => handleSelectGrade(gb.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    quizGrade === gb.id
                      ? 'bg-slate-900 text-amber-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {gb.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 mr-1">
                Ünite:
              </span>
              {GEOMETRY_UNITS.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectUnit(u.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                    quizUnit === u.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 hover:bg-sky-50 text-slate-700'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Question Card */}
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-5 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 font-black">
                  {currentQuiz.gradeLabel}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 font-extrabold">
                  {currentQuiz.unitLabel}
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-600">
                <span className="text-emerald-700">✓ {quizCorrectCount}</span>
                <span className="text-rose-700">✕ {quizWrongCount}</span>
                <span className="text-amber-700">Seri: {quizStreak}</span>
                <span className="text-sky-800 font-black">Puan: {quizScore}</span>
              </div>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 text-center">
              {currentQuiz.prompt}
            </h2>

            {/* Question Visual Area */}
            {currentQuiz.kind === 'net_tf' && (
              <div className="max-w-xs w-full mx-auto grid grid-cols-6 gap-1 p-2.5 rounded-2xl bg-slate-900 border-2 border-slate-800 aspect-square">
                {Array.from({ length: NET_GRID }, (_, r) =>
                  Array.from({ length: NET_GRID }, (_, c) => {
                    const active = currentQuiz.cells.some((cell) => cell.r === r && cell.c === c);
                    return (
                      <div
                        key={`${r}_${c}`}
                        className={`rounded-md border ${
                          active ? 'bg-teal-400 border-teal-100' : 'bg-slate-800 border-slate-700'
                        }`}
                      />
                    );
                  })
                )}
              </div>
            )}

            {(currentQuiz.kind === 'voxel_mc' || currentQuiz.kind === 'view_pick') && (
              <div className="h-[270px] rounded-2xl bg-gradient-to-b from-sky-50 via-white to-amber-50/40 border border-slate-200 overflow-hidden">
                <CubeViewsScene3D
                  key={currentQuiz.id}
                  voxels={currentQuiz.voxels}
                  tool="add"
                  preset="3d"
                  zoom={1}
                  isometricDots={false}
                  cubeTheme="layer"
                  onAddVoxel={() => {}}
                  onRemoveVoxel={() => {}}
                />
              </div>
            )}

            {currentQuiz.kind === 'concept_mc' && (
              <div className="mx-auto px-6 py-4 rounded-2xl bg-slate-900 text-amber-300 font-display text-xl sm:text-2xl font-black tracking-wide">
                {currentQuiz.badge}
              </div>
            )}

            {/* Answer Buttons */}
            {currentQuiz.kind === 'net_tf' && (
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  disabled={Boolean(quizFeedback)}
                  onClick={() => answerQuiz(currentQuiz.correct === true, currentQuiz.explain)}
                  className="tactile-key py-4 rounded-2xl bg-teal-600 hover:bg-teal-700 border-b-4 border-teal-800 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  Evet, Küp Olur
                </button>
                <button
                  type="button"
                  disabled={Boolean(quizFeedback)}
                  onClick={() => answerQuiz(currentQuiz.correct === false, currentQuiz.explain)}
                  className="tactile-key py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 border-b-4 border-rose-800 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  Hayır, Olmaz
                </button>
              </div>
            )}

            {(currentQuiz.kind === 'voxel_mc' || currentQuiz.kind === 'concept_mc') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuiz.options.map((opt) => {
                  const isCorrectOpt = opt === currentQuiz.correctLabel;
                  const stateCls = quizFeedback
                    ? isCorrectOpt
                      ? 'bg-emerald-100 border-emerald-600 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                    : 'bg-white hover:bg-sky-50 border-slate-200 hover:border-sky-600 text-slate-900';
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(quizFeedback)}
                      onClick={() => answerQuiz(isCorrectOpt, currentQuiz.explain)}
                      className={`tactile-key py-4 px-4 rounded-2xl border-2 border-b-4 font-display text-lg sm:text-xl font-extrabold cursor-pointer ${stateCls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {currentQuiz.kind === 'view_pick' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {currentQuiz.optionGrids.map((opt, idx) => {
                  const stateCls = quizFeedback
                    ? opt.isCorrect
                      ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-400'
                      : 'border-slate-200 bg-slate-50 opacity-50'
                    : 'border-slate-200 bg-white hover:border-sky-600 hover:bg-sky-50';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(quizFeedback)}
                      onClick={() => answerQuiz(opt.isCorrect, currentQuiz.explain)}
                      className={`rounded-2xl border-2 p-2.5 flex flex-col items-center gap-2 cursor-pointer transition-colors ${stateCls}`}
                    >
                      <span className="text-xs font-black text-slate-600">
                        {String.fromCharCode(65 + idx)})
                      </span>
                      <div className="aspect-square w-full max-w-[116px] grid grid-cols-5 grid-rows-5 gap-[2px] p-[2px] rounded-lg bg-slate-200">
                        {opt.grid.flatMap((row, rIdx) =>
                          row.map((val, cIdx) => (
                            <div
                              key={`${rIdx}_${cIdx}`}
                              className="rounded-[3px]"
                              style={{
                                backgroundColor: val > 0 ? '#0284c7' : '#ffffff',
                              }}
                            />
                          ))
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Feedback & Next Question Button */}
            {quizFeedback && (
              <div
                className={`rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm font-bold ${
                  quizFeedback.ok
                    ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border border-rose-300 text-rose-900'
                }`}
              >
                <span>{quizFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => nextQuizQuestion()}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
                >
                  Sonraki Soru →
                </button>
              </div>
            )}

            {!quizFeedback && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => nextQuizQuestion()}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Soruyu Değiştir ↻
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
