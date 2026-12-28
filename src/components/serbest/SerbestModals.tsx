import { useMemo, useState } from 'react';
import {
  BedDouble,
  Car,
  Check,
  Cloud,
  Coins,
  Crown,
  Feather,
  Flame,
  Gauge,
  Ghost,
  Hammer,
  Home,
  Lock,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Palette,
  ScrollText,
  Search,
  Shield,
  Shirt,
  Sparkles,
  Sun,
  Sunrise,
  Trophy,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import type { AppAuthUser } from '../../lib/appAuth';
import {
  CAR_CATALOG,
  HOUSE_COLOR_PRESETS,
  OUTFIT_CATALOG,
  OUTFIT_CATEGORIES,
  ROOF_COLOR_PRESETS,
  SERBEST_QUESTS,
  SUBJECT_LIST,
  getDistrictDef,
  getSubjectQuizQuestion,
  type OutfitCategory,
  type SubjectId,
  type SubjectQuestion,
} from '../../data/serbestCatalog';
import type { FloorStyle, SerbestSaveData } from '../../hooks/useSerbestState';

export type BuildingKind = 'ev' | 'okul' | 'belediye' | 'galeri' | 'moda' | 'yonetici';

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
// 1. ACCOUNT MODAL (Username+Password Cross-Device PC <-> Smartboard + Google)
// ============================================================================
export function AccountModal({
  user,
  save,
  isAdmin,
  cloudStatus,
  authBusy,
  authError,
  onLoginAsGuest,
  onRegister,
  onLogin,
  onLogout,
  onOpenAdmin,
  onClearError,
  onClose,
}: {
  user: AppAuthUser | null;
  save: SerbestSaveData;
  isAdmin: boolean;
  cloudStatus: 'local' | 'syncing' | 'synced' | 'error';
  authBusy: boolean;
  authError: string | null;
  emailProviderDisabled?: boolean;
  onClearError?: () => void;
  onLoginAsGuest?: (nickname: string) => Promise<boolean>;
  onRegister: (identifier: string, password: string) => Promise<boolean>;
  onLogin: (identifier: string, password: string) => Promise<boolean>;
  onLinkPassword?: (password: string) => Promise<{ ok: boolean; msg: string }>;
  onSendVerification?: () => Promise<string>;
  onRefreshAuth?: () => Promise<boolean>;
  onGoogleLogin?: () => void;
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
      const ok = await onLoginAsGuest?.(nickname);
      if (ok) onClose();
      return;
    }
    const ok = mode === 'register'
      ? await onRegister(username, password)
      : await onLogin(username, password);
    if (ok) onClose();
  };

  return (
    <ModalShell
      title="Hesap & Özel Ev"
      subtitle="Google yok, Firebase yok, 2FA yok!"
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
                    : cloudStatus === 'synced'
                    ? 'Buluta Kaydedildi'
                    : cloudStatus === 'syncing'
                    ? 'Eşitleniyor...'
                    : 'Hesap Bağlı'}
                </span>
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 truncate">
                {user.displayName || save.username}
              </div>
              <div className="text-xs font-semibold text-slate-600 mt-0.5">
                Sv.{save.level} · {save.houseName} · {save.ownedOutfits.length} kıyafet · {save.unlockedDistrict} bölge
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
                onClearError?.();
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
                onClearError?.();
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
                onClearError?.();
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
                  Hesap açmadan sadece ismini yaz, hemen oyuna ve odalara gir!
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
                    Firebase veya 2FA yok! Şifren güvenli şekilde şifrelenerek saklanır. İlk <strong>Ywf067</strong> hesabı tek Kurucu olur.
                  </p>
                )}
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-extrabold text-slate-700">
                    {mode === 'login' ? 'Kullanıcı Adı veya E-posta' : 'Kullanıcı Adı veya E-posta'}
                  </span>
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
// 2. WARDROBE MODAL (300 Outfits!)
// ============================================================================
export function WardrobeModal({
  save,
  onSelect,
  onClose,
}: {
  save: SerbestSaveData;
  onSelect: (id: string) => 'equipped' | 'bought' | 'insufficient';
  onClose: () => void;
}) {
  const [cat, setCat] = useState<OutfitCategory | 'all'>('all');
  const [q, setQ] = useState('');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return OUTFIT_CATALOG.filter((o) => {
      if (cat !== 'all' && o.category !== cat) return false;
      if (onlyOwned && !save.ownedOutfits.includes(o.id)) return false;
      if (queryLower && !o.name.toLowerCase().includes(queryLower) && !o.categoryLabel.toLowerCase().includes(queryLower)) {
        return false;
      }
      return true;
    });
  }, [cat, onlyOwned, q, save.ownedOutfits]);

  const rarityStyle: Record<string, string> = {
    Sıradan: 'bg-slate-100 text-slate-700',
    Nadir: 'bg-sky-100 text-sky-800',
    Destansı: 'bg-purple-100 text-purple-800',
    Efsanevi: 'bg-amber-100 text-amber-900',
  };

  return (
    <ModalShell
      title={`Giyim Dolabı (${OUTFIT_CATALOG.length} Kıyafet)`}
      subtitle={`Sahip olunan: ${save.ownedOutfits.length}/${OUTFIT_CATALOG.length} · Altın: ${save.coins} · EPS: ${save.eps}`}
      icon={<Shirt className="w-6 h-6" />}
      accentClass="bg-pink-600"
      maxWidth="max-w-4xl"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kıyafet ara (ör: Ninja, Kral, Polis)..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border-2 border-slate-200 text-sm font-semibold focus:outline-none focus:border-pink-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyOwned((v) => !v)}
          className={`h-10 px-4 rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
            onlyOwned ? 'bg-pink-600 border-pink-700 text-white' : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          Sadece Benimkiler
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {OUTFIT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
              cat === c.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2 text-xs font-extrabold text-amber-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
        {filtered.map((item) => {
          const owned = save.ownedOutfits.includes(item.id);
          const equipped = save.selectedOutfitId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                const res = onSelect(item.id);
                if (res === 'insufficient') setFeedback(`${item.name} için yeterli Altın/EPS yok!`);
                else if (res === 'bought') setFeedback(`${item.name} satın alındı ve giyildi!`);
                else setFeedback(`${item.name} giyildi!`);
              }}
              className={`rounded-2xl border-2 p-2.5 text-left flex flex-col gap-2 cursor-pointer transition-transform hover:-translate-y-0.5 ${
                equipped
                  ? 'border-emerald-600 bg-emerald-50'
                  : owned
                  ? 'border-slate-200 bg-white hover:border-pink-400'
                  : 'border-slate-200 bg-slate-50/70 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div
                  className="w-10 h-10 rounded-xl border-2 border-white shadow flex items-center justify-center relative"
                  style={{ backgroundColor: item.primaryColor }}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-white/80"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  {item.hasCrown && <Crown className="w-3.5 h-3.5 text-amber-300 absolute -top-2" />}
                </div>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${rarityStyle[item.rarity]}`}>
                  {item.rarity}
                </span>
              </div>
              <div className="text-xs font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[2rem]">
                {item.name}
              </div>
              <div className="mt-auto text-[11px] font-extrabold">
                {equipped ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Check className="w-3.5 h-3.5" /> Giyili
                  </span>
                ) : owned ? (
                  <span className="text-blue-700">Giy</span>
                ) : (
                  <span className="text-amber-700 tabular-nums">
                    {item.priceCoins}₺ {item.priceEps > 0 ? `+ ${item.priceEps} EPS` : ''}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ============================================================================
// 3. QUIZ ARENA & MONSTER VS MODAL (All Subjects, +1 Point each!)
// ============================================================================
export function QuizArenaModal({
  mode,
  monsterName,
  monsterColor,
  save,
  onReward,
  onClose,
}: {
  mode: 'solo' | 'monster';
  monsterName?: string;
  monsterColor?: string;
  save: SerbestSaveData;
  onReward: (opts: { coins?: number; xp?: number; eps?: number; psm?: number; gems?: number; quizPoint?: number; monsterKill?: number }) => void;
  onClose: () => void;
}) {
  const [subject, setSubject] = useState<SubjectId>('matematik');
  const [question, setQuestion] = useState<SubjectQuestion>(() =>
    getSubjectQuizQuestion('matematik', save.level)
  );
  const [hp, setHp] = useState(mode === 'monster' ? 3 : 0);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [won, setWon] = useState(false);

  const pickSubject = (s: SubjectId) => {
    setSubject(s);
    setQuestion(getSubjectQuizQuestion(s, save.level));
    setStatus(null);
  };

  const handleAnswer = (opt: string) => {
    if (won) return;
    if (opt === question.answer) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      onReward({ coins: 3, xp: 4, eps: 1, quizPoint: 1 });
      if (mode === 'monster') {
        const nextHp = hp - 1;
        setHp(nextHp);
        if (nextHp <= 0) {
          setWon(true);
          onReward({ coins: 18, xp: 14, eps: 5, psm: 2, gems: 1, monsterKill: 1 });
          setStatus({ text: `Tebrikler! ${monsterName ?? 'Canavar'} yenildi! +18 Altın · +5 EPS · +2 PSM`, ok: true });
          return;
        }
      }
      setStatus({ text: `Doğru! +1 Puan · +3 Altın · +1 EPS (${question.tip})`, ok: true });
      window.setTimeout(() => {
        setQuestion(getSubjectQuizQuestion(subject, save.level));
      }, 650);
    } else {
      setStreak(0);
      setStatus({ text: `Olmadı! Doğru cevap: ${question.answer}. Tekrar dene!`, ok: false });
    }
  };

  return (
    <ModalShell
      title={mode === 'monster' ? `VS: ${monsterName ?? 'Matematik Canavarı'}` : 'Soru Arenası · Tüm Dersler'}
      subtitle={mode === 'monster' ? '3 doğru cevapla canavarı yen!' : 'Her doğru cevap +1 Puan, +3 Altın ve +1 EPS kazandırır'}
      icon={mode === 'monster' ? <Flame className="w-6 h-6" /> : <Trophy className="w-6 h-6" />}
      accentClass={mode === 'monster' ? 'bg-red-600' : 'bg-blue-600'}
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      {mode === 'monster' && (
        <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl border-2 border-white/50 shadow-lg flex items-center justify-center font-black text-xl animate-bounce"
              style={{ backgroundColor: monsterColor ?? '#ef4444' }}
            >
              VS
            </div>
            <div>
              <div className="font-display text-lg font-extrabold">{monsterName ?? 'Canavar'}</div>
              <div className="text-xs text-slate-300">Kalan Can: {hp}/3</div>
            </div>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`w-6 h-4 rounded-full ${i < hp ? 'bg-red-500' : 'bg-slate-700'}`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {SUBJECT_LIST.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => pickSubject(s.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
              subject === s.id ? 'text-white shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            style={subject === s.id ? { backgroundColor: s.color } : undefined}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-5 text-center">
        <div className="text-xs font-bold text-slate-500 mb-1">
          Seri: {streak} · Toplam Puan: {save.quizScore}
        </div>
        <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
          {question.prompt}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {question.options.map((opt) => (
          <button
            key={opt}
            type="button"
            disabled={won}
            onClick={() => handleAnswer(opt)}
            className="tactile-key py-4 px-4 rounded-2xl bg-white hover:bg-blue-50 border-2 border-slate-200 hover:border-blue-500 border-b-4 font-display text-lg font-extrabold text-slate-900 cursor-pointer disabled:opacity-50"
          >
            {opt}
          </button>
        ))}
      </div>

      {status && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-extrabold border-2 ${
            status.ok
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {status.text}
        </div>
      )}

      {won && (
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display text-lg font-extrabold cursor-pointer"
        >
          Dünyaya Dön!
        </button>
      )}
    </ModalShell>
  );
}

// ============================================================================
// 4. HOUSE & BUILDING INTERIOR MODAL (Bed, Wardrobe, Trampoline, Decor!)
// ============================================================================
export function HouseInteriorModal({
  building,
  save,
  isNight,
  onSleepMorning,
  onBounce,
  onOpenWardrobe,
  onOpenQuiz,
  onOpenGarage,
  onOpenQuests,
  onOpenAdmin,
  onUpdateHouse,
  onClose,
}: {
  building: BuildingKind;
  save: SerbestSaveData;
  isNight: boolean;
  onSleepMorning: () => void;
  onBounce: () => void;
  onOpenWardrobe: () => void;
  onOpenQuiz: () => void;
  onOpenGarage: () => void;
  onOpenQuests: () => void;
  onOpenAdmin: () => void;
  onUpdateHouse: (patch: Partial<Pick<SerbestSaveData, 'houseName' | 'houseWallColor' | 'houseRoofColor' | 'houseBedColor' | 'houseFloorStyle' | 'houseLevel'>>) => void;
  onClose: () => void;
}) {
  const [jumping, setJumping] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [decorOpen, setDecorOpen] = useState(false);

  const meta: Record<BuildingKind, { title: string; subtitle: string; accent: string }> = {
    ev: { title: save.houseName || 'Benim Özel Evim', subtitle: `Ev Seviyesi ${save.houseLevel} · Yatak, Dolap ve Zıplama Odası`, accent: 'bg-emerald-600' },
    okul: { title: 'Bilgi Okulu & Soru Merkezi', subtitle: 'Tüm derslerden +1 puanlı mini oyunlar', accent: 'bg-blue-600' },
    belediye: { title: 'Belediye & Görev Evi', subtitle: 'Görevler, EPS/PSM ödülleri ve şehir yönetimi', accent: 'bg-amber-600' },
    galeri: { title: 'Oto Galeri & Garaj', subtitle: '6 farklı arabayı incele, satın al ve sür', accent: 'bg-red-600' },
    moda: { title: 'Moda Evi & Butik', subtitle: '300 kıyafetli büyük giyim dolabı', accent: 'bg-pink-600' },
    yonetici: { title: 'Yönetici Kulesi', subtitle: 'Dünya ayarları ve özel yetki merkezi', accent: 'bg-purple-700' },
  };

  const floorBg: Record<FloorStyle, string> = {
    wood: 'linear-gradient(90deg, #b45309 0%, #d97706 50%, #b45309 100%)',
    marble: 'linear-gradient(135deg, #f8fafc 0%, #cbd5e1 100%)',
    carpet: 'linear-gradient(135deg, #fda4af 0%, #fb7185 100%)',
    checker: 'repeating-conic-gradient(#e2e8f0 0% 25%, #334155 0% 50%) 50% / 36px 36px',
  };

  const triggerJump = () => {
    setJumping(true);
    onBounce();
    window.setTimeout(() => setJumping(false), 550);
  };

  const triggerSleep = () => {
    setSleeping(true);
    window.setTimeout(() => {
      onSleepMorning();
      setSleeping(false);
    }, 1100);
  };

  return (
    <ModalShell
      title={meta[building].title}
      subtitle={meta[building].subtitle}
      icon={<Home className="w-6 h-6" />}
      accentClass={meta[building].accent}
      maxWidth="max-w-3xl"
      onClose={onClose}
    >
      {/* Interactive Room Stage */}
      <div
        className="relative rounded-3xl border-4 border-slate-300 overflow-hidden min-h-[250px] flex flex-col justify-between p-5 transition-colors"
        style={{ backgroundColor: building === 'ev' ? save.houseWallColor : '#e0f2fe' }}
      >
        {sleeping && (
          <div className="absolute inset-0 z-20 bg-slate-950/85 text-white flex flex-col items-center justify-center gap-2">
            <Moon className="w-12 h-12 text-amber-300 animate-pulse" />
            <div className="font-display text-2xl font-extrabold">İyi Geceler... Zzz</div>
            <div className="text-xs text-sky-200">Sabah oluyor, enerji doluyor!</div>
          </div>
        )}

        {/* Windows showing Day/Night */}
        <div className="flex items-center justify-between">
          <div
            className="w-24 h-16 rounded-xl border-4 border-amber-700 shadow-inner flex items-center justify-center"
            style={{ background: isNight ? '#0f172a' : 'linear-gradient(#38bdf8, #bae6fd)' }}
          >
            {isNight ? <Moon className="w-7 h-7 text-amber-200" /> : <Sun className="w-7 h-7 text-amber-300" />}
          </div>
          {building === 'ev' && (
            <button
              type="button"
              onClick={() => setDecorOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 border border-slate-200 text-xs font-extrabold text-slate-900 shadow cursor-pointer"
            >
              <Palette className="w-4 h-4 text-emerald-600" />
              <span>Evi Tasarla</span>
            </button>
          )}
        </div>

        {/* Center Character Bounce Showcase */}
        <div className="flex items-center justify-center py-4">
          <button
            type="button"
            onClick={triggerJump}
            className={`px-5 py-3 rounded-2xl bg-white/95 border-2 border-slate-300 shadow-lg font-display text-base font-extrabold text-slate-900 cursor-pointer transition-transform ${
              jumping ? '-translate-y-10 scale-110' : 'hover:scale-105'
            }`}
          >
            {jumping ? 'Hopp! Zıpladın!' : 'İçeride Zıpla!'}
          </button>
        </div>

        {/* Floor strip */}
        <div
          className="h-12 -mx-5 -mb-5 border-t-4 border-amber-900/20"
          style={{ background: floorBg[save.houseFloorStyle] }}
        />
      </div>

      {/* Interactive Furniture / Room Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={triggerSleep}
          className="tactile-key p-4 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border-2 border-indigo-200 border-b-4 flex flex-col items-center gap-1.5 text-center cursor-pointer"
        >
          <BedDouble className="w-7 h-7 text-indigo-700" style={{ color: building === 'ev' ? save.houseBedColor : undefined }} />
          <span className="text-xs font-extrabold text-indigo-950">Yatakta Uyu</span>
          <span className="text-[10px] font-semibold text-indigo-700">Sabah Yap +Bonus</span>
        </button>

        <button
          type="button"
          onClick={onOpenWardrobe}
          className="tactile-key p-4 rounded-2xl bg-pink-50 hover:bg-pink-100 border-2 border-pink-200 border-b-4 flex flex-col items-center gap-1.5 text-center cursor-pointer"
        >
          <Shirt className="w-7 h-7 text-pink-600" />
          <span className="text-xs font-extrabold text-pink-950">Giyim Dolabı</span>
          <span className="text-[10px] font-semibold text-pink-700">300 Kıyafet!</span>
        </button>

        <button
          type="button"
          onClick={building === 'galeri' ? onOpenGarage : onOpenQuiz}
          className="tactile-key p-4 rounded-2xl bg-blue-50 hover:bg-blue-100 border-2 border-blue-200 border-b-4 flex flex-col items-center gap-1.5 text-center cursor-pointer"
        >
          {building === 'galeri' ? <Car className="w-7 h-7 text-red-600" /> : <Trophy className="w-7 h-7 text-blue-700" />}
          <span className="text-xs font-extrabold text-slate-900">
            {building === 'galeri' ? 'Araba Seç' : 'Soru Masası'}
          </span>
          <span className="text-[10px] font-semibold text-blue-700">
            {building === 'galeri' ? '6 Araç Hazır' : 'Tüm Dersler +1'}
          </span>
        </button>

        <button
          type="button"
          onClick={building === 'yonetici' ? onOpenAdmin : onOpenQuests}
          className="tactile-key p-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 border-b-4 flex flex-col items-center gap-1.5 text-center cursor-pointer"
        >
          {building === 'yonetici' ? <Shield className="w-7 h-7 text-purple-700" /> : <ScrollText className="w-7 h-7 text-amber-700" />}
          <span className="text-xs font-extrabold text-slate-900">
            {building === 'yonetici' ? 'Yönetici Paneli' : 'Görev Panosu'}
          </span>
          <span className="text-[10px] font-semibold text-amber-700">EPS · PSM · Altın</span>
        </button>
      </div>

      {/* Private House Customization Panel */}
      {decorOpen && building === 'ev' && (
        <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-extrabold text-slate-700">Özel Ev İsmi</span>
            <input
              type="text"
              maxLength={30}
              value={save.houseName}
              onChange={(e) => onUpdateHouse({ houseName: e.target.value })}
              className="h-10 rounded-xl border border-slate-300 px-3 text-sm font-bold"
            />
          </label>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-extrabold text-slate-700 w-20">Duvar:</span>
            {HOUSE_COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateHouse({ houseWallColor: c })}
                className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${save.houseWallColor === c ? 'border-slate-900 scale-110' : 'border-white'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-extrabold text-slate-700 w-20">Çatı:</span>
            {ROOF_COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateHouse({ houseRoofColor: c })}
                className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${save.houseRoofColor === c ? 'border-slate-900 scale-110' : 'border-white'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-extrabold text-slate-700 w-20">Zemin:</span>
            {(['wood', 'marble', 'carpet', 'checker'] as FloorStyle[]).map((fs) => (
              <button
                key={fs}
                type="button"
                onClick={() => onUpdateHouse({ houseFloorStyle: fs })}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                  save.houseFloorStyle === fs ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {fs === 'wood' ? 'Ahşap' : fs === 'marble' ? 'Mermer' : fs === 'carpet' ? 'Halı' : 'Kareli'}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-display text-base font-extrabold cursor-pointer"
      >
        Kapıdan Dışarı Çık
      </button>
    </ModalShell>
  );
}

// ============================================================================
// 5. QUESTS & WALLET MODAL (Altın, XP, EPS, PSM, Elmas)
// ============================================================================
export function QuestsModal({
  save,
  onClaim,
  onClose,
}: {
  save: SerbestSaveData;
  onClaim: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="Görevler & Puan Cüzdanı"
      subtitle="Görevleri tamamla, Altın, EPS, PSM ve Elmas kazan!"
      icon={<ScrollText className="w-6 h-6" />}
      accentClass="bg-amber-600"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-2.5">
          <div className="text-[10px] font-bold text-amber-700">Altın</div>
          <div className="font-display text-lg font-extrabold text-amber-950 tabular-nums">{save.coins}</div>
        </div>
        <div className="rounded-2xl bg-blue-50 border border-blue-200 p-2.5">
          <div className="text-[10px] font-bold text-blue-700">EPS</div>
          <div className="font-display text-lg font-extrabold text-blue-950 tabular-nums">{save.eps}</div>
        </div>
        <div className="rounded-2xl bg-purple-50 border border-purple-200 p-2.5">
          <div className="text-[10px] font-bold text-purple-700">PSM</div>
          <div className="font-display text-lg font-extrabold text-purple-950 tabular-nums">{save.psm}</div>
        </div>
        <div className="rounded-2xl bg-cyan-50 border border-cyan-200 p-2.5">
          <div className="text-[10px] font-bold text-cyan-700">Elmas</div>
          <div className="font-display text-lg font-extrabold text-cyan-950 tabular-nums">{save.gems}</div>
        </div>
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-2.5 col-span-2 sm:col-span-1">
          <div className="text-[10px] font-bold text-emerald-700">Seviye</div>
          <div className="font-display text-lg font-extrabold text-emerald-950 tabular-nums">Sv.{save.level}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
        {SERBEST_QUESTS.map((q) => {
          const prog = save.questProgress[q.id] ?? 0;
          const claimed = save.claimedQuests.includes(q.id);
          const ready = !claimed && prog >= q.target;
          return (
            <div
              key={q.id}
              className={`rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 ${
                ready ? 'bg-amber-50 border-amber-400' : claimed ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200'
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900">{q.title}</div>
                <div className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums">
                  İlerleme: {Math.min(prog, q.target)}/{q.target} · +{q.rewardCoins}₺ · +{q.rewardEps} EPS · +{q.rewardPsm} PSM · +{q.rewardGems}💎
                </div>
              </div>
              {claimed ? (
                <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold shrink-0">Alındı</span>
              ) : ready ? (
                <button
                  type="button"
                  onClick={() => onClaim(q.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Ödülü Al
                </button>
              ) : (
                <span className="text-xs font-bold text-slate-400 shrink-0 tabular-nums">{Math.min(prog, q.target)}/{q.target}</span>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ============================================================================
// 6. GARAGE MODAL (6 Drivable 3D Cars)
// ============================================================================
export function GarageModal({
  save,
  onSelectCar,
  onMountCar,
  onClose,
}: {
  save: SerbestSaveData;
  onSelectCar: (id: string, priceCoins: number, pricePsm: number) => 'selected' | 'bought' | 'insufficient';
  onMountCar: () => void;
  onClose: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <ModalShell
      title="Araba Galerisi"
      subtitle={`Altın: ${save.coins} · PSM: ${save.psm} · Seçili arabayla sonsuz şehirde gez!`}
      icon={<Car className="w-6 h-6" />}
      accentClass="bg-red-600"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      {msg && <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-extrabold text-amber-900">{msg}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CAR_CATALOG.map((c) => {
          const owned = save.ownedCars.includes(c.id);
          const selected = save.selectedCarId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                const res = onSelectCar(c.id, c.priceCoins, c.pricePsm);
                if (res === 'insufficient') setMsg(`${c.name} için yeterli Altın/PSM yok!`);
                else {
                  onMountCar();
                  onClose();
                }
              }}
              className={`tactile-key rounded-2xl border-2 p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${
                selected ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white hover:border-red-400'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl border-2 border-white shadow flex items-center justify-center text-white" style={{ backgroundColor: c.color }}>
                  <Car className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">{c.name}</div>
                  <div className="text-[11px] font-semibold text-slate-500">Hız: {c.speed} {c.isHover ? '· Uçar!' : ''}</div>
                </div>
              </div>
              <div className="text-xs font-extrabold">
                {selected ? (
                  <span className="text-emerald-700">Sür!</span>
                ) : owned ? (
                  <span className="text-blue-700">Bin</span>
                ) : (
                  <span className="text-amber-700 tabular-nums">{c.priceCoins}₺ + {c.pricePsm} PSM</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ============================================================================
// 7. INFINITE DISTRICTS MODAL
// ============================================================================
export function DistrictsModal({
  save,
  onUnlock,
  onTeleport,
  onClose,
}: {
  save: SerbestSaveData;
  onUnlock: (costCoins: number, costEps: number) => boolean;
  onTeleport: (x: number, z: number, name: string) => void;
  onClose: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const count = Math.max(30, save.unlockedDistrict + 2);
  const list = Array.from({ length: count }, (_, i) => getDistrictDef(i + 1));

  return (
    <ModalShell
      title="30 Bölge · Açık Dünya Haritası"
      subtitle={`Açık bölge: ${save.unlockedDistrict} / 30+ · Altın: ${save.coins} · EPS: ${save.eps}`}
      icon={<MapPin className="w-6 h-6" />}
      accentClass="bg-teal-600"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      {msg && <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-extrabold text-amber-900">{msg}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((d) => {
          const unlocked = d.index <= save.unlockedDistrict;
          const nextToUnlock = d.index === save.unlockedDistrict + 1;
          return (
            <div
              key={d.index}
              className={`rounded-2xl border-2 p-4 flex flex-col gap-2.5 ${
                unlocked ? 'bg-white border-emerald-300' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full" style={{ backgroundColor: d.themeColor }} />
                  <span className="text-sm font-extrabold text-slate-900">{d.index}. {d.name}</span>
                </div>
                {!unlocked && <Lock className="w-4 h-4 text-slate-400" />}
              </div>
              <div className="text-[11px] font-semibold text-slate-600">
                Canavar: {d.monsterName} · Ev kurulabilir alan hazır!
              </div>
              {unlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    onTeleport(d.centerX, d.centerZ + 4, d.name);
                    onClose();
                  }}
                  className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Bu Bölgeye Git
                </button>
              ) : nextToUnlock ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onUnlock(d.unlockCostCoins, d.unlockCostEps)) {
                      setMsg(`${d.name} açıldı! Yeni canavarlar ve ev alanları eklendi!`);
                    } else {
                      setMsg(`${d.unlockCostCoins} Altın ve ${d.unlockCostEps} EPS gerekiyor.`);
                    }
                  }}
                  className="py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold cursor-pointer tabular-nums"
                >
                  Aç ({d.unlockCostCoins}₺ + {d.unlockCostEps} EPS)
                </button>
              ) : (
                <span className="text-[11px] font-bold text-slate-400">Önceki bölgeyi aç</span>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ============================================================================
// 8. ADMIN PANEL (Strictly verified ywf067@gmail.com only!)
// ============================================================================
export function AdminModal({
  isAdmin,
  save,
  flyMode,
  speedMult,
  noclip,
  onToggleFly,
  onSetSpeedMult,
  onToggleNoclip,
  onTeleport,
  onAddStats,
  onSetStats,
  onGrantResources,
  onUnlockAllOutfits,
  onUnlockAllCars,
  onUnlockDistricts,
  onSetTime,
  onClose,
}: {
  isAdmin: boolean;
  save: SerbestSaveData;
  flyMode: boolean;
  speedMult: 1 | 2 | 4 | 8;
  noclip: boolean;
  onToggleFly: () => void;
  onSetSpeedMult: (m: 1 | 2 | 4 | 8) => void;
  onToggleNoclip: () => void;
  onTeleport: (x: number, z: number, label: string, y?: number) => void;
  onAddStats: (delta: { coins?: number; eps?: number; psm?: number; gems?: number; level?: number; unlockedDistrict?: number }) => void;
  onSetStats: (patch: { coins?: number; eps?: number; psm?: number; gems?: number; level?: number; unlockedDistrict?: number }) => void;
  onGrantResources: () => void;
  onUnlockAllOutfits: () => void;
  onUnlockAllCars: () => void;
  onUnlockDistricts: () => void;
  onSetTime: (mode: 'day' | 'sunset' | 'night' | 'auto') => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'move' | 'stats' | 'world'>('move');
  const [tpX, setTpX] = useState('0');
  const [tpY, setTpY] = useState('0');
  const [tpZ, setTpZ] = useState('4');

  const [amtCoins, setAmtCoins] = useState('10000');
  const [amtEps, setAmtEps] = useState('1000');
  const [amtPsm, setAmtPsm] = useState('500');
  const [amtGems, setAmtGems] = useState('100');
  const [amtLevel, setAmtLevel] = useState('10');
  const [amtDistrict, setAmtDistrict] = useState('10');

  const parseSafe = (raw: string, fallback = 0) => {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.round(n) : fallback;
  };

  const quickPlaces: { label: string; x: number; z: number; y?: number }[] = [
    { label: 'Meydan', x: 0, z: 4, y: 0.1 },
    { label: 'Benim Evim', x: -11, z: -2.2, y: 0.1 },
    { label: 'Soru Arenası', x: 11, z: -2.0, y: 0.1 },
    { label: 'Görev Evi', x: 0, z: -11.2, y: 0.1 },
    { label: 'Araba Galerisi', x: 15, z: 11.4, y: 0.1 },
    { label: 'Moda Evi', x: -15, z: 11.4, y: 0.1 },
    { label: 'Kurucu Kulesi', x: -19, z: -11.2, y: 0.1 },
    { label: 'Sahil & Deniz', x: 0, z: 27, y: 0.2 },
    { label: 'Gökyüzü (Y=22)', x: 0, z: 4, y: 22 },
  ];

  const statRows: {
    key: 'coins' | 'eps' | 'psm' | 'gems' | 'level' | 'unlockedDistrict';
    label: string;
    current: number;
    value: string;
    setValue: (v: string) => void;
    accent: string;
    max: number;
    min: number;
  }[] = [
    { key: 'coins', label: 'Altın', current: save.coins, value: amtCoins, setValue: setAmtCoins, accent: 'text-amber-700', min: 0, max: 10000000 },
    { key: 'eps', label: 'EPS', current: save.eps, value: amtEps, setValue: setAmtEps, accent: 'text-blue-700', min: 0, max: 10000000 },
    { key: 'psm', label: 'PSM', current: save.psm, value: amtPsm, setValue: setAmtPsm, accent: 'text-purple-700', min: 0, max: 10000000 },
    { key: 'gems', label: 'Elmas', current: save.gems, value: amtGems, setValue: setAmtGems, accent: 'text-cyan-700', min: 0, max: 10000000 },
    { key: 'level', label: 'Seviye', current: save.level, value: amtLevel, setValue: setAmtLevel, accent: 'text-emerald-700', min: 1, max: 999 },
    { key: 'unlockedDistrict', label: 'Açık Alan', current: save.unlockedDistrict, value: amtDistrict, setValue: setAmtDistrict, accent: 'text-teal-700', min: 1, max: 100 },
  ];

  return (
    <ModalShell
      title="Kurucu Paneli · Ywf067"
      subtitle="Uçma, hız, ışınlanma ve sınırsız test araçları"
      icon={<Crown className="w-6 h-6" />}
      accentClass="bg-purple-700"
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      {!isAdmin ? (
        <div className="rounded-2xl bg-red-50 border-2 border-red-200 p-4 text-sm font-bold text-red-800 leading-relaxed">
          Bu panel yalnızca tek Kurucu hesabı (<strong>Ywf067</strong>) ile açılır. Hesap menüsünden <strong>Ywf067</strong> hesabını açıp/giriş yaparak kurucu panelini kullanabilirsin.
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('move')}
              className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 ${
                tab === 'move' ? 'bg-purple-700 text-white shadow' : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Feather className="w-3.5 h-3.5" />
              <span>Uçuş & Git</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 ${
                tab === 'stats' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Para & Seviye</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('world')}
              className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 ${
                tab === 'world' ? 'bg-sky-600 text-white shadow' : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Dünya</span>
            </button>
          </div>

          {tab === 'move' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleFly}
                  className={`py-3 rounded-2xl border-b-4 text-xs sm:text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    flyMode
                      ? 'bg-sky-500 border-sky-800 text-white'
                      : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-sky-50'
                  }`}
                >
                  <Feather className="w-4 h-4" />
                  <span>{flyMode ? 'Uçma: AÇIK' : 'Uçma: KAPALI'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleNoclip}
                  className={`py-3 rounded-2xl border-b-4 text-xs sm:text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    noclip
                      ? 'bg-fuchsia-600 border-fuchsia-900 text-white'
                      : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-fuchsia-50'
                  }`}
                >
                  <Ghost className="w-4 h-4" />
                  <span>{noclip ? 'Serbest Geçiş: AÇIK' : 'Serbest Geçiş: KAPALI'}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <Gauge className="w-4 h-4 text-purple-700" />
                    Hız Çarpanı (Kaçma & Uçma)
                  </span>
                  <span className="text-xs font-black text-purple-700">{speedMult}x</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 4, 8] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onSetSpeedMult(m)}
                      className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                        speedMult === m ? 'bg-purple-700 text-white shadow' : 'bg-white border border-slate-200 text-slate-700 hover:bg-purple-50'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] font-semibold text-slate-500">
                  Uçarken: <strong>Space / E</strong> yüksel, <strong>Q / C</strong> alçal. <strong>G</strong> tuşu bu paneli açar/kapatır.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 mb-2">
                  <Navigation className="w-4 h-4 text-teal-700" />
                  <span>Hızlı Işınlanma (Git)</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {quickPlaces.map((pl) => (
                    <button
                      key={pl.label}
                      type="button"
                      onClick={() => {
                        onTeleport(pl.x, pl.z, pl.label, pl.y);
                        onClose();
                      }}
                      className="py-2 px-2 rounded-xl bg-white hover:bg-teal-50 border border-slate-200 text-[11px] font-extrabold text-slate-800 cursor-pointer truncate"
                    >
                      {pl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-extrabold text-slate-800 mb-2">Özel Koordinata Işınlan</div>
                <div className="grid grid-cols-4 gap-1.5">
                  <label className="flex flex-col text-[10px] font-bold text-slate-500">
                    X
                    <input
                      type="number"
                      value={tpX}
                      onChange={(e) => setTpX(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-extrabold text-slate-900"
                    />
                  </label>
                  <label className="flex flex-col text-[10px] font-bold text-slate-500">
                    Z
                    <input
                      type="number"
                      value={tpZ}
                      onChange={(e) => setTpZ(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-extrabold text-slate-900"
                    />
                  </label>
                  <label className="flex flex-col text-[10px] font-bold text-slate-500">
                    Yükseklik
                    <input
                      type="number"
                      value={tpY}
                      onChange={(e) => setTpY(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-extrabold text-slate-900"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onTeleport(parseSafe(tpX, 0), parseSafe(tpZ, 4), `(${parseSafe(tpX, 0)}, ${parseSafe(tpZ, 4)})`, Math.max(0, Math.min(60, parseSafe(tpY, 0))));
                      onClose();
                    }}
                    className="self-end h-9 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Git
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'stats' && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-0.5">
                {statRows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                  >
                    <div className="min-w-[82px]">
                      <div className={`text-xs font-black ${row.accent}`}>{row.label}</div>
                      <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                        Şu an: {row.current.toLocaleString('tr-TR')}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={row.min}
                      max={row.max}
                      value={row.value}
                      onChange={(e) => row.setValue(e.target.value)}
                      className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-extrabold text-slate-900 tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => onAddStats({ [row.key]: parseSafe(row.value, 0) })}
                      className="px-2.5 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      + Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetStats({ [row.key]: parseSafe(row.value, row.min) })}
                      className="px-2.5 h-9 rounded-lg bg-slate-800 hover:bg-slate-950 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      = Yap
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onGrantResources}
                  className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 border-b-[3px] border-amber-700 text-slate-950 font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <Coins className="w-4 h-4" />
                  <span>Hızlı Paket (+1000)</span>
                </button>
                <button
                  type="button"
                  onClick={onUnlockDistricts}
                  className="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 border-b-[3px] border-teal-900 text-white font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>+5 Bölge Aç</span>
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllOutfits}
                  className="py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <Shirt className="w-4 h-4" />
                  <span>300 Kıyafet Aç</span>
                </button>
                <button
                  type="button"
                  onClick={onUnlockAllCars}
                  className="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <Car className="w-4 h-4" />
                  <span>6 Araba Aç</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'world' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => onSetTime('day')} className="py-3 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Sun className="w-4 h-4" /> Gündüz
                </button>
                <button type="button" onClick={() => onSetTime('sunset')} className="py-3 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-900 font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Sunrise className="w-4 h-4" /> Gün Batımı
                </button>
                <button type="button" onClick={() => onSetTime('night')} className="py-3 rounded-xl bg-indigo-900 hover:bg-indigo-950 text-white font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Moon className="w-4 h-4" /> Gece
                </button>
                <button type="button" onClick={() => onSetTime('auto')} className="py-3 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-extrabold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Otomatik Döngü
                </button>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs font-semibold text-emerald-900 flex items-start gap-2 leading-relaxed">
                <Hammer className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Tek Kurucu: <strong>Ywf067</strong>. Yetkin sunucu kurallarında yalnızca doğrulanmış kurucu e-posta hesabına bağlıdır; başka hiç kimse aynı ismi yazarak kurucu olamaz.
                </span>
              </div>
            </div>
          )}

          <button type="button" onClick={onClose} className="py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-1">
            <Zap className="w-4 h-4" /> Kapat
          </button>
        </div>
      )}
    </ModalShell>
  );
}
