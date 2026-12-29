import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Session signing secret from env, falling back to an ephemeral in-memory random key
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const FOUNDER_NAME = 'Ywf067';
const FOUNDER_SLUG = 'ywf067';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const VALID_HAIR = new Set(['short', 'curly', 'long', 'spiky', 'bun', 'ponytail', 'buns']);
const VALID_FLOOR = new Set(['wood', 'marble', 'carpet', 'checker']);
const VALID_GAMES = new Set(['sayi_kralligi', 'serbest_dunya', 'escape_room']);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;

type FloorStyle = 'wood' | 'marble' | 'carpet' | 'checker';
type GameType = 'sayi_kralligi' | 'serbest_dunya' | 'escape_room';

interface StoredProfile {
  username: string;
  coins: number;
  xp: number;
  level: number;
  eps: number;
  psm: number;
  gems: number;
  quizScore: number;
  monstersDefeated: number;
  unlockedDistrict: number;
  selectedOutfitId: string;
  ownedOutfits: string[];
  selectedCarId: string;
  ownedCars: string[];
  questProgress: Record<string, number>;
  claimedQuests: string[];
  houseName: string;
  houseWallColor: string;
  houseRoofColor: string;
  houseBedColor: string;
  houseFloorStyle: FloorStyle;
  houseLevel: number;
  updatedAt: number;
}

interface StoredUser {
  uid: string;
  slug: string;
  identifier: string;
  displayName: string;
  isEmail: boolean;
  emailVerified: boolean;
  isFounder: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
  profile: StoredProfile | null;
  rpgProfile?: Record<string, unknown> | null;
  friends?: string[];
  friendRequests?: { fromSlug: string; fromUid: string; fromName: string; createdAt: number }[];
}

interface OnlinePresence {
  uid: string;
  slug: string;
  displayName: string;
  isFounder: boolean;
  gameLabel: string;
  roomCode: string | null;
  updatedAt: number;
}

interface EscapeCoopState {
  roomIdx: number;
  solvedIds: string[];
  inventory: string[];
  strikes: number;
  updatedAt: number;
}

interface DiskStore {
  founderUid: string | null;
  users: Record<string, StoredUser>;
}

interface TokenPayload {
  uid: string;
  displayName: string;
  email: string | null;
  isAnonymous: boolean;
  emailVerified: boolean;
  isFounder: boolean;
  exp: number;
}

interface RoomPlayer {
  uid: string;
  displayName: string;
  gender: 'boy' | 'girl';
  hairStyle: string;
  hairColor: string;
  outfitColor: string;
  worldId: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  emote: string;
  emoteId: number;
  updatedAt: number;
}

interface RoomBlock {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
  authorUid: string;
}

interface RoomMessage {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderColor: string;
  text: string;
  createdAt: number;
}

interface ActiveRoom {
  code: string;
  name: string;
  hostUid: string;
  hostName: string;
  gameType: GameType;
  status: 'active' | 'closed';
  createdAt: number;
  updatedAt: number;
  players: Map<string, RoomPlayer>;
  blocks: Map<string, RoomBlock>;
  messages: RoomMessage[];
  escapeState?: EscapeCoopState;
}

interface AuthedRequest extends Request {
  authUser?: TokenPayload;
}

// --- Safe Persistent Store (Zero Plaintext Passwords!) ---
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): DiskStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DiskStore>;
      return {
        founderUid: typeof parsed.founderUid === 'string' ? parsed.founderUid : null,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      };
    }
  } catch {
    // start clean if corrupted
  }
  return { founderUid: null, users: {} };
}

const store: DiskStore = loadStore();
const rooms = new Map<string, ActiveRoom>();
const onlinePresence = new Map<string, OnlinePresence>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function persistStore(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      ensureDataDir();
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(store), 'utf8');
      fs.renameSync(tmp, STORE_PATH);
    } catch {
      // non-fatal on read-only fs
    }
  }, 200);
}

function persistStoreNow(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    ensureDataDir();
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch {
    // non-fatal on read-only fs
  }
}

