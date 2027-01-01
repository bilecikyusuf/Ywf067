import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Car,
  Compass,
  Crown,
  Flame,
  KeyRound,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { apiFetch, subscribeAppAuth, type AppAuthUser } from '../../lib/appAuth';
import { loadRpgHero, saveRpgHero } from '../../utils/rpgStorage';
import { playChestOpenSound } from '../../utils/sound';

const AVATAR_STORAGE_KEY = 'novaplay_avatar_v1';
const SPIN_STORAGE_KEY = 'novaplay_spin_v1';

const SPIN_PRIZES = [
  { label: '+150 Altın', coins: 150, xp: 40, potions: 0 },
  { label: '+300 Altın', coins: 300, xp: 80, potions: 0 },
  { label: '+100 XP + 1 İksir', coins: 80, xp: 100, potions: 1 },
  { label: '+500 JACKPOT!', coins: 500, xp: 150, potions: 2 },
  { label: '+2 Can İksiri', coins: 120, xp: 50, potions: 2 },
  { label: '+200 Altın', coins: 200, xp: 60, potions: 1 },
];

function getTodaySpinKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface LauncherAvatarDef {
  id: string;
  label: string;
  bg: string;
  border: string;
  icon: 'sword' | 'crown' | 'shield' | 'flame' | 'star' | 'zap' | 'compass' | 'car';
}

export const LAUNCHER_AVATARS: LauncherAvatarDef[] = [
  { id: 'knight', label: 'Şövalye', bg: 'from-blue-600 to-indigo-700', border: 'border-sky-300', icon: 'shield' },
  { id: 'champion', label: 'Şampiyon', bg: 'from-amber-500 to-orange-600', border: 'border-amber-200', icon: 'crown' },
  { id: 'striker', label: 'Düellocu', bg: 'from-rose-600 to-red-700', border: 'border-rose-300', icon: 'sword' },
  { id: 'blaze', label: 'Alev', bg: 'from-orange-500 to-rose-600', border: 'border-yellow-300', icon: 'flame' },
  { id: 'nova', label: 'Nova', bg: 'from-purple-600 to-fuchsia-700', border: 'border-purple-300', icon: 'star' },
  { id: 'bolt', label: 'Hız', bg: 'from-cyan-500 to-teal-600', border: 'border-cyan-200', icon: 'zap' },
  { id: 'explorer', label: 'Kaşif', bg: 'from-emerald-600 to-green-700', border: 'border-emerald-300', icon: 'compass' },
  { id: 'racer', label: 'Yarışçı', bg: 'from-slate-700 to-slate-900', border: 'border-amber-300', icon: 'car' },
];

export function renderAvatarIcon(icon: LauncherAvatarDef['icon'], className = 'w-5 h-5') {
  if (icon === 'crown') return <Crown className={className} />;
  if (icon === 'shield') return <Shield className={className} />;
  if (icon === 'sword') return <Swords className={className} />;
  if (icon === 'flame') return <Flame className={className} />;
  if (icon === 'star') return <Star className={className} />;
  if (icon === 'zap') return <Zap className={className} />;
  if (icon === 'compass') return <Compass className={className} />;
  return <Car className={className} />;
}

