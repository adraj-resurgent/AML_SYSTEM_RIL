# Basic Screening PDF Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Basic Screening tab to `/dashboard/screening` that lets users search by company name, see the PDF report inline, and download it.

**Architecture:** A new auth-gated Next.js Route Handler (`/api/basic-screening`) proxies the request server-side to avoid CORS/mixed-content issues, streams the PDF binary back to the client, which renders it in a native `<iframe>` and offers a download button. The existing Entity Screening UI is preserved unchanged behind a new tab bar.

**Tech Stack:** Next.js 14 App Router, TypeScript, `jose` (already installed) for JWT verification, CSS Modules, native `URL.createObjectURL` + `<iframe>` for PDF preview.

## Global Constraints

- Do **not** call `http://3.111.189.124:5000` from the browser — only from the server-side proxy.
- Match the existing navy/gold design tokens: navy `#1a2340`, gold `#c9a84c`, border `#e5e7eb`, muted `#6b7280`, bg `#f8f9fa`.
- Auth pattern: read `token` cookie → `jwtVerify(token, SECRET)` — same as `src/app/api/screening/route.ts`.
- Do **not** modify any existing CSS classes or existing entity-screening logic.
- TypeScript throughout. No new npm packages.
- Revoke object URLs on new search start and component unmount.
- Use `AbortController` to cancel stale requests on re-submit.

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `src/app/api/basic-screening/route.ts` | **Create** | Auth gate → proxy POST to upstream → stream PDF back |
| `.env.local` | **Modify** | Add `BASIC_SCREENING_API_URL` |
| `src/app/(dashboard)/dashboard/screening/Screening.module.css` | **Modify** | Add BS-prefixed classes for tab bar, search card, PDF viewer, states |
| `src/app/(dashboard)/dashboard/screening/ScreeningClient.tsx` | **Modify** | Add tab state, BS state, refs, handlers, tab bar JSX, Basic Screening panel JSX |

---

## Task 1: Server-side proxy route + env var

**Files:**
- Create: `src/app/api/basic-screening/route.ts`
- Modify: `.env.local` (append one line)

**Interfaces:**
- Consumes: `process.env.JWT_SECRET`, `process.env.BASIC_SCREENING_API_URL`
- Produces: `POST /api/basic-screening` — accepts `{ company_name }`, returns `application/pdf` blob on success or `{ error: string }` JSON on failure

- [ ] **Step 1: Create the proxy route file**

Create `src/app/api/basic-screening/route.ts` with this exact content:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const UPSTREAM_URL =
  process.env.BASIC_SCREENING_API_URL ??
  'http://3.111.189.124:5000/api/v1/basic-screening';

export async function POST(req: NextRequest) {
  // Auth gate — must be a logged-in user
  const token = req.cookies.get('token')?.value;
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(token, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Validate input
  let company_name: string;
  try {
    const body = await req.json();
    company_name = (body?.company_name ?? '').toString().trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!company_name) {
    return NextResponse.json(
      { error: 'company_name is required' },
      { status: 400 },
    );
  }

  // Forward to upstream
  let upstream: Response;
  try {
    upstream = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_name }),
      cache: 'no-store',
    });
  } catch (err) {
    console.error('Basic screening proxy error:', err);
    return NextResponse.json(
      { error: 'Could not reach the report API.' },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    const outStatus = upstream.status >= 500 ? 502 : upstream.status;
    return NextResponse.json(
      { error: `Report API returned ${upstream.status}.` },
      { status: outStatus },
    );
  }

  const ct = upstream.headers.get('content-type') ?? '';
  if (!ct.includes('application/pdf')) {
    return NextResponse.json(
      { error: 'Unexpected response from report API.' },
      { status: 502 },
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
    },
  });
}
```

- [ ] **Step 2: Add env var to `.env.local`**

Append this line to `.env.local`:

```
BASIC_SCREENING_API_URL=http://3.111.189.124:5000/api/v1/basic-screening
```

- [ ] **Step 3: Verify the proxy manually**

With the dev server running (`npm run dev`), open a terminal and run:

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/api/basic-screening \
  -H "Content-Type: application/json" \
  -d '{"company_name":"test"}'
```

Expected: `401` (no auth cookie — correct, the route is auth-gated).