// --- Crypto Helpers (scrypt + HMAC-SHA256 Bearer Tokens) ---
function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): {
  salt: string;
  hash: string;
} {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (!safeEqualText(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded || typeof decoded.uid !== 'string' || typeof decoded.exp !== 'number') return null;
    if (Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

// --- Input Validation Helpers ---
function clamp(n: unknown, lo: number, hi: number, fallback: number): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(lo, Math.min(hi, num));
}

function clampInt(n: unknown, lo: number, hi: number, fallback: number): number {
  return Math.round(clamp(n, lo, hi, fallback));
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 24).replace(/[^\p{L}\p{N}_\- ]/gu, '');
}

function sanitizeHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HEX_RE.test(raw) ? raw : fallback;
}

function normalizeIdentifier(raw: string): { slug: string; isEmail: boolean; clean: string } {
  const clean = raw.trim().slice(0, 80);
  const isEmail = clean.includes('@');
  if (isEmail) {
    return { slug: clean.toLowerCase(), isEmail: true, clean: clean.toLowerCase() };
  }
  const slug = clean
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9_]/g, '');
  return { slug, isEmail: false, clean };
}

function isReservedFounderIdentifier(slug: string, displayName: string): boolean {
  const dispLow = displayName.trim().toLowerCase();
  if (slug === FOUNDER_SLUG || dispLow === FOUNDER_SLUG) return true;
  if (slug.startsWith(`${FOUNDER_SLUG}@`)) return true;
  return false;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(chars.length)];
  }
  return out;
}

function blockDocId(x: number, y: number, z: number): string {
  const enc = (n: number) => (n < 0 ? `m${Math.abs(n)}` : `${n}`);
  return `${enc(x)}_${y}_${enc(z)}`;
}

// --- Lightweight In-Memory Rate Limiter for Auth Routes ---
const authHits = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = authHits.get(ip);
  if (!entry || now > entry.resetAt) {
    authHits.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 30) {
    res.status(429).json({ error: 'Çok fazla deneme yapıldı. Bir dakika bekleyip tekrar dene.' });
    return;
  }
  entry.count += 1;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Giriş yapman gerekiyor.' });
    return;
  }
  const payload = verifyToken(header.slice(7).trim());
  if (!payload) {
    res.status(401).json({ error: 'Oturum süresi doldu. Lütfen tekrar giriş yap.' });
    return;
  }
  req.authUser = payload;
  next();
}

function publicUser(payload: TokenPayload) {
  return {
    uid: payload.uid,
    displayName: payload.displayName,
    email: payload.email,
    isAnonymous: payload.isAnonymous,
    emailVerified: payload.emailVerified,
    isFounder: payload.isFounder,
  };
}

function cleanStaleRooms(): void {
  const now = Date.now();
  for (const [uid, p] of onlinePresence.entries()) {
    if (now - p.updatedAt > 45_000) onlinePresence.delete(uid);
  }
  for (const [code, room] of rooms.entries()) {
    for (const [uid, p] of room.players.entries()) {
      if (now - p.updatedAt > 90_000) room.players.delete(uid);
    }
    if (now - room.updatedAt > 6 * 60 * 60 * 1000 && room.players.size === 0) {
      rooms.delete(code);
    }
  }
}

setInterval(cleanStaleRooms, 60_000).unref();

// --- Express App ---
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'builtin-auth', founderClaimed: Boolean(store.founderUid) });
});

