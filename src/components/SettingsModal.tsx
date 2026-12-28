import { useState } from 'react';
import { X, Hand, Keyboard, Volume2, VolumeX, Type, Grid2X2, Calculator, Users, RotateCcw } from 'lucide-react';
import type { GameSettings } from '../types/game';
import { playTapSound } from '../utils/sound';
import { resetRpgHero } from '../utils/rpgStorage';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  const [confirmRpgReset, setConfirmRpgReset] = useState(false);
  const [rpgResetDone, setRpgResetDone] = useState(false);
  if (!open) return null;

  const update = (patch: Partial<GameSettings>) => {
    playTapSound(patch.soundEnabled ?? settings.soundEnabled);
    onChange({ ...settings, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 id="settings-title" className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Ayarlar
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Takım isimlerini, giriş yöntemini ve oyun deneyimini sınıfına göre özelleştir.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Ayarları kapat"
            className="flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-6 pt-6">
          {/* 1. INPUT MODE SELECTION */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-bold text-slate-900">Giriş Yöntemi</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => update({ inputMode: 'touch' })}
                className={`tactile-key flex items-start gap-3.5 rounded-2xl border-2 p-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  settings.inputMode === 'touch'
                    ? 'border-blue-700 bg-blue-50 text-blue-950'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-11 h-11 rounded-xl shrink-0 ${
                    settings.inputMode === 'touch' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Hand className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display font-bold text-base">Akıllı Tahta (Dokunmatik)</div>
                  <div className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Fare ve klavye gerektirmez. Büyük tuşlar ve aynı anda çift dokunuş desteği aktiftir.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => update({ inputMode: 'desktop' })}
                className={`tactile-key flex items-start gap-3.5 rounded-2xl border-2 p-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  settings.inputMode === 'desktop'
                    ? 'border-blue-700 bg-blue-50 text-blue-950'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-11 h-11 rounded-xl shrink-0 ${
                    settings.inputMode === 'desktop' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Keyboard className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display font-bold text-base">Fare ve Klavye</div>
                  <div className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Bilgisayar için fare vurgusu, kısayol tuşları ve klavyeden sayı girişi açılır.
                  </div>
                </div>
              </button>
            </div>

            {settings.inputMode === 'desktop' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 leading-relaxed">
                <div className="font-bold text-slate-900 mb-1">Aktif Klavye Kısayolları</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                  <div>
                    <strong>Halat Çekme:</strong> Mavi <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">A S D F</kbd>, Kırmızı <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">← ↑ ↓ →</kbd>
                  </div>
                  <div>
                    <strong>Hızlı Bas:</strong> Mavi zil <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">A</kbd>, Kırmızı zil <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">L</kbd>, şık <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">1–4</kbd>
                  </div>
                  <div>
                    <strong>XOX Matematik:</strong> Kare <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">1–9</kbd>, şık <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">1–4</kbd>
                  </div>
                  <div>
                    <strong>Doğru / Yanlış:</strong> <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">← / A</kbd> Doğru, <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono">→ / D</kbd> Yanlış
                  </div>
                </div>
              </div>
            )}
          </fieldset>

          {/* 2. TEAM NAMES */}
          <fieldset className="flex flex-col gap-3">
            <legend className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Users className="w-4 h-4 text-slate-600" />
              <span>Takım İsimleri</span>
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-blue-800">Mavi Takım Adı</span>
                <input
                  type="text"
                  maxLength={20}
                  value={settings.teamBlueName}
                  onChange={(e) => onChange({ ...settings, teamBlueName: e.target.value })}
                  placeholder="Mavi Takım"
                  className="h-11 rounded-xl border border-blue-200 bg-blue-50/40 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-red-800">Kırmızı Takım Adı</span>
                <input
                  type="text"
                  maxLength={20}
                  value={settings.teamRedName}
                  onChange={(e) => onChange({ ...settings, teamRedName: e.target.value })}
                  placeholder="Kırmızı Takım"
                  className="h-11 rounded-xl border border-red-200 bg-red-50/40 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-red-600 focus:bg-white"
                />
              </label>
            </div>
          </fieldset>

          {/* 3. ANSWER MODE */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-bold text-slate-900">Cevap Türü (Halat Çekme ve Hızlı Çöz)</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => update({ answerMode: 'multiple' })}
                className={`tactile-key flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left cursor-pointer ${
                  settings.answerMode === 'multiple'
                    ? 'border-blue-700 bg-blue-50 text-blue-950 font-bold'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <Grid2X2 className="w-5 h-5 shrink-0" />
                <span>Çoktan Seçmeli (4 Şık)</span>
              </button>

              <button
                type="button"
                onClick={() => update({ answerMode: 'keypad' })}
                className={`tactile-key flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left cursor-pointer ${
                  settings.answerMode === 'keypad'
                    ? 'border-blue-700 bg-blue-50 text-blue-950 font-bold'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <Calculator className="w-5 h-5 shrink-0" />
                <span>Sayı Tuş Takımı (Yazmalı)</span>
              </button>
            </div>
          </fieldset>

          {/* 4. ROUND DURATION & TUG TARGET */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-bold text-slate-900">Süreli Mod Süresi</span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
                {([60, 90, 120] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => update({ roundDuration: sec })}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold tabular-nums cursor-pointer transition-colors ${
                      settings.roundDuration === sec
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sec} sn
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-bold text-slate-900">Halat Çekme Hedefi</span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
                {([5, 7, 9] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => update({ tugTarget: t })}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold tabular-nums cursor-pointer transition-colors ${
                      settings.tugTarget === t
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t} fark
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-bold text-slate-900">
              Öğretmen Soru Süresi (Her soru için hız sınırı)
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
              {([0, 10, 15, 20, 30] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => update({ questionTimerSec: sec })}
                  className={`flex-1 min-w-[68px] py-2.5 rounded-lg text-sm font-bold tabular-nums cursor-pointer transition-colors ${
                    settings.questionTimerSec === sec
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sec === 0 ? 'Sınırsız' : `${sec} sn`}
                </button>
              ))}
            </div>
          </div>

          {/* 5. TOGGLES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => update({ soundEnabled: !settings.soundEnabled })}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                {settings.soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-blue-700" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-400" />
                )}
                <span className="text-sm font-semibold text-slate-900">Ses Efektleri</span>
              </div>
              <span className={`text-xs font-bold ${settings.soundEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
                {settings.soundEnabled ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => update({ boardLargeText: !settings.boardLargeText })}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Type className={`w-5 h-5 ${settings.boardLargeText ? 'text-blue-700' : 'text-slate-500'}`} />
                <span className="text-sm font-semibold text-slate-900">Büyük Tahta Yazısı</span>
              </div>
              <span className={`text-xs font-bold ${settings.boardLargeText ? 'text-emerald-700' : 'text-slate-500'}`}>
                {settings.boardLargeText ? 'Açık' : 'Kapalı'}
              </span>
            </button>
          </div>

          {/* 5b. MOUSE / CAMERA SENSITIVITY */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">Fare &amp; Kamera Hassasiyeti</div>
                <div className="text-xs text-slate-600">
                  1. Şahıs (fare kilitli) ve 3. Şahıs kamera dönüş hızı.
                </div>
              </div>
              <span className="font-mono text-sm font-extrabold text-indigo-700 tabular-nums">
                {(settings.mouseSensitivity ?? 1).toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.1}
              value={settings.mouseSensitivity ?? 1}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: Number(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Yavaş', val: 0.5 },
                { label: 'Normal', val: 1.0 },
                { label: 'Hızlı', val: 1.8 },
                { label: 'Pro', val: 2.6 },
              ].map((p) => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => update({ mouseSensitivity: p.val })}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                    Math.abs((settings.mouseSensitivity ?? 1) - p.val) < 0.08
                      ? 'bg-indigo-600 border-indigo-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* 6. SAYI KRALLIĞI SAVE RESET */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-slate-900">Sayı Krallığı 3D Kaydı</div>
                <div className="text-xs text-slate-600">
                  Karakter, seviye, altın ve 15 dünya ilerlemen otomatik kaydedilir.
                </div>
              </div>
              {rpgResetDone ? (
                <span className="text-xs font-extrabold text-emerald-700">Sıfırlandı!</span>
              ) : !confirmRpgReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmRpgReset(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-bold text-red-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Kaydı Sıfırla</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmRpgReset(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetRpgHero();
                      setConfirmRpgReset(false);
                      setRpgResetDone(true);
                      playTapSound(settings.soundEnabled);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
                  >
                    Evet, Sıfırla
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-7 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Tamam, Kaydet
          </button>
        </div>
      </div>
    </div>
  );
}
