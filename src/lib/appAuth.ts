// Built-in session client (no Firebase Auth, no Google popup, no 2FA!).
// Bearer tokens live strictly in JS memory — never stored in localStorage/sessionStorage.

export interface AppAuthUser {
  uid: string;
  displayName: string;
  email: string | null;
  isAnonymous: boolean;
  emailVerified: boolean;
  isFounder: boolean;
}

type Listener = (user: AppAuthUser | null) => void;

let currentToken: string | null = null;
let currentUser: AppAuthUser | null = null;
const listeners = new Set<Listener>();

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

export async function apiFetch<T = Record<string, unknown>>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (currentToken) {
    headers.Authorization = `Bearer ${currentToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    data = {} as T;
  }
  return { ok: res.ok, status: res.status, data };
}