// Guest (Nickname-only) Login — zero password, zero Google, zero 2FA!
app.post('/api/auth/guest', checkAuthRateLimit, (req, res) => {
  const nick = sanitizeName(req.body?.nickname);
  if (nick.length < 2) {
    res.status(400).json({ error: 'Lütfen en az 2 harfli bir oyuncu ismi yaz.' });
    return;
  }
  const { slug } = normalizeIdentifier(nick);
  if (isReservedFounderIdentifier(slug, nick)) {
    res.status(403).json({
      error: 'Bu isim kurucuya aittir! Kurucu olarak girmek için "Hesap Aç" veya "Giriş Yap" sekmesini kullan.',
    });
    return;
  }
  const uid = `guest_${crypto.randomBytes(10).toString('hex')}`;
  const payload: TokenPayload = {
    uid,
    displayName: nick,
    email: null,
    isAnonymous: true,
    emailVerified: false,
    isFounder: false,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  res.json({ token: signToken(payload), user: publicUser(payload) });
});

// Register (Username or Email + Password) — atomic first-run claim for Ywf067!
app.post('/api/auth/register', checkAuthRateLimit, (req, res) => {
  const rawId = typeof req.body?.identifier === 'string' ? req.body.identifier : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const { slug, isEmail, clean } = normalizeIdentifier(rawId);

  if (slug.length < 2 || clean.length < 2) {
    res.status(400).json({ error: 'Kullanıcı adı veya e-posta en az 2 karakter olmalı.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Şifre en az 6 karakter olmalı.' });
    return;
  }
  if (store.users[slug]) {
    res.status(409).json({ error: 'Bu isim veya e-posta zaten kayıtlı. "Giriş Yap" sekmesinden gir.' });
    return;
  }

  const baseName = isEmail ? sanitizeName(clean.split('@')[0]) : sanitizeName(clean);
  const displayName = baseName.length >= 2 ? baseName : 'Oyuncu';
  const wantsFounder = isReservedFounderIdentifier(slug, displayName);

  // Security: Only allow claiming Founder if not yet claimed (or if env FOUNDER_PASSCODE matches)
  let isFounder = false;
  if (wantsFounder) {
    const envPass = process.env.FOUNDER_PASSCODE?.trim() ?? '';
    if (envPass.length > 0) {
      if (!safeEqualText(password, envPass)) {
        res.status(403).json({ error: 'Bu isim kurucuya aittir. Lütfen başka bir kullanıcı adı seç.' });
        return;
      }
      isFounder = true;
    } else if (!store.founderUid) {
      // One-time atomic first-run claim!
      isFounder = true;
    } else {
      res.status(403).json({ error: 'Kurucu hesabı zaten alınmış. Farklı bir kullanıcı adı seç.' });
      return;
    }
  }

  const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
  const { salt, hash } = hashPassword(password);
  const record: StoredUser = {
    uid,
    slug,
    identifier: clean,
    displayName: isFounder ? FOUNDER_NAME : displayName,
    isEmail,
    emailVerified: isFounder,
    isFounder,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: Date.now(),
    profile: null,
  };

  store.users[slug] = record;
  if (isFounder) {
    store.founderUid = uid;
  }
  persistStoreNow();

  const payload: TokenPayload = {
    uid: record.uid,
    displayName: record.displayName,
    email: record.isEmail ? record.identifier : null,
    isAnonymous: false,
    emailVerified: record.emailVerified,
    isFounder: record.isFounder,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  res.status(201).json({ token: signToken(payload), user: publicUser(payload) });
});

// Login (Username or Email + Password) — zero Google, zero 2FA!
app.post('/api/auth/login', checkAuthRateLimit, (req, res) => {
  const rawId = typeof req.body?.identifier === 'string' ? req.body.identifier : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const { slug } = normalizeIdentifier(rawId);

  if (slug.length < 2 || password.length < 6) {
    res.status(400).json({ error: 'Kullanıcı adını ve en az 6 haneli şifreni gir.' });
    return;
  }

  // Optional env FOUNDER_PASSCODE override check
  const envPass = process.env.FOUNDER_PASSCODE?.trim() ?? '';
  let record = store.users[slug];
  if (envPass.length > 0 && isReservedFounderIdentifier(slug, rawId) && safeEqualText(password, envPass)) {
    if (!record) {
      const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
      const { salt, hash } = hashPassword(password);
      record = {
        uid,
        slug: FOUNDER_SLUG,
        identifier: FOUNDER_NAME,
        displayName: FOUNDER_NAME,
        isEmail: false,
        emailVerified: true,
        isFounder: true,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: Date.now(),
        profile: null,
      };
      store.users[FOUNDER_SLUG] = record;
      store.founderUid = uid;
      persistStoreNow();
    } else if (!record.isFounder) {
      record.isFounder = true;
      store.founderUid = record.uid;
      persistStoreNow();
    }
  } else {
    if (!record || !verifyPassword(password, record.passwordSalt, record.passwordHash)) {
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }
  }

  const payload: TokenPayload = {
    uid: record.uid,
    displayName: record.displayName,
    email: record.isEmail ? record.identifier : null,
    isAnonymous: false,
    emailVerified: record.emailVerified,
    isFounder: record.isFounder && (store.founderUid === record.uid || record.slug === FOUNDER_SLUG),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  res.json({ token: signToken(payload), user: publicUser(payload) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: publicUser(req.authUser!) });
});

// Helper to find user record by uid
function findUserByUid(uid: string): StoredUser | undefined {
  return Object.values(store.users).find((u) => u.uid === uid);
}

// --- Live Online Presence (See Connected Players!) ---
app.post('/api/presence/heartbeat', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const gameLabel =
    typeof req.body?.gameLabel === 'string' && req.body.gameLabel.trim()
      ? req.body.gameLabel.trim().slice(0, 32)
      : 'NovaPlay Lobi';
  const roomCode =
    typeof req.body?.roomCode === 'string' && ROOM_CODE_RE.test(req.body.roomCode.toUpperCase())
      ? req.body.roomCode.toUpperCase()
      : null;
  const { slug } = normalizeIdentifier(user.displayName);
  onlinePresence.set(user.uid, {
    uid: user.uid,
    slug,
    displayName: user.displayName,
    isFounder: user.isFounder,
    gameLabel,
    roomCode,
    updatedAt: Date.now(),
  });
  res.json({ ok: true, onlineCount: onlinePresence.size });
});

app.get('/api/presence/online', (_req, res) => {
  const now = Date.now();
  for (const [uid, p] of onlinePresence.entries()) {
    if (now - p.updatedAt > 45_000) onlinePresence.delete(uid);
  }
  const players = Array.from(onlinePresence.values()).map((p) => ({
    uid: p.uid,
    displayName: p.displayName,
    isFounder: p.isFounder,
    gameLabel: p.gameLabel,
    roomCode: p.roomCode,
  }));
  res.json({ onlineCount: players.length, players });
});

// --- Friends System (Add by Username, Accept Requests, Live Online Status) ---
app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.json({ friends: [], requests: [], isGuest: true });
    return;
  }
  const me = findUserByUid(user.uid);
  if (!me) {
    res.json({ friends: [], requests: [], isGuest: true });
    return;
  }
  const now = Date.now();
  const friendSlugs = Array.isArray(me.friends) ? me.friends : [];
  const friends = friendSlugs
    .map((slug) => store.users[slug])
    .filter((u): u is StoredUser => Boolean(u))
    .map((u) => {
      const live = onlinePresence.get(u.uid);
      const isOnline = Boolean(live && now - live.updatedAt <= 45_000);
      return {
        uid: u.uid,
        slug: u.slug,
        displayName: u.displayName,
        isFounder: u.isFounder,
        isOnline,
        gameLabel: isOnline && live ? live.gameLabel : 'Çevrimdışı',
        roomCode: isOnline && live ? live.roomCode : null,
      };
    });
  const requests = (Array.isArray(me.friendRequests) ? me.friendRequests : []).slice(0, 30);
  res.json({ friends, requests, myHandle: me.displayName });
});

