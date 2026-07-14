# Adverse Media Coverage Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the "Adverse Media Coverage" screening module — a dashboard card that opens a name-search page, calls the ScoreMe `adverseMediaCheck` API server-side, and renders a report of adverse-media articles with severity classification and a downloadable PDF.

**Architecture:** Mirror the existing PEP Screening module (`src/app/(dashboard)/dashboard/pep-screening/`) exactly: a thin server `page.tsx`, a `'use client'` search component, a separate result-view component, and a scoped CSS Module. A new server-only service module (`src/lib/adverse-media/`) injects ScoreMe credentials as headers, calls the upstream endpoint, classifies each article's severity with a keyword heuristic, and normalizes the response before it ever reaches the browser. The Next.js route handler (`src/app/api/adverse-media/route.ts`) is the only place credentials are used, and it never forwards them or raw upstream errors to the client.

**Tech Stack:** Next.js (App Router, `src/app`), React 18, TypeScript (strict), CSS Modules (no Tailwind/Shadcn in this repo), `jsPDF` (already a dependency) for client-side PDF export, `jose` for JWT session verification.

## Global Constraints

- This repo does **not** use Tailwind or Shadcn/UI despite the original feature brief assuming it — every existing screening page (`screening`, `pep-screening`) uses plain CSS Modules with a navy (`#1a2340`) / gold (`#c9a84c`) palette. Follow that palette, not Shadcn defaults.
- This repo does **not** have `@react-pdf/renderer` installed and the ScoreMe response contains no hosted-PDF URL to proxy. PDF export must use the already-installed `jspdf` (`^4.2.1`) client-side, mirroring `generateClientPdf()` in `src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx:160-223`. Do not add new dependencies.
- This repo has **zero automated tests** (no Jest/Vitest config, no `*.test.*` files, no `test` script in `package.json`). Do not invent a test framework for this feature alone. Each task's verification step instead uses `npx tsc --noEmit` (the project's real compile-check) plus a manual dev-server/browser check, and the final task walks the full acceptance criteria live in a browser.
- Every `/api/*` route handler in this repo gates on a `token` cookie verified with `jwtVerify` against `process.env.JWT_SECRET`, returning `401 { error: 'Unauthorized' }` on failure — see `src/app/api/pep-screening/route.ts:9-18` and `src/app/api/basic-screening/route.ts:13-22`. The new `/api/adverse-media` route must do the same; it is reachable by any logged-in user, same as the other screening APIs. `src/middleware.ts` already gates `/dashboard/:path*`, so no middleware change is needed for the page.
- Domain types and server logic live under `src/lib/<module>/`, never in the shared `src/lib/types.ts` (that file is site-wide UI types only) and never in a top-level `types/` directory. Mirror `src/lib/prescreening/{types.ts,screening.ts,token.ts}`.
- Any module that reads `SCOREME_CLIENT_ID` / `SCOREME_CLIENT_SECRET` must start with `import 'server-only';`, exactly like `src/lib/prescreening/screening.ts:1` and `token.ts:1`.
- Module folder convention for the page: `src/app/(dashboard)/dashboard/<slug>/` containing `page.tsx` (server component, exports `metadata`, renders the client component), `<Module>Client.tsx` (`'use client'`, owns the search form/state), `<Module>Result.tsx` (result view, mirrors `PepScreeningResult.tsx`), `<Module>.module.css`.
- Never reuse the same CSS class name for two different-context error messages in one module (`.errorMsg` for inline field errors vs a top-level error banner clobbered each other in PEP until commit `26e831f` renamed the banner one to `.errorCardMsg`) — use distinct names from the start.
- Never call `new URL(x).hostname` directly in JSX — always go through a `safeHostname()` helper that catches malformed URLs (same PEP bug, same commit `26e831f`).
- Real ScoreMe sandbox credentials go in `.env.local` only (already gitignored, already holds other real secrets for this project). `.env.example` gets the URL (non-secret) documented with a real-looking value and the two credential keys left blank, mirroring the existing `PRESCREENING_USERNAME=` / `PRESCREENING_PASSWORD=` pattern in `.env.example:6-7`.

---

## File Structure

```
.env.local                                                          (modify — append 3 vars)
.env.example                                                        (modify — append documented block)
src/lib/adverse-media/types.ts                                      (create)
src/lib/adverse-media/severity.ts                                   (create)
src/lib/adverse-media/screening.ts                                  (create — server-only)
src/app/api/adverse-media/route.ts                                  (create)
src/app/(dashboard)/dashboard/DashboardClient.tsx                    (modify — fix one href)
src/app/(dashboard)/dashboard/adverse-media/page.tsx                 (create)
src/app/(dashboard)/dashboard/adverse-media/AdverseMediaClient.tsx   (create)
src/app/(dashboard)/dashboard/adverse-media/AdverseMediaResult.tsx   (create)
src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css  (create)
```