If you have a valid session cookie from the browser, copy it and run:
```bash
curl -s -o /tmp/test.pdf -w "%{content_type}" \
  -X POST http://localhost:3000/api/basic-screening \
  -H "Content-Type: application/json" \
  -H "Cookie: token=<your-cookie-value>" \
  -d '{"company_name":"GLOBAL INDUSTRIAL CHEMICALS LIMITED"}'
```

Expected output: `application/pdf` and `/tmp/test.pdf` should be a valid PDF.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/basic-screening/route.ts
git commit -m "feat: add basic-screening proxy route — auth-gated, streams PDF from upstream"
```

(Do not commit `.env.local` — it is git-ignored.)

---

## Task 2: CSS additions

**Files:**
- Modify: `src/app/(dashboard)/dashboard/screening/Screening.module.css` (append to end of file)

**Interfaces:**
- Produces: CSS module classes consumed by Task 3 — `.bsTabBar`, `.bsTab`, `.bsTabActive`, `.bsContent`, `.bsContentHidden`, `.mainContentHidden`, `.bsSearchCard`, `.bsLabel`, `.bsInputRow`, `.bsInput`, `.bsInputFocused`, `.bsSearchBtn`, `.bsHelperText`, `.bsValidationError`, `.bsSpinner`, `.bsResultCard`, `.bsResultHeader`, `.bsCompanyHeading`, `.bsDownloadBtn`, `.bsPdfFrame`, `.bsErrorCard`, `.bsErrorMsg`, `.bsRetryBtn`, `.bsNotFoundCard`, `.bsNotFoundMsg`

- [ ] **Step 1: Append all new classes to the end of `Screening.module.css`**

Append the following block exactly to the bottom of `src/app/(dashboard)/dashboard/screening/Screening.module.css`:

```css
/* ============================================================
   BASIC SCREENING TAB — tab bar, search, PDF viewer, states
   ============================================================ */

/* ── Tab bar ── */
.bsTabBar {
  display: flex;
  background: #ffffff;
  border-bottom: 2px solid #e5e7eb;
  padding: 0 48px;
  flex-shrink: 0;
}

.bsTab {
  padding: 14px 24px;
  font-size: 14px;
  font-weight: 500;
  color: #6b7280;
  border: none;
  border-bottom: 3px solid transparent;
  background: none;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
  margin-bottom: -2px;
}