app.post('/api/friends/add', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.status(403).json({ error: 'Arkadaş eklemek için önce hesap açıp giriş yapmalısın.' });
    return;
  }
  const me = findUserByUid(user.uid);
  if (!me) {
    res.status(404).json({ error: 'Hesabın bulunamadı.' });
    return;
  }
  const targetRaw = String(req.body?.username ?? '').trim();
  const { slug: targetSlug } = normalizeIdentifier(targetRaw);
  const target = store.users[targetSlug];
  if (!target) {
    res.status(404).json({ error: `"${targetRaw}" adlı oyuncu bulunamadı. Kullanıcı adını kontrol et.` });
    return;
  }
  if (target.uid === me.uid) {
    res.status(400).json({ error: 'Kendini arkadaş olarak ekleyemezsin.' });
    return;
  }
  me.friends = Array.isArray(me.friends) ? me.friends : [];
  target.friends = Array.isArray(target.friends) ? target.friends : [];
  target.friendRequests = Array.isArray(target.friendRequests) ? target.friendRequests : [];
  me.friendRequests = Array.isArray(me.friendRequests) ? me.friendRequests : [];

  if (me.friends.includes(target.slug)) {
    res.status(409).json({ error: `${target.displayName} zaten arkadaş listende!` });
    return;
  }

  // If the target already sent a request to us, auto-accept mutually!
  const incomingIdx = me.friendRequests.findIndex((r) => r.fromSlug === target.slug);
  if (incomingIdx >= 0) {
    me.friendRequests.splice(incomingIdx, 1);
    me.friends.push(target.slug);
    if (!target.friends.includes(me.slug)) target.friends.push(me.slug);
    persistStoreNow();
    res.json({ ok: true, status: 'accepted', message: `${target.displayName} artık arkadaşın!` });
    return;
  }

  if (!target.friendRequests.some((r) => r.fromSlug === me.slug)) {
    target.friendRequests.push({
      fromSlug: me.slug,
      fromUid: me.uid,
      fromName: me.displayName,
      createdAt: Date.now(),
    });
    persistStoreNow();
  }
  res.json({ ok: true, status: 'pending', message: `${target.displayName} oyuncusuna arkadaşlık isteği gönderildi!` });
});

