import { Delete, Check } from 'lucide-react';
import type { InputMode } from '../types/game';
import { playTapSound } from '../utils/sound';

interface TouchKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  accent: 'blue' | 'red' | 'slate';
  inputMode: InputMode;
  soundEnabled: boolean;
  disabled?: boolean;
  compact?: boolean;
}

const ACCENT_STYLES = {
  blue: {
    display: 'bg-blue-50 border-blue-200 text-blue-950',
    submit: 'bg-blue-700 hover:bg-blue-800 border-blue-900 text-white',
    keyHover: 'hover:bg-blue-50 hover:border-blue-300',
  },
  red: {
    display: 'bg-red-50 border-red-200 text-red-950',
    submit: 'bg-red-600 hover:bg-red-700 border-red-800 text-white',
    keyHover: 'hover:bg-red-50 hover:border-red-300',
  },
  slate: {
    display: 'bg-slate-50 border-slate-300 text-slate-900',
    submit: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white',
    keyHover: 'hover:bg-slate-100 hover:border-slate-400',
  },
};

export function TouchKeypad({
  value,
  onChange,
  onSubmit,
  accent,
  inputMode,
  soundEnabled,
  disabled = false,
  compact = false,
}: TouchKeypadProps) {
  const styles = ACCENT_STYLES[accent];
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  const handleDigit = (d: string) => {
    if (disabled) return;
    if (value.replace('-', '').length >= 5) return;
    playTapSound(soundEnabled);
    onChange(value + d);
  };

  const handleToggleSign = () => {
    if (disabled) return;
    playTapSound(soundEnabled);
    if (value.startsWith('-')) {
      onChange(value.slice(1));
    } else {
      onChange('-' + value);
    }
  };

  const handleClear = () => {
    if (disabled || !value) return;
    playTapSound(soundEnabled);
    onChange(value.slice(0, -1));
  };

  const handleSubmit = () => {
    if (disabled || !value || value === '-') return;
    onSubmit();
  };

  const bindPress = (fn: () => void) =>
    inputMode === 'touch'
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
            e.preventDefault();
            fn();
          },
        }
      : {
          onClick: fn,
        };

  const keyHeight = compact ? 'h-12 sm:h-14 text-xl sm:text-2xl' : 'h-14 sm:h-16 text-2xl sm:text-3xl';

  return (
    <div className="smartboard-surface flex flex-col gap-2.5 w-full">
      <div
        className={`flex items-center justify-between px-4 rounded-xl border-2 font-mono tabular-nums font-bold tracking-wide ${styles.display} ${
          compact ? 'h-12 sm:h-14 text-2xl sm:text-3xl' : 'h-14 sm:h-16 text-3xl sm:text-4xl'
        }`}
        aria-live="polite"
      >
        <span className={value ? 'opacity-100' : 'opacity-30 text-xl sm:text-2xl font-sans font-semibold'}>
          {value ? value.replace('-', '−') : 'Cevabını yaz'}
        </span>
        {value && (
          <button
            type="button"
            disabled={disabled}
            {...bindPress(() => {
              playTapSound(soundEnabled);
              onChange('');
            })}
            className="text-xs font-sans font-semibold px-2.5 py-1 rounded-lg bg-white/80 text-slate-700 hover:bg-white border border-slate-200 cursor-pointer whitespace-nowrap"
          >
            Temizle
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            disabled={disabled}
            {...bindPress(() => handleDigit(d))}
            className={`tactile-key cursor-pointer rounded-xl border border-b-[3px] border-slate-200 bg-white font-display font-bold tabular-nums text-slate-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-50 ${keyHeight} ${
              inputMode === 'desktop' ? styles.keyHover : ''
            }`}
          >
            {d}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled}
          aria-label="Negatif veya pozitif işaret değiştir"
          {...bindPress(handleToggleSign)}
          className={`tactile-key cursor-pointer flex items-center justify-center rounded-xl border border-b-[3px] font-display font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-45 ${keyHeight} ${
            value.startsWith('-')
              ? 'border-amber-400 bg-amber-100 text-amber-950'
              : 'border-slate-300 bg-slate-100 text-slate-800'
          }`}
        >
          +/−
        </button>

        <button
          type="button"
          disabled={disabled}
          {...bindPress(() => handleDigit('0'))}
          className={`tactile-key cursor-pointer rounded-xl border border-b-[3px] border-slate-200 bg-white font-display font-bold tabular-nums text-slate-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-50 ${keyHeight} ${
            inputMode === 'desktop' ? styles.keyHover : ''
          }`}
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || !value}
          aria-label="Son rakamı sil"
          {...bindPress(handleClear)}
          className={`tactile-key cursor-pointer flex items-center justify-center gap-1 rounded-xl border border-b-[3px] border-slate-300 bg-slate-100 font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-45 ${keyHeight}`}
        >
          <Delete className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="text-sm sm:text-base font-sans">Sil</span>
        </button>
      </div>

      <button
        type="button"
        disabled={disabled || !value || value === '-'}
        aria-label="Cevabı gönder"
        {...bindPress(handleSubmit)}
        className={`tactile-key w-full cursor-pointer flex items-center justify-center gap-2 rounded-xl border-b-[3px] font-sans font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-45 ${styles.submit} ${
          compact ? 'h-12 sm:h-14 text-base sm:text-lg' : 'h-14 sm:h-16 text-lg sm:text-xl'
        }`}
      >
        <Check className="w-5 h-5 sm:w-6 sm:h-6" />
        <span>Gönder</span>
      </button>
    </div>
  );
}
