import { useEffect, useState } from 'react';
import { Sparkles, ScrollText, X } from 'lucide-react';
import type { RpgQuest } from '../../types/rpg';
import { WiseOldManSprite } from './CuteSprite';

interface ElderDialoguePanelProps {
  open: boolean;
  heroName: string;
  worldName: string;
  quest: RpgQuest;
  questReady: boolean;
  onClaim: () => void;
  onClose: () => void;
}

export function ElderDialoguePanel({
  open,
  heroName,
  worldName,
  quest,
  questReady,
  onClaim,
  onClose,
}: ElderDialoguePanelProps) {
  const fullText = questReady
    ? `Harikasın ${heroName}! ${worldName} diyarındaki görevini başarıyla tamamladın. Hadi ödülünü al ve yeni maceraya hazırlan!`
    : quest.description;

  const [typedLen, setTypedLen] = useState(0);

  useEffect(() => {
    if (!open) {
      setTypedLen(0);
      return;
    }
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(id);
          return fullText.length;
        }
        return prev + 2;
      });
    }, 26);
    return () => window.clearInterval(id);
  }, [open, fullText]);

  if (!open) return null;

  const isTalking = typedLen < fullText.length;
  const visibleText = fullText.slice(0, typedLen);
  const progressPct = Math.min(100, (quest.progress / Math.max(1, quest.targetCount)) * 100);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-5 flex justify-center pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label="Bilge Dede ile konuşma"
    >
      <div
        onClick={() => {
          if (isTalking) setTypedLen(fullText.length);
        }}
        className="pointer-events-auto animate-pop-in relative w-full max-w-3xl rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-6 cursor-pointer"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Kapat"
          className="absolute top-3 right-3 w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Animated Bilge Dede portrait with rising sparkles */}
        <div className="relative shrink-0 w-28 h-28 rounded-2xl bg-sky-100 border-2 border-blue-200 flex items-center justify-center overflow-hidden">
          <Sparkles
            className="animate-sparkle-rise absolute left-3 bottom-4 w-4 h-4 text-amber-500"
            style={{ animationDelay: '0ms' }}
          />
          <Sparkles
            className="animate-sparkle-rise absolute right-3 bottom-6 w-3.5 h-3.5 text-sky-500"
            style={{ animationDelay: '650ms' }}
          />
          <WiseOldManSprite size={92} talking={isTalking} waving={true} />
        </div>

        {/* Speech content */}
        <div className="flex-1 min-w-0 w-full pr-6">
          <div className="flex items-center gap-2 text-xs font-extrabold text-blue-800 uppercase tracking-wide">
            <ScrollText className="w-3.5 h-3.5" />
            <span>Bilge Dede · {quest.title}</span>
          </div>

          <p className="mt-2 min-h-[54px] font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
            {visibleText}
            {isTalking && (
              <span className="inline-block w-1.5 h-4 ml-1 bg-blue-600 align-middle" />
            )}
          </p>

          {/* Progress & Rewards */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
            <div className="flex items-center gap-2 min-w-[140px]">
              <div className="w-24 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    questReady ? 'bg-emerald-500' : 'bg-blue-600'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-slate-700">
                {quest.progress}/{quest.targetCount}
              </span>
            </div>
            <span className="text-amber-700">
              +{quest.xpReward} XP · +{quest.coinReward} Altın
              {quest.spReward > 0 ? ` · +${quest.spReward} YP` : ''}
            </span>
          </div>

          {/* Actions */}
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
            >
              Tamam
            </button>
            {questReady && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClaim();
                }}
                className="tactile-key px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-b-[3px] border-emerald-800 text-white text-sm font-extrabold cursor-pointer"
              >
                Ödülü Al ve Yeni Görev
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