app.post('/api/friends/accept', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const me = findUserByUid(user.uid);
  if (!me) {
    res.status(404).json({ error: 'Hesap bulunamadı.' });
    return;
  }
  const fromSlug = String(req.body?.fromSlug ?? '').trim().toLowerCase();
  me.friendRequests = Array.isArray(me.friendRequests) ? me.friendRequests : [];
  me.friends = Array.isArray(me.friends) ? me.friends : [];
  const idx = me.friendRequests.findIndex((r) => r.fromSlug === fromSlug);
  if (idx < 0) {
    res.status(404).json({ error: 'İstek bulunamadı.' });
    return;
  }
  const target = store.users[fromSlug];
  me.friendRequests.splice(idx, 1);
  if (target) {
    if (!me.friends.includes(target.slug)) me.friends.push(target.slug);
    target.friends = Array.isArray(target.friends) ? target.friends : [];
    if (!target.friends.includes(me.slug)) target.friends.push(me.slug);
  }
  persistStoreNow();
  res.json({ ok: true });
});

app.post('/api/friends/remove', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const me = findUserByUid(user.uid);
  if (!me) {
    res.status(404).json({ error: 'Hesap bulunamadı.' });
    return;
  }
  const slug = String(req.body?.slug ?? '').trim().toLowerCase();
  me.friends = (Array.isArray(me.friends) ? me.friends : []).filter((s) => s !== slug);
  const target = store.users[slug];
  if (target && Array.isArray(target.friends)) {
    target.friends = target.friends.filter((s) => s !== me.slug);
  }
  persistStoreNow();
  res.json({ ok: true });
});

// --- Cross-Device Profile & House Sync (PC <-> Akıllı Tahta) ---
app.get('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.json({ profile: null });
    return;
  }
  const rec = findUserByUid(user.uid);
  res.json({ profile: rec?.profile ?? null });
});

app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.json({ ok: false, skipped: true });
    return;
  }
  const rec = findUserByUid(user.uid);
  if (!rec) {
    res.status(404).json({ error: 'Hesap bulunamadı.' });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const safeOutfits = Array.isArray(body.ownedOutfits)
    ? body.ownedOutfits.filter((x): x is string => typeof x === 'string').slice(0, 350)
    : [];
  const safeCars = Array.isArray(body.ownedCars)
    ? body.ownedCars.filter((x): x is string => typeof x === 'string').slice(0, 20)
    : ['car_red'];
  const safeClaimed = Array.isArray(body.claimedQuests)
    ? body.claimedQuests.filter((x): x is string => typeof x === 'string').slice(0, 50)
    : [];
  const safeQuestProg: Record<string, number> = {};
  if (body.questProgress && typeof body.questProgress === 'object' && !Array.isArray(body.questProgress)) {
    for (const [k, v] of Object.entries(body.questProgress as Record<string, unknown>).slice(0, 50)) {
      safeQuestProg[k.slice(0, 32)] = clampInt(v, 0, 100000, 0);
    }
  }

  const profile: StoredProfile = {
    username: sanitizeName(body.username) || rec.displayName,
    coins: clampInt(body.coins, 0, 10000000, 40),
    xp: clampInt(body.xp, 0, 10000000, 0),
    level: clampInt(body.level, 1, 999, 1),
    eps: clampInt(body.eps, 0, 10000000, 5),
    psm: clampInt(body.psm, 0, 10000000, 2),
    gems: clampInt(body.gems, 0, 10000000, 2),
    quizScore: clampInt(body.quizScore, 0, 1000000, 0),
    monstersDefeated: clampInt(body.monstersDefeated, 0, 1000000, 0),
    unlockedDistrict: clampInt(body.unlockedDistrict, 1, 100, 1),
    selectedOutfitId: typeof body.selectedOutfitId === 'string' ? body.selectedOutfitId.slice(0, 48) : 'outfit_001',
    ownedOutfits: safeOutfits,
    selectedCarId: typeof body.selectedCarId === 'string' ? body.selectedCarId.slice(0, 48) : 'car_red',
    ownedCars: safeCars,
    questProgress: safeQuestProg,
    claimedQuests: safeClaimed,
    houseName: typeof body.houseName === 'string' ? body.houseName.trim().slice(0, 32) || 'Benim Evim' : 'Benim Evim',
    houseWallColor: sanitizeHex(body.houseWallColor, '#fef3c7'),
    houseRoofColor: sanitizeHex(body.houseRoofColor, '#ef4444'),
    houseBedColor: sanitizeHex(body.houseBedColor, '#3b82f6'),
    houseFloorStyle:
      typeof body.houseFloorStyle === 'string' && VALID_FLOOR.has(body.houseFloorStyle)
        ? (body.houseFloorStyle as FloorStyle)
        : 'wood',
    houseLevel: clampInt(body.houseLevel, 1, 20, 1),
    updatedAt: Date.now(),
  };

  rec.profile = profile;
  persistStore();
  res.json({ ok: true, updatedAt: profile.updatedAt });
});

