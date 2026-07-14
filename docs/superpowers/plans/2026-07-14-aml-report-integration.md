# AML Report API Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the AML Report page (`/dashboard/aml-report`) to the async report API at `http://3.111.189.124:5000/api/v1/aml-report` so "Generate Report →" produces a downloadable PDF, with step progress shown during the ~53-minute generation and reload-resilient polling.

**Architecture:** Three auth-gated Next.js App Router proxy routes (`/api/aml-report`, `/status`, `/download`) mirror the existing sanction-report pattern — the browser never talks to the plain-HTTP upstream. Jobs are bound to the logged-in user with an HMAC-signed `job_token` (helper extracted to a shared lib module). The client submits, saves the job to `localStorage`, polls every 30 s showing a step-progress card, then auto-downloads the PDF.

**Tech Stack:** Next.js 16 App Router, TypeScript, `jose` (JWT verify), Node `crypto` (HMAC), CSS Modules. No test framework exists in this repo — verification is `npm run build` (type-check) + `curl` probes + browser QA.

**Spec:** `docs/superpowers/specs/2026-07-14-aml-report-integration-design.md`

## Global Constraints

- Upstream base URL: `http://3.111.189.124:5000/api/v1/aml-report` (submit `POST` returns `202` with `job_id`; `GET <base>/<job_id>/status`; `GET <base>/<job_id>/download` returns `application/pdf` with `Content-Disposition: attachment; filename=<company>_aml_report.pdf`).
- Verified terminal statuses: success = `completed` (also accept `ready`, `done`); failure = `failed`, `error`. While running: `submitted`, `processing`.
- Generation takes ~53 minutes → client polls every **30 s**, gives up after **90 min**, tolerates up to **5 consecutive** failed polls.
- All three proxy routes require the `token` JWT session cookie (verified with `jose` against `process.env.JWT_SECRET`) — 401 otherwise. Invalid/tampered `job_token` → 403.
- `job_id` must match `/^[A-Za-z0-9_-]{1,64}$/`.
- localStorage key for the active job: `amlReportJob`.
- Commit after every task. Branch: current working branch (`feat/adverse-media-coverage`).
- Windows machine; run commands in Git Bash syntax where shown. Dev server: `npm run dev` on `localhost:3000`.

---

### Task 1: Shared job-token helper (`src/lib/jobToken.ts`) + sanction-report refactor

The HMAC helpers currently live in `src/app/api/sanction-report/route.ts` and are imported by sibling routes. Exporting non-handler functions from a `route.ts` is fragile in the App Router. Extract them unchanged into a lib module and repoint the three sanction-report routes. **No behavior change.**

**Files:**
- Create: `src/lib/jobToken.ts`
- Modify: `src/app/api/sanction-report/route.ts` (remove helper defs, import instead)
- Modify: `src/app/api/sanction-report/status/route.ts:3` (import path)
- Modify: `src/app/api/sanction-report/download/route.ts:3` (import path)

**Interfaces:**
- Produces (used by Tasks 2–3):
  - `signJobToken(jobId: string, userId: string | number): string`
  - `verifyJobToken(token: string, userId: string | number): string | null`
  - `JOB_ID_RE: RegExp`

- [ ] **Step 1: Create `src/lib/jobToken.ts`** with the exact code currently in `src/app/api/sanction-report/route.ts:9-44`, plus an exported `JOB_ID_RE`:

```ts
// src/lib/jobToken.ts
// HMAC-signs a (job_id, user_id) pair so report status/download routes can
// verify the requesting user actually owns the async report job.
import { createHmac, timingSafeEqual } from 'crypto';

// job_id from the upstream report APIs is a short hex string; accept only safe chars.
export const JOB_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function signJobToken(jobId: string, userId: string | number): string {
  const mac = createHmac('sha256', process.env.JWT_SECRET!)
    .update(`${jobId}:${userId}`)
    .digest('base64url');
  return `${jobId}.${mac}`;
}

export function verifyJobToken(
  token: string,
  userId: string | number,
): string | null {
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const jobId    = token.slice(0, dot);
  const provided = token.slice(dot + 1);
  if (!JOB_ID_RE.test(jobId)) return null;
  const expected = createHmac('sha256', process.env.JWT_SECRET!)
    .update(`${jobId}:${userId}`)
    .digest('base64url');
  try {
    if (!timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return null;
  } catch {
    return null; // length mismatch → not equal
  }
  return jobId;
}
```

