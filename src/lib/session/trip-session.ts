const LAST_TOKEN_KEY = 'dop_driver_active_token_v2';
const CONFIRMED_TOKENS_KEY = 'dop_driver_confirmed_tokens_v2';

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getLastActiveToken(): string | null {
  if (!hasStorage()) return null;
  try {
    const val = window.localStorage.getItem(LAST_TOKEN_KEY)?.trim();
    return val || null;
  } catch {
    return null;
  }
}

export function setLastActiveToken(token: string | null): void {
  if (!hasStorage()) return;
  try {
    if (!token?.trim()) {
      window.localStorage.removeItem(LAST_TOKEN_KEY);
    } else {
      window.localStorage.setItem(LAST_TOKEN_KEY, token.trim().toUpperCase());
    }
  } catch {
    // Ignore private-mode storage errors
  }
}

function readConfirmedTokens(): string[] {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(CONFIRMED_TOKENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function isTokenConfirmed(token: string): boolean {
  const normalized = token.trim().toUpperCase();
  return readConfirmedTokens().includes(normalized);
}

export function markTokenConfirmed(token: string): void {
  if (!hasStorage()) return;
  const normalized = token.trim().toUpperCase();
  const next = [normalized, ...readConfirmedTokens().filter((x) => x !== normalized)].slice(0, 20);
  try {
    window.localStorage.setItem(CONFIRMED_TOKENS_KEY, JSON.stringify(next));
    setLastActiveToken(normalized);
  } catch {
    // Ignore storage errors
  }
}

export function clearTokenSession(token: string): void {
  if (!hasStorage()) return;
  const normalized = token.trim().toUpperCase();
  const next = readConfirmedTokens().filter((x) => x !== normalized);
  try {
    window.localStorage.setItem(CONFIRMED_TOKENS_KEY, JSON.stringify(next));
    if (getLastActiveToken()?.toUpperCase() === normalized) {
      setLastActiveToken(null);
    }
  } catch {
    // Ignore storage errors
  }
}
