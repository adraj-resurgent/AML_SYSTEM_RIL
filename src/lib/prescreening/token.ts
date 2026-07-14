import 'server-only';

// src/lib/prescreening/token.ts
// Server-only module — never imported from client components.

interface TokenCache {
  token: string;
  expiresAt: number; // ms since epoch
}

let _cache: TokenCache | null = null;

/**
 * Decodes the JWT payload (no signature verification — we trust the issuer
 * we just called) and returns the `exp` claim in milliseconds, or null if
 * the claim is absent or the JWT is malformed.
 */
function decodeJwtExp(jwt: string): number | null {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    );
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Clear the cached token (call on 401 from downstream). */
export function invalidateToken(): void {
  _cache = null;
}

/**
 * Returns a valid bearer token, fetching a new one only when the cache is
 * empty or within 30 s of expiry.
 */
export async function getToken(): Promise<string> {
  const now = Date.now();
  if (_cache && _cache.expiresAt > now + 30_000) {
    return _cache.token;
  }

  const baseUrl   = process.env.PRESCREENING_BASE_URL!;
  const username  = process.env.PRESCREENING_USERNAME!;
  const password  = process.env.PRESCREENING_PASSWORD!;

  if (!baseUrl || !username || !password) {
    throw new Error('[prescreening] Missing PRESCREENING_BASE_URL / USERNAME / PASSWORD env vars');
  }

  const res = await fetch(`${baseUrl}/tokenV2`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ UserName: username, Password: password }),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`[prescreening] Token fetch failed: HTTP ${res.status}`);
  }

  const json: unknown = await res.json();

  // Log the raw shape once to help identify the token field on first deploy.
  console.log('[prescreening] tokenV2 response keys:', typeof json === 'object' && json !== null ? Object.keys(json) : typeof json);

  // Parse defensively — different PreScreening API versions return the token in different fields.
  const j = json as Record<string, unknown>;
  const nested = (j.data as Record<string, unknown> | undefined) ?? (j.Data as Record<string, unknown> | undefined);
  const token: string | undefined =
    typeof json === 'string'
      ? json
      : j.token as string ??
        j.Token as string ??
        j.access_token as string ??
        nested?.access_token as string ??
        nested?.token as string;

  if (!token || typeof token !== 'string') {
    throw new Error('[prescreening] Could not extract token. Raw response: ' + JSON.stringify(json).slice(0, 200));
  }

  const expMs = decodeJwtExp(token);
  const expiresAt = expMs ?? now + 10 * 60 * 1000; // 10-minute fallback

  _cache = { token, expiresAt };
  return token;
}
