import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiFetch,
  clearAppSession,
  setAppSession,
  subscribeAppAuth,
  type AppAuthUser,
} from '../lib/appAuth';
import type { HairStyle, HeroGender } from '../types/rpg';

export type OnlineGameType = 'sayi_kralligi' | 'serbest_dunya' | 'escape_room';

export interface EscapeCoopState {
  roomIdx: number;
  solvedIds: string[];
  inventory: string[];
  strikes: number;
  updatedAt?: number;
}

export interface OnlinePlayerState {
  uid: string;
  displayName: string;
  gender: HeroGender;
  hairStyle: HairStyle;
  hairColor: string;
  outfitColor: string;
  worldId: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  emote: string;
  emoteId: number;
}

export interface OnlineBlockState {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
}

export interface OnlineChatMessage {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderColor: string;
  text: string;
}

export interface AvatarSnapshot {
  displayName: string;
  gender: HeroGender;
  hairStyle: HairStyle;
  hairColor: string;
  outfitColor: string;
  worldId: number;
}

const VALID_HAIR: HairStyle[] = ['short', 'curly', 'long', 'spiky', 'bun', 'ponytail', 'buns'];
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeHex(val: string, fallback: string): string {
  return HEX_RE.test(val) ? val : fallback;
}

function sanitizeName(val: string): string {
  const clean = val.trim().slice(0, 24);
  return clean.length > 0 ? clean : 'Oyuncu';
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function blockDocId(x: number, y: number, z: number): string {
  const enc = (n: number) => (n < 0 ? `m${Math.abs(n)}` : `${n}`);
  return `${enc(Math.round(x))}_${Math.round(y)}_${enc(Math.round(z))}`;
}

export const QUICK_EMOTES = [
  'Merhaba!',
  'Gel buraya!',
  'Harika!',
  'Birlikte oynayalım!',
  'Hadi savaşalım!',
];

interface AuthApiResponse {
  token?: string;
  user?: AppAuthUser;
  error?: string;
}

interface RoomStateResponse {
  roomCode?: string;
  roomName?: string;
  isHost?: boolean;
  players?: OnlinePlayerState[];
  blocks?: OnlineBlockState[];
  messages?: OnlineChatMessage[];
  escapeState?: EscapeCoopState;
  error?: string;
}

export function useOnlineRoom(gameType: OnlineGameType, avatar: AvatarSnapshot) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [players, setPlayers] = useState<OnlinePlayerState[]>([]);
  const [remoteBlocks, setRemoteBlocks] = useState<OnlineBlockState[]>([]);
  const [messages, setMessages] = useState<OnlineChatMessage[]>([]);
  const [escapeState, setEscapeState] = useState<EscapeCoopState | null>(null);

  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const emoteCounterRef = useRef(0);
  const lastSyncRef = useRef<{ t: number; x: number; y: number; z: number; worldId: number }>({
    t: 0,
    x: 999,
    y: 999,
    z: 999,
    worldId: -1,
  });

  useEffect(() => {
    const unsub = subscribeAppAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live room sync via lightweight HTTP polling (zero Firebase, zero WebSocket dropouts!)
  useEffect(() => {
    if (!authReady || !user || !roomCode) {
      setPlayers([]);
      setRemoteBlocks([]);
      setMessages([]);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      try {
        const res = await apiFetch<RoomStateResponse>(`/api/rooms/${roomCode}/state`);
        if (cancelled) return;
        if (res.ok) {
          if (Array.isArray(res.data.players)) setPlayers(res.data.players);
          if (Array.isArray(res.data.blocks)) setRemoteBlocks(res.data.blocks);
          if (Array.isArray(res.data.messages)) setMessages(res.data.messages);
          if (res.data.escapeState) setEscapeState(res.data.escapeState);
        } else if (res.status === 404) {
          setErrorMsg('Oda bağlantısı sonlandı.');
          setRoomCode(null);
          setIsHost(false);
        }
      } catch {
        // transient network hiccup; keep trying
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 1100);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authReady, roomCode, user]);

  const loginAsGuest = useCallback(async (rawNickname: string) => {
    const nick = sanitizeName(rawNickname);
    if (nick.length < 2) {
      setErrorMsg('Lütfen en az 2 harfli bir oyuncu ismi yaz.');
      return false;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthApiResponse>('/api/auth/guest', {
        method: 'POST',
        body: JSON.stringify({ nickname: nick }),
      });
      if (!res.ok || !res.data.token || !res.data.user) {
        setErrorMsg(res.data.error || 'Hızlı giriş yapılamadı.');
        return false;
      }
      avatarRef.current = { ...avatarRef.current, displayName: res.data.user.displayName };
      setAppSession(res.data.token, res.data.user);
      return true;
    } catch {
      setErrorMsg('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const loginWithPassword = useCallback(async (identifier: string, password: string) => {
    const cleanId = identifier.trim();
    if (cleanId.length < 2 || password.length < 6) {
      setErrorMsg('Kullanıcı adını (veya e-postanı) ve en az 6 haneli şifreni gir.');
      return false;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthApiResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanId, password }),
      });
      if (!res.ok || !res.data.token || !res.data.user) {
        setErrorMsg(res.data.error || 'Kullanıcı adı veya şifre hatalı.');
        return false;
      }
      avatarRef.current = { ...avatarRef.current, displayName: res.data.user.displayName };
      setAppSession(res.data.token, res.data.user);
      return true;
    } catch {
      setErrorMsg('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const registerWithPassword = useCallback(async (rawIdentifier: string, password: string) => {
    const rawTrim = rawIdentifier.trim();
    if (rawTrim.length < 2) {
      setErrorMsg('Kullanıcı adı veya e-posta en az 2 karakter olmalı.');
      return false;
    }
    if (password.length < 6) {
      setErrorMsg('Şifre en az 6 karakter olmalı.');
      return false;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthApiResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ identifier: rawTrim, password }),
      });
      if (!res.ok || !res.data.token || !res.data.user) {
        setErrorMsg(res.data.error || 'Hesap oluşturulamadı.');
        return false;
      }
      avatarRef.current = { ...avatarRef.current, displayName: res.data.user.displayName };
      setAppSession(res.data.token, res.data.user);
      return true;
    } catch {
      setErrorMsg('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const sendVerificationEmail = useCallback(async (): Promise<string> => {
    return 'Bu hesap sistemi Firebase veya 2FA gerektirmez; hesabın doğrudan aktif!';
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const res = await apiFetch<{ user?: AppAuthUser }>('/api/auth/me');
    return Boolean(res.ok && res.data.user);
  }, [user]);

  const signOutUser = useCallback(async () => {
    if (roomCode && user) {
      try {
        await apiFetch(`/api/rooms/${roomCode}/leave`, { method: 'POST' });
      } catch {
        // ignore cleanup failure
      }
    }
    setRoomCode(null);
    setIsHost(false);
    setPlayers([]);
    setRemoteBlocks([]);
    setMessages([]);
    clearAppSession();
  }, [roomCode, user]);

  const currentPosePayload = (x = 0, y = 0, z = 2, yaw = 0) => {
    const av = avatarRef.current;
    return {
      displayName: sanitizeName(av.displayName),
      gender: av.gender === 'girl' ? 'girl' : 'boy',
      hairStyle: VALID_HAIR.includes(av.hairStyle) ? av.hairStyle : 'short',
      hairColor: sanitizeHex(av.hairColor, '#6b3e26'),
      outfitColor: sanitizeHex(av.outfitColor, '#059669'),
      worldId: clamp(Math.round(av.worldId || 1), 1, 100),
      x: clamp(x, -180, 180),
      y: clamp(y, 0, 65),
      z: clamp(z, -180, 180),
      yaw: clamp(yaw, -9.5, 9.5),
    };
  };

  const createRoom = useCallback(async (roomName?: string) => {
    if (!user) {
      setErrorMsg('Önce giriş yapmalısın.');
      return null;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiFetch<RoomStateResponse>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({ gameType, roomName, ...currentPosePayload() }),
      });
      if (!res.ok || !res.data.roomCode) {
        setErrorMsg(res.data.error || 'Oda oluşturulamadı.');
        return null;
      }
      setIsHost(true);
      setRoomCode(res.data.roomCode);
      if (Array.isArray(res.data.players)) setPlayers(res.data.players);
      if (Array.isArray(res.data.blocks)) setRemoteBlocks(res.data.blocks);
      if (Array.isArray(res.data.messages)) setMessages(res.data.messages);
      if (res.data.escapeState) setEscapeState(res.data.escapeState);
      return res.data.roomCode;
    } catch {
      setErrorMsg('Oda oluşturulamadı. Tekrar dene.');
      return null;
    } finally {
      setBusy(false);
    }
  }, [gameType, user]);

  const joinRoom = useCallback(
    async (rawCode: string) => {
      if (!user) {
        setErrorMsg('Önce giriş yapmalısın.');
        return false;
      }
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) {
        setErrorMsg('Oda kodu 6 karakter olmalı (ör: K7M9P2).');
        return false;
      }
      setErrorMsg(null);
      setBusy(true);
      try {
        const res = await apiFetch<RoomStateResponse>(`/api/rooms/${code}/join`, {
          method: 'POST',
          body: JSON.stringify({ gameType, ...currentPosePayload() }),
        });
        if (!res.ok) {
          setErrorMsg(res.data.error || 'Odaya katılınamadı.');
          return false;
        }
        setIsHost(Boolean(res.data.isHost));
        setRoomCode(code);
        if (Array.isArray(res.data.players)) setPlayers(res.data.players);
        if (Array.isArray(res.data.blocks)) setRemoteBlocks(res.data.blocks);
        if (Array.isArray(res.data.messages)) setMessages(res.data.messages);
        if (res.data.escapeState) setEscapeState(res.data.escapeState);
        return true;
      } catch {
        setErrorMsg('Odaya katılınamadı. Kodu kontrol et.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [gameType, user]
  );

  const leaveRoom = useCallback(async () => {
    const code = roomCode;
    setRoomCode(null);
    setIsHost(false);
    setPlayers([]);
    setRemoteBlocks([]);
    setMessages([]);
    if (code && user) {
      try {
        await apiFetch(`/api/rooms/${code}/leave`, { method: 'POST' });
      } catch {
        // ignore on exit
      }
    }
  }, [roomCode, user]);

  const syncPose = useCallback(
    (x: number, y: number, z: number, yaw: number, worldId?: number) => {
      if (!roomCode || !user) return;
      const now = Date.now();
      const prev = lastSyncRef.current;
      const wId = clamp(Math.round(worldId ?? avatarRef.current.worldId ?? 1), 1, 100);
      const moved = Math.hypot(x - prev.x, z - prev.z) + Math.abs(y - prev.y);
      if (now - prev.t < 900) return;
      if (moved < 0.3 && wId === prev.worldId) return;
      lastSyncRef.current = { t: now, x, y, z, worldId: wId };
      void apiFetch(`/api/rooms/${roomCode}/pose`, {
        method: 'POST',
        body: JSON.stringify({ ...currentPosePayload(x, y, z, yaw), worldId: wId }),
      }).catch(() => {});
    },
    [roomCode, user]
  );

  const sendEmote = useCallback(
    async (text: string) => {
      if (!roomCode || !user) return;
      emoteCounterRef.current += 1;
      const safe = text.trim().slice(0, 32);
      try {
        await apiFetch(`/api/rooms/${roomCode}/pose`, {
          method: 'POST',
          body: JSON.stringify({
            ...currentPosePayload(lastSyncRef.current.x === 999 ? 0 : lastSyncRef.current.x, Math.max(0, lastSyncRef.current.y === 999 ? 0 : lastSyncRef.current.y), lastSyncRef.current.z === 999 ? 2 : lastSyncRef.current.z, 0),
            emote: safe,
            emoteId: emoteCounterRef.current,
          }),
        });
      } catch {
        // ignore
      }
    },
    [roomCode, user]
  );

  const placeRemoteBlock = useCallback(
    async (x: number, y: number, z: number, color: string) => {
      if (!roomCode || !user || gameType !== 'serbest_dunya') return;
      try {
        await apiFetch(`/api/rooms/${roomCode}/blocks`, {
          method: 'POST',
          body: JSON.stringify({
            x: Math.round(x),
            y: Math.round(y),
            z: Math.round(z),
            color: sanitizeHex(color, '#4ade80'),
          }),
        });
      } catch {
        // ignore
      }
    },
    [gameType, roomCode, user]
  );

  const removeRemoteBlock = useCallback(
    async (x: number, y: number, z: number) => {
      if (!roomCode || !user || gameType !== 'serbest_dunya') return;
      try {
        const id = blockDocId(x, y, z);
        await apiFetch(`/api/rooms/${roomCode}/blocks/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    },
    [gameType, roomCode, user]
  );

  const sendChatMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      if (!roomCode || !user) return false;
      const text = rawText.trim().slice(0, 160);
      if (!text) return false;
      try {
        const res = await apiFetch<{ ok?: boolean; message?: OnlineChatMessage }>(
          `/api/rooms/${roomCode}/messages`,
          {
            method: 'POST',
            body: JSON.stringify({ text }),
          }
        );
        if (res.ok && res.data.message) {
          setMessages((prev) => [...prev.slice(-59), res.data.message!]);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [roomCode, user]
  );

  const syncEscapeState = useCallback(
    async (patch: { roomIdx?: number; solvedIds?: string[]; inventory?: string[]; strikes?: number; reset?: boolean }) => {
      if (!roomCode || !user || gameType !== 'escape_room') return;
      try {
        const res = await apiFetch<{ ok?: boolean; escapeState?: EscapeCoopState }>(
          `/api/rooms/${roomCode}/escape-state`,
          {
            method: 'POST',
            body: JSON.stringify(patch),
          }
        );
        if (res.ok && res.data.escapeState) {
          setEscapeState(res.data.escapeState);
        }
      } catch {
        // ignore transient network drop
      }
    },
    [gameType, roomCode, user]
  );

  const otherPlayers = players.filter((p) => p.uid !== user?.uid);

  return {
    authReady,
    user,
    roomCode,
    isHost,
    busy,
    errorMsg,
    emailProviderDisabled: false,
    setErrorMsg,
    players,
    otherPlayers,
    remoteBlocks,
    messages,
    escapeState,
    signIn: async () => {},
    loginAsGuest,
    loginWithPassword,
    registerWithPassword,
    sendVerificationEmail,
    refreshAuthUser,
    signOutUser,
    createRoom,
    joinRoom,
    leaveRoom,
    syncPose,
    sendEmote,
    sendChatMessage,
    placeRemoteBlock,
    removeRemoteBlock,
    syncEscapeState,
  };
}