- [ ] **Step 2: Update `src/app/api/sanction-report/route.ts`** — delete the `createHmac`/`timingSafeEqual` import, the `JOB_ID_RE` constant, and the `signJobToken`/`verifyJobToken` function definitions (lines 3, 9-44). Add the import. The top of the file becomes:

```ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { signJobToken, JOB_ID_RE } from '@/lib/jobToken';

const SECRET      = new TextEncoder().encode(process.env.JWT_SECRET!);
const REPORT_URL  = 'http://3.111.189.124:5000/api/v1/sanction-screening';
// NOTE: upstream is plain HTTP — TLS should be enabled on that server to protect KYC data in transit.
```

The `POST` handler body is unchanged.

- [ ] **Step 3: Update the two sibling routes** — in both `src/app/api/sanction-report/status/route.ts` and `src/app/api/sanction-report/download/route.ts`, replace:

```ts
import { verifyJobToken } from '../route';
```

with:

```ts
import { verifyJobToken } from '@/lib/jobToken';
```

- [ ] **Step 4: Verify with a build**

Run: `npm run build`
Expected: build succeeds with no TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/lib/jobToken.ts src/app/api/sanction-report/route.ts src/app/api/sanction-report/status/route.ts src/app/api/sanction-report/download/route.ts
git commit -m "refactor(reports): extract job-token HMAC helpers to src/lib/jobToken"
```

---

### Task 2: Submit route — `POST /api/aml-report`

**Files:**
- Create: `src/app/api/aml-report/route.ts`

**Interfaces:**
- Consumes: `signJobToken`, `JOB_ID_RE` from `@/lib/jobToken` (Task 1).
- Produces: `POST /api/aml-report` accepting `{ company_name: string }`, returning `{ job_token: string }` on success; `401` no/bad session, `400` bad body, `502` upstream failure. (Consumed by Task 4 client.)

- [ ] **Step 1: Create `src/app/api/aml-report/route.ts`**

```ts
// src/app/api/aml-report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { signJobToken, JOB_ID_RE } from '@/lib/jobToken';

const SECRET     = new TextEncoder().encode(process.env.JWT_SECRET!);
const REPORT_URL = 'http://3.111.189.124:5000/api/v1/aml-report';
// NOTE: upstream is plain HTTP — TLS should be enabled on that server to protect KYC data in transit.

// ── Submit job ──────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string | number;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    userId = (payload.id ?? payload.sub ?? '') as string | number;
    if (!userId) throw new Error('no user id in token');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let company_name: string;
  try {
    const body = await req.json();
    company_name = (body?.company_name ?? '').toString().trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!company_name) {
    return NextResponse.json({ error: 'company_name is required' }, { status: 400 });
  }

  try {
    // Upstream replies 202 with { job_id, status: "submitted", ... }
    const res = await fetch(REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_name }),
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Report API returned ${res.status}.` }, { status: 502 });
    }
    const job = await res.json();
    const job_id: string = job.job_id;
    if (!job_id || !JOB_ID_RE.test(job_id)) {
      return NextResponse.json({ error: 'Unexpected API response — invalid job_id.' }, { status: 502 });
    }
    // Return a signed token that binds this job to the submitting user.
    return NextResponse.json({ job_token: signJobToken(job_id, userId) });
  } catch (err) {
    console.error('AML report submit error:', err);
    return NextResponse.json({ error: 'Could not reach the report API.' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Verify with a build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 3: Verify the auth gate with curl** (dev server must be running: `npm run dev`)

Run: `curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/api/aml-report -H "Content-Type: application/json" -d '{"company_name":"TEST"}'`
Expected: `401`

- [ ] **Step 4: Commit**

```bash
git add src/app/api/aml-report/route.ts
git commit -m "feat(aml-report): add submit proxy route returning signed job token"
```

---

### Task 3: Status + download routes

**Files:**
- Create: `src/app/api/aml-report/status/route.ts`
- Create: `src/app/api/aml-report/download/route.ts`

**Interfaces:**
- Consumes: `verifyJobToken` from `@/lib/jobToken` (Task 1).
- Produces (consumed by Task 4 client):
  - `GET /api/aml-report/status?job_token=…` → upstream status JSON passed through: `{ status, current_step, steps_completed, cin, message, … }`. `401` no session, `403` bad token, `502` upstream failure.
  - `GET /api/aml-report/download?job_token=…&company_name=…` → PDF bytes with upstream `Content-Disposition` (fallback `AML_Report_<company>.pdf`). Same error codes.

- [ ] **Step 1: Create `src/app/api/aml-report/status/route.ts`**

```ts
// src/app/api/aml-report/status/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { verifyJobToken } from '@/lib/jobToken';