// --- Sayi Kralligi 3D (Game 2) Cross-Device Hero Sync ---
app.get('/api/rpg-profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.json({ rpgProfile: null });
    return;
  }
  const rec = findUserByUid(user.uid);
  res.json({ rpgProfile: rec?.rpgProfile ?? null });
});

app.put('/api/rpg-profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.isAnonymous) {
    res.json({ ok: false, skipped: true });
    return;
  }
  const rec = findUserByUid(user.uid);
  if (!rec) {
    res.status(404).json({ error: 'Hesap bulunamadı.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? (req.body as Record<string, unknown>)
    : null;
  if (!body) {
    res.status(400).json({ error: 'Geçersiz kayıt verisi.' });
    return;
  }
  let serialized = '';
  try {
    serialized = JSON.stringify(body);
  } catch {
    res.status(400).json({ error: 'Kayıt verisi okunamadı.' });
    return;
  }
  if (serialized.length > 32768) {
    res.status(413).json({ error: 'Kayıt verisi çok büyük.' });
    return;
  }
  rec.rpgProfile = {
    ...body,
    updatedAt: Date.now(),
  };
  persistStore();
  res.json({ ok: true, updatedAt: Date.now() });
});

// --- Multiplayer Rooms, Shared Blocks & Live Chat ---
function buildPlayerFromBody(user: TokenPayload, body: Record<string, unknown>, prev?: RoomPlayer): RoomPlayer {
  return {
    uid: user.uid,
    displayName: sanitizeName(body.displayName) || prev?.displayName || user.displayName || 'Oyuncu',
    gender: body.gender === 'girl' ? 'girl' : body.gender === 'boy' ? 'boy' : prev?.gender ?? 'boy',
    hairStyle:
      typeof body.hairStyle === 'string' && VALID_HAIR.has(body.hairStyle)
        ? body.hairStyle
        : prev?.hairStyle ?? 'short',
    hairColor: sanitizeHex(body.hairColor, prev?.hairColor ?? '#6b3e26'),
    outfitColor: sanitizeHex(body.outfitColor, prev?.outfitColor ?? '#059669'),
    worldId: clampInt(body.worldId, 1, 100, prev?.worldId ?? 1),
    x: clamp(body.x, -180, 180, prev?.x ?? 0),
    y: clamp(body.y, 0, 65, prev?.y ?? 0),
    z: clamp(body.z, -180, 180, prev?.z ?? 2),
    yaw: clamp(body.yaw, -9.5, 9.5, prev?.yaw ?? 0),
    emote: typeof body.emote === 'string' ? body.emote.trim().slice(0, 32) : prev?.emote ?? '',
    emoteId: clampInt(body.emoteId, 0, 1000000, prev?.emoteId ?? 0),
    updatedAt: Date.now(),
  };
}

// List all active joinable servers/rooms
app.get('/api/rooms', (req, res) => {
  const filterType = String(req.query.gameType ?? '').trim();
  const list = Array.from(rooms.values())
    .filter((r) => r.status === 'active' && (!filterType || r.gameType === filterType))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 40)
    .map((r) => ({
      code: r.code,
      name: r.name,
      gameType: r.gameType,
      hostName: r.hostName,
      playerCount: r.players.size,
      maxPlayers: r.gameType === 'escape_room' ? 6 : 25,
      updatedAt: r.updatedAt,
    }));
  res.json({ servers: list, onlineCount: onlinePresence.size });
});

