import { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  MessageCircle,
  Plus,
  User as UserIcon,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { QUICK_EMOTES, type OnlinePlayerState } from '../../hooks/useOnlineRoom';
import type { AppAuthUser } from '../../lib/appAuth';

interface OnlineRoomModalProps {
  title: string;
  authReady: boolean;
  user: AppAuthUser | null;
  roomCode: string | null;
  isHost: boolean;
  busy: boolean;
  errorMsg: string | null;
  emailProviderDisabled?: boolean;
  players: OnlinePlayerState[];
  onSignIn: () => void;
  onLoginAsGuest?: (nickname: string) => Promise<boolean>;
  onLoginWithPassword?: (identifier: string, password: string) => Promise<boolean>;
  onRegisterWithPassword?: (identifier: string, password: string) => Promise<boolean>;
  onSendVerification?: () => Promise<string>;
  onRefreshAuth?: () => Promise<boolean>;
  onSignOut: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendEmote: (text: string) => void;
  onClose: () => void;
}

export function OnlineRoomModal({
  title,
  authReady,
  user,
  roomCode,
  isHost,
  busy,
  errorMsg,
  players,
  onLoginAsGuest,
  onLoginWithPassword,
  onRegisterWithPassword,
  onSendVerification,
  onRefreshAuth,
  onSignOut,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendEmote,
  onClose,
}: OnlineRoomModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [authTab, setAuthTab] = useState<'guest' | 'login' | 'register'>('guest');
  const [nickname, setNickname] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-white border-2 border-slate-200 p-6 shadow-2xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 leading-tight">
                {title} · Çevrimiçi
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                Google yok, 2FA yok! İsimle gir veya şifreli hesabınla bağlan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-10 h-10 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm font-semibold text-red-700">
            {errorMsg}
          </div>
        )}

        {!authReady ? (
          <div className="py-6 text-center text-sm font-semibold text-slate-500">
            Bağlantı hazırlanıyor...
          </div>
        ) : !user ? (
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
              <button
                type="button"
                onClick={() => setAuthTab('guest')}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  authTab === 'guest' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                İsimle Gir
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  authTab === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  authTab === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Hesap Aç
              </button>
            </div>

            {authTab === 'guest' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onLoginAsGuest?.(nickname);
                }}
                className="flex flex-col gap-3"
              >
                <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                  Hesap açmadan sadece oyuncu ismini yazıp hemen odaya katıl veya oda kur!
                </p>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Oyuncu ismin (ör: Ahmet)"
                  className="h-12 rounded-xl border-2 border-slate-300 px-3.5 text-base font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="submit"
                  disabled={busy || nickname.trim().length < 2}
                  className="tactile-key w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <UserIcon className="w-5 h-5" />
                  <span>{busy ? 'Giriliyor...' : 'Hızlı Gir ve Oyna'}</span>
                </button>
              </form>
            )}

            {authTab === 'login' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onLoginWithPassword?.(identifier, password);
                }}
                className="flex flex-col gap-2.5"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Kullanıcı adı veya e-posta"
                  className="h-12 rounded-xl border-2 border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifre (en az 6 karakter)"
                  className="h-12 rounded-xl border-2 border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="tactile-key w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-4 border-indigo-900 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Bekle...' : 'Şifre ile Giriş Yap'}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onRegisterWithPassword?.(identifier, password);
                }}
                className="flex flex-col gap-2.5"
              >
                <p className="text-[11px] font-semibold text-slate-600">
                  Firebase veya 2FA yok! Kullanıcı adını ve şifreni belirle; PC ve akıllı tahtada aynı hesapla devam et.
                </p>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="E-posta (doğrulamalı) veya kullanıcı adı"
                  className="h-12 rounded-xl border-2 border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifre belirle (en az 6 karakter)"
                  className="h-12 rounded-xl border-2 border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="tactile-key w-full py-3.5 rounded-2xl bg-blue-700 hover:bg-blue-800 border-b-4 border-blue-950 text-white font-display text-lg font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Açılıyor...' : 'Hesap Aç'}
                </button>
              </form>
            )}
          </div>
        ) : !roomCode ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500">
                  {user.isAnonymous ? 'İsimle hızlı giriş' : 'Hesap bağlı'}
                </div>
                <div className="text-sm font-extrabold text-slate-900 truncate">
                  {user.displayName || user.email?.split('@')[0] || 'Oyuncu'}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-bold text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Çık</span>
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onCreateRoom}
              className="tactile-key w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 text-white font-display text-lg font-bold cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-5 h-5" />
              <span>{busy ? 'Kuruluyor...' : 'Yeni Oda Kur'}</span>
            </button>

            <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
              <label className="text-xs font-bold text-slate-600">
                6 Haneli Oda Kodu ile Katıl
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="ÖR: K7M9P2"
                  className="flex-1 h-12 rounded-xl border-2 border-slate-300 px-3.5 font-mono text-lg font-extrabold tracking-widest uppercase text-slate-900 focus:outline-none focus:border-indigo-600"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.length !== 6}
                  onClick={() => onJoinRoom(joinCode)}
                  className="tactile-key h-12 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-b-4 border-indigo-900 text-white font-bold cursor-pointer disabled:opacity-45"
                >
                  Katıl
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-indigo-700">
                  {isHost ? 'Senin Odan · Kodu paylaş!' : 'Bağlı Oda'}
                </div>
                <div className="font-mono text-3xl font-black tracking-widest text-indigo-950">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Odadaki Oyuncular ({players.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {players.map((p) => (
                  <span
                    key={p.uid}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                      p.uid === user.uid
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: p.outfitColor }}
                    />
                    {p.displayName}
                    {p.uid === user.uid ? ' (Sen)' : ''}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <MessageCircle className="w-4 h-4 text-indigo-600" />
                <span>Hızlı Mesaj Gönder</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EMOTES.map((msg) => (
                  <button
                    key={msg}
                    type="button"
                    onClick={() => {
                      onSendEmote(msg);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 text-xs font-bold text-slate-800 cursor-pointer transition-colors"
                  >
                    {msg}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="w-full py-3 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm cursor-pointer"
            >
              Odadan Ayrıl
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