const SECRET   = new TextEncoder().encode(process.env.JWT_SECRET!);
const BASE_URL = 'http://3.111.189.124:5000/api/v1/aml-report';

export async function GET(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string | number;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    userId = (payload.id ?? payload.sub ?? '') as string | number;
    if (!userId) throw new Error('no user id');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const job_token = req.nextUrl.searchParams.get('job_token') ?? '';
  const job_id = verifyJobToken(job_token, userId);
  if (!job_id) {
    return NextResponse.json({ error: 'Invalid or expired job token.' }, { status: 403 });
  }

  try {
    const res = await fetch(`${BASE_URL}/${encodeURIComponent(job_id)}/status`, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json({ error: `Status check returned ${res.status}.` }, { status: 502 });
    }
    return NextResponse.json(await res.json());
  } catch (err) {
    console.error('AML status poll error:', err);
    return NextResponse.json({ error: 'Status check failed.' }, { status: 502 });
  }
}
```

- [ ] **Step 2: Create `src/app/api/aml-report/download/route.ts`**

```ts
// src/app/api/aml-report/download/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { verifyJobToken } from '@/lib/jobToken';

const SECRET   = new TextEncoder().encode(process.env.JWT_SECRET!);
const BASE_URL = 'http://3.111.189.124:5000/api/v1/aml-report';

export async function GET(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string | number;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    userId = (payload.id ?? payload.sub ?? '') as string | number;
    if (!userId) throw new Error('no user id');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const job_token    = req.nextUrl.searchParams.get('job_token') ?? '';
  const company_name = req.nextUrl.searchParams.get('company_name') ?? 'Report';
  const job_id = verifyJobToken(job_token, userId);
  if (!job_id) {
    return NextResponse.json({ error: 'Invalid or expired job token.' }, { status: 403 });
  }

  try {
    const res = await fetch(`${BASE_URL}/${encodeURIComponent(job_id)}/download`, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json({ error: `Download failed (${res.status}).` }, { status: 502 });
    }
    const blob = await res.arrayBuffer();
    const contentType  = res.headers.get('Content-Type') ?? 'application/pdf';
    const disposition  =
      res.headers.get('Content-Disposition') ??
      `attachment; filename="AML_Report_${company_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf"`;

    return new NextResponse(blob, {
      status: 200,
      headers: { 'Content-Type': contentType, 'Content-Disposition': disposition },
    });
  } catch (err) {
    console.error('AML report download error:', err);
    return NextResponse.json({ error: 'Could not download the report.' }, { status: 502 });
  }
}
```

- [ ] **Step 3: Verify with a build**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Verify auth gates with curl** (dev server running)

Run:
```bash
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/aml-report/status?job_token=x"
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/aml-report/download?job_token=x"
```
Expected: `401` for both (no session cookie).

- [ ] **Step 5: Commit**

```bash
git add src/app/api/aml-report/status/route.ts src/app/api/aml-report/download/route.ts
git commit -m "feat(aml-report): add status and download proxy routes"
```

---

### Task 4: Client — submit → poll → download with step-progress card and localStorage resume

**Files:**
- Modify: `src/app/(dashboard)/dashboard/aml-report/AmlReportClient.tsx` (full rewrite below)
- Modify: `src/app/(dashboard)/dashboard/aml-report/AmlReport.module.css` (replace the `noteCard` block with progress/success/error card styles)

**Interfaces:**
- Consumes: the three routes from Tasks 2–3, exactly as specified in their Produces blocks.
- Produces: the finished page UI. No downstream consumers.

- [ ] **Step 1: Replace the entire contents of `AmlReportClient.tsx`** with:

```tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import s from './AmlReport.module.css';

const LS_KEY = 'amlReportJob';
const POLL_MS = 30_000;
const MAX_WAIT_MS = 90 * 60 * 1000; // report generation takes ~53 min; allow 90
const MAX_CONSECUTIVE_FAILURES = 5;

type SavedJob = { job_token: string; company_name: string; startedAt: number };
type Phase = 'idle' | 'submitting' | 'generating' | 'downloading' | 'success';

type Progress = {
  currentStep: string | null;
  stepsCompleted: number | null;
  cin: string | null;
};

const EMPTY_PROGRESS: Progress = { currentStep: null, stepsCompleted: null, cin: null };

