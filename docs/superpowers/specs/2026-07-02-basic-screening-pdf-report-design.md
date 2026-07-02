# Basic Screening — Organisation Search → Inline PDF Report → Download

**Date:** 2026-07-02  
**Status:** Approved  
**Scope:** Extend `/dashboard/screening` with a tabbed Basic Screening PDF report feature

---

## Context

The dashboard's `/dashboard/screening` page currently serves only the Entity & Organisation Screening (sanction matching) feature. The "Basic Screening" product card on the dashboard links here but no Basic Screening (company registration PDF) functionality exists yet.

The upstream API `POST http://3.111.189.124:5000/api/v1/basic-screening` accepts a company name and returns a PDF binary directly — a completely different product from sanction screening. This spec covers the end-to-end addition of that feature to the existing page.

---

## Architecture

### New files
- `src/app/api/basic-screening/route.ts` — server-side proxy (auth-gated, streams PDF)

### Modified files
- `src/app/(dashboard)/dashboard/screening/ScreeningClient.tsx` — tab bar + Basic Screening tab UI
- `src/app/(dashboard)/dashboard/screening/Screening.module.css` — new classes for tabs, search section, PDF viewer, download button

### No new npm packages
Browser-native `<iframe>` for PDF preview; `URL.createObjectURL` for blob handling.

---

## Server-side proxy: `/api/basic-screening`

**Route:** `src/app/api/basic-screening/route.ts`

### Auth
- Reads `token` cookie; verifies JWT with `jwtVerify` (same pattern as `/api/screening`).
- Returns `401 Unauthorized` if missing or invalid.

### Request
```
POST /api/basic-screening
Content-Type: application/json
{ "company_name": "<string>" }
```

- Trims and validates `company_name`; returns `400` if empty.

### Upstream call
- URL from `process.env.BASIC_SCREENING_API_URL` (falls back to `http://3.111.189.124:5000/api/v1/basic-screening`).
- `POST` with `Content-Type: application/json`, body `{ company_name }`.
- `cache: 'no-store'`.

### Happy path
- Upstream returns `200` with `Content-Type: application/pdf`.
- Proxy reads the body as a `ReadableStream` (or `arrayBuffer`) and returns it to the client with:
  - `Content-Type: application/pdf`
  - `Content-Disposition: inline`

### Error path
- Upstream non-200: return `{ error: string, status: number }` JSON with the same HTTP status (or `502` for upstream errors).
- Upstream returns non-PDF content-type: treat as an error, return `{ error: 'Unexpected response from report API.' }` with `502`.
- Network failure: `{ error: 'Could not reach the report API.' }` with `502`.

### Env var
```
BASIC_SCREENING_API_URL=http://3.111.189.124:5000/api/v1/basic-screening
```
Documented in `.env.example`.

---

## Client UI: ScreeningClient.tsx

### Tab bar
- Added directly below the top bar, above `mainContent`.
- Two tabs: **Basic Screening** | **Entity Screening**
- State: `activeTab: 'basic' | 'entity'` (default `'basic'`).
- Active tab: gold bottom border (`#c9a84c`), `#1a2340` text, `font-weight: 700`.
- Inactive tab: `#6b7280` text, no border.
- Tab switch shows/hides the corresponding content sections; existing entity screening logic is untouched.

### Basic Screening tab state machine

```
idle → loading → success
                → error (retry → loading)
                → not-found
```

**State variables (scoped to Basic Screening):**
```ts
bsQuery:      string          // controlled input value
bsStatus:     'idle' | 'loading' | 'success' | 'error' | 'not-found'
bsPdfUrl:     string | null   // createObjectURL result
bsCompany:    string          // company name that produced current result
bsErrMsg:     string | null   // error message to display
bsValidation: string | null   // inline input validation message
```

**Refs:**
```ts
bsAbortRef:   useRef<AbortController | null>   // cancel in-flight request
bsObjectUrl:  useRef<string | null>            // for reliable revocation
```

