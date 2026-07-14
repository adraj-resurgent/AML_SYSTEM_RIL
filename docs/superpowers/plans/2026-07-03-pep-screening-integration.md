# PEP Screening Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire up the PEP Screening form to the PreScreening.io v2 API end-to-end — server-side token management, screening call, result rendering (hit-found / no-match / error), and a Download Report button that generates a PDF client-side when the upstream `pdfUrl` is `"NA"`.

**Architecture:** All PreScreening.io traffic is proxied through Next.js Route Handlers (`/api/pep-screening`). The browser only ever touches our own domain. A module-scoped in-memory token cache avoids redundant token fetches; a single 401-retry handles token expiry transparently. The existing form is preserved — the submit handler is rewired to call the new API route and the result view replaces the current static "success" state.

**Tech Stack:** Next.js 14 App Router, TypeScript, CSS Modules, `jsPDF` (client-side PDF fallback), no external HTTP client (plain `fetch`).

## Global Constraints

- All PreScreening.io calls MUST be server-side — never from the browser.
- Credentials live only in env vars: `PRESCREENING_BASE_URL`, `PRESCREENING_USERNAME`, `PRESCREENING_PASSWORD`, `PRESCREENING_PROJECT_ID=1395`.
- `projectId`, `type` (always `"Individual"`), `reportType` (always `"Detailed"`), and `clientId` are set/derived server-side; never trusted from the client payload.
- Token is cached in-memory with JWT `exp` decode; 10-minute fallback if `exp` unreadable.
- One 401-retry per screening call, then surface a clean error.
- `pdfUrl === "NA"` or null → client-side jsPDF; valid https URL → server-side proxy at `GET /api/pep-screening/report`.
- Do NOT leak token, credentials, or raw upstream error bodies to the browser.
- TypeScript throughout; explicit types for every request/response boundary.
- Existing form layout, validation, and CSS are preserved; only submit handler and post-submit state change.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `src/lib/prescreening/types.ts` | All shared TS interfaces |
| Create | `src/lib/prescreening/token.ts` | In-memory token cache, `getToken`, `invalidateToken` |
| Create | `src/lib/prescreening/screening.ts` | Body builder, upstream API call, 401-retry, result normalisation |
| Create | `src/app/api/pep-screening/route.ts` | POST handler — auth gate, validate, call screening lib, return result |
| Create | `src/app/api/pep-screening/report/route.ts` | GET handler — auth gate, proxy upstream PDF with safe URL validation |
| Create | `src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx` | Result view component (hit-found / no-match / loading / error) |
| Modify | `src/app/(dashboard)/dashboard/pep-screening/PepScreeningClient.tsx` | Wire API call, loading state, render result view |
| Modify | `src/app/(dashboard)/dashboard/pep-screening/PepScreening.module.css` | Add CSS classes for result views |
| Modify | `.env.local` | Add PRESCREENING_* vars |
| Modify | `.env.example` | Document PRESCREENING_* vars |

---

### Task 1: Types + Environment Variables

**Files:**
- Create: `src/lib/prescreening/types.ts`
- Modify: `.env.local`
- Modify: `.env.example`

**Interfaces:**
- Produces: `PepScreeningRequest`, `PepCheckRecord`, `PepAssociation`, `CaseOutcome`, `EntityCheck`, `ScreeningApiResponse`, `PepScreeningResult` — used by every subsequent task.

- [ ] **Step 1: Create `src/lib/prescreening/types.ts`**

```typescript
// src/lib/prescreening/types.ts

/** What the browser POSTs to /api/pep-screening */
export interface PepScreeningRequest {
  type: string;         // "Individual" — only supported value this release
  customerId: string;   // required
  fullName: string;     // required → entityName upstream
  alias: string;        // required
  country: string;      // required → country AND countryOfResidence
  dateOfBirth?: string; // yyyy-mm-dd from HTML date input; converted server-side
  gender?: string;
  address?: string;
  pan?: string;
  phoneNumber?: string;
  email?: string;
}

export interface PepAssociation {
  Name: string;
  'Position Description': string;
  Timeline: string;
  'Associaton Description'?: string;
}

export interface PepCheckRecord {
  full_name: string;
  Alias?: string;
  'Derived Aliases'?: string;
  DOB?: string;
  Gender?: string;
  country_name?: string;
  Pep_Type?: string;
  'PEP Category'?: string;
  'PEP Status'?: string;
  composite_score?: string;
  per_score?: string;
  match_status?: string;
  Associations?: PepAssociation[];
  'Image URL'?: string;
  'Source Link'?: string;
  timestamp?: string;
}

export interface CaseOutcome {
  Name: string;
  CaseId: string;
  CompositeApplicationStatus: string;
  Score: string;
  Status: string;
  EntityId: string;
}

export interface EntityCheck {
  HitsFound: { PepCheck?: number };
  PepCheck?: PepCheckRecord[];
  entityName: string;
  entityType: string;
  totalResponseCount: number;
}

export interface ScreeningApiResponse {
  message: string;
  success: boolean;
  data: {
    Case_Outcome: CaseOutcome;
    entitychecks: EntityCheck[];
    pdfUrl: string; // may be "NA"
  };
}

/** Shape returned by /api/pep-screening to the browser */
export interface PepScreeningResult {
  hitCount: number;
  hits: PepCheckRecord[];
  caseOutcome: CaseOutcome | null;
  customerId: string;     // original Customer ID for display/report/audit
  pdfUrl: string | null;  // null when "NA" or absent
}
```

