import { useState } from 'react';
import {
  Cloud,
  Coins,
  Compass,
  Crown,
  Feather,
  FlaskConical,
  Gauge,
  Ghost,
  Lock,
  LogOut,
  MapPin,
  Navigation,
  PawPrint,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import { isLocalAccountMode, type AppAuthUser } from '../../lib/appAuth';
import {
  PETS,
  PLAYER_SKILLS,
  POTIONS,
  RPG_WORLDS,
  SHOP_ITEMS,
  type RpgHeroSave,
} from '../../types/rpg';

function ModalShell({
  title,
  subtitle,
  icon,
  accentClass = 'bg-indigo-600',
  maxWidth = 'max-w-2xl',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accentClass?: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`animate-pop-in w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-3xl bg-white border-2 border-slate-200 shadow-2xl flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 rounded-t-3xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl ${accentClass} text-white flex items-center justify-center shrink-0 shadow`}>
              {icon}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 truncate leading-tight">
                {title}
              </h2>
              {subtitle && <p className="text-xs font-semibold text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-10 h-10 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 sm:p-6 flex flex-col gap-5">{children}</div>
      </div>
    </div>
  );
}

// ============================================================================
// 1. SAYI KRALLIGI 3D ACCOUNT MODAL (Zero Google, Zero Firebase, Zero 2FA)
// ============================================================================
export function RpgAccountModal({
  user,
  hero,
  isAdmin,
  cloudStatus,
  authBusy,
  authError,
  onClearError,
  onLoginAsGuest,
  onLogin,
  onRegister,
  onLogout,
  onOpenAdmin,
  onClose,
}: {
  user: AppAuthUser | null;
  hero: RpgHeroSave;
  isAdmin: boolean;
  cloudStatus: 'local' | 'syncing' | 'synced' | 'error';
  authBusy: boolean;
  authError: string | null;
  onClearError: () => void;
  onLoginAsGuest: (nickname: string) => Promise<boolean>;
  onLogin: (identifier: string, password: string) => Promise<boolean>;
  onRegister: (identifier: string, password: string) => Promise<boolean>;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'guest' | 'login' | 'register'>('guest');
  const [nickname, setNickname] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'guest') {
      const ok = await onLoginAsGuest(nickname);
      if (ok) onClose();
      return;
    }
    const ok =
      mode === 'register'
        ? await onRegister(username, password)
        : await onLogin(username, password);
    if (ok) onClose();
  };

  return (
    <ModalShell
      title="Hesap & Bulut Kaydı"
      subtitle={
        isLocalAccountMode()
          ? 'Uygulama İçi Hesap (Çevrimdışı da çalışır)'
          : 'Sayı Krallığı 3D · Google yok, 2FA yok!'
      }
      icon={<UserIcon className="w-6 h-6" />}
      accentClass="bg-blue-700"
      maxWidth="max-w-lg"
      onClose={onClose}
    >
      {user ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                <Cloud className="w-4 h-4" />
                <span>
                  {user.isAnonymous
                    ? 'İsimle Hızlı Giriş'
                    : isLocalAccountMode()
                    ? 'Cihaza Kaydedildi (Çevrimdışı Hazır)'
                    : cloudStatus === 'synced'
                    ? 'Buluta Kaydedildi'
                    : cloudStatus === 'syncing'
                    ? 'Eşitleniyor...'
                    : cloudStatus === 'error'
                    ? 'Eşitleme Hatası (Yerel Korundu)'
                    : 'Hesap Bağlı'}
                </span>
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 truncate">
                {user.displayName || hero.name}
              </div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">
                Sv.{hero.level} · {hero.coins} Altın · {hero.skillPoints} YP · Dünya {hero.currentWorld}/{hero.unlockedWorld}
              </div>
            </div>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 text-slate-900 text-xs font-black shrink-0">
                <Crown className="w-3.5 h-3.5" />
                Kurucu · Ywf067
              </span>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 border-b-4 border-amber-700 text-slate-950 font-display text-lg font-extrabold cursor-pointer"
            >
              <Shield className="w-5 h-5" />
              <span>Kurucu Panelini Aç (Ywf067)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-2xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setMode('guest');
                onClearError();
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                mode === 'guest' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              İsimle Gir
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                onClearError();
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                onClearError();
              }}
              className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Hesap Aç
            </button>
          </div>

          {authError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm font-semibold text-red-700">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {mode === 'guest' ? (
              <>
                <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                  Hesap açmadan sadece ismini yaz, hemen 3D krallığa ve çevrimiçi odalara gir!
                </p>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-extrabold text-slate-700">Oyuncu İsmi</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={24}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Örn: Ahmet veya Elif"
                    className="h-12 rounded-xl border-2 border-slate-300 px-4 text-base font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </label>
                <button
                  type="submit"
                  disabled={authBusy || nickname.trim().length < 2}
                  className="tactile-key w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {authBusy ? 'Giriliyor...' : 'Hızlı Gir ve Oyna'}
                </button>
              </>
            ) : (
              <>
                {mode === 'register' && (
                  <p className="text-[11px] font-semibold text-slate-600">
                    Firebase veya 2FA yok! Şifren güvenli şekilde saklanır. İlk <strong>Ywf067</strong> hesabı tek Kurucu olur.
                  </p>
                )}
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-extrabold text-slate-700">Kullanıcı Adı veya E-posta</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={mode === 'login' ? 'Örn: ornek@gmail.com veya oyuncu1' : 'Örn: ornek@gmail.com'}
                    className="h-12 rounded-xl border-2 border-slate-300 px-4 text-base font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-extrabold text-slate-700">Şifre (en az 6 karakter)</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="h-12 rounded-xl border-2 border-slate-300 px-4 text-base font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </label>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="tactile-key w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-4 border-indigo-900 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {authBusy ? 'İşleniyor...' : mode === 'register' ? 'Hesap Oluştur' : 'Şifre ile Gir'}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </ModalShell>
  );
}

