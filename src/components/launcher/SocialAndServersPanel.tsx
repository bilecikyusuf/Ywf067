import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  LogOut,
  Plus,
  RefreshCw,
  Server,
  Swords,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import {
  apiFetch,
  clearAppSession,
  setAppSession,
  subscribeAppAuth,
  type AppAuthUser,
} from '../../lib/appAuth';
import type { LauncherGameId } from '../../types/launcher';
import type { OnlineGameType } from '../../hooks/useOnlineRoom';

interface OnlinePlayerEntry {
  uid: string;
  displayName: string;
  isFounder: boolean;
  gameLabel: string;
  roomCode: string | null;
}

interface FriendEntry {
  uid: string;
  slug: string;
  displayName: string;
  isFounder: boolean;
  isOnline: boolean;
  gameLabel: string;
  roomCode: string | null;
}

interface FriendRequestEntry {
  fromSlug: string;
  fromUid: string;
  fromName: string;
  createdAt: number;
}

export interface ServerEntry {
  code: string;
  name: string;
  gameType: OnlineGameType;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

const GAME_META: Record<OnlineGameType, { label: string; launcherId: LauncherGameId; color: string }> = {
  sayi_kralligi: { label: 'Sayı Krallığı', launcherId: 'oyun-2', color: 'text-sky-300 border-sky-400/30 bg-sky-500/15' },
  serbest_dunya: { label: 'Serbest Dünya', launcherId: 'oyun-3', color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/15' },
  escape_room: { label: 'Kilitli Oda', launcherId: 'oyun-4', color: 'text-amber-300 border-amber-400/30 bg-amber-500/15' },
};

interface SocialAndServersPanelProps {
  mode: 'friends' | 'servers';
  onJoinServer: (gameId: LauncherGameId, roomCode: string) => void;
}

export function SocialAndServersPanel({ mode, onJoinServer }: SocialAndServersPanelProps) {
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'guest'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [requests, setRequests] = useState<FriendRequestEntry[]>([]);
  const [friendInput, setFriendInput] = useState('');

  const [servers, setServers] = useState<ServerEntry[]>([]);
  const [serverFilter, setServerFilter] = useState<'all' | OnlineGameType>('all');
  const [newServerName, setNewServerName] = useState('');
  const [newServerGame, setNewServerGame] = useState<OnlineGameType>('escape_room');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => subscribeAppAuth(setUser), []);

  const fetchAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [onlineRes, serversRes] = await Promise.all([
        apiFetch<{ players?: OnlinePlayerEntry[] }>('/api/presence/online'),
        apiFetch<{ servers?: ServerEntry[] }>('/api/rooms'),
      ]);
      if (onlineRes.ok && Array.isArray(onlineRes.data.players)) {
        setOnlinePlayers(onlineRes.data.players);
      }
      if (serversRes.ok && Array.isArray(serversRes.data.servers)) {
        setServers(serversRes.data.servers);
      }
      if (user) {
        await apiFetch('/api/presence/heartbeat', {
          method: 'POST',
          body: JSON.stringify({ gameLabel: mode === 'friends' ? 'Arkadaşlar' : 'Sunucular' }),
        });
        if (!user.isAnonymous) {
          const frRes = await apiFetch<{
            friends?: FriendEntry[];
            requests?: FriendRequestEntry[];
          }>('/api/friends');
          if (frRes.ok) {
            setFriends(frRes.data.friends ?? []);
            setRequests(frRes.data.requests ?? []);
          }
        }
      }
    } catch {
      // ignore transient error
    } finally {
      setRefreshing(false);
    }
  }, [mode, user]);

  useEffect(() => {
    void fetchAll();
    const timer = window.setInterval(() => void fetchAll(), 4500);
    return () => window.clearInterval(timer);
  }, [fetchAll]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setAuthBusy(true);
    try {
      const endpoint =
        authTab === 'guest' ? '/api/auth/guest' : authTab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        authTab === 'guest' ? { nickname } : { identifier, password };
      const res = await apiFetch<{ token?: string; user?: AppAuthUser; error?: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.data.token || !res.data.user) {
        setStatusMsg({ kind: 'err', text: res.data.error || 'Giriş yapılamadı.' });
        return;
      }
      setAppSession(res.data.token, res.data.user);
      setStatusMsg({ kind: 'ok', text: `Hoş geldin, ${res.data.user.displayName}!` });
      setPassword('');
    } catch {
      setStatusMsg({ kind: 'err', text: 'Sunucuya ulaşılamadı.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendInput.trim()) return;
    setStatusMsg(null);
    const res = await apiFetch<{ ok?: boolean; message?: string; error?: string }>('/api/friends/add', {
      method: 'POST',
      body: JSON.stringify({ username: friendInput.trim() }),
    });
    if (res.ok) {
      setFriendInput('');
      setStatusMsg({ kind: 'ok', text: res.data.message || 'İstek gönderildi!' });
      void fetchAll();
    } else {
      setStatusMsg({ kind: 'err', text: res.data.error || 'Eklenemedi.' });
    }
  };

  const handleAcceptRequest = async (fromSlug: string) => {
    const res = await apiFetch('/api/friends/accept', {
      method: 'POST',
      body: JSON.stringify({ fromSlug }),
    });
    if (res.ok) {
      setStatusMsg({ kind: 'ok', text: 'Arkadaşlık isteği kabul edildi!' });
      void fetchAll();
    }
  };

  const handleRemoveFriend = async (slug: string) => {
    const res = await apiFetch('/api/friends/remove', {
      method: 'POST',
      body: JSON.stringify({ slug }),
    });
    if (res.ok) void fetchAll();
  };

  const handleQuickDuel = async (friendName: string) => {
    if (!user) {
      setStatusMsg({ kind: 'err', text: 'Düello daveti için önce hesabına giriş yap.' });
      return;
    }
    const res = await apiFetch<{ roomCode?: string; error?: string }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        gameType: 'sayi_kralligi',
        roomName: `1v1 Düello · ${friendName}`,
      }),
    });
    if (res.ok && res.data.roomCode) {
      try {
        await navigator.clipboard?.writeText(res.data.roomCode);
      } catch {
        // ignore clipboard denial
      }
      setStatusMsg({
        kind: 'ok',
        text: `1v1 Düello odası kuruldu! Kod: ${res.data.roomCode} (${friendName} ile paylaş)`,
      });
      onJoinServer('oyun-2', res.data.roomCode);
    } else {
      setStatusMsg({ kind: 'err', text: res.data.error || 'Düello odası kurulamadı.' });
    }
  };

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setStatusMsg({ kind: 'err', text: 'Sunucu kurmak için önce hesabına giriş yap.' });
      return;
    }
    setStatusMsg(null);
    const res = await apiFetch<{ roomCode?: string; error?: string }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        gameType: newServerGame,
        roomName: newServerName.trim() || undefined,
      }),
    });
    if (res.ok && res.data.roomCode) {
      const target = GAME_META[newServerGame].launcherId;
      onJoinServer(target, res.data.roomCode);
    } else {
      setStatusMsg({ kind: 'err', text: res.data.error || 'Sunucu kurulamadı.' });
    }
  };

  const filteredServers =
    serverFilter === 'all' ? servers : servers.filter((s) => s.gameType === serverFilter);

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${mode === 'friends' ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-sky-500/15 border-sky-400/30 text-sky-300'}`}>
            {mode === 'friends' ? <Users className="w-6 h-6" /> : <Server className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {mode === 'friends' ? 'Arkadaşlar & Çevrimiçi' : 'Açık Sunucular'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 flex items-center gap-2">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span>Şu an {onlinePlayers.length} oyuncu çevrimiçi · {servers.length} aktif sunucu</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchAll()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold text-white cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Yenile</span>
        </button>
      </section>

      {statusMsg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-bold border ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Account Gate / Active Profile Bar */}
      {!user ? (
        <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-sky-300" />
            <h2 className="font-display text-lg font-extrabold text-white">
              NovaPlay Hesabına Bağlan
            </h2>
          </div>
          <div className="flex gap-1.5 p-1 rounded-xl bg-[#0b1020] max-w-xs">
            {(['login', 'register', 'guest'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setAuthTab(tab)}
                className={`flex-1 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                  authTab === tab ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab === 'login' ? 'Giriş' : tab === 'register' ? 'Hesap Aç' : 'Hızlı Gir'}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => void handleAuth(e)} className="flex flex-wrap gap-2.5 items-center">
            {authTab === 'guest' ? (
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Oyuncu ismin"
                className="h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sky-400 min-w-[200px]"
              />
            ) : (
              <>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Kullanıcı adı"
                  className="h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sky-400 min-w-[180px]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifre (en az 6)"
                  className="h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sky-400 min-w-[180px]"
                />
              </>
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="h-11 px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
            >
              {authBusy ? 'Bağlanıyor...' : authTab === 'login' ? 'Giriş Yap' : authTab === 'register' ? 'Hesap Aç' : 'Bağlan'}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl bg-[#111830] border border-white/10 px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 font-display font-extrabold text-sm">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white truncate">
                {user.displayName} {user.isFounder ? '· Kurucu' : ''}
              </div>
              <div className="text-[11px] text-emerald-300 font-semibold">
                {user.isAnonymous ? 'Hızlı giriş (arkadaş eklemek için hesap aç)' : 'Çevrimiçi bağlı'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => clearAppSession()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-xs font-bold text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Çıkış</span>
          </button>
        </div>
      )}

      {mode === 'friends' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Friends Management */}
          <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-emerald-300" />
              <h2 className="font-display text-xl font-extrabold text-white">
                Arkadaş Ekle & Liste
              </h2>
            </div>

            {user && !user.isAnonymous && (
              <form onSubmit={(e) => void handleAddFriend(e)} className="flex gap-2">
                <input
                  type="text"
                  value={friendInput}
                  onChange={(e) => setFriendInput(e.target.value)}
                  placeholder="Kullanıcı adı yaz..."
                  className="flex-1 h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ekle</span>
                </button>
              </form>
            )}

            {requests.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                <div className="text-xs font-extrabold text-amber-300">
                  Gelen İstekler ({requests.length})
                </div>
                {requests.map((r) => (
                  <div
                    key={r.fromSlug}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#0b1020] border border-amber-400/25 px-3.5 py-2.5"
                  >
                    <span className="text-sm font-bold text-white">{r.fromName}</span>
                    <button
                      type="button"
                      onClick={() => void handleAcceptRequest(r.fromSlug)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Kabul Et</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {friends.length === 0 ? (
                <div className="rounded-xl bg-[#0b1020] border border-white/10 p-4 text-xs text-slate-400 text-center">
                  {user && !user.isAnonymous
                    ? 'Henüz arkadaşın yok. Yukarıya arkadaşının kullanıcı adını yazıp ekle!'
                    : 'Arkadaş listeni görmek için hesap aç veya giriş yap.'}
                </div>
              ) : (
                friends.map((f) => (
                  <div
                    key={f.uid}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#0b1020] border border-white/10 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-white flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${f.isOnline ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                        <span className="truncate">{f.displayName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 pl-4">
                        {f.gameLabel} {f.roomCode ? `· Oda: ${f.roomCode}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleQuickDuel(f.displayName)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[11px] font-extrabold text-slate-950 cursor-pointer"
                        title="1v1 Düello odası kur"
                      >
                        <Swords className="w-3 h-3" />
                        <span>Düello</span>
                      </button>
                      {f.roomCode && (
                        <button
                          type="button"
                          onClick={() => {
                            const srv = servers.find((s) => s.code === f.roomCode);
                            const targetId = srv ? GAME_META[srv.gameType].launcherId : 'oyun-4';
                            onJoinServer(targetId, f.roomCode!);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-[11px] font-extrabold text-white cursor-pointer"
                        >
                          Katıl
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRemoveFriend(f.slug)}
                        aria-label="Arkadaşı çıkar"
                        className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Live Online Players */}
          <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-sky-300" />
                <h2 className="font-display text-xl font-extrabold text-white">
                  Şu An Çevrimiçi ({onlinePlayers.length})
                </h2>
              </div>
            </div>
            <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto">
              {onlinePlayers.length === 0 ? (
                <div className="rounded-xl bg-[#0b1020] border border-white/10 p-4 text-xs text-slate-400 text-center">
                  Şu an bağlı başka oyuncu yok. Hesabına giriş yap, çevrimiçi görün!
                </div>
              ) : (
                onlinePlayers.map((p) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#0b1020] border border-white/10 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-white flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <span>{p.displayName}</span>
                        {p.isFounder && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            Kurucu
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 pl-4">{p.gameLabel}</div>
                    </div>
                    {user && !user.isAnonymous && p.uid !== user.uid && (
                      <button
                        type="button"
                        onClick={() => {
                          setFriendInput(p.displayName);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-emerald-600/30 text-[11px] font-bold text-slate-200 cursor-pointer"
                      >
                        Ekle
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Create Server Form */}
          <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
            <h2 className="font-display text-xl font-extrabold text-white">Yeni Sunucu Kur</h2>
            <form onSubmit={(e) => void handleCreateServer(e)} className="flex flex-wrap gap-3 items-center">
              <input
                type="text"
                maxLength={32}
                value={newServerName}
                onChange={(e) => setNewServerName(e.target.value)}
                placeholder="Sunucu adı (ör: Gece Kaçışı)"
                className="flex-1 min-w-[200px] h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sky-400"
              />
              <select
                value={newServerGame}
                onChange={(e) => setNewServerGame(e.target.value as OnlineGameType)}
                className="h-11 px-3.5 rounded-xl bg-[#0b1020] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-sky-400"
              >
                <option value="escape_room">Kilitli Oda (Kaçış 3D)</option>
                <option value="serbest_dunya">Serbest Dünya 3D</option>
                <option value="sayi_kralligi">Sayı Krallığı 3D</option>
              </select>
              <button
                type="submit"
                className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-2 border-emerald-800 text-white text-sm font-extrabold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Sunucu Kur & Gir</span>
              </button>
            </form>
          </section>

          {/* Active Servers Browser */}
          <section className="rounded-3xl bg-[#111830] border border-white/10 p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold text-white">
                Katılınabilir Sunucular ({filteredServers.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'escape_room', 'serbest_dunya', 'sayi_kralligi'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setServerFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                      serverFilter === f
                        ? 'bg-sky-500 border-sky-300 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {f === 'all' ? 'Tümü' : GAME_META[f].label}
                  </button>
                ))}
              </div>
            </div>

            {filteredServers.length === 0 ? (
              <div className="rounded-2xl bg-[#0b1020] border border-white/10 p-8 text-center text-sm text-slate-400">
                Şu an aktif sunucu yok. Yukarıdan kendi sunucunu kurup arkadaşlarını davet edebilirsin!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredServers.map((s) => {
                  const meta = GAME_META[s.gameType];
                  return (
                    <div
                      key={s.code}
                      className="rounded-2xl bg-[#0b1020] border border-white/10 hover:border-sky-400/40 p-4 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${meta.color}`}>
                            {meta.label}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            {s.code}
                          </span>
                        </div>
                        <div className="font-display text-base font-extrabold text-white truncate">
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Kurucu: {s.hostName} · {s.playerCount}/{s.maxPlayers} oyuncu
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinServer(meta.launcherId, s.code)}
                        className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-xs font-extrabold text-white cursor-pointer shrink-0"
                      >
                        Katıl
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