app.post('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const rawType = String(req.body?.gameType ?? '');
  if (!VALID_GAMES.has(rawType)) {
    res.status(400).json({ error: 'Geçersiz oyun türü.' });
    return;
  }
  let code = makeRoomCode();
  for (let i = 0; i < 8 && rooms.has(code); i++) code = makeRoomCode();
  const gameTitleMap: Record<GameType, string> = {
    sayi_kralligi: 'Sayı Krallığı',
    serbest_dunya: 'Serbest Dünya',
    escape_room: 'Kilitli Oda',
  };
  const customName =
    typeof req.body?.roomName === 'string' && req.body.roomName.trim()
      ? req.body.roomName.trim().slice(0, 36)
      : `${user.displayName} · ${gameTitleMap[rawType as GameType]}`;
  const room: ActiveRoom = {
    code,
    name: customName,
    hostUid: user.uid,
    hostName: user.displayName,
    gameType: rawType as GameType,
    status: 'active',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: new Map(),
    blocks: new Map(),
    messages: [],
    escapeState:
      rawType === 'escape_room'
        ? { roomIdx: 0, solvedIds: [], inventory: [], strikes: 0, updatedAt: Date.now() }
        : undefined,
  };
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  room.players.set(user.uid, buildPlayerFromBody(user, body));
  rooms.set(code, room);
  res.status(201).json({
    roomCode: code,
    roomName: room.name,
    isHost: true,
    players: Array.from(room.players.values()),
    blocks: Array.from(room.blocks.values()),
    messages: room.messages,
    escapeState: room.escapeState,
  });
});

app.post('/api/rooms/:code/join', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!ROOM_CODE_RE.test(code)) {
    res.status(400).json({ error: 'Oda kodu 6 karakter olmalı.' });
    return;
  }
  const room = rooms.get(code);
  if (!room || room.status !== 'active') {
    res.status(404).json({ error: 'Bu kodla açık bir oda bulunamadı.' });
    return;
  }
  const rawType = String(req.body?.gameType ?? '');
  if (rawType && rawType !== room.gameType) {
    res.status(409).json({
      error:
        room.gameType === 'serbest_dunya'
          ? 'Bu sunucu Serbest Dünya oyununa ait.'
          : room.gameType === 'escape_room'
          ? 'Bu sunucu Kilitli Oda oyununa ait.'
          : 'Bu sunucu Sayı Krallığı oyununa ait.',
    });
    return;
  }
  const maxPlayers = room.gameType === 'escape_room' ? 6 : 25;
  if (room.players.size >= maxPlayers && !room.players.has(user.uid)) {
    res.status(429).json({ error: `Bu sunucu dolu (en fazla ${maxPlayers} oyuncu).` });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  room.players.set(user.uid, buildPlayerFromBody(user, body, room.players.get(user.uid)));
  room.updatedAt = Date.now();
  res.json({
    roomCode: code,
    roomName: room.name,
    isHost: room.hostUid === user.uid,
    players: Array.from(room.players.values()),
    blocks: Array.from(room.blocks.values()),
    messages: room.messages,
    escapeState: room.escapeState,
  });
});

app.get('/api/rooms/:code/state', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid)) {
    res.status(404).json({ error: 'Oda bağlantısı sonlandı.' });
    return;
  }
  const self = room.players.get(user.uid);
  if (self) self.updatedAt = Date.now();
  res.json({
    players: Array.from(room.players.values()),
    blocks: Array.from(room.blocks.values()),
    messages: room.messages,
    escapeState: room.escapeState,
  });
});

