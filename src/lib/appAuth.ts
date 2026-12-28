// Hybrid Account & Sync Client (Zero Firebase, Zero Google Popup, Zero 2FA!)
// - On Web with Express backend (/api/*): uses real server auth + online rooms + chat.
// - On Desktop EXE (Electron file://), Android APK (Capacitor), or offline: automatically
//   uses a built-in on-device salted account store in localStorage so Hesap & Kurucu (Ywf067)
//   ALWAYS work cleanly!

export interface AppAuthUser {
  uid: string;
  displayName: string;
  email: string | null;
  isAnonymous: boolean;
  emailVerified: boolean;
  isFounder: boolean;
}

type Listener = (user: AppAuthUser | null) => void;

const LOCAL_ACCOUNTS_KEY = 'sayi_arenasi_local_accounts_v2';
const FOUNDER_SLUG = 'ywf067';

interface LocalAccountRecord {
  uid: string;
  slug: string;
  identifier: string;
  displayName: string;
  isEmail: boolean;
  isFounder: boolean;
  salt: string;
  passwordHash: string;
  createdAt: number;
  profile: Record<string, unknown> | null;
  rpgProfile: Record<string, unknown> | null;
}

interface LocalAccountsStore {
  founderUid: string | null;
  users: Record<string, LocalAccountRecord>;
}

let currentToken: string | null = null;
let currentUser: AppAuthUser | null = null;
let forceLocalMode = false;
const listeners = new Set<Listener>();

function isStandaloneOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  return proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:' || proto === 'app:';
}

export function isLocalAccountMode(): boolean {
  return forceLocalMode || isStandaloneOrigin();
}

function emit(): void {
  for (const fn of listeners) fn(currentUser);
}

export function subscribeAppAuth(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentUser);
  return () => {
    listeners.delete(listener);
  };
}

export function getAppAuthUser(): AppAuthUser | null {
  return currentUser;
}

export function getAppAuthToken(): string | null {
  return currentToken;
}

export function setAppSession(token: string, user: AppAuthUser): void {
  currentToken = token;
  currentUser = user;
  emit();
}

export function clearAppSession(): void {
  currentToken = null;
  currentUser = null;
  emit();
}

