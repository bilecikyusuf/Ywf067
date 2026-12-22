import { X, Trash2, Trophy } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  MODE_LABELS,
  getTopicLabel,
  type HighScoreEntry,
} from '../types/game';
import { getGradeLabel } from '../types/curriculum';

interface ScoresModalProps {
  open: boolean;
  scores: HighScoreEntry[];
  onClear: () => void;
  onClose: () => void;
}

export function ScoresModal({ open, scores, onClear, onClose }: ScoresModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scores-title"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-600" />
            <h2 id="scores-title" className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Yüksek Skorlar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pt-5">
          {scores.length === 0 ? (
            <div className="py-12 text-center text-slate-600">
              <p className="font-display font-bold text-lg text-slate-900">Henüz kayıtlı skor yok</p>
              <p className="mt-1 text-sm">Bir oyun tamamladığında sonuçlar otomatik olarak bu tabloda saklanır.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Sıra</th>
                    <th className="py-2.5 pr-3">Oyun</th>
                    <th className="py-2.5 pr-3">Konu · Zorluk</th>
                    <th className="py-2.5 pr-3 text-right">Doğruluk</th>
                    <th className="py-2.5 text-right">Puan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {scores.map((entry, idx) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono font-bold tabular-nums text-slate-500">
                        {idx + 1}.
                      </td>
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {MODE_LABELS[entry.mode].title}
                        {entry.winner && (
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            · {entry.winner}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-slate-600">
                        {entry.grade !== undefined ? `${getGradeLabel(entry.grade)} · ` : ''}
                        {entry.unitSummary ?? getTopicLabel(entry.grade ?? 7, entry.topic)} · {DIFFICULTY_LABELS[entry.difficulty]}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700">
                        %{entry.accuracy}
                      </td>
                      <td className="py-3 text-right font-display font-extrabold tabular-nums text-slate-900">
                        {entry.score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-7 pt-5 border-t border-slate-200 flex items-center justify-between gap-4">
          {scores.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Tabloyu Temizle</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