function humanizeStep(step: string): string {
  const text = step.replace(/_/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function loadSavedJob(): SavedJob | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const job = JSON.parse(raw) as SavedJob;
    if (!job?.job_token || !job?.company_name || !job?.startedAt) return null;
    if (Date.now() - job.startedAt > MAX_WAIT_MS) {
      localStorage.removeItem(LS_KEY);
      return null;
    }
    return job;
  } catch {
    return null;
  }
}

export default function AmlReportClient() {
  const [companyName, setCompanyName] = useState('');
  const [validation,  setValidation]  = useState<string | null>(null);
  const [phase,          setPhase]          = useState<Phase>('idle');
  const [activeCompany,  setActiveCompany]  = useState('');
  const [progress,       setProgress]       = useState<Progress>(EMPTY_PROGRESS);
  const [error,          setError]          = useState<string | null>(null);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const resumedRef   = useRef(false);

  useEffect(() => {
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    return () => { cancelledRef.current = true; };
  }, []);

  /* ── Poll status until terminal, then auto-download the PDF ── */
  const runJob = useCallback(async (job: SavedJob) => {
    const fail = (msg: string) => {
      localStorage.removeItem(LS_KEY);
      setError(msg);
      setPhase('idle');
      setProgress(EMPTY_PROGRESS);
    };

    setActiveCompany(job.company_name);
    setPhase('generating');
    setError(null);

    let failures = 0;
    let finished = false;

    while (!cancelledRef.current && Date.now() - job.startedAt < MAX_WAIT_MS) {
      let statusData: any = null;
      try {
        const res = await fetch(`/api/aml-report/status?job_token=${encodeURIComponent(job.job_token)}`);
        if (res.status === 401) { fail('Session expired — please log in again.'); return; }
        if (res.status === 403) { fail('This report job is no longer valid. Please start a new one.'); return; }
        if (res.ok) { statusData = await res.json(); failures = 0; }
        else failures += 1;
      } catch {
        failures += 1;
      }
      if (failures >= MAX_CONSECUTIVE_FAILURES) {
        fail('Lost contact with the report service. Please try again.');
        return;
      }

      if (statusData) {
        setProgress({
          currentStep:    statusData.current_step ?? null,
          stepsCompleted: typeof statusData.steps_completed === 'number' ? statusData.steps_completed : null,
          cin:            statusData.cin ?? null,
        });
        const status = (statusData.status ?? '').toLowerCase();
        if (status === 'failed' || status === 'error') {
          fail('Report generation failed on the server. Please try again.');
          return;
        }
        if (status === 'completed' || status === 'ready' || status === 'done') {
          finished = true;
          break;
        }
      }

      await new Promise(r => setTimeout(r, POLL_MS));
    }

    if (cancelledRef.current) return;
    if (!finished) {
      fail('Timed out waiting for the report. Please try again.');
      return;
    }

    /* ── Download ── */
    setPhase('downloading');
    try {
      const safeCompany = job.company_name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const res = await fetch(
        `/api/aml-report/download?job_token=${encodeURIComponent(job.job_token)}&company_name=${encodeURIComponent(safeCompany)}`
      );
      if (!res.ok) {
        const msg = await res.json().then((d: any) => d?.error).catch(() => null);
        fail(msg ?? 'Failed to download the report.');
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const filenameMatch = disposition.match(/filename[^;=\n]*=\s*["']?([^"';\n]+)["']?/i);
      const filename = filenameMatch?.[1]?.trim() || `AML_Report_${safeCompany}.pdf`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      localStorage.removeItem(LS_KEY);
      setDownloadedFile(filename);
      setProgress(EMPTY_PROGRESS);
      setPhase('success');
    } catch {
      fail('Network error — could not download the report.');
    }
  }, []);

  /* ── Resume an in-flight job after reload (guarded against StrictMode double-run) ── */
  useEffect(() => {
    if (resumedRef.current) return;
    resumedRef.current = true;
    const saved = loadSavedJob();
    if (saved) {
      setCompanyName(saved.company_name);
      void runJob(saved);
    }
  }, [runJob]);

  const busy = phase === 'submitting' || phase === 'generating' || phase === 'downloading';

  const handleGenerate = async () => {
    if (busy) return;
    const name = companyName.trim();
    if (!name) { setValidation('Please enter a CIN or company name'); return; }
    setValidation(null);
    setError(null);
    setDownloadedFile(null);
    setActiveCompany(name);
    setPhase('submitting');

    try {
      const res = await fetch('/api/aml-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: name }),
      });
      if (!res.ok) {
        const msg = await res.json().then((d: any) => d?.error).catch(() => null);
        setError(msg ?? `Failed to submit report job (${res.status}).`);
        setPhase('idle');
        return;
      }
      const { job_token } = await res.json();
      const job: SavedJob = { job_token, company_name: name, startedAt: Date.now() };
      localStorage.setItem(LS_KEY, JSON.stringify(job));
      void runJob(job);
    } catch {
      setError('Network error — could not submit the report job.');
      setPhase('idle');
    }
  };

  return (
    <div className={s.page}>

      {/* Breadcrumb */}
      <nav className={s.breadcrumb} aria-label="Breadcrumb">
        <Link href="/dashboard" className={s.breadcrumbLink}>Dashboard</Link>
        <span className={s.breadcrumbSep}>›</span>
        <span className={s.breadcrumbCurrent}>AML Report</span>
      </nav>

      {/* Top bar */}
      <div className={s.topBar}>
        <div className={s.topBarLeft}>
          <h1 className={s.pageTitle}>AML Report</h1>
          <p className={s.pageSubtitle}>
            Compile sanction &amp; enforcement, PEP, adverse media, and director integrity
            checks into a single audit-ready AML due diligence report.
          </p>
        </div>
      </div>

      {/* Tab bar */}
      <div className={s.tabBar} role="tablist">
        <button role="tab" aria-selected="true" className={`${s.tab} ${s.tabActive}`}>
          AML Report
        </button>
      </div>

      {/* Search card */}
      <div className={s.content}>
        <div className={s.searchCard}>
          <label htmlFor="amlInput" className={s.label}>CIN or company name</label>
          <div className={s.inputRow}>
            <input
              id="amlInput"
              className={s.input}
              type="text"
              placeholder="Enter CIN or company name (e.g. GLOBAL INDUSTRIAL CHEMICALS LIMITED)"
              value={companyName}
              onChange={e => {
                setCompanyName(e.target.value);
                if (validation) setValidation(null);
              }}
              onKeyDown={e => { if (e.key === 'Enter') void handleGenerate(); }}
              disabled={busy}
              autoComplete="off"
            />
            <button
              className={s.generateBtn}
              onClick={() => void handleGenerate()}
              disabled={busy || !companyName.trim()}
              aria-label="Generate AML report"
            >
              {phase === 'submitting' ? 'Submitting…' : 'Generate Report →'}
            </button>
          </div>
          {validation && <p className={s.validationError}>{validation}</p>}
          <p className={s.helperText}>
            Compiles sanction, PEP, adverse media, and director integrity checks into a
            single downloadable AML report. Generation typically takes around an hour.
          </p>
        </div>

        {/* Progress card */}
        {(phase === 'generating' || phase === 'downloading') && (
          <div className={s.progressCard} role="status" aria-live="polite">
            <span className={s.progressSpinner} aria-hidden="true" />
            <div className={s.progressBody}>
              <p className={s.progressTitle}>
                {phase === 'downloading'
                  ? `Downloading AML report for ${activeCompany}…`
                  : `Generating AML report for ${activeCompany}…`}
              </p>
              {progress.currentStep && (
                <p className={s.progressStep}>Current step: {humanizeStep(progress.currentStep)}</p>
              )}
              {progress.stepsCompleted !== null && (
                <p className={s.progressMeta}>
                  Steps completed: {progress.stepsCompleted}
                  {progress.cin ? ` · CIN: ${progress.cin}` : ''}
                </p>
              )}
              <p className={s.progressHint}>
                Generation runs on the server and can take around an hour. You can leave
                this page and come back — progress resumes automatically.
              </p>
            </div>
          </div>
        )}

        {/* Success card */}
        {phase === 'success' && (
          <div className={s.successCard} role="status">
            <span className={s.successIcon} aria-hidden="true">✅</span>
            <p className={s.successText}>
              Report downloaded{downloadedFile ? ` as ${downloadedFile}` : ''} — check your
              downloads folder.
            </p>
          </div>
        )}

        {/* Error card */}
        {error && (
          <div className={s.errorCard} role="alert">
            <span className={s.errorIcon} aria-hidden="true">⚠️</span>
            <p className={s.errorText}>{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update `AmlReport.module.css`** — replace the `/* ── Pending-API note ── */` block (the `.noteCard`, `.noteIcon`, `.noteText` rules) with:

```css
/* ── Progress card ── */
.progressCard {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 24px 28px;
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.progressSpinner {
  width: 20px;
  height: 20px;
  border: 3px solid #e5e7eb;
  border-top-color: #c9a84c;
  border-radius: 50%;
  animation: amlSpin 0.8s linear infinite;
  flex-shrink: 0;
  margin-top: 2px;
}
@keyframes amlSpin { to { transform: rotate(360deg); } }
.progressBody  { display: flex; flex-direction: column; gap: 6px; }
.progressTitle { font-size: 14px; font-weight: 600; color: #1a2340; margin: 0; }
.progressStep  { font-size: 13px; color: #6b7280; margin: 0; }
.progressMeta  { font-size: 12px; color: #9ca3af; margin: 0; }
.progressHint  { font-size: 12px; color: #6b7280; margin: 4px 0 0; line-height: 1.5; }

/* ── Success card ── */
.successCard {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 12px;
  padding: 18px 24px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.successIcon { font-size: 18px; flex-shrink: 0; }
.successText { font-size: 13px; color: #166534; margin: 0; line-height: 1.5; }

/* ── Error card ── */
.errorCard {
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 12px;
  padding: 18px 24px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.errorIcon { font-size: 18px; flex-shrink: 0; }
.errorText { font-size: 13px; color: #991b1b; margin: 0; line-height: 1.5; }
```

- [ ] **Step 3: Verify with a build**

Run: `npm run build`
Expected: build succeeds with no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(dashboard)/dashboard/aml-report/AmlReportClient.tsx" "src/app/(dashboard)/dashboard/aml-report/AmlReport.module.css"
git commit -m "feat(aml-report): wire page to async report API with progress card and reload resume"
```

---

### Task 5: End-to-end verification (browser QA)

No code changes — this validates the whole flow. A full run takes ~53 min, so verify the poll→download path in seconds by resuming the already-completed upstream job `a99314bd8047` (GRIDCO LIMITED) through the localStorage resume path, then start a fresh job to check the live progress card.

**Files:** none (QA only).

- [ ] **Step 1: Start the dev server and log in** at `http://localhost:3000/login`, then open `http://localhost:3000/dashboard/aml-report`.

- [ ] **Step 2: Mint a job_token for the completed job.** The token must be signed with `JWT_SECRET` and the logged-in user's id. Get the user id by decoding the session cookie (DevTools → Application → Cookies → `token`; its payload is base64url JSON — the `id` claim; the login route sets it). Then:

```bash
# In Git Bash at the repo root — replace <USER_ID> with the id claim value
export $(grep '^JWT_SECRET=' .env.local)
node -e "const {createHmac}=require('crypto');const j='a99314bd8047',u='<USER_ID>';console.log(j+'.'+createHmac('sha256',process.env.JWT_SECRET).update(j+':'+u).digest('base64url'))"
```

- [ ] **Step 3: Test resume + status + download in one shot.** In the browser console on the AML Report page:

```js
localStorage.setItem('amlReportJob', JSON.stringify({
  job_token: '<TOKEN FROM STEP 2>',
  company_name: 'GRIDCO LIMITED',
  startedAt: Date.now(),
}));
location.reload();
```

Expected: on reload the progress card appears briefly (status returns `completed` on the first poll), then the browser downloads `GRIDCO_LIMITED_aml_report.pdf` (~700 KB) and the green success card shows. `localStorage.getItem('amlReportJob')` is now `null`.

- [ ] **Step 4: Test a fresh submission.** Enter `GRIDCO LIMITED` (or another company) and click **Generate Report →**. Expected: button shows "Submitting…", then the progress card appears and after ≤30 s shows a live step (e.g. "Current step: Cin lookup") with a rising steps-completed count. Reload the page mid-run: the progress card comes back on its own. (No need to wait the full ~53 min — the download path was proven in Step 3. Optionally leave it running to confirm the full cycle.)

- [ ] **Step 5: Negative checks.**

```bash
# No session cookie → 401
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/aml-report/status?job_token=abc.def"
# Logged-in but tampered token → 403 (paste your real session cookie)
curl -s -o /dev/null -w "%{http_code}\n" -H "Cookie: token=<SESSION_COOKIE>" "http://localhost:3000/api/aml-report/status?job_token=a99314bd8047.tampered"
```

Expected: `401` then `403`.

- [ ] **Step 6: Commit any QA-driven fixes** (if none, nothing to commit).