// --- On-Device Account Store (for Electron EXE, Android APK & Offline) ---
function loadLocalStore(): LocalAccountsStore {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalAccountsStore>;
      return {
        founderUid: typeof parsed.founderUid === 'string' ? parsed.founderUid : null,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return { founderUid: null, users: {} };
}

function saveLocalStore(store: LocalAccountsStore): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function makeSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  const payload = `sa_v2:${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(payload);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // file:// origins may restrict subtle crypto; fall back below
  }
  let acc = payload;
  for (let r = 0; r < 6; r += 1) {
    acc = fallbackHash(`${r}:${acc}:${salt}`);
  }
  return `fb_${acc}`;
}

function slugifyId(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

function sanitizeDisplay(raw: string): string {
  return raw.trim().slice(0, 24).replace(/[^\p{L}\p{N}_\- ]/gu, '') || 'Oyuncu';
}

async function handleLocalApi<T>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const method = (options.method || 'GET').toUpperCase();
  let body: Record<string, unknown> = {};
  if (typeof options.body === 'string') {
    try {
      body = JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  const wrap = (ok: boolean, status: number, data: Record<string, unknown>) => ({
    ok,
    status,
    data: data as T,
  });

  if (url === '/api/health') {
    const store = loadLocalStore();
    return wrap(true, 200, { ok: true, mode: 'local-app', founderClaimed: Boolean(store.founderUid) });
  }

  if (url === '/api/auth/guest' && method === 'POST') {
    const nick = sanitizeDisplay(String(body.nickname ?? ''));
    if (nick.length < 2) {
      return wrap(false, 400, { error: 'Lütfen en az 2 harfli bir oyuncu ismi yaz.' });
    }
    if (slugifyId(nick) === FOUNDER_SLUG) {
      return wrap(false, 403, { error: 'Ywf067 ismi Kurucu hesabına ayrılmıştır. Şifre ile giriş yap.' });
    }
    const user: AppAuthUser = {
      uid: `local_guest_${makeSalt().slice(0, 10)}`,
      displayName: nick,
      email: null,
      isAnonymous: true,
      emailVerified: false,
      isFounder: false,
    };
    return wrap(true, 200, { token: `local:${user.uid}`, user });
  }

  if (url === '/api/auth/register' && method === 'POST') {
    const rawId = String(body.identifier ?? '').trim();
    const password = String(body.password ?? '');
    if (rawId.length < 2) {
      return wrap(false, 400, { error: 'Kullanıcı adı veya e-posta en az 2 karakter olmalı.' });
    }
    if (password.length < 6) {
      return wrap(false, 400, { error: 'Şifre en az 6 karakter olmalı.' });
    }
    const slug = slugifyId(rawId);
    const store = loadLocalStore();
    if (store.users[slug]) {
      return wrap(false, 409, { error: 'Bu kullanıcı adı zaten kayıtlı. Giriş Yap sekmesini dene.' });
    }
    const isEmail = rawId.includes('@');
    const displayName = isEmail ? sanitizeDisplay(rawId.split('@')[0]) : sanitizeDisplay(rawId);
    const claimsFounder =
      !store.founderUid && (slug === FOUNDER_SLUG || slugifyId(displayName) === FOUNDER_SLUG);
    const salt = makeSalt();
    const passwordHash = await hashLocalPassword(password, salt);
    const uid = `local_u_${makeSalt().slice(0, 12)}`;
    const rec: LocalAccountRecord = {
      uid,
      slug,
      identifier: rawId,
      displayName: claimsFounder ? 'Ywf067' : displayName,
      isEmail,
      isFounder: claimsFounder,
      salt,
      passwordHash,
      createdAt: Date.now(),
      profile: null,
      rpgProfile: null,
    };
    if (claimsFounder) store.founderUid = uid;
    store.users[slug] = rec;
    saveLocalStore(store);

    const user: AppAuthUser = {
      uid: rec.uid,
      displayName: rec.displayName,
      email: rec.isEmail ? rec.identifier : null,
      isAnonymous: false,
      emailVerified: true,
      isFounder: rec.isFounder,
    };
    return wrap(true, 200, { token: `local:${uid}`, user });
  }

  if (url === '/api/auth/login' && method === 'POST') {
    const rawId = String(body.identifier ?? '').trim();
    const password = String(body.password ?? '');
    const slug = slugifyId(rawId);
    const store = loadLocalStore();
    const rec =
      store.users[slug] ??
      Object.values(store.users).find(
        (u) => slugifyId(u.displayName) === slug || slugifyId(u.identifier) === slug
      );
    if (!rec) {
      return wrap(false, 401, { error: 'Hesap bulunamadı. Önce Hesap Aç sekmesinden oluştur.' });
    }
    const candidate = await hashLocalPassword(password, rec.salt);
    if (candidate !== rec.passwordHash) {
      return wrap(false, 401, { error: 'Şifre hatalı.' });
    }
    const user: AppAuthUser = {
      uid: rec.uid,
      displayName: rec.displayName,
      email: rec.isEmail ? rec.identifier : null,
      isAnonymous: false,
      emailVerified: true,
      isFounder: rec.isFounder,
    };
    return wrap(true, 200, { token: `local:${rec.uid}`, user });
  }

  if (url === '/api/auth/me') {
    if (!currentUser) return wrap(false, 401, { error: 'Oturum açık değil.' });
    return wrap(true, 200, { user: currentUser });
  }

  if (url === '/api/profile') {
    if (!currentUser || currentUser.isAnonymous) {
      return method === 'GET' ? wrap(true, 200, { profile: null }) : wrap(true, 200, { ok: false, skipped: true });
    }
    const store = loadLocalStore();
    const rec = Object.values(store.users).find((u) => u.uid === currentUser!.uid);
    if (!rec) return wrap(false, 404, { error: 'Hesap bulunamadı.' });
    if (method === 'GET') {
      return wrap(true, 200, { profile: rec.profile ?? null });
    }
    rec.profile = { ...body, updatedAt: Date.now() };
    saveLocalStore(store);
    return wrap(true, 200, { ok: true, updatedAt: Date.now() });
  }

  if (url === '/api/rpg-profile') {
    if (!currentUser || currentUser.isAnonymous) {
      return method === 'GET' ? wrap(true, 200, { rpgProfile: null }) : wrap(true, 200, { ok: false, skipped: true });
    }
    const store = loadLocalStore();
    const rec = Object.values(store.users).find((u) => u.uid === currentUser!.uid);
    if (!rec) return wrap(false, 404, { error: 'Hesap bulunamadı.' });
    if (method === 'GET') {
      return wrap(true, 200, { rpgProfile: rec.rpgProfile ?? null });
    }
    rec.rpgProfile = { ...body, updatedAt: Date.now() };
    saveLocalStore(store);
    return wrap(true, 200, { ok: true, updatedAt: Date.now() });
  }

  // Online rooms require a live Express backend
  if (url.startsWith('/api/rooms')) {
    return wrap(false, 503, {
      error: 'Çevrimiçi odalar için web bağlantısı gerekir. Hesabın ve Kurucu panelin çevrimdışı da açık!',
    });
  }

  return wrap(false, 404, { error: 'İstek desteklenmiyor.' });
}

export async function apiFetch<T = Record<string, unknown>>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const isLocalSupported =
    url === '/api/health' ||
    url.startsWith('/api/auth/') ||
    url === '/api/profile' ||
    url === '/api/rpg-profile' ||
    url.startsWith('/api/rooms');

  if (isLocalSupported && (isStandaloneOrigin() || (forceLocalMode && !url.startsWith('/api/rooms')) || (currentToken && currentToken.startsWith('local:')))) {
    return handleLocalApi<T>(url, options);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (currentToken && !currentToken.startsWith('local:')) {
    headers.Authorization = `Bearer ${currentToken}`;
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    // If a static host / Electron dev server returned HTML or 404 for /api/auth/*, switch smoothly to local account engine!
    if (isLocalSupported && (!isJson || (res.status === 404 && url.startsWith('/api/auth/')))) {
      forceLocalMode = true;
      return handleLocalApi<T>(url, options);
    }

    let data: T;
    try {
      data = (await res.json()) as T;
    } catch {
      data = {} as T;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    // Network unreachable (offline APK / desktop app / no server) -> seamlessly use built-in on-device account store
    if (isLocalSupported) {
      forceLocalMode = true;
      return handleLocalApi<T>(url, options);
    }
    throw new Error('Sunucuya ulaşılamadı.');
  }
}
