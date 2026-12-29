import { useMemo, useState } from 'react';
import { X, Lock, Check, Compass } from 'lucide-react';
import { RPG_WORLDS } from '../../types/rpg';

interface PortalModalProps {
  open: boolean;
  currentWorld: number;
  unlockedWorld: number;
  defeatedBossWorlds: number[];
  onSelectWorld: (worldId: number) => void;
  onClose: () => void;
}

type WorldRange = 'all' | '1-25' | '26-50' | '51-75' | '76-100';

const RANGE_TABS: { id: WorldRange; label: string; min: number; max: number }[] = [
  { id: '1-25', label: '1–25', min: 1, max: 25 },
  { id: '26-50', label: '26–50', min: 26, max: 50 },
  { id: '51-75', label: '51–75', min: 51, max: 75 },
  { id: '76-100', label: '76–100', min: 76, max: 100 },
  { id: 'all', label: 'Tümü', min: 1, max: 100 },
];

export function PortalModal({
  open,
  currentWorld,
  unlockedWorld,
  defeatedBossWorlds,
  onSelectWorld,
  onClose,
}: PortalModalProps) {
  const [range, setRange] = useState<WorldRange>('1-25');

  const visibleWorlds = useMemo(() => {
    const tab = RANGE_TABS.find((t) => t.id === range) ?? RANGE_TABS[0];
    return RPG_WORLDS.filter((w) => w.id >= tab.min && w.id <= tab.max);
  }, [range]);

  if (!open) return null;

  const totalWorlds = RPG_WORLDS.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Dünya Portalı — ${totalWorlds} Dünya`}
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border-2 border-sky-200 p-5 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Dünya Portalı ({totalWorlds} Dünya)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Her dünyanın Boss’unu yenerek bir sonraki dünyayı açabilirsin. Açık: {unlockedWorld}/{totalWorlds}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-10 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Fast World Range Selector */}
        <div className="mt-4 flex flex-wrap gap-2">
          {RANGE_TABS.map((t) => {
            const active = range === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setRange(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-400'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleWorlds.map((w) => {
            const isUnlocked = w.id <= unlockedWorld;
            const isCurrent = w.id === currentWorld;
            const bossDone = defeatedBossWorlds.includes(w.id);

            return (
              <button
                key={w.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectWorld(w.id)}
                className={`tactile-key text-left rounded-2xl border-2 overflow-hidden flex flex-col transition-transform ${
                  isCurrent
                    ? 'border-sky-600 ring-2 ring-sky-200 cursor-pointer'
                    : isUnlocked
                    ? 'border-slate-200 hover:border-sky-400 cursor-pointer bg-white'
                    : 'border-slate-200 bg-slate-50 opacity-65 cursor-not-allowed'
                }`}
              >
                {/* Mini Biome Sky-to-Ground Preview */}
                <div
                  className="h-14 w-full relative flex items-center justify-between px-3.5"
                  style={{
                    background: `linear-gradient(180deg, ${w.skyColor} 0%, ${w.skyColor} 56%, ${w.groundColor} 57%, ${w.hillColor} 100%)`,
                  }}
                >
                  <span className="font-display text-lg font-extrabold text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.85)] tabular-nums">
                    {w.id}. Dünya
                  </span>
                  {isCurrent ? (
                    <span className="px-2 py-0.5 rounded-md bg-white text-sky-800 text-[11px] font-extrabold">
                      Buradasın
                    </span>
                  ) : bossDone ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-extrabold">
                      <Check className="w-3 h-3" />
                      Boss Yenildi
                    </span>
                  ) : !isUnlocked ? (
                    <Lock className="w-5 h-5 text-white drop-shadow" />
                  ) : null}
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="font-display text-base font-extrabold text-slate-900">
                      {w.name}
                    </div>
                    <div className="text-xs text-slate-600 leading-snug">{w.subtitle}</div>
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between pt-1">
                    <span>Boss: {w.bossName}</span>
                    {!isUnlocked && (
                      <span className="text-red-700">{w.id - 1}. Boss gerekli</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