// ============================================================================
// 2. SAYI KRALLIGI 3D KURUCU PANELI (Strictly Ywf067 Only!)
// ============================================================================
export function RpgAdminModal({
  isAdmin,
  hero,
  flyMode,
  speedMult,
  noclip,
  onToggleFly,
  onSetSpeedMult,
  onToggleNoclip,
  onTeleport,
  onAddStats,
  onSetStats,
  onUnlockAllWorlds,
  onUnlockAllItems,
  onUnlockAllPets,
  onUnlockAllSkills,
  onGrantPotions,
  onRespawnEnemies,
  onTravelWorld,
  onClose,
}: {
  isAdmin: boolean;
  hero: RpgHeroSave;
  flyMode: boolean;
  speedMult: 1 | 2 | 4 | 8;
  noclip: boolean;
  onToggleFly: () => void;
  onSetSpeedMult: (m: 1 | 2 | 4 | 8) => void;
  onToggleNoclip: () => void;
  onTeleport: (x: number, z: number, label: string, y?: number) => void;
  onAddStats: (delta: { coins?: number; level?: number; skillPoints?: number; unlockedWorld?: number }) => void;
  onSetStats: (patch: { coins?: number; level?: number; skillPoints?: number; unlockedWorld?: number }) => void;
  onUnlockAllWorlds: () => void;
  onUnlockAllItems: () => void;
  onUnlockAllPets: () => void;
  onUnlockAllSkills: () => void;
  onGrantPotions: () => void;
  onRespawnEnemies: () => void;
  onTravelWorld: (worldId: number) => void;
  onClose: () => void;
}) {
  const [coinAmt, setCoinAmt] = useState('5000');
  const [levelAmt, setLevelAmt] = useState('5');
  const [spAmt, setSpAmt] = useState('10');
  const [worldAmt, setWorldAmt] = useState(String(RPG_WORLDS.length));
  const [tpX, setTpX] = useState('0');
  const [tpY, setTpY] = useState('12');
  const [tpZ, setTpZ] = useState('0');

  const num = (v: string, max = 1_000_000) => {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(n, max);
  };

  return (
    <ModalShell
      title="Kurucu Paneli · Ywf067"
      subtitle="Sayı Krallığı 3D · Uçma, ışınlanma ve sınırsız test araçları"
      icon={<Crown className="w-6 h-6" />}
      accentClass="bg-purple-700"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      {!isAdmin ? (
        <div className="rounded-2xl bg-slate-100 border-2 border-slate-200 p-6 text-center flex flex-col items-center gap-3">
          <Lock className="w-10 h-10 text-slate-400" />
          <div className="font-display text-xl font-extrabold text-slate-800">
            Bu panel yalnızca Kurucu (Ywf067) hesabına açıktır.
          </div>
          <p className="text-sm font-semibold text-slate-600">
            Devam etmek için Hesap menüsünden <strong>Ywf067</strong> hesabınla giriş yap.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Live Hero Snapshot */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3">
              <div className="text-[11px] font-bold text-amber-800">Altın</div>
              <div className="font-display text-xl font-extrabold text-amber-950 tabular-nums">{hero.coins}</div>
            </div>
            <div className="rounded-2xl bg-blue-50 border border-blue-200 p-3">
              <div className="text-[11px] font-bold text-blue-800">Seviye</div>
              <div className="font-display text-xl font-extrabold text-blue-950 tabular-nums">{hero.level}</div>
            </div>
            <div className="rounded-2xl bg-purple-50 border border-purple-200 p-3">
              <div className="text-[11px] font-bold text-purple-800">Yetenek Puanı</div>
              <div className="font-display text-xl font-extrabold text-purple-950 tabular-nums">{hero.skillPoints}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
              <div className="text-[11px] font-bold text-emerald-800">Açık Dünya</div>
              <div className="font-display text-xl font-extrabold text-emerald-950 tabular-nums">{hero.unlockedWorld}/{RPG_WORLDS.length}</div>
            </div>
          </div>

          {/* 1. Fly, Speed, NoClip */}
          <section className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-sky-900">
              <Feather className="w-4 h-4" />
              <span>Uçma, Hız ve Serbest Geçiş (Kısayol: G)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleFly}
                className={`py-2.5 px-3 rounded-xl border-b-[3px] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  flyMode
                    ? 'bg-sky-600 border-sky-900 text-white'
                    : 'bg-white border-sky-300 text-sky-900 hover:bg-sky-100'
                }`}
              >
                <Feather className="w-4 h-4" />
                <span>{flyMode ? 'Uçma Modu: AÇIK' : 'Uçma Modu: KAPALI'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleNoclip}
                className={`py-2.5 px-3 rounded-xl border-b-[3px] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  noclip
                    ? 'bg-indigo-600 border-indigo-900 text-white'
                    : 'bg-white border-indigo-300 text-indigo-900 hover:bg-indigo-100'
                }`}
              >
                <Ghost className="w-4 h-4" />
                <span>{noclip ? 'Sınır Dışı: AÇIK' : 'Sınır Dışı: KAPALI'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-700 mr-1">
                <Gauge className="w-4 h-4" />
                Hız:
              </span>
              {([1, 2, 4, 8] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSetSpeedMult(m)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                    speedMult === m
                      ? 'bg-purple-700 text-white shadow'
                      : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {m}x
                </button>
              ))}
              <span className="text-[11px] font-semibold text-slate-600">
                Uçarken: Space/E yukarı · Q/C aşağı
              </span>
            </div>
          </section>

          {/* 2. Quick & Custom Teleport */}
          <section className="rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-indigo-950">
              <Navigation className="w-4 h-4" />
              <span>Anında Işınlan</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: 'Bilge Dede', x: -6, z: -2.5, y: 0 },
                { label: 'Dükkan', x: -6, z: 6.2, y: 0 },
                { label: 'Portal', x: -0.5, z: -9, y: 0 },
                { label: 'Kulübe', x: -10.5, z: -5.5, y: 0 },
                { label: 'Gökyüzü (Y=18)', x: 0, z: 0, y: 18 },
                { label: 'Merkez (0,0)', x: 0, z: 0, y: 0 },
              ].map((loc) => (
                <button
                  key={loc.label}
                  type="button"
                  onClick={() => {
                    onTeleport(loc.x, loc.z, loc.label, loc.y);
                    onClose();
                  }}
                  className="py-2 px-2.5 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">{loc.label}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <input
                type="number"
                value={tpX}
                onChange={(e) => setTpX(e.target.value)}
                placeholder="X"
                className="w-18 h-9 rounded-lg border border-indigo-300 bg-white px-2 text-xs font-bold text-slate-900"
              />
              <input
                type="number"
                value={tpY}
                onChange={(e) => setTpY(e.target.value)}
                placeholder="Y"
                className="w-18 h-9 rounded-lg border border-indigo-300 bg-white px-2 text-xs font-bold text-slate-900"
              />
              <input
                type="number"
                value={tpZ}
                onChange={(e) => setTpZ(e.target.value)}
                placeholder="Z"
                className="w-18 h-9 rounded-lg border border-indigo-300 bg-white px-2 text-xs font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  onTeleport(Number(tpX) || 0, Number(tpZ) || 0, `(${tpX}, ${tpY}, ${tpZ})`, Number(tpY) || 0);
                  onClose();
                }}
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Koordinata Git
              </button>
            </div>
          </section>

          {/* 3. Custom + Ekle / = Yap Values */}
          <section className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
              <Zap className="w-4 h-4" />
              <span>Özel Altın, Seviye, Yetenek Puanı & Dünya</span>
            </div>
            {[
              {
                label: 'Altın',
                val: coinAmt,
                setVal: setCoinAmt,
                onAdd: () => onAddStats({ coins: num(coinAmt, 9_999_999) }),
                onSet: () => onSetStats({ coins: num(coinAmt, 9_999_999) }),
              },
              {
                label: 'Seviye',
                val: levelAmt,
                setVal: setLevelAmt,
                onAdd: () => onAddStats({ level: num(levelAmt, 999) }),
                onSet: () => onSetStats({ level: Math.max(1, num(levelAmt, 999)) }),
              },
              {
                label: 'Yetenek P.',
                val: spAmt,
                setVal: setSpAmt,
                onAdd: () => onAddStats({ skillPoints: num(spAmt, 9999) }),
                onSet: () => onSetStats({ skillPoints: num(spAmt, 9999) }),
              },
              {
                label: 'Açık Dünya',
                val: worldAmt,
                setVal: setWorldAmt,
                onAdd: () => onAddStats({ unlockedWorld: num(worldAmt, RPG_WORLDS.length) }),
                onSet: () => onSetStats({ unlockedWorld: Math.max(1, Math.min(RPG_WORLDS.length, num(worldAmt, RPG_WORLDS.length))) }),
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2">
                <span className="w-24 text-xs font-extrabold text-slate-800 shrink-0">{row.label}</span>
                <input
                  type="number"
                  value={row.val}
                  onChange={(e) => row.setVal(e.target.value)}
                  className="flex-1 min-w-0 h-9 rounded-lg border border-amber-300 bg-white px-2.5 text-sm font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={row.onAdd}
                  className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  + Ekle
                </button>
                <button
                  type="button"
                  onClick={row.onSet}
                  className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                >
                  = Yap
                </button>
              </div>
            ))}
          </section>

          {/* 4. One-Click Founder Unlocks */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onAddStats({ coins: 10000, skillPoints: 20 })}
              className="py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 border-b-4 border-amber-700 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>+10.000 Altın & +20 YP</span>
            </button>
            <button
              type="button"
              onClick={onUnlockAllWorlds}
              className="py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 border-b-4 border-sky-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>{RPG_WORLDS.length} Dünyayı Birden Aç</span>
            </button>
            <button
              type="button"
              onClick={onUnlockAllItems}
              className="py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 border-b-4 border-rose-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Tüm Eşyaları Aç ({SHOP_ITEMS.length})</span>
            </button>
            <button
              type="button"
              onClick={onUnlockAllPets}
              className="py-3 px-4 rounded-2xl bg-pink-600 hover:bg-pink-700 border-b-4 border-pink-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <PawPrint className="w-4 h-4" />
              <span>Tüm Petleri Aç ({PETS.length})</span>
            </button>
            <button
              type="button"
              onClick={onUnlockAllSkills}
              className="py-3 px-4 rounded-2xl bg-purple-700 hover:bg-purple-800 border-b-4 border-purple-950 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Tüm Yetenekleri Aç ({PLAYER_SKILLS.length})</span>
            </button>
            <button
              type="button"
              onClick={onGrantPotions}
              className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FlaskConical className="w-4 h-4" />
              <span>Tüm İksirlerden +10 ({POTIONS.length})</span>
            </button>
          </section>

          <button
            type="button"
            onClick={onRespawnEnemies}
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Bu Dünyadaki Düşmanları Yeniden Doğur</span>
          </button>

          {/* 5. Instant 100-World Jump Grid */}
          <section className="flex flex-col gap-2">
            <div className="text-xs font-extrabold text-slate-600">Hızlı Dünya Işınlayıcı (1–{RPG_WORLDS.length})</div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {RPG_WORLDS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    onTravelWorld(w.id);
                    onClose();
                  }}
                  className={`py-2 px-2 rounded-xl text-[11px] font-extrabold truncate cursor-pointer border ${
                    hero.currentWorld === w.id
                      ? 'bg-sky-600 border-sky-800 text-white'
                      : 'bg-slate-50 hover:bg-sky-50 border-slate-200 text-slate-800'
                  }`}
                  title={w.name}
                >
                  {w.id}. {w.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </ModalShell>
  );
}
