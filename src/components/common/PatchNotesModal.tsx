import { Cpu, HardDrive, Monitor, ScrollText, Sparkles, X } from 'lucide-react';
import {
  GLOBAL_PATCH_NOTES,
  LAUNCHER_GAMES,
  LAUNCHER_VERSION,
  type GamePatchNote,
  type LauncherGameId,
  type SystemSpecTier,
} from '../../types/launcher';

interface PatchNotesModalProps {
  open: boolean;
  gameId?: LauncherGameId | 'global';
  onClose: () => void;
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 py-1.5 border-b border-white/10 last:border-b-0 text-xs">
      <span className="text-slate-400 font-semibold">{label}</span>
      <span className="text-slate-100 font-bold sm:text-right">{value}</span>
    </div>
  );
}

export function SystemRequirementsCard({
  minimum,
  recommended,
}: {
  minimum: SystemSpecTier;
  recommended: SystemSpecTier;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-[#0c1224] border border-white/10 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-extrabold text-sky-300 mb-3">
          <Monitor className="w-4 h-4" />
          <span>Minimum Sistem Gereksinimleri</span>
        </div>
        <SpecRow label="İşletim Sistemi" value={minimum.os} />
        <SpecRow label="Tarayıcı / Uygulama" value={minimum.browser} />
        <SpecRow label="İşlemci (CPU)" value={minimum.cpu} />
        <SpecRow label="Bellek (RAM)" value={minimum.ram} />
        <SpecRow label="Ekran Kartı (GPU)" value={minimum.gpu} />
        <SpecRow label="Depolama" value={minimum.storage} />
      </div>

      <div className="rounded-2xl bg-[#0c1224] border border-emerald-400/25 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-300 mb-3">
          <Cpu className="w-4 h-4" />
          <span>Önerilen Sistem Gereksinimleri</span>
        </div>
        <SpecRow label="İşletim Sistemi" value={recommended.os} />
        <SpecRow label="Tarayıcı / Uygulama" value={recommended.browser} />
        <SpecRow label="İşlemci (CPU)" value={recommended.cpu} />
        <SpecRow label="Bellek (RAM)" value={recommended.ram} />
        <SpecRow label="Ekran Kartı (GPU)" value={recommended.gpu} />
        <SpecRow label="Depolama" value={recommended.storage} />
      </div>
    </div>
  );
}

export function PatchNotesList({ notes }: { notes: GamePatchNote[] }) {
  return (
    <div className="flex flex-col gap-3">
      {notes.map((note, idx) => (
        <div
          key={`${note.version}-${note.title}`}
          className={`rounded-2xl p-4 sm:p-5 border ${
            idx === 0
              ? 'bg-sky-500/10 border-sky-400/35'
              : 'bg-[#0c1224] border-white/10'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-white/15 text-sky-200 tabular-nums">
              v{note.version}
            </span>
            <span className="text-[11px] font-bold text-slate-400">{note.date}</span>
            {idx === 0 && (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">
                YENİ
              </span>
            )}
          </div>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-white mb-2">
            {note.title}
          </h3>
          <ul className="flex flex-col gap-1.5 text-xs sm:text-sm text-slate-200/90">
            {note.items.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function PatchNotesModal({ open, gameId = 'global', onClose }: PatchNotesModalProps) {
  if (!open) return null;

  const entry =
    gameId === 'global' ? null : LAUNCHER_GAMES.find((g) => g.id === gameId) ?? null;
  const title = entry ? `${entry.title} — Yama Notları` : 'Oyun Merkezi — Güncelleme & Yama Notları';
  const notes = entry ? entry.patchNotes : GLOBAL_PATCH_NOTES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-[#111830] border-2 border-white/15 shadow-2xl text-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0 bg-[#0b1020]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center shrink-0">
              <ScrollText className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold truncate">
                  {title}
                </h2>
                <span className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-white/10 text-sky-300 tabular-nums shrink-0">
                  v{LAUNCHER_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {entry ? entry.meta : 'Tüm oyunlar için son yenilikler ve düzeltmeler'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col gap-6">
          <PatchNotesList notes={notes} />

          {entry && (
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-white mb-3">
                <HardDrive className="w-4 h-4 text-slate-300" />
                <span>Sistem Gereksinimleri</span>
              </div>
              <SystemRequirementsCard
                minimum={entry.systemRequirements.minimum}
                recommended={entry.systemRequirements.recommended}
              />
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-white/10 bg-[#0b1020] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-extrabold cursor-pointer"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