- [ ] **Step 2: Add env vars to `.env.local`**

Append these four lines to `.env.local`:
```
PRESCREENING_BASE_URL=https://qacoreapi.prescreening.io/v2/api
PRESCREENING_USERNAME=<the long uAAAA... UserName string>
PRESCREENING_PASSWORD=<the long uAAAA... Password string>
PRESCREENING_PROJECT_ID=1395
```

- [ ] **Step 3: Document vars in `.env.example`**

Append these lines to `.env.example`:
```
# PreScreening.io v2 — PEP Screening
PRESCREENING_BASE_URL=https://qacoreapi.prescreening.io/v2/api
PRESCREENING_USERNAME=
PRESCREENING_PASSWORD=
PRESCREENING_PROJECT_ID=1395
```

- [ ] **Step 4: Verify TypeScript sees the types**

```bash
cd "C:\Users\RIL-LT-ADITYA\Desktop\vscode\website_for_aml"
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/prescreening/types.ts .env.example
git commit -m "feat(pep): add prescreening types and env var documentation"
```
(Do NOT commit `.env.local` — it contains real credentials.)

---

### Task 2: Token Utility

**Files:**
- Create: `src/lib/prescreening/token.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `getToken(): Promise<string>`, `invalidateToken(): void` — called by `screening.ts`

- [ ] **Step 1: Create `src/lib/prescreening/token.ts`**

```typescript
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
  const token: string | undefined =
    typeof json === 'string'
      ? json
      : (json as Record<string, unknown>).token as string ??
        (json as Record<string, unknown>).Token as string ??
        (json as Record<string, unknown>).data as string ??
        (json as Record<string, unknown>).Data as string ??
        (json as Record<string, unknown>).access_token as string;

  if (!token || typeof token !== 'string') {
    throw new Error('[prescreening] Could not extract token. Raw response: ' + JSON.stringify(json).slice(0, 200));
  }

  const expMs = decodeJwtExp(token);
  const expiresAt = expMs ?? now + 10 * 60 * 1000; // 10-minute fallback

  _cache = { token, expiresAt };
  return token;
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/prescreening/token.ts
git commit -m "feat(pep): add prescreening token cache with JWT exp decode"
```

---

### Task 3: Screening Service

**Files:**
- Create: `src/lib/prescreening/screening.ts`

**Interfaces:**
- Consumes: `getToken`, `invalidateToken` from `./token`; all types from `./types`
- Produces: `runPepScreening(req: PepScreeningRequest): Promise<PepScreeningResult>` — called by the API route

- [ ] **Step 1: Create `src/lib/prescreening/screening.ts`**

```typescript
// src/lib/prescreening/screening.ts
// Server-only module.

import { getToken, invalidateToken } from './token';
import type {
  PepScreeningRequest,
  PepScreeningResult,
  ScreeningApiResponse,
} from './types';

// ── Pep_Type code → human label ────────────────────────────────────────────
export const PEP_TYPE_LABELS: Record<string, string> = {
  PEP: 'Politically Exposed Person',
  FAM: 'Family Member of PEP',
  RCA: 'Relative / Close Associate',
  ASC: 'Associate',
};

/**
 * Maps optional upstream field names in one place — update here if the
 * PreScreening v2 request schema spells them differently.
 */
const OPT_FIELDS = {
  dateOfBirth: 'dateOfBirth',
  gender:      'gender',
  address:     'address',
  pan:         'pan',
  phoneNumber: 'phoneNumber',
  email:       'email',
} as const;

/**
 * Derives a unique clientId from the customer ID while keeping it traceable.
 * Format: <safe-customer-id>-<base36-timestamp><6-char-uuid-fragment>
 */
function buildClientId(customerId: string): string {
  const safe = customerId.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
  const ts   = Date.now().toString(36);
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 6);
  return `${safe}-${ts}${rand}`;
}

/**
 * Converts HTML date input value (yyyy-mm-dd) to dd-mm-yyyy as expected
 * by the PreScreening API. Returns the original string if it cannot be parsed.
 */
function toUpstreamDate(htmlDate: string): string {
  const [y, m, d] = htmlDate.split('-');
  if (y && m && d) return `${d}-${m}-${y}`;
  return htmlDate;
}

async function callUpstream(
  body: Record<string, unknown>,
  token: string,
): Promise<Response> {
  const baseUrl = process.env.PRESCREENING_BASE_URL!;
  return fetch(`${baseUrl}/screening`, {
    method:  'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization:  `Bearer ${token}`,
    },
    body:  JSON.stringify(body),
    cache: 'no-store',
  });
}

/**
 * Runs a PEP screening.
 * - Builds the upstream body (server-enforces projectId, type, reportType, clientId).
 * - Performs a single 401-retry on expired token.
 * - Normalises the response into PepScreeningResult.
 */