export function loadSelectedAvatarId(): string {
  try {
    const saved = window.localStorage.getItem(AVATAR_STORAGE_KEY);
    if (saved && LAUNCHER_AVATARS.some((a) => a.id === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'knight';
}

export function saveSelectedAvatarId(id: string): void {
  try {
    window.localStorage.setItem(AVATAR_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

interface OnlinePresenceItem {
  uid: string;
  displayName: string;
  isFounder: boolean;
  gameLabel: string;
  roomCode: string | null;
}

interface LauncherProfilePanelProps {
  avatarId: string;
  onSelectAvatar: (id: string) => void;
  scoresCount: number;
  installedCount: number;
}

export function LauncherProfilePanel({
  avatarId,
  onSelectAvatar,
  scoresCount,
  installedCount,
}: LauncherProfilePanelProps) {
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePresenceItem[]>([]);
  const [spunToday, setSpunToday] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SPIN_STORAGE_KEY) === getTodaySpinKey();
    } catch {
      return false;
    }
  });
  const [spinning, setSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<string | null>(null);

  const handleSpin = () => {
    if (spunToday || spinning) return;
    setSpinning(true);
    window.setTimeout(() => {
      const prize = SPIN_PRIZES[Math.floor(Math.random() * SPIN_PRIZES.length)];
      const hero = loadRpgHero();
      saveRpgHero({
        ...hero,
        coins: hero.coins + prize.coins,
        xp: hero.xp + prize.xp,
        potions: {
          ...hero.potions,
          potion_hp: (hero.potions.potion_hp ?? 0) + prize.potions,
        },
      });
      try {
        window.localStorage.setItem(SPIN_STORAGE_KEY, getTodaySpinKey());
      } catch {
        // ignore
      }
      setSpinning(false);
      setSpunToday(true);
      setWonPrize(prize.label);
      playChestOpenSound(true);
    }, 900);
  };

  useEffect(() => subscribeAppAuth(setUser), []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ players?: OnlinePresenceItem[] }>('/api/presence/online');
        if (active && res.ok && Array.isArray(res.data.players)) {
          setOnlinePlayers(res.data.players);
        }
      } catch {
        // ignore network errors
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const hero = loadRpgHero();
    let escapeHighest = 1;
    let raceBest = 0;
    let buildBest = 0;
    try {
      const esc = window.localStorage.getItem('novaplay_escape_room_progress_v2');
      if (esc) {
        const parsed = JSON.parse(esc) as { highestRoom?: number };
        escapeHighest = Math.max(1, Number(parsed.highestRoom) || 1);
      }
      raceBest = Number(window.localStorage.getItem('serbest_race_best_v1')) || 0;
      buildBest = Number(window.localStorage.getItem('serbest_build_best_v1')) || 0;
    } catch {
      // ignore
    }
    return {
      rpgLevel: hero.level,
      rpgWorld: hero.unlockedWorld,
      rpgCoins: hero.coins,
      escapeHighest,
      raceBest,
      buildBest,
    };
  }, []);

  const badges = [
    {
      id: 'first_install',
      title: 'Kütüphane Kurucusu',
      desc: 'En az 1 oyun kur',
      unlocked: installedCount >= 1,
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'all_games',
      title: 'Koleksiyoncu',
      desc: '4 oyunu da kur',
      unlocked: installedCount >= 4,
      icon: <Award className="w-4 h-4" />,
    },
    {
      id: 'arena_scorer',
      title: 'Sayı Gladyatörü',
      desc: 'Sayı Arenasında skor kaydet',
      unlocked: scoresCount >= 1,
      icon: <Swords className="w-4 h-4" />,
    },
    {
      id: 'rpg_traveler',
      title: 'Dünya Gezgini',
      desc: 'Sayı Krallığında 5+ dünya aç',
      unlocked: stats.rpgWorld >= 5,
      icon: <Compass className="w-4 h-4" />,
    },
    {
      id: 'rpg_master',
      title: '100 Dünya Efsanesi',
      desc: 'Sayı Krallığında 100. dünyaya ulaş',
      unlocked: stats.rpgWorld >= 100,
      icon: <Crown className="w-4 h-4" />,
    },
    {
      id: 'escape_solver',
      title: 'Kilit Kırıcı',
      desc: 'Kilitli Odada 5+ odaya ulaş',
      unlocked: stats.escapeHighest >= 5,
      icon: <KeyRound className="w-4 h-4" />,
    },
    {
      id: 'racer',
      title: 'Ada Yarışçısı',
      desc: 'Mini yarış pistini tamamla',
      unlocked: stats.raceBest > 0,
      icon: <Car className="w-4 h-4" />,
    },
    {
      id: 'builder',
      title: 'Usta Mimar',
      desc: '60sn blok yarışmasında 10+ blok koy',
      unlocked: stats.buildBest >= 10,
      icon: <Trophy className="w-4 h-4" />,
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const activeAvatar = LAUNCHER_AVATARS.find((a) => a.id === avatarId) ?? LAUNCHER_AVATARS[0];

  const weeklyScore =
    scoresCount * 100 +
    stats.rpgWorld * 25 +
    stats.escapeHighest * 30 +
    unlockedCount * 120 +
    stats.buildBest * 10;

  return (
    <div className="flex flex-col gap-6">
      {/* Profile Hero & Avatar Picker */}
      <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${activeAvatar.bg} border-2 ${activeAvatar.border} flex items-center justify-center text-white shadow-xl`}
            >
              {renderAvatarIcon(activeAvatar.icon, 'w-8 h-8')}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {user?.displayName || 'Oyuncu Profili'}
                </h1>
                {user?.isFounder && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black">
                    KURUCU
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                {unlockedCount}/{badges.length} rozet açıldı · Haftalık Puan: {weeklyScore}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#0b1020] border border-white/10 px-3 py-2">
              <div className="text-[10px] text-slate-400 font-bold">RPG Dünya</div>
              <div className="text-sm font-black text-sky-300">{stats.rpgWorld}/100</div>
            </div>
            <div className="rounded-xl bg-[#0b1020] border border-white/10 px-3 py-2">
              <div className="text-[10px] text-slate-400 font-bold">Kilitli Oda</div>
              <div className="text-sm font-black text-amber-300">{stats.escapeHighest}/100</div>
            </div>
            <div className="rounded-xl bg-[#0b1020] border border-white/10 px-3 py-2">
              <div className="text-[10px] text-slate-400 font-bold">Arena Skor</div>
              <div className="text-sm font-black text-emerald-300">{scoresCount}</div>
            </div>
          </div>
        </div>

        <div>
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5" />
            <span>Avatar Seç</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
            {LAUNCHER_AVATARS.map((av) => {
              const selected = av.id === avatarId;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => onSelectAvatar(av.id)}
                  className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-white/15 border-white scale-105'
                      : 'bg-[#0b1020] border-white/10 hover:border-white/35'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${av.bg} border ${av.border} flex items-center justify-center text-white`}
                  >
                    {renderAvatarIcon(av.icon, 'w-5 h-5')}
                  </div>
                  <span className="text-[10px] font-bold text-slate-200">{av.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Daily Lucky Spin Wheel */}
      <section className="rounded-3xl bg-gradient-to-r from-[#172042] via-[#1b2350] to-[#111830] border border-amber-400/35 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-display text-xl font-extrabold text-amber-300">
            <Sparkles className="w-5 h-5" />
            <span>Günlük Şans Çarkı</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            {wonPrize
              ? `Tebrikler! Kazandığın ödül: ${wonPrize}`
              : spunToday
              ? 'Bugünkü çevirme hakkını kullandın. Yarın tekrar dön!'
              : 'Her gün 1 kez çevir, Sayı Krallığı altın, XP ve iksir kazan.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSpin}
          disabled={spunToday || spinning}
          className={`px-6 py-3 rounded-2xl font-display text-sm font-black shadow-xl transition-all shrink-0 cursor-pointer ${
            spunToday
              ? 'bg-white/10 text-slate-400 cursor-not-allowed'
              : spinning
              ? 'bg-amber-300 text-slate-950 animate-pulse'
              : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-b-4 border-amber-700'
          }`}
        >
          {spinning ? 'Dönüyor...' : spunToday ? 'Bugün Kullanıldı' : 'Çarkı Çevir'}
        </button>
      </section>

      {/* Badges / Achievements */}
      <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-300" />
          <h2 className="font-display text-xl font-extrabold text-white">
            Başarımlar & Rozetler ({unlockedCount}/{badges.length})
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`rounded-2xl border p-3.5 flex items-start gap-3 ${
                b.unlocked
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-50'
                  : 'bg-[#0b1020] border-white/10 text-slate-400 opacity-75'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  b.unlocked ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-400'
                }`}
              >
                {b.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{b.title}</div>
                <div className="text-[11px] opacity-80 mt-0.5 leading-snug">{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly Leaderboard (Real Local Progress + Active Online Players) */}
      <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-emerald-300" />
          <h2 className="font-display text-xl font-extrabold text-white">
            Haftalık Sıralama & Aktif Oyuncular
          </h2>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono font-black text-emerald-300 text-sm">#1</span>
              <div
                className={`w-8 h-8 rounded-lg bg-gradient-to-br ${activeAvatar.bg} flex items-center justify-center text-white`}
              >
                {renderAvatarIcon(activeAvatar.icon, 'w-4 h-4')}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  {user?.displayName || 'Sen'} (Sen)
                </div>
                <div className="text-[11px] text-emerald-200">
                  {stats.raceBest > 0 ? `Yarış Rekoru: ${stats.raceBest}s · ` : ''}
                  {stats.buildBest > 0 ? `Blok: ${stats.buildBest} · ` : ''}
                  Sv.{stats.rpgLevel}
                </div>
              </div>
            </div>
            <div className="font-mono text-sm font-black text-amber-300 tabular-nums">
              {weeklyScore} Puan
            </div>
          </div>

          {onlinePlayers
            .filter((p) => !user || p.uid !== user.uid)
            .slice(0, 8)
            .map((p, idx) => (
              <div
                key={p.uid}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#0b1020] border border-white/10 px-4 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono font-bold text-slate-400 text-xs">#{idx + 2}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white flex items-center gap-2 truncate">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <span className="truncate">{p.displayName}</span>
                      {p.isFounder && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black">
                          Kurucu
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">{p.gameLabel}</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-sky-300">Çevrimiçi</span>
              </div>
            ))}

          {onlinePlayers.filter((p) => !user || p.uid !== user.uid).length === 0 && (
            <div className="rounded-xl bg-[#0b1020] border border-white/10 p-3.5 text-xs text-slate-400 text-center">
              Şu an başka çevrimiçi oyuncu yok. Arkadaşlarını davet edip sıralamayı büyüt!
            </div>
          )}
        </div>
      </section>

      {/* Playtime & Game Records Panel */}
      <section className="rounded-3xl bg-[#111830] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-sky-300" />
          <h3 className="font-display text-lg font-extrabold text-white">
            Oynama Süresi & Rekorlar
          </h3>
        </div>
        {(() => {
          let playtime: Record<string, number> = {};
          let fishTotal = 0;
          let escStars = 0;
          let worldChests = 0;
          try {
            playtime = JSON.parse(window.localStorage.getItem('novaplay_playtime_v1') || '{}') || {};
            fishTotal = Number(window.localStorage.getItem('serbest_fish_v1')) || 0;
            const escRaw = JSON.parse(window.localStorage.getItem('escape_room_records_v1') || '{}') || {};
            escStars = Object.values(escRaw as Record<string, { stars?: number }>).reduce(
              (acc, r) => acc + (Number(r?.stars) || 0),
              0
            );
            const wcRaw = JSON.parse(window.localStorage.getItem('rpg_world_chests_v1') || '[]');
            worldChests = Array.isArray(wcRaw) ? wcRaw.length : 0;
          } catch {
            // ignore
          }
          const fmtMin = (sec?: number) => {
            const s = Math.max(0, Number(sec) || 0);
            if (s < 60) return `${Math.round(s)} sn`;
            return `${Math.floor(s / 60)} dk`;
          };
          const rows = [
            { label: 'Sayı Arenası', time: fmtMin(playtime['sayi-arenasi']), extra: `${scoresCount} kayıtlı skor` },
            { label: 'Sayı Krallığı 3D', time: fmtMin(playtime['oyun-2']), extra: `Sv.${stats.rpgLevel} · ${worldChests} hazine` },
            { label: 'Serbest Dünya 3D', time: fmtMin(playtime['oyun-3']), extra: `${fishTotal} balık · ${stats.buildBest} blok` },
            { label: 'Kilitli Oda (BETA)', time: fmtMin(playtime['oyun-4']), extra: `Oda ${stats.escapeHighest} · ${escStars}★` },
          ];
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rows.map((r) => (
                <div
                  key={r.label}
                  className="rounded-2xl bg-[#0b1020] border border-white/10 p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-extrabold text-white">{r.label}</div>
                    <div className="text-[11px] text-slate-400">{r.extra}</div>
                  </div>
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-400/25 tabular-nums">
                    {r.time}
                  </span>
                </div>
              ))}
            </div>
          );
        })()}
      </section>
    </div>
  );
}