- `types.ts` — the raw ScoreMe wire shapes plus the normalized shapes the browser actually receives.
- `severity.ts` — the pure keyword-heuristic classifier, isolated so the keyword lists are easy to tune later (per the spec's own note).
- `screening.ts` — server-only: injects `clientId`/`clientSecret` headers, calls ScoreMe, maps failures to a typed `UpstreamError`, sorts + classifies + normalizes the result.
- `route.ts` — auth gate, input validation, calls `screening.ts`, maps `UpstreamError`/generic errors to the exact status codes the UI needs to render distinct banners.
- `DashboardClient.tsx` — one-line fix: the "Adverse Media Coverage" card already exists (`DashboardClient.tsx:98-100`) but its `href` points at `/dashboard/screening`; point it at `/dashboard/adverse-media`.
- `page.tsx` / `AdverseMediaClient.tsx` / `AdverseMediaResult.tsx` / `AdverseMedia.module.css` — the page itself, split the same way PEP is split.

---

### Task 1: ScoreMe environment variables

**Files:**
- Modify: `.env.local`
- Modify: `.env.example`

**Interfaces:**
- Produces: `process.env.SCOREME_ADVERSE_MEDIA_URL`, `process.env.SCOREME_CLIENT_ID`, `process.env.SCOREME_CLIENT_SECRET` — consumed by Task 3's `screening.ts`.

- [ ] **Step 1: Append the real sandbox values to `.env.local`**

Current file ends at line 10 (`PRESCREENING_PROJECT_ID=1395`). Append:

```
# ScoreMe — Adverse Media Coverage
SCOREME_ADVERSE_MEDIA_URL=https://sm-kyc-sync-sandbox.scoreme.in/kyc/external/adverseMediaCheck
SCOREME_CLIENT_ID=c07339b56ae74975d778445e23d46500
SCOREME_CLIENT_SECRET=cf73ee3eaacb0201dd1a4166e5d1ac744c32c6605fd14c3188f951ed4c6384fc
```

- [ ] **Step 2: Document the block in `.env.example` (credentials blank)**

Append to `.env.example` (currently 8 lines):

```
# ScoreMe — Adverse Media Coverage
SCOREME_ADVERSE_MEDIA_URL=https://sm-kyc-sync-sandbox.scoreme.in/kyc/external/adverseMediaCheck
SCOREME_CLIENT_ID=
SCOREME_CLIENT_SECRET=
```

- [ ] **Step 3: Verify**

Run: `node -e "require('dotenv').config({path:'.env.local'}); console.log(!!process.env.SCOREME_CLIENT_ID, !!process.env.SCOREME_CLIENT_SECRET, process.env.SCOREME_ADVERSE_MEDIA_URL)"` — if `dotenv` isn't a dependency, instead just visually confirm the three lines are present in both files (`.env.local` has real values, `.env.example` has the URL only).
Expected: three lines present in each file as above.

- [ ] **Step 4: Commit**

`.env.local` is gitignored, so only `.env.example` will actually be staged:

```bash
git add .env.example
git commit -m "chore(adverse-media): document ScoreMe env vars"
```

---

### Task 2: Types and severity classifier

**Files:**
- Create: `src/lib/adverse-media/types.ts`
- Create: `src/lib/adverse-media/severity.ts`

**Interfaces:**
- Produces: `AdverseMediaArticle`, `AdverseMediaApiResponse`, `Severity`, `AdverseMediaArticleWithSeverity`, `AdverseMediaResult` (all from `types.ts`); `classifySeverity(article: AdverseMediaArticle): Severity` (from `severity.ts`). Consumed by Task 3 (`screening.ts`), Task 4 (`route.ts`), Task 7/8 (client components).

- [ ] **Step 1: Create `src/lib/adverse-media/types.ts`**

```ts
// src/lib/adverse-media/types.ts

/** One article exactly as ScoreMe returns it. */
export interface AdverseMediaArticle {
  sourceUrl: string;
  country: string;
  newsContent: string;
  newsAge: string;
  newsYear: string;
  newsTitle: string;
  name: string;
  language: string;
  sourceName: string;
  newsDate: string; // ISO yyyy-mm-dd
}

/** Raw envelope returned by POST {SCOREME_ADVERSE_MEDIA_URL}. */
export interface AdverseMediaApiResponse {
  data: AdverseMediaArticle[];
  referenceId: string;
  responseMessage: string;
  responseCode: string; // "SRC001" = success
}

export type Severity = 'high' | 'medium' | 'low';

export interface AdverseMediaArticleWithSeverity extends AdverseMediaArticle {
  severity: Severity;
}

/** Shape returned by /api/adverse-media to the browser — already sorted and classified. */
export interface AdverseMediaResult {
  query: string;
  articles: AdverseMediaArticleWithSeverity[];
  overallRisk: Severity | 'none';
  referenceId: string;
  generatedAt: string; // ISO timestamp, stamped server-side
}
```

- [ ] **Step 2: Create `src/lib/adverse-media/severity.ts`**

```ts
// src/lib/adverse-media/severity.ts
import type { AdverseMediaArticle, Severity } from './types';

/**
 * Keyword lists are intentionally kept in one place so they can be tuned
 * later. This is a heuristic derived client-of-the-API-side (ScoreMe does
 * not return a severity field) — not an authoritative rating.
 */
const HIGH = [
  'money laundering', 'laundered', 'fraud', 'arrest warrant', 'non-bailable',
  'chargesheet', 'enforcement directorate', 'cbi', 'terror', 'narcotics',
  'sanction', 'convicted', 'embezzle', 'ponzi', 'diverted', 'shell compan',
];

const MEDIUM = [
  'investigation', 'probe', 'allegation', 'alleged', 'lawsuit', 'litigation',
  'default', 'insolvency', 'bankrupt', 'notice', 'summon', 'raid', 'penalty',
];

export function classifySeverity(article: AdverseMediaArticle): Severity {
  const text = `${article.newsTitle} ${article.newsContent}`.toLowerCase();
  if (HIGH.some((k) => text.includes(k))) return 'high';
  if (MEDIUM.some((k) => text.includes(k))) return 'medium';
  return 'low';
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors referencing `src/lib/adverse-media/*`.

- [ ] **Step 4: Commit**

```bash
git add src/lib/adverse-media/types.ts src/lib/adverse-media/severity.ts
git commit -m "feat(adverse-media): add types and severity heuristic"
```

---

### Task 3: Server-side screening service

**Files:**
- Create: `src/lib/adverse-media/screening.ts`

**Interfaces:**
- Consumes: `AdverseMediaApiResponse`, `AdverseMediaArticleWithSeverity`, `AdverseMediaResult`, `Severity` from `./types`; `classifySeverity` from `./severity`.
- Produces: `export class UpstreamError extends Error { status: number }`; `export async function runAdverseMediaCheck(name: string): Promise<AdverseMediaResult>` — throws `UpstreamError` for any upstream-classified failure, plain `Error` for network failures. Consumed by Task 4 (`route.ts`).

- [ ] **Step 1: Create `src/lib/adverse-media/screening.ts`**

```ts
import 'server-only';

// src/lib/adverse-media/screening.ts
// Server-only module — never imported from client components.

import { classifySeverity } from './severity';
import type {
  AdverseMediaApiResponse,
  AdverseMediaArticleWithSeverity,
  AdverseMediaResult,
  Severity,
} from './types';

/** Upstream/API-level failure — carries the HTTP status the route should return. */
export class UpstreamError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
  }
}