### Idle state
- `<label htmlFor="bsInput">Organisation name</label>`
- `<input id="bsInput" placeholder="Enter organisation name (e.g. GLOBAL INDUSTRIAL CHEMICALS LIMITED)" />`
- `<button aria-label="Generate basic screening report">Generate Report →</button>` — disabled when input empty/whitespace.
- Helper text below input: *"Returns company registration details, director & DIN information, capital structure, and a due-diligence summary."*
- Inline validation: if user clicks Generate with empty input, set `bsValidation = 'Please enter an organisation name'`; clear on next keystroke.

### On submit
1. Trim `bsQuery`; if empty, show validation, return early.
2. Abort any in-flight request (`bsAbortRef.current?.abort()`).
3. Revoke previous object URL if any (`URL.revokeObjectURL(bsObjectUrl.current)`).
4. Set `bsStatus = 'loading'`.
5. `fetch('/api/basic-screening', { method: 'POST', body: JSON.stringify({ company_name }), signal: abortController.signal })`.
6. Guard `response.ok` and `response.headers.get('content-type')?.includes('application/pdf')`.
   - If not OK or not PDF: parse error JSON, set `bsStatus = 'error'` (or `'not-found'` on 404), set `bsErrMsg`.
7. `const blob = await response.blob()`.
8. `const url = URL.createObjectURL(blob)` — store in both `bsPdfUrl` state and `bsObjectUrl` ref.
9. Set `bsStatus = 'success'`, `bsCompany = company_name`.

### Loading state
- Input and button disabled.
- Button content: `<span className={s.bsSpinner} /> Generating report…`

### Success state
- Company name heading: `<h2>{bsCompany}</h2>`
- Download button on card header:
  - `aria-label="Download PDF report"`
  - Down-arrow icon (↓) + "Download PDF"
  - On click: create `<a href={bsPdfUrl} download={filename}>`, call `.click()`, remove. Do **not** revoke here — the iframe still needs the URL.
  - Filename: `Basic-Screening-${sanitise(bsCompany)}-${YYYY-MM-DD}.pdf`
    - `sanitise`: replace `/[^a-zA-Z0-9]/g` with `-`, collapse consecutive `-`, trim leading/trailing `-`.
- PDF viewer: `<iframe src={bsPdfUrl} title="Basic Screening Report" aria-label="Basic screening PDF report" className={s.bsPdfFrame} />`
  - `width: 100%`, `height: 80vh`, no border (card border provides the frame), `border-radius` matches card.

### Error state
- Card: `"Couldn't generate the report. Please try again."`
- `↺ Retry` button — re-runs `handleBsSearch()` with the same `bsCompany` / last query.

### Not-found state
- Card: `"No details found for '<bsCompany>'. Please check the name and try again."`
- No retry button (user must refine the name and re-submit).

### Cleanup (useEffect)
```ts
return () => {
  bsAbortRef.current?.abort();
  if (bsObjectUrl.current) URL.revokeObjectURL(bsObjectUrl.current);
};
```

---

## Accessibility

| Element | Attribute |
|---|---|
| Input | `<label htmlFor="bsInput">` associated; `id="bsInput"` |
| Search button | `aria-label="Generate basic screening report"` |
| Download button | `aria-label="Download PDF report"` |
| PDF iframe | `title="Basic Screening Report"`, `aria-label` |
| Enter key | `onKeyDown`: submit on `Enter` |
| Tab switching | Tabs have `role="tab"`, `aria-selected`, `aria-controls` |

---

## CSS additions (Screening.module.css)

New classes only — no modifications to existing classes:
- `.bsTabBar`, `.bsTab`, `.bsTabActive`
- `.bsSearchSection`, `.bsInputRow`, `.bsLabel`, `.bsInput`, `.bsInputError`
- `.bsSearchBtn`, `.bsSpinner`, `.bsHelperText`
- `.bsResultCard`, `.bsResultHeader`, `.bsCompanyHeading`, `.bsDownloadBtn`
- `.bsPdfFrame`
- `.bsErrorCard`, `.bsRetryBtn`
- `.bsNotFoundCard`

---

## Env var

Add to `.env.example`:
```
# Basic Screening API upstream URL
BASIC_SCREENING_API_URL=http://3.111.189.124:5000/api/v1/basic-screening
```

---

## Out of scope

- No new npm packages.
- No changes to existing Entity Screening logic.
- No localStorage / sessionStorage for Basic Screening results.
- No new pages or modals.
