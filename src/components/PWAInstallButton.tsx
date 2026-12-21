import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="tactile-key flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 border-b-[3px] border-blue-900 px-4 py-2.5 text-sm font-bold text-white cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4" />
        <span>Bilgisayara / Tahtaya Kur</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Ana Ekrana Ekle</span>
        </button>
        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-lg font-bold text-slate-900">
                iPad / iPhone’a Ekle
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                1. Safari’de <strong>Paylaş</strong> simgesine dokun.
                <br />
                2. <strong>Ana Ekrana Ekle</strong> seçeneğini seç.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                Tamam
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
