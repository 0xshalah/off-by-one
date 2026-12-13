/**
 * Single source of truth for browser session keys.
 *
 * Browser calls use `client:web_<uuid>` and persist it in localStorage so the
 * landing, the call page, the ending dossier, and the judge dashboard all read
 * the same session. PSTN sessions use the caller E.164 number instead.
 */

export const SESSION_STORAGE_KEY = "obo.sessionKey";
export const SESSION_MAX_LENGTH = 200;

export function normalizeSessionKey(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > SESSION_MAX_LENGTH) return null;
  return trimmed;
}

export function createSessionKey(): string {
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
  return `client:web_${uuid}`;
}

/** The Twilio Voice identity is the session key without the `client:` prefix. */
export function sessionIdentity(sessionKey: string): string {
  return sessionKey.startsWith("client:")
    ? sessionKey.slice("client:".length)
    : sessionKey;
}

export function readStoredSessionKey(): string | null {
  if (typeof window === "undefined") return null;
  return normalizeSessionKey(window.localStorage.getItem(SESSION_STORAGE_KEY));
}

export function storeSessionKey(sessionKey: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, sessionKey);
}

/**
 * Resolve the session key for a page: an explicit preferred key (query/prop),
 * then `?session=` or `?key=`, then localStorage. It never creates a key.
 */
export function resolveSessionKey(
  preferred?: string | null,
): string | null {
  const explicit = normalizeSessionKey(preferred);
  if (explicit) return explicit;

  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const fromQuery =
      normalizeSessionKey(params.get("session")) ??
      normalizeSessionKey(params.get("key"));
    if (fromQuery) return fromQuery;
  }

  return readStoredSessionKey();
}

/**
 * Client-only. Returns the existing key or creates and stores a new one.
 * Server components must not call this.
 */
export function ensureSessionKey(preferred?: string | null): string {
  const resolved = resolveSessionKey(preferred) ?? createSessionKey();
  storeSessionKey(resolved);
  return resolved;
}

/**
 * Client-only. Asks the server to sign the session key into an HttpOnly cookie.
 * Returns the server-confirmed key, or null when bootstrap is unavailable. A
 * null result is not fatal: callers keep their local key and continue.
 */
export async function bootstrapSessionKey(
  preferred?: string | null,
): Promise<string | null> {
  try {
    const res = await fetch("/api/session/bootstrap", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionKey: preferred ?? undefined }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const key =
      typeof body === "object" &&
      body !== null &&
      typeof (body as { sessionKey?: unknown }).sessionKey === "string"
        ? (body as { sessionKey: string }).sessionKey
        : null;
    if (!key) return null;
    storeSessionKey(key);
    return key;
  } catch {
    return null;
  }
}
