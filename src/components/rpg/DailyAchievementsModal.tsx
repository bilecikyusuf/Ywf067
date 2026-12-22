import { X, Check, Trophy, CalendarCheck, Coins } from 'lucide-react';
import { ACHIEVEMENTS, type RpgHeroSave } from '../../types/rpg';
import { useState } from 'react';

interface DailyAchievementsModalProps {
  open: boolean;
  hero: RpgHeroSave;
  onClaimDaily: (questId: string) => void;
  onClaimAchievement: (achId: string) => void;
  onClose: () => void;
}

export function DailyAchievementsModal({
  open,
  hero,
  onClaimDaily,
  onClaimAchievement,
  onClose,
}: DailyAchievementsModalProps) {
  const [tab, setTab] = useState<'daily' | 'ach'>('daily');
  if (!open) return null;

  const readyDailyCount = hero.dailyQuests.filter(
    (q) => !q.claimed && q.progress >= q.target
  ).length;
  const readyAchCount = ACHIEVEMENTS.filter(
    (a) => !hero.claimedAchievements.includes(a.id) && a.check(hero)
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Günlük Görevler ve Başarımlar"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Görevler ve Başarımlar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
              tab === 'daily' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <CalendarCheck className="w-4 h-4 text-blue-700" />
            <span>Günlük{readyDailyCount > 0 ? ` (${readyDailyCount})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ach')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
              tab === 'ach' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>Başarımlar{readyAchCount > 0 ? ` (${readyAchCount})` : ''}</span>
          </button>
        </div>

        {tab === 'daily' ? (
          <div className="mt-4 flex flex-col gap-3">
            {hero.dailyQuests.map((dq) => {
              const ready = dq.progress >= dq.target;
              const pct = Math.min(100, (dq.progress / Math.max(1, dq.target)) * 100);
              return (
                <div
                  key={dq.id}
                  className={`rounded-2xl border-2 p-4 flex flex-col gap-2 ${
                    dq.claimed
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : ready
                      ? 'border-amber-400 bg-amber-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-display font-bold text-base text-slate-900">
                      {dq.title}
                    </div>
                    <div className="text-xs font-extrabold text-amber-700 whitespace-nowrap tabular-nums">
                      +{dq.xpReward} XP · +{dq.coinReward} Altın
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full transition-all ${ready ? 'bg-emerald-500' : 'bg-blue-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600 tabular-nums">
                      {Math.min(dq.progress, dq.target)}/{dq.target}
                    </span>
                    {dq.claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                        <Check className="w-4 h-4" />
                        Alındı
                      </span>
                    ) : ready ? (
                      <button
                        type="button"
                        onClick={() => onClaimDaily(dq.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Al
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-slate-500 pt-1">
              Günlük görevler her gün otomatik olarak yenilenir.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = ach.check(hero);
              const claimed = hero.claimedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-3 ${
                    claimed
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : unlocked
                      ? 'border-amber-400 bg-amber-50/40'
                      : 'border-slate-200 bg-white opacity-75'
                  }`}
                >
                  <div>
                    <div className="font-display font-bold text-base text-slate-900">
                      {ach.title}
                    </div>
                    <div className="text-xs text-slate-600">{ach.description}</div>
                  </div>
                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 shrink-0">
                      <Check className="w-4 h-4" />
                      Tamam
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onClaimAchievement(ach.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer shrink-0 tabular-nums"
                    >
                      <Coins className="w-3.5 h-3.5" />+{ach.coinReward} Al
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-slate-400 tabular-nums shrink-0">
                      +{ach.coinReward} Altın
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
