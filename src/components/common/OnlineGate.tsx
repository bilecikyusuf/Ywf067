import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { LAUNCHER_BRAND } from '../../types/launcher';

interface OnlineGateProps {
  children: ReactNode;
}

/**
 * Enforces an active internet connection before accessing NovaPlay & online games.
 * Checks navigator.onLine plus real online/offline events.
 */
export function OnlineGate({ children }: OnlineGateProps) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const retryConnection = async () => {
    setChecking(true);
    try {
      if (!navigator.onLine) {
        setIsOnline(false);
        return;
      }
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const res = await fetch('/api/health', { cache: 'no-store' });
        setIsOnline(res.ok);
      } else {
        setIsOnline(navigator.onLine);
      }
    } catch {
      setIsOnline(navigator.onLine);
    } finally {
      setChecking(false);
    }
  };

  if (!isOnline) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#070a15] text-white p-6">
        <div className="w-full max-w-md rounded-3xl bg-[#111830] border-2 border-rose-500/40 p-8 text-center shadow-2xl flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-400">
            <WifiOff className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            İnternet Bağlantısı Gerekli
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {LAUNCHER_BRAND} ve tüm çevrimiçi oyunlar internet bağlantısı olmadan açılamaz. Arkadaşlarını ve sunucuları görebilmek için bağlantını kontrol edip tekrar dene.
          </p>
          <button
            type="button"
            disabled={checking}
            onClick={() => void retryConnection()}
            className="mt-2 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-600 border-b-4 border-sky-800 text-white font-display font-extrabold text-base cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Kontrol Ediliyor...' : 'Tekrar Dene'}</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