async function callUpstream(name: string): Promise<Response> {
  const url = process.env.SCOREME_ADVERSE_MEDIA_URL!;
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      clientId: process.env.SCOREME_CLIENT_ID!,
      clientSecret: process.env.SCOREME_CLIENT_SECRET!,
    },
    body: JSON.stringify({ name }),
    cache: 'no-store',
  });
}

function deriveOverallRisk(articles: AdverseMediaArticleWithSeverity[]): Severity | 'none' {
  if (articles.some((a) => a.severity === 'high')) return 'high';
  if (articles.some((a) => a.severity === 'medium')) return 'medium';
  if (articles.length > 0) return 'low';
  return 'none';
}

/**
 * Runs an adverse-media check for a person or organization name.
 * - Injects clientId/clientSecret headers server-side (never exposed to the browser).
 * - Treats any non-2xx upstream response, or a 2xx body whose responseCode is not
 *   "SRC001", as an UpstreamError carrying the status the route should surface.
 * - Sorts articles newest-first and attaches a derived severity to each.
 */
export async function runAdverseMediaCheck(name: string): Promise<AdverseMediaResult> {
  let upstream: Response;
  try {
    upstream = await callUpstream(name);
  } catch (err) {
    console.error('[adverse-media] network error calling ScoreMe:', err);
    throw new Error('Failed to reach the adverse media service.');
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => '');
    console.error(`[adverse-media] upstream returned HTTP ${upstream.status}: ${text.slice(0, 300)}`);
    throw new UpstreamError(upstream.status, `Adverse media service returned HTTP ${upstream.status}`);
  }

  const json: AdverseMediaApiResponse = await upstream.json();

  if (json.responseCode !== 'SRC001') {
    throw new UpstreamError(502, json.responseMessage || 'Screening failed.');
  }

  const articles: AdverseMediaArticleWithSeverity[] = [...(json.data ?? [])]
    .sort((a, b) => (b.newsDate ?? '').localeCompare(a.newsDate ?? ''))
    .map((article) => ({ ...article, severity: classifySeverity(article) }));

  return {
    query: name,
    articles,
    overallRisk: deriveOverallRisk(articles),
    referenceId: json.referenceId,
    generatedAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors referencing `src/lib/adverse-media/screening.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/lib/adverse-media/screening.ts
git commit -m "feat(adverse-media): add server-side ScoreMe screening service"
```

---

### Task 4: API route handler

**Files:**
- Create: `src/app/api/adverse-media/route.ts`

**Interfaces:**
- Consumes: `runAdverseMediaCheck`, `UpstreamError` from `@/lib/adverse-media/screening`.
- Produces: `POST /api/adverse-media` — `200` body is `AdverseMediaResult` (from Task 2); error bodies are always `{ error: string }`. Consumed by Task 7 (`AdverseMediaClient.tsx`).

- [ ] **Step 1: Create `src/app/api/adverse-media/route.ts`**

```ts
// src/app/api/adverse-media/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { runAdverseMediaCheck, UpstreamError } from '@/lib/adverse-media/screening';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  // ── Auth gate (same pattern as /api/pep-screening) ─────────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Parse + validate request body ───────────────────────────────────────────
  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const name = (body.name ?? '').toString().trim();
  if (name.length < 2) {
    return NextResponse.json(
      { error: 'Please enter a valid name (person or organization).' },
      { status: 400 },
    );
  }

  // ── Call screening service ───────────────────────────────────────────────────
  try {
    const result = await runAdverseMediaCheck(name);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof UpstreamError) {
      if (err.status === 401 || err.status === 403) {
        return NextResponse.json(
          { error: 'Screening service credentials are not active. Contact the administrator.' },
          { status: err.status },
        );
      }
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[adverse-media] route error:', err);
    return NextResponse.json(
      { error: "Couldn't reach the adverse media service. Try again." },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 2: Verify — unauthenticated request is rejected**

Run: `npm run dev` (leave running), then in another shell:

```bash
curl -s -o - -w "\n%{http_code}\n" -X POST http://localhost:3000/api/adverse-media \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Vijay Mallya\"}"
```

Expected: body `{"error":"Unauthorized"}` and status `401` (no `token` cookie was sent).

- [ ] **Step 3: Verify — bad input is rejected once authenticated**

Log in via the browser at `http://localhost:3000/login` first so a `token` cookie exists, then re-run the same curl command but pass the browser's `token` cookie value: `curl ... -b "token=<paste-jwt>" -d "{\"name\":\"a\"}"`.
Expected: status `400`, body `{"error":"Please enter a valid name (person or organization)."}`.

- [ ] **Step 4: Verify — a real name returns the sample articles**

Same authenticated curl, `-d "{\"name\":\"Vijay Mallya\"}"`.
Expected: status `200`, JSON body with `articles` (array, sorted newest-`newsDate`-first, each item has a `severity` field), `overallRisk`, `referenceId`, `query: "Vijay Mallya"`, `generatedAt`.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/adverse-media/route.ts
git commit -m "feat(adverse-media): add POST /api/adverse-media route handler"
```

---

### Task 5: Dashboard card wiring

**Files:**
- Modify: `src/app/(dashboard)/dashboard/DashboardClient.tsx:98-100`

**Interfaces:**
- Consumes: nothing new — the card already exists.
- Produces: the "Adverse Media Coverage" card now links to `/dashboard/adverse-media` (the route Task 7 creates).

- [ ] **Step 1: Fix the href**

In `src/app/(dashboard)/dashboard/DashboardClient.tsx`, the `PRODUCTS` array currently has:

```js
  { id: 'adverse', icon: '📰', name: 'Adverse Media Coverage',
    desc: 'Surface reputational and regulatory risk by scanning 700+ financial and regulatory sources for adverse signals — fraud, litigation, insolvency — with severity classification.',
    active: true, href: '/dashboard/screening' },
```

Change only the `href` value:

```js
  { id: 'adverse', icon: '📰', name: 'Adverse Media Coverage',
    desc: 'Surface reputational and regulatory risk by scanning 700+ financial and regulatory sources for adverse signals — fraud, litigation, insolvency — with severity classification.',
    active: true, href: '/dashboard/adverse-media' },
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors. (Behavioral verification — clicking the card — happens in Task 9 once the target page exists.)

- [ ] **Step 3: Commit**

```bash
git add "src/app/(dashboard)/dashboard/DashboardClient.tsx"
git commit -m "fix(dashboard): point Adverse Media Coverage card at its own route"
```

---

### Task 6: Page shell, CSS module, and search client component

**Files:**
- Create: `src/app/(dashboard)/dashboard/adverse-media/page.tsx`
- Create: `src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css`
- Create: `src/app/(dashboard)/dashboard/adverse-media/AdverseMediaClient.tsx`

**Interfaces:**
- Consumes: `AdverseMediaResult` type from `@/lib/adverse-media/types` (only for the `useState` generic — the result view itself is built in Task 7).
- Produces: the `AdverseMediaClient` default export, and the CSS classes `pageRoot`, `breadcrumb*`, `topBar*`, `pageTitle*`, `pageSubtitle`, `searchCard`, `searchLabel`, `searchInputRow`, `searchInput`, `searchBtn`, `spinner`, `searchHelperText`, `errorCard`, `errorTitle`, `errorCardMsg`, `retryBtn` — consumed by Task 7's result view for the shared error/spinner styles, and directly by this task's JSX.

- [ ] **Step 1: Create `src/app/(dashboard)/dashboard/adverse-media/page.tsx`**

```tsx
import type { Metadata } from 'next';
import AdverseMediaClient from './AdverseMediaClient';

export const metadata: Metadata = {
  title: 'Adverse Media Coverage — Resurgent India',
  description: 'Surface reputational and regulatory risk from financial and regulatory news sources',
};

export default function AdverseMediaPage() {
  return <AdverseMediaClient />;
}
```

- [ ] **Step 2: Create `src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css`**

```css
/* ============================================================
   Adverse Media Coverage — search + report page
   ============================================================ */

/* ── Breadcrumb (fixed below navbar) ── */
.breadcrumb {
  position: fixed;
  top: 80px;
  left: 0;
  right: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  padding: 10px 48px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  font-size: 13px;
}
.breadcrumbLink       { color: #c9a84c; text-decoration: none; font-weight: 500; }
.breadcrumbLink:hover { text-decoration: underline; }
.breadcrumbSep        { color: #6b7280; margin: 0 8px; }
.breadcrumbCurrent     { color: #1a2340; font-weight: 600; }

/* ── Page root ── */
.pageRoot {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f0f2f5;
  padding-top: 120px;
}

/* ============================================================
   TOP BAR
   ============================================================ */
.topBar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 24px 48px 20px;
  background: #ffffff;
  border-bottom: 1px solid #FDE68A;
  gap: 32px;
  flex-shrink: 0;
}
.topBarLeft { flex: 1; min-width: 0; }
.pageTitle {
  font-size: 22px;
  font-weight: 700;
  color: #1a2340;
  margin: 0 0 4px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.pageTitleIcon { font-size: 20px; line-height: 1; }
.pageSubtitle {
  font-size: 13px;
  color: #6b7280;
  line-height: 1.5;
  margin: 0;
  max-width: 620px;
}

/* ============================================================
   MAIN CONTENT
   ============================================================ */
.mainContent {
  flex: 1;
  padding: 24px 48px 48px;
}

/* ============================================================
   SEARCH CARD
   ============================================================ */
.searchCard {
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  border-radius: 14px;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.06),
    0 4px 16px rgba(0, 0, 0, 0.06);
  padding: 24px 28px;
  position: relative;
  overflow: hidden;
  margin-bottom: 24px;
}
.searchCard::before {
  content: '';
  display: block;
  height: 3px;
  background: linear-gradient(90deg, #FBBF24 0%, #FDE68A 60%, transparent 100%);
  border-radius: 14px 14px 0 0;
  position: absolute;
  top: 0; left: 0; right: 0;
}
.searchLabel {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}
.searchInputRow {
  display: flex;
  gap: 12px;
}
.searchInput {
  flex: 1;
  box-sizing: border-box;
  font-family: inherit;
  font-size: 14px;
  color: #1a2340;
  background: #ffffff;
  border: 1.5px solid #dde1e7;
  border-radius: 8px;
  padding: 12px 14px;
  outline: none;
  transition: border-color 0.18s, box-shadow 0.18s;
}
.searchInput:hover  { border-color: #c4c9d4; }
.searchInput:focus {
  border-color: #c9a84c;
  box-shadow: 0 0 0 3px rgba(201, 168, 76, 0.14);
}
.searchInput::placeholder { color: #b0b7c3; }
.searchInput:disabled { background: #f9fafb; color: #9ca3af; cursor: not-allowed; }

.searchBtn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #c9a84c;
  color: #0a1628;
  border: none;
  border-radius: 10px;
  padding: 12px 28px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
}
.searchBtn:hover:not(:disabled) {
  background: #b8943e;
  box-shadow: 0 4px 14px rgba(201, 168, 76, 0.35);
  transform: translateY(-1px);
}
.searchBtn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }

.searchHelperText {
  font-size: 11px;
  color: #9ca3af;
  margin: 10px 0 0;
}

.spinner {
  width: 16px; height: 16px;
  border: 2px solid rgba(10, 22, 40, 0.25);
  border-top-color: #0a1628;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Error state ── */
.errorCard {
  background: #fef2f2;
  border: 1px solid #fca5a5;
  border-radius: 14px;
  padding: 32px 24px;
  text-align: center;
  margin-bottom: 24px;
}
.errorTitle    { font-size: 17px; font-weight: 700; color: #991b1b; margin: 0 0 8px; }
.errorCardMsg  { font-size: 14px; color: #b91c1c; margin: 0 0 20px; }
.retryBtn {
  display: inline-flex; align-items: center; gap: 6px;
  background: #dc2626; color: #ffffff; border: none;
  border-radius: 8px; padding: 10px 22px;
  font-family: inherit; font-size: 14px; font-weight: 600;
  cursor: pointer; transition: background 0.2s;
}
.retryBtn:hover { background: #b91c1c; }

/* ============================================================
   RESPONSIVE
   ============================================================ */
@media (max-width: 768px) {
  .breadcrumb     { padding: 10px 16px; }
  .topBar         { padding: 18px 20px 16px; }
  .mainContent    { padding: 16px 16px 40px; }
  .searchCard     { padding: 18px 16px; }
  .searchInputRow { flex-direction: column; }
  .searchBtn      { width: 100%; justify-content: center; }
}
```

- [ ] **Step 3: Create `src/app/(dashboard)/dashboard/adverse-media/AdverseMediaClient.tsx`**

```tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import s from './AdverseMedia.module.css';
import type { AdverseMediaResult } from '@/lib/adverse-media/types';
import { AdverseMediaResultView } from './AdverseMediaResult';

export default function AdverseMediaClient() {
  const [query,   setQuery]   = useState('');
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState<AdverseMediaResult | null>(null);
  const [error,   setError]   = useState<string | null>(null);

  /* Hide the site footer, match dashboard bg — same as PEP/Screening pages */
  useEffect(() => {
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, []);

  const handleSearch = async () => {
    const name = query.trim();
    if (!name || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/adverse-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Screening failed. Please try again.' }));
        setError((err as { error?: string }).error ?? 'Screening failed. Please try again.');
        return;
      }

      setResult(await res.json());
    } catch {
      setError("Couldn't reach the adverse media service. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setQuery('');
    setResult(null);
    setError(null);
  };

  return (
    <div className={s.pageRoot}>

      {/* ── Breadcrumb ── */}
      <nav className={s.breadcrumb} aria-label="Breadcrumb">
        <Link href="/dashboard" className={s.breadcrumbLink}>Dashboard</Link>
        <span className={s.breadcrumbSep}>›</span>
        <span className={s.breadcrumbCurrent}>Adverse Media Coverage</span>
      </nav>

      {/* ── Top bar ── */}
      <div className={s.topBar}>
        <div className={s.topBarLeft}>
          <h1 className={s.pageTitle}>
            <span className={s.pageTitleIcon}>📰</span>
            Adverse Media Coverage
          </h1>
          <p className={s.pageSubtitle}>
            Surface reputational and regulatory risk by scanning financial and regulatory sources
            for adverse signals.
          </p>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className={s.mainContent}>

        {/* ── API ERROR ── */}
        {error && !result && (
          <div className={s.errorCard} role="alert">
            <p className={s.errorTitle}>Screening failed</p>
            <p className={s.errorCardMsg}>{error}</p>
            <button className={s.retryBtn} onClick={() => setError(null)}>Try Again</button>
          </div>
        )}

        {/* ── SEARCH BAR — always shown unless we have a result ── */}
        {!result && (
          <div className={s.searchCard}>
            <label className={s.searchLabel} htmlFor="adverse-media-query">
              Person or organization name
            </label>
            <div className={s.searchInputRow}>
              <input
                id="adverse-media-query"
                className={s.searchInput}
                type="text"
                placeholder="Enter a person or organization name…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
                disabled={loading}
                autoComplete="off"
              />
              <button
                className={s.searchBtn}
                onClick={handleSearch}
                disabled={loading || !query.trim()}
              >
                {loading
                  ? <><span className={s.spinner} aria-hidden="true" /> Scanning…</>
                  : 'Screen'
                }
              </button>
            </div>
            <p className={s.searchHelperText}>
              Screens financial and regulatory news sources for fraud, litigation, and insolvency signals.
            </p>
          </div>
        )}

        {/* ── RESULT VIEW ── */}
        {result && (
          <AdverseMediaResultView result={result} onReset={handleReset} />
        )}

      </div>
    </div>
  );
}
```

> Note: this imports `AdverseMediaResultView` from `./AdverseMediaResult`, which Task 7 creates. `npx tsc --noEmit` will fail until Task 7 lands — that's expected and gets fixed by the next task, exactly like a red→green TDD step.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(dashboard)/dashboard/adverse-media/page.tsx" \
        "src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css" \
        "src/app/(dashboard)/dashboard/adverse-media/AdverseMediaClient.tsx"
git commit -m "feat(adverse-media): add page shell, search bar, and CSS module"
```

---

### Task 7: Result view — report header, empty state, article cards

**Files:**
- Create: `src/app/(dashboard)/dashboard/adverse-media/AdverseMediaResult.tsx`
- Modify: `src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css` (append result-view styles)

**Interfaces:**
- Consumes: `AdverseMediaResult`, `AdverseMediaArticleWithSeverity`, `Severity` from `@/lib/adverse-media/types`; CSS classes from Task 6 (`errorCard` family reused for parity, not imported here).
- Produces: `export function AdverseMediaResultView({ result, onReset }: { result: AdverseMediaResult; onReset: () => void })` — consumed by `AdverseMediaClient.tsx` (Task 6, already wired). Also produces the CSS classes `reportHeader`, `reportHeaderTop`, `reportName`, `articleCountBadge`, `riskPill`/`riskHigh`/`riskMedium`/`riskLow`/`riskNone`, `reportMeta`, `downloadBtn`, `resultWrapper`, `resultSection`, `resultActions`, `noMatchCard`/`noMatchIcon`/`noMatchTitle`/`noMatchSubtitle`/`noMatchMeta`, `successBtn`, `articleCard`, `articleTitleRow`, `articleTitleLink`, `severityBadge`/`severityHigh`/`severityMedium`/`severityLow`, `articleMeta`, `articleBody`, `articleBodyClamped`, `readMoreBtn`, `articleFooter`, `sourceLink`.

- [ ] **Step 1: Append result-view styles to `AdverseMedia.module.css`**

Add to the end of the file (after the existing `@media (max-width: 768px)` block):

```css

/* ============================================================
   RESULT VIEW
   ============================================================ */
.resultWrapper { margin-top: 0; }
.resultSection {
  font-size: 13px; font-weight: 700; color: #6b7280;
  text-transform: uppercase; letter-spacing: 0.08em; margin: 24px 0 12px;
}
.resultActions { display: flex; align-items: center; gap: 12px; margin-bottom: 4px; flex-wrap: wrap; }

/* ── Report header strip ── */
.reportHeader {
  background: #1a2340;
  border-radius: 12px;
  padding: 20px 24px;
  margin-bottom: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  align-items: center;
  justify-content: space-between;
}
.reportHeaderTop {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  flex: 1;
  min-width: 240px;
}
.reportName { font-size: 18px; font-weight: 700; color: #ffffff; margin: 0; }
.articleCountBadge {
  display: inline-flex; align-items: center;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16);
  border-radius: 20px; padding: 4px 12px;
  font-size: 12px; font-weight: 600; color: #e5e7eb;
}
.reportMeta { font-size: 12px; color: #9ca3af; margin: 6px 0 0; width: 100%; }

/* Risk pill (dark-bg strip) */
.riskPill {
  display: inline-flex; align-items: center; gap: 5px;
  border-radius: 20px; padding: 5px 14px;
  font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  flex-shrink: 0;
}
.riskHigh   { background: rgba(220, 38, 38, 0.15); color: #f87171; }
.riskMedium { background: rgba(251, 191, 36, 0.15); color: #fbbf24; }
.riskLow    { background: rgba(156, 163, 175, 0.15); color: #d1d5db; }
.riskNone   { background: rgba(34, 197, 94, 0.15);  color: #4ade80; }

/* ── Download button ── */
.downloadBtn {
  display: inline-flex; align-items: center; gap: 8px;
  background: #1a2340; color: #c9a84c; border: 1px solid #c9a84c;
  border-radius: 10px; padding: 11px 24px;
  font-family: inherit; font-size: 14px; font-weight: 700;
  cursor: pointer; transition: background 0.2s, color 0.2s;
}
.downloadBtn:hover { background: #c9a84c; color: #0a1628; }
.downloadBtn:disabled { opacity: 0.5; cursor: not-allowed; }

.successBtn {
  display: inline-flex; align-items: center; gap: 8px;
  background: #c9a84c; color: #0a1628; border: none; border-radius: 10px;
  padding: 11px 24px; font-family: inherit; font-size: 14px; font-weight: 700;
  cursor: pointer; transition: background 0.2s ease;
}
.successBtn:hover { background: #b8943e; }

/* ── No-match / empty state ── */
.noMatchCard {
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-radius: 14px;
  padding: 48px 32px;
  text-align: center;
  max-width: 560px;
  margin: 0 auto 20px;
}
.noMatchIcon     { font-size: 48px; margin-bottom: 16px; }
.noMatchTitle    { font-size: 20px; font-weight: 700; color: #166534; margin: 0 0 8px; }
.noMatchSubtitle { font-size: 14px; color: #16a34a; margin: 0 0 16px; }
.noMatchMeta     { font-size: 12px; color: #15803d; }

/* ── Article cards ── */
.articleCard {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  margin-bottom: 16px;
  padding: 18px 20px;
}
.articleTitleRow {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}
.articleTitleLink {
  font-size: 15px;
  font-weight: 700;
  color: #1a2340;
  text-decoration: none;
  line-height: 1.4;
}
.articleTitleLink:hover { color: #c9a84c; text-decoration: underline; }

.severityBadge {
  display: inline-flex; align-items: center;
  border-radius: 20px; padding: 3px 11px; flex-shrink: 0;
  font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
}
.severityHigh   { background: #fef2f2; border: 1px solid #fca5a5; color: #b91c1c; }
.severityMedium { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
.severityLow    { background: #f3f4f6; border: 1px solid #e5e7eb; color: #4b5563; }

.articleMeta {
  font-size: 12px;
  color: #6b7280;
  margin: 0 0 10px;
}

.articleBody {
  font-size: 13px;
  color: #374151;
  line-height: 1.6;
  margin: 0 0 10px;
}
.articleBodyClamped {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.readMoreBtn {
  background: none; border: none; padding: 0;
  font-family: inherit; font-size: 12px; font-weight: 700;
  color: #c9a84c; cursor: pointer;
}
.readMoreBtn:hover { text-decoration: underline; }

.articleFooter { display: flex; }
.sourceLink {
  display: inline-flex; align-items: center; gap: 4px;
  font-size: 12px; color: #2563eb; text-decoration: none;
  border: 1px solid #bfdbfe; border-radius: 6px; padding: 3px 10px;
  background: #eff6ff;
}
.sourceLink:hover { background: #dbeafe; }

@media (max-width: 768px) {
  .reportHeader { flex-direction: column; align-items: flex-start; }
  .articleTitleRow { flex-direction: column; }
}
```

- [ ] **Step 2: Create `src/app/(dashboard)/dashboard/adverse-media/AdverseMediaResult.tsx`**

```tsx
'use client';

import { useState } from 'react';
import type { AdverseMediaArticleWithSeverity, AdverseMediaResult as ResultType, Severity } from '@/lib/adverse-media/types';
import s from './AdverseMedia.module.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

function safeHostname(src: string): string {
  try { return new URL(src).hostname; } catch { return src; }
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function severityBadgeClass(sev: Severity): string {
  if (sev === 'high')   return s.severityHigh;
  if (sev === 'medium') return s.severityMedium;
  return s.severityLow;
}

function riskPillClass(risk: Severity | 'none'): string {
  if (risk === 'high')   return s.riskHigh;
  if (risk === 'medium') return s.riskMedium;
  if (risk === 'low')    return s.riskLow;
  return s.riskNone;
}

function riskPillLabel(risk: Severity | 'none'): string {
  if (risk === 'high')   return 'High Risk';
  if (risk === 'medium') return 'Medium Risk';
  if (risk === 'low')    return 'Low Risk';
  return 'No Adverse Media';
}

// ── Single article card ───────────────────────────────────────────────────────
function ArticleCard({ article }: { article: AdverseMediaArticleWithSeverity }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={s.articleCard} data-testid="adverse-media-card">
      <div className={s.articleTitleRow}>
        <a
          href={article.sourceUrl}
          className={s.articleTitleLink}
          target="_blank"
          rel="noopener noreferrer"
        >
          {article.newsTitle} ↗
        </a>
        <span
          className={`${s.severityBadge} ${severityBadgeClass(article.severity)}`}
          data-testid="severity-badge"
        >
          {article.severity}
        </span>
      </div>

      <p className={s.articleMeta}>
        {article.sourceName} · {formatDate(article.newsDate)} · {article.country} · {article.language} · {article.newsAge}
      </p>

      <p className={`${s.articleBody} ${expanded ? '' : s.articleBodyClamped}`}>
        {article.newsContent}
      </p>
      <button className={s.readMoreBtn} onClick={() => setExpanded((v) => !v)}>
        {expanded ? 'Read less' : 'Read more'}
      </button>

      <div className={s.articleFooter}>
        <a
          href={article.sourceUrl}
          className={s.sourceLink}
          target="_blank"
          rel="noopener noreferrer"
        >
          View source ({safeHostname(article.sourceUrl)}) →
        </a>
      </div>
    </div>
  );
}

// ── Main result component ────────────────────────────────────────────────────
interface Props {
  result: ResultType;
  onReset: () => void;
}

export function AdverseMediaResultView({ result, onReset }: Props) {
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      const { generateAdverseMediaPdf } = await import('./generateAdverseMediaPdf');
      await generateAdverseMediaPdf(result);
    } finally {
      setDownloading(false);
    }
  }

  const generatedAt = new Date(result.generatedAt).toLocaleString('en-IN');

  return (
    <div className={s.resultWrapper}>

      {/* ── Report header strip ── */}
      <div className={s.reportHeader} data-testid="adverse-media-report-header">
        <div className={s.reportHeaderTop}>
          <span className={s.reportName}>{result.query}</span>
          <span className={s.articleCountBadge}>
            {result.articles.length} article{result.articles.length === 1 ? '' : 's'} found
          </span>
          <span className={`${s.riskPill} ${riskPillClass(result.overallRisk)}`}>
            ● {riskPillLabel(result.overallRisk)}
          </span>
          <p className={s.reportMeta}>
            Reference ID: {result.referenceId} · Generated {generatedAt}
          </p>
        </div>
        <button
          className={s.downloadBtn}
          onClick={handleDownload}
          disabled={downloading}
          data-testid="download-report-btn"
        >
          {downloading ? '⏳ Generating…' : '⬇ Download Report'}
        </button>
      </div>

      <div className={s.resultActions}>
        <button className={s.successBtn} onClick={onReset}>← Screen Another Name</button>
      </div>

      {/* ── Empty state ── */}
      {result.articles.length === 0 ? (
        <div className={s.noMatchCard}>
          <div className={s.noMatchIcon}>✅</div>
          <h2 className={s.noMatchTitle}>No adverse media found</h2>
          <p className={s.noMatchSubtitle}>
            No adverse media found for <strong>{result.query}</strong>.
          </p>
          <p className={s.noMatchMeta}>
            Screened against financial and regulatory sources. Reference ID: {result.referenceId}.
          </p>
        </div>
      ) : (
        <>
          <p className={s.resultSection}>
            {result.articles.length} Article{result.articles.length === 1 ? '' : 's'} Found
          </p>
          {result.articles.map((article, i) => (
            <ArticleCard key={i} article={article} />
          ))}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: fails only on the missing `./generateAdverseMediaPdf` module (Task 8 creates it) — every other error introduced by Tasks 6-7 must be gone. Confirm by checking the error output mentions only `generateAdverseMediaPdf`.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(dashboard)/dashboard/adverse-media/AdverseMediaResult.tsx" \
        "src/app/(dashboard)/dashboard/adverse-media/AdverseMedia.module.css"
git commit -m "feat(adverse-media): add report header, empty state, and article cards"
```

---

### Task 8: PDF export

**Files:**
- Create: `src/app/(dashboard)/dashboard/adverse-media/generateAdverseMediaPdf.ts`

**Interfaces:**
- Consumes: `AdverseMediaResult` from `@/lib/adverse-media/types`.
- Produces: `export async function generateAdverseMediaPdf(result: AdverseMediaResult): Promise<void>` — consumed by `AdverseMediaResult.tsx:handleDownload` (Task 7, already wired via dynamic import).

- [ ] **Step 1: Create `src/app/(dashboard)/dashboard/adverse-media/generateAdverseMediaPdf.ts`**

```ts
// src/app/(dashboard)/dashboard/adverse-media/generateAdverseMediaPdf.ts
import type { AdverseMediaResult } from '@/lib/adverse-media/types';

const PAGE_BOTTOM = 270;
const LEFT = 20;
const LINE_WIDTH = 170;

export async function generateAdverseMediaPdf(result: ResultForPdf): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 22;

  const addFooter = () => {
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text(
        'Automated screening result — for compliance review, not a final determination.',
        LEFT,
        290,
      );
      doc.text(`Page ${p} of ${pages}`, 190, 290, { align: 'right' });
    }
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_BOTTOM) {
      addPageBreak();
    }
  };

  const addPageBreak = () => {
    doc.addPage();
    y = 22;
  };

  // ── Header ──
  doc.setFontSize(18);
  doc.setTextColor(26, 35, 64);
  doc.text('Adverse Media Screening Report', LEFT, y); y += 8;

  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(`Subject: ${result.query}`, LEFT, y); y += 6;
  doc.text(`Reference ID: ${result.referenceId}`, LEFT, y); y += 6;
  doc.text(`Generated: ${new Date(result.generatedAt).toLocaleString('en-IN')}`, LEFT, y); y += 10;

  // ── Summary ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Summary', LEFT, y); y += 7;

  doc.setFontSize(10);
  doc.setTextColor(55, 65, 81);
  doc.text(`Total articles: ${result.articles.length}`, LEFT, y); y += 6;
  doc.text(`Overall risk: ${result.overallRisk.toUpperCase()}`, LEFT, y); y += 10;

  // ── Basis of screening ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Basis of Screening', LEFT, y); y += 7;

  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  const basisText = doc.splitTextToSize(
    'Articles were surfaced via automated scanning of financial and regulatory news sources. ' +
    'Severity is an automated heuristic based on keyword matching and should be reviewed by a ' +
    'compliance analyst before any decision is made.',
    LINE_WIDTH,
  );
  doc.text(basisText, LEFT, y); y += basisText.length * 5 + 8;

  // ── Findings ──
  doc.setFontSize(13);
  doc.setTextColor(26, 35, 64);
  doc.text('Findings', LEFT, y); y += 8;

  result.articles.forEach((article, i) => {
    ensureSpace(20);
    doc.setFontSize(11);
    doc.setTextColor(26, 35, 64);
    const titleLines = doc.splitTextToSize(`${i + 1}. ${article.newsTitle}`, LINE_WIDTH);
    doc.text(titleLines, LEFT, y); y += titleLines.length * 5.5 + 1;

    ensureSpace(12);
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `${article.sourceName} · ${article.newsDate} · ${article.country} · Severity: ${article.severity.toUpperCase()}`,
      LEFT,
      y,
    );
    y += 6;

    ensureSpace(10);
    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    const bodyLines = doc.splitTextToSize(article.newsContent, LINE_WIDTH);
    for (const line of bodyLines) {
      ensureSpace(5);
      doc.text(line, LEFT, y);
      y += 5;
    }

    ensureSpace(8);
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.textWithLink(`Source: ${article.sourceUrl}`, LEFT, y, { url: article.sourceUrl });
    y += 9;
  });

  addFooter();

  const safeName = result.query.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '');
  doc.save(`Adverse-Media-Report-${safeName}.pdf`);
}

type ResultForPdf = AdverseMediaResult;
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors anywhere under `src/app/(dashboard)/dashboard/adverse-media/`.

- [ ] **Step 3: Manual functional check**

With `npm run dev` running and logged in, navigate to `http://localhost:3000/dashboard/adverse-media`, search "Vijay Mallya", click "⬇ Download Report", and confirm a PDF named `Adverse-Media-Report-Vijay-Mallya.pdf` downloads with a header, summary, basis-of-screening paragraph, and one numbered finding per article.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(dashboard)/dashboard/adverse-media/generateAdverseMediaPdf.ts"
git commit -m "feat(adverse-media): add client-side PDF report export"
```

---

### Task 9: End-to-end verification against acceptance criteria

**Files:** none (verification only).

- [ ] **Step 1: Start the app**

Run: `npm run dev`, log in as an existing user in the browser.

- [ ] **Step 2: Dashboard card navigation**

From `/dashboard`, click the "Adverse Media Coverage" card.
Expected: navigates to `/dashboard/adverse-media` (not `/dashboard/screening`).

- [ ] **Step 3: Happy path**

Enter "Vijay Mallya" and click "Screen" (or press Enter).
Expected: report header strip shows the name, an article count badge, an overall risk pill, and Reference ID + generated timestamp; article cards render below sorted newest-`newsDate`-first; each card's title links to `sourceUrl` with `target="_blank"`; severity badges render with the high/medium/low colors from Task 7's CSS.

- [ ] **Step 4: Empty state**

Search a name unlikely to have any adverse media hits (e.g. a made-up name).
Expected: green "No adverse media found" card renders instead of the article list, still showing the Reference ID line.

- [ ] **Step 5: Credentials never reach the client**

Open browser DevTools → Network tab, repeat Step 3's search.
Expected: the only request is `POST /api/adverse-media` with `{"name":"Vijay Mallya"}` in the body — no `clientId`/`clientSecret` anywhere in the request, response, or page source (`view-source:` / React DevTools).

- [ ] **Step 6: Severity + overall risk pill**

Confirm at least one article classified `high` (Vijay Mallya's ED/laundering coverage should trigger the `HIGH` keyword list in `severity.ts`) and that the report header's risk pill reads "High Risk" whenever any article is `high`.

- [ ] **Step 7: PDF download**

Repeat Task 8 Step 3 if not already done — confirm the "Download Report" button produces a v2-style PDF (navy headers, Basis of Screening section, per-article findings with clickable source citations).

- [ ] **Step 8: Error states**

- Stop the dev server's network access to ScoreMe (or temporarily point `SCOREME_ADVERSE_MEDIA_URL` at an invalid host in `.env.local` and restart `npm run dev`) and search again.
  Expected: a dismissible banner reading "Couldn't reach the adverse media service. Try again." (500 path), not a crash.
- Restore the correct URL. Temporarily set `SCOREME_CLIENT_SECRET` to an obviously wrong value and restart.
  Expected: a banner reading "Screening service credentials are not active. Contact the administrator." if ScoreMe returns 401/403 for bad credentials (if ScoreMe instead returns a 2xx with a non-`SRC001` `responseCode`, expect the banner to show that `responseMessage` instead — either is correct per Task 4's route logic; note in the plan's completion notes which one the sandbox actually returned).
- Restore the correct `SCOREME_CLIENT_SECRET`.
- Log out (clear the `token` cookie) and `curl -X POST http://localhost:3000/api/adverse-media -d '{"name":"Test"}'` directly.
  Expected: `401 { "error": "Unauthorized" }`.

- [ ] **Step 9: Record completion**

No commit needed for this task (verification only) — if any step above surfaces a bug, fix it in the relevant task's files, re-run `npx tsc --noEmit`, and commit the fix with a `fix(adverse-media): ...` message before considering the plan complete.

---

## Self-Review Notes

- **Spec coverage:** every numbered section of the original brief (§1 env vars, §2 API reference, §3 types, §4 route handler, §5 page/route wiring, §6 search page, §7 severity, §8 PDF export, §9 error handling, §10 acceptance criteria) maps to Tasks 1, 3-4, 2, 4, 5-6, 6, 2, 8, 4, 9 respectively — the only deviations from the original brief are the ones called out in Global Constraints (CSS Modules instead of Tailwind/Shadcn, `jspdf` instead of `@react-pdf/renderer`, manual verification instead of an automated test suite, and the exact folder path `src/app/(dashboard)/dashboard/adverse-media/` instead of `app/dashboard/adverse-media/`), all of which follow this repo's actual, already-established conventions rather than the brief's generic assumptions.
- **Type consistency:** `AdverseMediaResult` (Task 2) is what `runAdverseMediaCheck` (Task 3) returns, what `route.ts` forwards verbatim (Task 4), what `AdverseMediaClient.tsx`'s `result` state holds (Task 6), and what `AdverseMediaResultView`'s `result` prop and `generateAdverseMediaPdf`'s parameter expect (Tasks 7-8) — checked against each file's exact field names (`query`, `articles`, `overallRisk`, `referenceId`, `generatedAt`).