app.post('/api/rooms/:code/escape-state', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid) || room.gameType !== 'escape_room') {
    res.status(404).json({ error: 'Kilitli Oda sunucusu bulunamadı.' });
    return;
  }
  const prev = room.escapeState ?? { roomIdx: 0, solvedIds: [], inventory: [], strikes: 0, updatedAt: Date.now() };
  const solvedIn = Array.isArray(req.body?.solvedIds)
    ? req.body.solvedIds.filter((s: unknown): s is string => typeof s === 'string').slice(0, 60)
    : [];
  const invIn = Array.isArray(req.body?.inventory)
    ? req.body.inventory.filter((s: unknown): s is string => typeof s === 'string').slice(0, 60)
    : [];
  const mergedSolved = Array.from(new Set([...prev.solvedIds, ...solvedIn])).slice(0, 60);
  const mergedInv = Array.from(new Set([...prev.inventory, ...invIn])).slice(0, 60);
  const nextRoomIdx =
    typeof req.body?.roomIdx === 'number'
      ? Math.max(prev.roomIdx, Math.min(4, Math.floor(req.body.roomIdx)))
      : prev.roomIdx;
  const nextStrikes =
    typeof req.body?.strikes === 'number'
      ? Math.max(0, Math.min(3, Math.floor(req.body.strikes)))
      : prev.strikes;

  room.escapeState = {
    roomIdx: req.body?.reset ? 0 : nextRoomIdx,
    solvedIds: req.body?.reset ? [] : mergedSolved,
    inventory: req.body?.reset ? [] : mergedInv,
    strikes: req.body?.reset ? 0 : nextStrikes,
    updatedAt: Date.now(),
  };
  room.updatedAt = Date.now();
  res.json({ ok: true, escapeState: room.escapeState });
});

app.post('/api/rooms/:code/pose', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid)) {
    res.status(404).json({ error: 'Odada değilsin.' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const updated = buildPlayerFromBody(user, body, room.players.get(user.uid));
  room.players.set(user.uid, updated);
  room.updatedAt = Date.now();
  res.json({ ok: true });
});

app.post('/api/rooms/:code/blocks', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid) || room.gameType !== 'serbest_dunya') {
    res.status(404).json({ error: 'Oda bulunamadı.' });
    return;
  }
  if (room.blocks.size >= 250) {
    res.status(400).json({ error: 'Blok limiti doldu (250).' });
    return;
  }
  const gx = clampInt(req.body?.x, -170, 170, 0);
  const gy = clampInt(req.body?.y, 0, 15, 0);
  const gz = clampInt(req.body?.z, -170, 170, 0);
  const color = sanitizeHex(req.body?.color, '#4ade80');
  const id = blockDocId(gx, gy, gz);
  const blk: RoomBlock = { id, x: gx, y: gy, z: gz, color, authorUid: user.uid };
  room.blocks.set(id, blk);
  room.updatedAt = Date.now();
  res.json({ ok: true, block: blk });
});

app.delete('/api/rooms/:code/blocks/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid)) {
    res.status(404).json({ error: 'Oda bulunamadı.' });
    return;
  }
  room.blocks.delete(String(req.params.id || '').slice(0, 32));
  room.updatedAt = Date.now();
  res.json({ ok: true });
});

app.post('/api/rooms/:code/messages', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || !room.players.has(user.uid)) {
    res.status(404).json({ error: 'Odada değilsin.' });
    return;
  }
  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 160) : '';
  if (!rawText) {
    res.status(400).json({ error: 'Boş mesaj gönderilemez.' });
    return;
  }
  const sender = room.players.get(user.uid);
  const msg: RoomMessage = {
    id: `m_${crypto.randomBytes(6).toString('hex')}`,
    roomId: code,
    senderUid: user.uid,
    senderName: sender?.displayName || user.displayName || 'Oyuncu',
    senderColor: sender?.outfitColor || '#2563eb',
    text: rawText,
    createdAt: Date.now(),
  };
  room.messages.push(msg);
  if (room.messages.length > 60) {
    room.messages.splice(0, room.messages.length - 60);
  }
  room.updatedAt = Date.now();
  res.status(201).json({ ok: true, message: msg });
});

app.post('/api/rooms/:code/leave', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (room) {
    room.players.delete(user.uid);
    room.updatedAt = Date.now();
  }
  res.json({ ok: true });
});

async function start(): Promise<void> {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    // HMR is disabled in this environment; serve a WebSocket-free /@vite/client shim
    // preserving all Vite client exports so CSS injection and React dev modules work
    // without triggering "WebSocket closed without opened" errors.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const styles = new Map();
export function updateStyle(id, content) {
  let style = styles.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    styles.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = styles.get(id);
  if (style) {
    document.head.removeChild(style);
    styles.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {
  constructor() { super(); }
  close() { this.remove(); }
}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API bulunamadı.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Oyun Merkezi server listening on http://localhost:${PORT}`);
  });
}

void start();