export async function runPepScreening(
  req: PepScreeningRequest,
): Promise<PepScreeningResult> {
  const projectId = Number(process.env.PRESCREENING_PROJECT_ID ?? 1395);
  const clientId  = buildClientId(req.customerId);

  // Fixed fields — never trusted from the client.
  const body: Record<string, unknown> = {
    projectId,
    entityName:          req.fullName.trim(),
    clientId,
    type:                'Individual',   // only value supported this release
    country:             [req.country],
    countryOfResidence:  [req.country],
    alias:               [req.alias.trim()],
    reportType:          'Detailed',
  };

  // Optional fields — include only when non-empty.
  if (req.dateOfBirth?.trim()) body[OPT_FIELDS.dateOfBirth] = toUpstreamDate(req.dateOfBirth.trim());
  if (req.gender?.trim())      body[OPT_FIELDS.gender]      = req.gender.trim();
  if (req.address?.trim())     body[OPT_FIELDS.address]     = req.address.trim();
  if (req.pan?.trim())         body[OPT_FIELDS.pan]         = req.pan.trim();
  if (req.phoneNumber?.trim()) body[OPT_FIELDS.phoneNumber] = [req.phoneNumber.trim()];
  if (req.email?.trim())       body[OPT_FIELDS.email]       = [req.email.trim()];

  // First attempt.
  let token = await getToken();
  let res   = await callUpstream(body, token);

  // Single retry on 401 (expired token).
  if (res.status === 401) {
    console.warn('[prescreening] 401 on screening call — invalidating token and retrying once');
    invalidateToken();
    token = await getToken();
    res   = await callUpstream(body, token);
  }

  if (!res.ok) {
    throw new Error(`[prescreening] Upstream screening returned HTTP ${res.status}`);
  }

  const json: ScreeningApiResponse = await res.json();

  // Server-side debug log — never forwarded to the client.
  console.log('[prescreening] screening response (truncated):', JSON.stringify(json).slice(0, 600));

  if (!json.success || json.message !== '200') {
    throw new Error(`[prescreening] Screening API reported failure: ${json.message}`);
  }

  // Defensive hit extraction.
  const check    = json.data?.entitychecks?.[0];
  const hitCount = check?.HitsFound?.PepCheck ?? 0;
  const hits     = check?.PepCheck ?? [];
  const rawPdf   = json.data?.pdfUrl;
  const pdfUrl   = rawPdf && rawPdf !== 'NA' ? rawPdf : null;

  return {
    hitCount,
    hits,
    caseOutcome: json.data?.Case_Outcome ?? null,
    customerId:  req.customerId,
    pdfUrl,
  };
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/prescreening/screening.ts
git commit -m "feat(pep): add screening service with body builder and 401-retry"
```

---

### Task 4: API Route Handler (`POST /api/pep-screening`)

**Files:**
- Create: `src/app/api/pep-screening/route.ts`

**Interfaces:**
- Consumes: `runPepScreening` from `@/lib/prescreening/screening`; `PepScreeningRequest` from `@/lib/prescreening/types`
- Produces: JSON `PepScreeningResult` on success; `{ error: string }` on failure

- [ ] **Step 1: Create `src/app/api/pep-screening/route.ts`**

```typescript
// src/app/api/pep-screening/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { runPepScreening } from '@/lib/prescreening/screening';
import type { PepScreeningRequest } from '@/lib/prescreening/types';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  // ── Auth gate (same pattern as /api/basic-screening) ──────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Parse request body ─────────────────────────────────────────────────────
  let body: PepScreeningRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // ── Server-side required-field validation (defence in depth) ───────────────
  if (!body.fullName?.trim())   return NextResponse.json({ error: 'fullName is required' },   { status: 400 });
  if (!body.customerId?.trim()) return NextResponse.json({ error: 'customerId is required' }, { status: 400 });
  if (!body.alias?.trim())      return NextResponse.json({ error: 'alias is required' },      { status: 400 });
  if (!body.country?.trim())    return NextResponse.json({ error: 'country is required' },    { status: 400 });

  // ── Call screening service ─────────────────────────────────────────────────
  try {
    const result = await runPepScreening(body);
    return NextResponse.json(result);
  } catch (err) {
    // Log server-side, return a clean message to the client.
    console.error('[pep-screening] route error:', err);
    return NextResponse.json(
      { error: 'Screening service unavailable. Please try again.' },
      { status: 502 },
    );
  }
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Manual smoke test (requires dev server running and valid credentials in `.env.local`)**

```bash
# In another terminal:
# npm run dev

curl -s -X POST http://localhost:3000/api/pep-screening \
  -H "Content-Type: application/json" \
  -b "token=<paste a valid session JWT from browser devtools>" \
  -d '{"type":"Individual","customerId":"CUS-001","fullName":"Nikhil Gadkari","alias":"Gadkari","country":"India"}' \
  | jq '{hitCount:.hitCount, caseId:.caseOutcome.CaseId, status:.caseOutcome.Status}'
```

Expected output (approximate):
```json
{
  "hitCount": 1,
  "caseId": "PS.000...",
  "status": "Red"
}
```

If credentials are not yet available, verify the route returns a clean JSON error (not a stack trace) when the upstream call fails.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/pep-screening/route.ts
git commit -m "feat(pep): add POST /api/pep-screening route handler"
```

---

### Task 5: PDF Proxy Route (`GET /api/pep-screening/report`)

**Files:**
- Create: `src/app/api/pep-screening/report/route.ts`

**Interfaces:**
- Consumes: Query param `?url=<encoded-pdf-url>`
- Produces: PDF blob stream with `Content-Disposition: attachment`; or JSON error

- [ ] **Step 1: Create `src/app/api/pep-screening/report/route.ts`**

```typescript
// src/app/api/pep-screening/report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// Only proxy URLs from the PreScreening.io domain.
const ALLOWED_HOST_SUFFIX = 'prescreening.io';

export async function GET(req: NextRequest) {
  // ── Auth gate ──────────────────────────────────────────────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Validate the target URL ────────────────────────────────────────────────
  const rawUrl = req.nextUrl.searchParams.get('url') ?? '';
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL parameter' }, { status: 400 });
  }

  if (
    target.protocol !== 'https:' ||
    !target.hostname.endsWith(ALLOWED_HOST_SUFFIX)
  ) {
    return NextResponse.json({ error: 'URL not permitted' }, { status: 400 });
  }

  // ── Proxy the PDF ──────────────────────────────────────────────────────────
  try {
    const pdfRes = await fetch(rawUrl, { cache: 'no-store' });
    if (!pdfRes.ok) {
      return NextResponse.json(
        { error: `PDF fetch failed (upstream ${pdfRes.status})` },
        { status: 502 },
      );
    }
    const blob = await pdfRes.arrayBuffer();
    return new NextResponse(blob, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="PEP-Screening-Report.pdf"',
      },
    });
  } catch (err) {
    console.error('[pep-report] proxy error:', err);
    return NextResponse.json({ error: 'Could not fetch the report.' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/pep-screening/report/route.ts
git commit -m "feat(pep): add GET /api/pep-screening/report PDF proxy route"
```

---

### Task 6: Result View Component

**Files:**
- Create: `src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx`
- Modify: `src/app/(dashboard)/dashboard/pep-screening/PepScreening.module.css`

**Interfaces:**
- Consumes: `PepScreeningResult`, `PepCheckRecord`, `CaseOutcome` from `@/lib/prescreening/types`; `PEP_TYPE_LABELS` from `@/lib/prescreening/screening`
- Produces: `<PepScreeningResult result={...} onReset={...} />` — rendered by `PepScreeningClient`

- [ ] **Step 1: Install jsPDF**

```bash
npm install jspdf
npm install --save-dev @types/jspdf
```

Verify install:
```bash
node -e "require('jspdf'); console.log('jspdf ok')"
```

- [ ] **Step 2: Add result CSS classes to `PepScreening.module.css`**

Append these classes to the end of the existing file:

```css
/* ============================================================
   RESULT VIEW
   ============================================================ */

/* ── Loading skeleton ── */
.loadingRow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 0;
  color: #7a5f1a;
  font-size: 14px;
  font-weight: 500;
}
.spinner {
  width: 18px; height: 18px;
  border: 2px solid rgba(201, 168, 76, 0.3);
  border-top-color: #c9a84c;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Case-level summary header ── */
.caseHeader {
  background: #1a2340;
  border-radius: 12px;
  padding: 20px 24px;
  margin-bottom: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  align-items: center;
}
.caseHeaderTitle {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  margin: 0;
  flex: 1;
  min-width: 180px;
}
.caseMeta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 12px;
  color: #9ca3af;
}
.caseMetaItem { display: flex; gap: 5px; }
.caseMetaLabel { color: #6b7280; }
.caseMetaValue { color: #e5e7eb; font-weight: 600; }

/* Status badges */
.statusBadge {
  display: inline-flex; align-items: center; gap: 5px;
  border-radius: 20px; padding: 4px 12px;
  font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
}
.statusRed    { background: rgba(220, 38, 38, 0.15); color: #f87171; }
.statusAmber  { background: rgba(251, 191, 36, 0.15); color: #fbbf24; }
.statusGreen  { background: rgba(34, 197, 94, 0.15);  color: #4ade80; }
.statusNeutral { background: rgba(156, 163, 175, 0.15); color: #9ca3af; }

/* ── Hit cards ── */
.hitCard {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  margin-bottom: 16px;
  overflow: hidden;
}
.hitCardHeader {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid #f3f4f6;
  background: #f9fafb;
}
.hitPhoto {
  width: 52px; height: 52px; border-radius: 50%;
  object-fit: cover; background: #e5e7eb; flex-shrink: 0;
}
.hitPhotoFallback {
  width: 52px; height: 52px; border-radius: 50%;
  background: #e5e7eb; display: flex; align-items: center; justify-content: center;
  font-size: 22px; flex-shrink: 0;
}
.hitName { font-size: 16px; font-weight: 700; color: #1a2340; margin: 0 0 4px; }
.hitAliases { font-size: 12px; color: #6b7280; }
.hitBody { padding: 16px 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
.hitField { display: flex; flex-direction: column; gap: 2px; }
.hitFieldLabel { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: #9ca3af; }
.hitFieldValue { font-size: 13px; color: #1a2340; }
.hitFieldFull { grid-column: 1 / -1; }
.hitConfidence {
  display: inline-flex; align-items: center; gap: 4px;
  background: #fef9ec; border: 1px solid rgba(201,168,76,0.3);
  border-radius: 20px; padding: 2px 10px;
  font-size: 12px; font-weight: 700; color: #7a5f1a;
}

/* Associations */
.associationList { display: flex; flex-direction: column; gap: 8px; }
.associationItem {
  background: #f8f9fb; border-radius: 8px; padding: 10px 14px;
  font-size: 12px; color: #374151;
}
.assocName { font-weight: 600; color: #1a2340; margin-bottom: 2px; }
.assocMeta { color: #6b7280; }

/* Source links */
.sourceLinks { display: flex; flex-wrap: wrap; gap: 6px; }
.sourceLink {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 12px; color: #2563eb; text-decoration: none;
  border: 1px solid #bfdbfe; border-radius: 6px; padding: 2px 8px;
  background: #eff6ff; word-break: break-all;
}
.sourceLink:hover { background: #dbeafe; }

/* ── No-match state ── */
.noMatchCard {
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-radius: 14px;
  padding: 48px 32px;
  text-align: center;
  max-width: 560px;
  margin: 0 auto;
}
.noMatchIcon { font-size: 48px; margin-bottom: 16px; }
.noMatchTitle { font-size: 20px; font-weight: 700; color: #166534; margin: 0 0 8px; }
.noMatchSubtitle { font-size: 14px; color: #16a34a; margin: 0 0 16px; }
.noMatchMeta { font-size: 12px; color: #15803d; }

/* ── Error state ── */
.errorCard {
  background: #fef2f2;
  border: 1px solid #fca5a5;
  border-radius: 14px;
  padding: 32px 24px;
  text-align: center;
}
.errorTitle { font-size: 17px; font-weight: 700; color: #991b1b; margin: 0 0 8px; }
.errorMsg { font-size: 14px; color: #b91c1c; margin: 0 0 20px; }
.retryBtn {
  display: inline-flex; align-items: center; gap: 6px;
  background: #dc2626; color: #ffffff; border: none;
  border-radius: 8px; padding: 10px 22px;
  font-family: inherit; font-size: 14px; font-weight: 600;
  cursor: pointer; transition: background 0.2s;
}
.retryBtn:hover { background: #b91c1c; }

/* ── Download button ── */
.downloadBtn {
  display: inline-flex; align-items: center; gap: 8px;
  background: #1a2340; color: #c9a84c; border: 1px solid #c9a84c;
  border-radius: 10px; padding: 11px 24px;
  font-family: inherit; font-size: 14px; font-weight: 700;
  cursor: pointer; transition: background 0.2s, color 0.2s;
  margin-bottom: 24px;
}
.downloadBtn:hover { background: #c9a84c; color: #0a1628; }
.downloadBtn:disabled { opacity: 0.5; cursor: not-allowed; }

/* ── Result wrapper ── */
.resultWrapper { margin-top: 32px; }
.resultSection { font-size: 13px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px; }
.resultActions { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }

@media (max-width: 768px) {
  .hitBody { grid-template-columns: 1fr; }
  .hitFieldFull { grid-column: 1; }
  .caseHeader { flex-direction: column; align-items: flex-start; }
}
```

- [ ] **Step 3: Create `PepScreeningResult.tsx`**

```tsx
// src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx
'use client';

import { useState } from 'react';
import type { PepScreeningResult as ResultType, PepCheckRecord } from '@/lib/prescreening/types';
import { PEP_TYPE_LABELS } from '@/lib/prescreening/screening';
import s from './PepScreening.module.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

function statusClass(status?: string): string {
  const v = (status ?? '').toLowerCase();
  if (v === 'red')   return s.statusRed;
  if (v === 'amber') return s.statusAmber;
  if (v === 'green') return s.statusGreen;
  return s.statusNeutral;
}

function splitSources(raw?: string): string[] {
  if (!raw) return [];
  return [...new Set(raw.split('|').map(s => s.trim()).filter(Boolean))];
}

function buildAliasLabel(hit: PepCheckRecord): string {
  const parts = [hit.Alias, hit['Derived Aliases']].filter(Boolean);
  return parts.join(' · ') || '—';
}

// ── Photo with fallback ──────────────────────────────────────────────────────
function HitPhoto({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <div className={s.hitPhotoFallback} aria-hidden="true">👤</div>;
  }
  return (
    <img
      src={url}
      alt="PEP photo"
      className={s.hitPhoto}
      onError={() => setFailed(true)}
    />
  );
}

// ── Single hit card ──────────────────────────────────────────────────────────
function HitCard({ hit, index }: { hit: PepCheckRecord; index: number }) {
  const sources = splitSources(hit['Source Link']);
  const confidence = hit.composite_score ?? hit.per_score;

  return (
    <div className={s.hitCard} role="region" aria-label={`PEP Match ${index + 1}`}>
      <div className={s.hitCardHeader}>
        <HitPhoto url={hit['Image URL']} />
        <div>
          <h3 className={s.hitName}>{hit.full_name || '—'}</h3>
          <p className={s.hitAliases}>Also known as: {buildAliasLabel(hit)}</p>
        </div>
        {hit.match_status && (
          <span className={`${s.statusBadge} ${statusClass(hit.match_status)}`} style={{ marginLeft: 'auto' }}>
            {hit.match_status}
          </span>
        )}
      </div>

      <div className={s.hitBody}>
        {hit.DOB && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Date of Birth</span>
            <span className={s.hitFieldValue}>{hit.DOB}</span>
          </div>
        )}
        {hit.Gender && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Gender</span>
            <span className={s.hitFieldValue}>{hit.Gender}</span>
          </div>
        )}
        {hit.country_name && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Country</span>
            <span className={s.hitFieldValue}>{hit.country_name}</span>
          </div>
        )}
        {hit.Pep_Type && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>PEP Type</span>
            <span className={s.hitFieldValue}>
              {PEP_TYPE_LABELS[hit.Pep_Type] ?? hit.Pep_Type}
            </span>
          </div>
        )}
        {hit['PEP Category'] && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Category</span>
            <span className={s.hitFieldValue}>{hit['PEP Category']}</span>
          </div>
        )}
        {hit['PEP Status'] && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Status</span>
            <span className={s.hitFieldValue}>{hit['PEP Status']}</span>
          </div>
        )}
        {confidence && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Match Confidence</span>
            <span className={s.hitFieldValue}>
              <span className={s.hitConfidence}>{confidence}</span>
            </span>
          </div>
        )}
        {hit.timestamp && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Screened At</span>
            <span className={s.hitFieldValue}>{hit.timestamp}</span>
          </div>
        )}

        {/* Associations — full width */}
        {hit.Associations && hit.Associations.length > 0 && (
          <div className={`${s.hitField} ${s.hitFieldFull}`}>
            <span className={s.hitFieldLabel}>Linked PEPs</span>
            <div className={s.associationList}>
              {hit.Associations.map((assoc, i) => (
                <div key={i} className={s.associationItem}>
                  <div className={s.assocName}>{assoc.Name}</div>
                  <div className={s.assocMeta}>
                    {assoc['Position Description']}
                    {assoc.Timeline ? ` · ${assoc.Timeline}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Source links — full width */}
        {sources.length > 0 && (
          <div className={`${s.hitField} ${s.hitFieldFull}`}>
            <span className={s.hitFieldLabel}>Sources</span>
            <div className={s.sourceLinks}>
              {sources.map((src, i) => (
                <a key={i} href={src} className={s.sourceLink} target="_blank" rel="noopener noreferrer">
                  ↗ {new URL(src).hostname}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Download handler ─────────────────────────────────────────────────────────
async function generateClientPdf(result: ResultType): Promise<void> {
  // Dynamic import keeps jsPDF out of the initial bundle.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const entityName = result.caseOutcome?.Name ?? 'Entity';
  const caseId     = result.caseOutcome?.CaseId ?? 'Report';
  const now        = new Date().toLocaleString('en-IN');

  // ── Header ──
  doc.setFontSize(18);
  doc.setTextColor(26, 35, 64); // #1a2340
  doc.text('PEP Screening Report', 20, 22);

  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(`Generated: ${now}`, 20, 30);
  doc.text(`Customer ID: ${result.customerId}`, 20, 36);

  // ── Case outcome ──
  if (result.caseOutcome) {
    const co = result.caseOutcome;
    doc.setFontSize(13);
    doc.setTextColor(26, 35, 64);
    doc.text('Case Summary', 20, 48);

    doc.setFontSize(10);
    doc.setTextColor(55, 65, 81);
    doc.text(`Case ID: ${co.CaseId}`, 20, 55);
    doc.text(`Entity: ${co.Name}`, 20, 61);
    doc.text(`Score: ${co.Score}`, 20, 67);
    doc.text(`Status: ${co.Status}`, 20, 73);
    doc.text(`Entity ID: ${co.EntityId}`, 20, 79);
  }

  // ── Hits ──
  let y = 92;
  result.hits.forEach((hit, i) => {
    if (y > 260) { doc.addPage(); y = 20; }
    doc.setFontSize(12);
    doc.setTextColor(26, 35, 64);
    doc.text(`Match ${i + 1}: ${hit.full_name ?? '—'}`, 20, y); y += 8;

    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    if (hit.Alias)        { doc.text(`Alias: ${hit.Alias}`, 20, y); y += 6; }
    if (hit.DOB)          { doc.text(`DOB: ${hit.DOB}`, 20, y); y += 6; }
    if (hit.country_name) { doc.text(`Country: ${hit.country_name}`, 20, y); y += 6; }
    if (hit.Pep_Type)     { doc.text(`PEP Type: ${PEP_TYPE_LABELS[hit.Pep_Type] ?? hit.Pep_Type}`, 20, y); y += 6; }
    if (hit.match_status) { doc.text(`Risk Status: ${hit.match_status}`, 20, y); y += 6; }
    if (hit.composite_score) { doc.text(`Confidence: ${hit.composite_score}`, 20, y); y += 6; }

    if (hit.Associations?.length) {
      doc.text('Linked PEPs:', 20, y); y += 5;
      hit.Associations.forEach(a => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(`  - ${a.Name}: ${a['Position Description']}`, 20, y); y += 5;
      });
    }
    y += 4;
  });

  doc.save(`PEP-Screening-${entityName.replace(/\s+/g, '-')}-${caseId}.pdf`);
}

// ── Main result component ────────────────────────────────────────────────────
interface Props {
  result: ResultType;
  onReset: () => void;
}

export function PepScreeningResultView({ result, onReset }: Props) {
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      if (result.pdfUrl) {
        // Proxy route: server fetches the upstream PDF and streams it back.
        const proxyUrl = `/api/pep-screening/report?url=${encodeURIComponent(result.pdfUrl)}`;
        const link = document.createElement('a');
        link.href = proxyUrl;
        link.download = 'PEP-Screening-Report.pdf';
        link.click();
      } else {
        // Client-side PDF generation (pdfUrl was "NA").
        await generateClientPdf(result);
      }
    } finally {
      setDownloading(false);
    }
  }

  // ── No-match state ──
  if (result.hitCount === 0) {
    return (
      <div className={s.resultWrapper}>
        <div className={s.noMatchCard}>
          <div className={s.noMatchIcon}>✅</div>
          <h2 className={s.noMatchTitle}>No PEP matches found</h2>
          <p className={s.noMatchSubtitle}>
            <strong>{result.caseOutcome?.Name ?? 'The entity'}</strong> does not appear in any PEP database records.
          </p>
          {result.caseOutcome?.CaseId && (
            <p className={s.noMatchMeta}>Case ID: {result.caseOutcome.CaseId}</p>
          )}
        </div>
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <button className={s.successBtn} onClick={onReset}>← Screen Another Entity</button>
        </div>
      </div>
    );
  }

  // ── Hit-found state ──
  const co = result.caseOutcome;
  return (
    <div className={s.resultWrapper}>

      {/* Case-level header */}
      {co && (
        <div className={s.caseHeader}>
          <h2 className={s.caseHeaderTitle}>
            {co.Name} — PEP Match Found
          </h2>
          <div className={s.caseMeta}>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Case ID</span>
              <span className={s.caseMetaValue}>{co.CaseId}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Score</span>
              <span className={s.caseMetaValue}>{co.Score}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Entity ID</span>
              <span className={s.caseMetaValue}>{co.EntityId}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Application Status</span>
              <span className={s.caseMetaValue}>{co.CompositeApplicationStatus}</span>
            </span>
          </div>
          <span className={`${s.statusBadge} ${statusClass(co.Status)}`}>
            ● {co.Status}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className={s.resultActions}>
        <button
          className={s.downloadBtn}
          onClick={handleDownload}
          disabled={downloading}
        >
          {downloading ? '⏳ Generating…' : '⬇ Download Report'}
        </button>
        <button className={s.successBtn} onClick={onReset}>← Screen Another Entity</button>
      </div>

      {/* Hit count label */}
      <p className={s.resultSection}>
        {result.hitCount} PEP {result.hitCount === 1 ? 'Match' : 'Matches'} Found
      </p>

      {/* Hit cards */}
      {result.hits.map((hit, i) => (
        <HitCard key={i} hit={hit} index={i} />
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors. If jsPDF types are missing, run: `npm install --save-dev @types/jspdf`

- [ ] **Step 5: Commit**

```bash
git add src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx
git add src/app/(dashboard)/dashboard/pep-screening/PepScreening.module.css
git commit -m "feat(pep): add result view component with hit cards, no-match state, PDF download"
```

---

### Task 7: Wire API into PepScreeningClient

**Files:**
- Modify: `src/app/(dashboard)/dashboard/pep-screening/PepScreeningClient.tsx`

**Interfaces:**
- Consumes: `PepScreeningResultView` from `./PepScreeningResult`; `PepScreeningResult` from `@/lib/prescreening/types`
- Produces: Updated PepScreeningClient with loading/result/error states wired to `/api/pep-screening`

- [ ] **Step 1: Replace the submit handler and state in `PepScreeningClient.tsx`**

Find and replace the following section. The form JSX, validation, field components, and CSS imports are unchanged — only the state declarations and submit handler change.

**Remove these state declarations** (currently near line 172):
```tsx
const [success, setSuccess] = useState(false);
const [payload, setPayload] = useState<FormValues | null>(null);
```

**Add these in their place:**
```tsx
const [loading,   setLoading]   = useState(false);
const [result,    setResult]    = useState<import('@/lib/prescreening/types').PepScreeningResult | null>(null);
const [apiError,  setApiError]  = useState<string | null>(null);
```

**Add this import** at the top of the file (after the existing imports):
```tsx
import { PepScreeningResultView } from './PepScreeningResult';
```

**Replace `handleSubmit`** (currently around line 219):
```tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  const errs = validateForm(values, isOrg);
  if (Object.keys(errs).length > 0) {
    setErrors(errs);
    return;
  }

  setLoading(true);
  setApiError(null);

  try {
    const res = await fetch('/api/pep-screening', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type:        values.type_name,
        customerId:  values.c_id.trim(),
        fullName:    values.name.trim(),
        alias:       values.alias.trim(),
        country:     values.country,
        dateOfBirth: values.date_of_birth || undefined,
        gender:      values.gender       || undefined,
        address:     values.address.trim() || undefined,
        pan:         values.pan.trim()    || undefined,
        phoneNumber: values.phone_number.trim() || undefined,
        email:       values.email.trim()  || undefined,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Screening failed. Please try again.' }));
      setApiError((err as { error?: string }).error ?? 'Screening failed. Please try again.');
      return;
    }

    const screeningResult = await res.json();
    setResult(screeningResult);
  } catch {
    setApiError('Network error — please check your connection and try again.');
  } finally {
    setLoading(false);
  }
};
```

**Replace `handleReset`**:
```tsx
const handleReset = () => {
  setValues(INITIAL);
  setErrors({});
  setResult(null);
  setApiError(null);
  setLoading(false);
};
```

- [ ] **Step 2: Update the submit button in JSX**

Find the submit button (currently in `.submitRow`):
```tsx
<button type="submit" className={s.submitBtn}>
  Run PEP Screening →
</button>
```

Replace with:
```tsx
<button type="submit" className={s.submitBtn} disabled={loading}>
  {loading
    ? <><span className={s.spinner} aria-hidden="true" /> Screening…</>
    : 'Run PEP Screening →'
  }
</button>
```

Also add the loading state indicator inside `.submitMeta`:
```tsx
<div className={s.submitMeta}>
  <span className={s.submitMetaTitle}>
    {loading ? 'Contacting PEP database…' : 'Ready to screen?'}
  </span>
  <span className={s.submitMetaHint}>5 required fields · 6 optional · results in seconds</span>
</div>
```

- [ ] **Step 3: Replace the post-submit render block**

The current code has a ternary that shows `successCard` when `success === true`. Replace the entire post-submit section:

Find:
```tsx
{/* ── SUCCESS STATE ── */}
{success && payload ? (
  <div className={s.successCard}>
    ...
  </div>
) : (
  /* ── FORM ── */
  <form ...>
    ...
  </form>
)}
```

Replace with:
```tsx
{/* ── API ERROR ── */}
{apiError && !result && (
  <div className={s.errorCard} role="alert">
    <p className={s.errorTitle}>Screening failed</p>
    <p className={s.errorMsg}>{apiError}</p>
    <button className={s.retryBtn} onClick={() => setApiError(null)}>Try Again</button>
  </div>
)}

{/* ── RESULT VIEW (shown below the form when result is available) ── */}
{result && (
  <PepScreeningResultView result={result} onReset={handleReset} />
)}

{/* ── FORM (always shown unless we have a result) ── */}
{!result && (
  <form className={s.formCard} onSubmit={handleSubmit} noValidate>
    {/* ... existing form JSX unchanged ... */}
  </form>
)}
```

> Note: Keep all existing form JSX inside the `<form>` tag unchanged — only the surrounding state logic changes.

- [ ] **Step 4: Verify TypeScript**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 5: End-to-end test in the browser**

1. Start the dev server: `npm run dev`
2. Log in at `http://localhost:3000/login`
3. Navigate to `http://localhost:3000/dashboard/pep-screening`
4. **Test 1 — validation:** Click "Run PEP Screening" with empty fields. All 5 required fields should show inline errors.
5. **Test 2 — hit found:** Fill in Type=Individual, Customer ID=CUS-TEST-01, Full Name=Nikhil Gadkari, Alias=Gadkari, Country=India. Click "Run PEP Screening". While in flight: button shows "Screening…" and is disabled. On success: result view appears with a red Case header, at least 1 hit card, association to "Nitin Jairam Gadkari", source links (split from pipe-delimited string), and a "Download Report" button.
6. **Test 3 — download:** Click "Download Report". Since `pdfUrl` is `"NA"`, the browser should download a `PEP-Screening-Nikhil-Gadkari-PS.....pdf` file.
7. **Test 4 — no match:** Fill in a name unlikely to be a PEP (e.g. Full Name=TestEntity NoPep). Confirm the green no-match state appears with no Download button.
8. **Test 5 — reset:** Click "Screen Another Entity". Form should reset to initial state.
9. **Verify network tab:** Confirm the browser only calls `/api/pep-screening` (our own domain) — no direct calls to `prescreening.io` or `qacoreapi`.

- [ ] **Step 6: Commit**

```bash
git add src/app/(dashboard)/dashboard/pep-screening/PepScreeningClient.tsx
git commit -m "feat(pep): wire API call, loading state, result/error views into PepScreeningClient"
```

---

## Self-Review Checklist

### Spec Coverage
| Requirement | Task |
|---|---|
| All calls server-side (no CORS exposure) | Tasks 3, 4 |
| Credentials in env vars only | Task 1 |
| Single browser endpoint `POST /api/pep-screening` | Task 4 |
| TypeScript types throughout | Task 1 |
| Token cache with JWT exp decode | Task 2 |
| 10-min fallback if exp missing | Task 2 |
| `getToken` / `invalidateToken` exported | Task 2 |
| Body: fixed `projectId`, `type`, `reportType` server-side | Task 3 |
| `clientId` unique + derived from Customer ID | Task 3 |
| `country` → `country` AND `countryOfResidence` both as `[value]` | Task 3 |
| `alias` sent as array | Task 3 |
| `dateOfBirth` converted yyyy-mm-dd → dd-mm-yyyy | Task 3 |
| Optional fields omitted when blank | Task 3 |
| `phoneNumber` / `email` sent as arrays | Task 3 |
| 401 → invalidate + single retry | Task 3 |
| Hit detection: `HitsFound.PepCheck ?? 0` | Task 3 |
| Hit-found view with case header | Task 6 |
| All PepCheckRecord fields displayed | Task 6 |
| `Pep_Type` code → label map | Tasks 3, 6 |
| `Status` badge color-coded Red/Amber/Green | Task 6 |
| `Associations[]` with Name + Position + Timeline | Task 6 |
| Photo with graceful fallback | Task 6 |
| `Source Link` split on `\|`, dedupe, external links | Task 6 |
| No-match green state (no download button) | Task 6 |
| Download: proxy when real URL | Tasks 5, 6 |
| Download: jsPDF fallback when `pdfUrl === "NA"` | Task 6 |
| Filename: `PEP-Screening-{name}-{caseId}.pdf` | Task 6 |
| `customerId` echoed back in result / on report | Tasks 3, 6 |
| Loading state / spinner on button | Task 7 |
| Error state with retry | Task 7 |
| Form preserved visually, validation unchanged | Task 7 |
| Token/credentials never in client bundle | Tasks 3, 4 |
| URL validation in PDF proxy (prescreening.io, https only) | Task 5 |