.bsTab:hover { color: #1a2340; }

.bsTabActive {
  color: #1a2340;
  font-weight: 700;
  border-bottom-color: #c9a84c;
}

/* ── Content panels ── */
.bsContent {
  flex: 1;
  padding: 28px 48px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.bsContentHidden { display: none; }

.mainContentHidden { display: none; }

/* ── Search card ── */
.bsSearchCard {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 28px 32px;
}

.bsLabel {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #1a2340;
  margin-bottom: 10px;
}

.bsInputRow {
  display: flex;
  gap: 12px;
  align-items: center;
}

.bsInput {
  flex: 1;
  height: 44px;
  padding: 0 16px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  font-size: 14px;
  color: #1a2340;
  background: #f8f9fa;
  outline: none;
  transition: border-color 0.2s ease, background 0.2s ease;
  font-family: inherit;
}

.bsInput:focus {
  border-color: #c9a84c;
  background: #ffffff;
}

.bsInput:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.bsSearchBtn {
  height: 44px;
  padding: 0 24px;
  background: #1a2340;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: inherit;
}

.bsSearchBtn:hover:not(:disabled) { background: #c9a84c; }

.bsSearchBtn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.bsHelperText {
  font-size: 12px;
  color: #6b7280;
  margin: 10px 0 0;
  line-height: 1.5;
}

.bsValidationError {
  font-size: 12px;
  color: #dc2626;
  margin: 6px 0 0;
}

/* ── Spinner ── */
.bsSpinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: bsSpin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes bsSpin {
  to { transform: rotate(360deg); }
}

/* ── PDF result card ── */
.bsResultCard {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
}

.bsResultHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 28px;
  border-bottom: 1px solid #e5e7eb;
  gap: 16px;
}

.bsCompanyHeading {
  font-size: 17px;
  font-weight: 700;
  color: #1a2340;
  margin: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bsDownloadBtn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  background: #1a2340;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  white-space: nowrap;
  font-family: inherit;
  flex-shrink: 0;
}

.bsDownloadBtn:hover { background: #c9a84c; }

.bsPdfFrame {
  width: 100%;
  height: 80vh;
  border: none;
  display: block;
}

/* ── Error card ── */
.bsErrorCard {
  background: #fff5f5;
  border: 1px solid #fecaca;
  border-radius: 12px;
  padding: 32px;
  text-align: center;
}

.bsErrorMsg {
  font-size: 15px;
  color: #dc2626;
  margin: 0 0 18px;
}

.bsRetryBtn {
  padding: 9px 22px;
  background: #dc2626;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  font-family: inherit;
}

.bsRetryBtn:hover { background: #b91c1c; }

/* ── Not-found card ── */
.bsNotFoundCard {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 12px;
  padding: 32px;
  text-align: center;
}

.bsNotFoundMsg {
  font-size: 15px;
  color: #0369a1;
  margin: 0;
}
```

- [ ] **Step 2: Verify no class name collisions**

Run this check to make sure none of the new `.bs*` class names already exist in the file:

```bash
grep -n "\.bs[A-Z]" src/app/\(dashboard\)/dashboard/screening/Screening.module.css | head -30
```

Expected: all matches should come from the block you just appended (lines near the end of the file). If any appear earlier, there is a collision — rename the conflicting class by adding a `2` suffix before proceeding.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(dashboard\)/dashboard/screening/Screening.module.css
git commit -m "style: add Basic Screening CSS classes to Screening.module.css"
```

---

## Task 3: Client UI — state, handlers, tab bar, Basic Screening panel

**Files:**
- Modify: `src/app/(dashboard)/dashboard/screening/ScreeningClient.tsx`

**Interfaces:**
- Consumes: all CSS classes from Task 2, `POST /api/basic-screening` from Task 1
- Produces: the complete Basic Screening tab experience visible in the browser

### Step 1: Add new state declarations

- [ ] **Find line 148** in `ScreeningClient.tsx` (the line `const [downloadStatus, setDownloadStatus] = useState<string | null>(null);`). Insert the following block **immediately after** that line:

```typescript
  const [activeTab,      setActiveTab]      = useState<'basic' | 'entity'>('basic');

  // Basic Screening state
  const [bsQuery,        setBsQuery]        = useState('');
  const [bsStatus,       setBsStatus]       = useState<'idle' | 'loading' | 'success' | 'error' | 'not-found'>('idle');
  const [bsPdfUrl,       setBsPdfUrl]       = useState<string | null>(null);
  const [bsCompany,      setBsCompany]      = useState('');
  const [bsErrMsg,       setBsErrMsg]       = useState<string | null>(null);
  const [bsValidation,   setBsValidation]   = useState<string | null>(null);
```

### Step 2: Add new refs

- [ ] **Find line 149** (the line `const inputRef = useRef<HTMLInputElement>(null);`). Insert the following two lines **immediately after** it:

```typescript
  const bsAbortRef    = useRef<AbortController | null>(null);
  const bsObjectUrlRef = useRef<string | null>(null);
```

### Step 3: Extend the mount useEffect cleanup

- [ ] **Find the cleanup return** inside the first `useEffect` (around line 158). It currently reads:

```typescript
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
```

Replace it with:

```typescript
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
      bsAbortRef.current?.abort();
      if (bsObjectUrlRef.current) URL.revokeObjectURL(bsObjectUrlRef.current);
    };
```

### Step 4: Add the `handleBsSearch` and `handleBsDownload` functions

- [ ] **Find the comment `/* ── Search ── */`** (around line 188, above `const handleSearch = async () => {`). Insert the following two functions **immediately before** that comment:

```typescript
  /* ── Basic Screening search ── */
  const handleBsSearch = async () => {
    const name = bsQuery.trim();
    if (!name) {
      setBsValidation('Please enter an organisation name');
      return;
    }
    setBsValidation(null);

    // Abort any in-flight request and revoke previous object URL
    bsAbortRef.current?.abort();
    const controller = new AbortController();
    bsAbortRef.current = controller;

    if (bsObjectUrlRef.current) {
      URL.revokeObjectURL(bsObjectUrlRef.current);
      bsObjectUrlRef.current = null;
      setBsPdfUrl(null);
    }

    setBsStatus('loading');
    setBsErrMsg(null);

    try {
      const res = await fetch('/api/basic-screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: name }),
        signal: controller.signal,
      });

      const ct = res.headers.get('content-type') ?? '';

      if (!res.ok) {
        if (res.status === 404) {
          setBsCompany(name);
          setBsStatus('not-found');
          return;
        }
        let msg = `Request failed (${res.status})`;
        if (ct.includes('application/json')) {
          const errBody = await res.json().catch(() => null);
          if (errBody?.error) msg = errBody.error;
        }
        setBsErrMsg(msg);
        setBsStatus('error');
        return;
      }

      if (!ct.includes('application/pdf')) {
        setBsErrMsg('Unexpected response from report API.');
        setBsStatus('error');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      bsObjectUrlRef.current = url;
      setBsPdfUrl(url);
      setBsCompany(name);
      setBsStatus('success');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error('Basic screening error:', err);
      setBsErrMsg('Network error — please try again.');
      setBsStatus('error');
    }
  };

  /* ── Basic Screening download ── */
  const handleBsDownload = () => {
    if (!bsPdfUrl) return;
    const safe = bsCompany
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const date = new Date().toISOString().slice(0, 10);
    const filename = `Basic-Screening-${safe}-${date}.pdf`;
    const a = document.createElement('a');
    a.href = bsPdfUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

```

### Step 5: Add the tab bar and Basic Screening panel to the JSX

- [ ] **Find the opening of the main content** in the render (around line 386):

```tsx
      <div className={s.mainContent}>
```

Replace it with:

```tsx
      {/* ═══════════════════════════════════════
          TAB BAR — Basic Screening / Entity Screening
          ═══════════════════════════════════════ */}
      <div className={s.bsTabBar} role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'basic'}
          aria-controls="bs-panel"
          className={`${s.bsTab} ${activeTab === 'basic' ? s.bsTabActive : ''}`}
          onClick={() => setActiveTab('basic')}
        >
          Basic Screening
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'entity'}
          aria-controls="entity-panel"
          className={`${s.bsTab} ${activeTab === 'entity' ? s.bsTabActive : ''}`}
          onClick={() => setActiveTab('entity')}
        >
          Entity Screening
        </button>
      </div>

      {/* ═══════════════════════════════════════
          BASIC SCREENING PANEL
          ═══════════════════════════════════════ */}
      <div
        id="bs-panel"
        role="tabpanel"
        className={activeTab === 'basic' ? s.bsContent : s.bsContentHidden}
      >
        {/* ── Search card ── */}
        <div className={s.bsSearchCard}>
          <label htmlFor="bsInput" className={s.bsLabel}>Organisation name</label>
          <div className={s.bsInputRow}>
            <input
              id="bsInput"
              className={s.bsInput}
              type="text"
              placeholder="Enter organisation name (e.g. GLOBAL INDUSTRIAL CHEMICALS LIMITED)"
              value={bsQuery}
              onChange={e => { setBsQuery(e.target.value); if (bsValidation) setBsValidation(null); }}
              onKeyDown={e => { if (e.key === 'Enter') handleBsSearch(); }}
              disabled={bsStatus === 'loading'}
              autoComplete="off"
            />
            <button
              className={s.bsSearchBtn}
              onClick={handleBsSearch}
              disabled={bsStatus === 'loading' || !bsQuery.trim()}
              aria-label="Generate basic screening report"
            >
              {bsStatus === 'loading'
                ? <><span className={s.bsSpinner} /> Generating report…</>
                : 'Generate Report →'
              }
            </button>
          </div>
          {bsValidation && <p className={s.bsValidationError}>{bsValidation}</p>}
          {bsStatus !== 'loading' && (
            <p className={s.bsHelperText}>
              Returns company registration details, director &amp; DIN information,
              capital structure, and a due-diligence summary.
            </p>
          )}
        </div>

        {/* ── Success: inline PDF viewer ── */}
        {bsStatus === 'success' && bsPdfUrl && (
          <div className={s.bsResultCard}>
            <div className={s.bsResultHeader}>
              <h2 className={s.bsCompanyHeading}>{bsCompany}</h2>
              <button
                className={s.bsDownloadBtn}
                onClick={handleBsDownload}
                aria-label="Download PDF report"
              >
                ↓ Download PDF
              </button>
            </div>
            <iframe
              src={bsPdfUrl}
              className={s.bsPdfFrame}
              title="Basic Screening Report"
              aria-label="Basic screening PDF report"
            />
          </div>
        )}

        {/* ── Error ── */}
        {bsStatus === 'error' && (
          <div className={s.bsErrorCard}>
            <p className={s.bsErrorMsg}>
              {bsErrMsg ?? "Couldn't generate the report. Please try again."}
            </p>
            <button className={s.bsRetryBtn} onClick={handleBsSearch}>
              ↺ Retry
            </button>
          </div>
        )}

        {/* ── Not found ── */}
        {bsStatus === 'not-found' && (
          <div className={s.bsNotFoundCard}>
            <p className={s.bsNotFoundMsg}>
              No details found for &ldquo;{bsCompany}&rdquo;. Please check the name and try again.
            </p>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════
          ENTITY SCREENING PANEL — existing mainContent
          ═══════════════════════════════════════ */}
      <div
        id="entity-panel"
        role="tabpanel"
        className={activeTab === 'entity' ? s.mainContent : s.mainContentHidden}
      >
```

- [ ] **Find the closing tag** `</div>{/* /mainContent */}` (around line 603) and update its comment:

```tsx
      </div>{/* /entity-panel */}
```

### Step 6: Manual verification checklist

Start the dev server (`npm run dev`), log in, navigate to `/dashboard/screening`, and verify:

1. **Tab bar** — two tabs visible: "Basic Screening" (active by default, gold underline) and "Entity Screening". Clicking each switches the panel.
2. **Empty submit** — click "Generate Report →" with empty input → red validation message appears; API is not called.
3. **Enter key** — typing a name and pressing Enter triggers search.
4. **Loading state** — button shows spinner + "Generating report…"; input is disabled.
5. **Success state** — PDF renders in the iframe; company name heading appears; "↓ Download PDF" button is visible.
6. **Download** — clicking "↓ Download PDF" saves `Basic-Screening-<NAME>-<DATE>.pdf` to disk.
7. **Re-search while loading** — start a search, immediately search again; only the second request completes (no double result).
8. **Entity Screening tab** — switching to "Entity Screening" shows the full existing sanction screening UI unchanged.
9. **Error state** — simulate by temporarily changing the proxy URL to a bad host; error card with "Retry" appears.

- [ ] **Step 7: Commit**

```bash
git add src/app/\(dashboard\)/dashboard/screening/ScreeningClient.tsx
git commit -m "feat: Basic Screening tab — search, inline PDF viewer, download, all states"
```

---

## Self-review checklist

| Spec requirement | Covered by |
|---|---|
| POST `/api/basic-screening` proxy, server-side | Task 1 |
| CORS/mixed-content avoided (proxy pattern) | Task 1 — upstream called server-side only |
| `BASIC_SCREENING_API_URL` env var | Task 1 Step 2 |
| Auth gate on proxy route | Task 1 |
| Forward PDF blob to client | Task 1 |
| Non-PDF upstream error → clean JSON error | Task 1 |
| Tab bar (Basic / Entity) | Task 3 Step 5 |
| Search input with label, placeholder, Enter key | Task 3 Step 5 |
| Empty/whitespace inline validation (no API call) | Task 3 Step 4 + Step 5 |
| Spinner + disabled state during loading | Task 3 Step 5 |
| AbortController cancels stale request | Task 3 Step 4 |
| Revoke previous object URL before new search | Task 3 Step 4 |
| Revoke object URL on unmount | Task 3 Step 3 |
| Inline PDF via `<iframe>` | Task 3 Step 5 |
| Company name heading above iframe | Task 3 Step 5 |
| Download button with filename sanitisation + date | Task 3 Step 4 + Step 5 |
| Error state with retry | Task 3 Step 5 |
| Not-found (404) state | Task 3 Step 4 + Step 5 |
| `<label>` associated with input | Task 3 Step 5 (`htmlFor="bsInput"`) |
| `aria-label` on search + download buttons | Task 3 Step 5 |
| `aria-label` on iframe | Task 3 Step 5 |
| `role="tab"` + `aria-selected` on tabs | Task 3 Step 5 |
| Existing entity screening untouched | Task 3 — only additive changes |
| Navy/gold design tokens | Task 2 |
| `.env.example` — only `.env.local` exists in this repo | Task 1 Step 2 (added to `.env.local`) |
