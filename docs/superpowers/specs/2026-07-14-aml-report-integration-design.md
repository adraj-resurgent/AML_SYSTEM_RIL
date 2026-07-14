# AML Report API Integration — Design

**Date:** 2026-07-14
**Status:** Approved (design approved in-session; step-progress UX chosen)

## Goal

Wire the AML Report page (`/dashboard/aml-report`) to the real report-generation
API so "Generate Report →" produces a downloadable AML due diligence PDF instead
of showing the "not connected yet" note.

## Upstream API (verified by live calls)

Base: `http://3.111.189.124:5000/api/v1/aml-report`

1. **Submit** — `POST /api/v1/aml-report` with `{"company_name": "GRIDCO LIMITED"}`
   → `202` with:
   ```json
   {
     "cin": null,
     "company_name": "GRIDCO LIMITED",
     "job_id": "a99314bd8047",
     "status": "submitted",
     "status_url": ".../api/v1/aml-report/<job_id>/status",
     "download_url": ".../api/v1/aml-report/<job_id>/download",
     "message": "Report generation started. Poll status_url to check progress."
   }
   ```
2. **Status** — `GET /api/v1/aml-report/<job_id>/status` →
   ```json
   {
     "cin": "L40109OR1995SGC003960",
     "current_step": "company_report_request",
     "current_step_ok": false,
     "message": "Running: company_report_request",
     "status": "processing",
     "steps_completed": 5
   }
   ```
   Generation is **slow — the verified GRIDCO LIMITED run took ~53 minutes**
   (860+ pipeline steps). Verified terminal payload:
   ```json
   {
     "cin": "L40109OR1995SGC003960",
     "company_name": "GRIDCO LIMITED",
     "status": "completed",
     "filename": "GRIDCO_LIMITED_aml_report.pdf",
     "download_url": ".../download",
     "message": "Report generated successfully"
   }
   ```
   Terminal statuses treated as: `completed | ready | done` → success;
   `failed | error` → failure (same tolerance as the sanction-report flow).
3. **Download** — `GET /api/v1/aml-report/<job_id>/download` → verified
   `200 application/pdf` (~700 KB) with
   `Content-Disposition: attachment; filename=<company>_aml_report.pdf`.

The input field accepts a CIN or a company name; both are passed through as
`company_name` (the upstream resolves CIN itself, as seen in the status payload).

## Architecture

Mirror the existing sanction-report proxy pattern (`src/app/api/sanction-report/*`),
which exists precisely because the upstream is unauthenticated plain HTTP and must
not be called from the browser (mixed content + no access control).

### 1. Shared job-token helper — `src/lib/jobToken.ts` (new)

Move `signJobToken` / `verifyJobToken` / `JOB_ID_RE` out of
`src/app/api/sanction-report/route.ts` into a small lib module. Exporting
non-handler functions from a `route.ts` is fragile in the App Router; both report
flows need the same HMAC binding of `job_id` to the authenticated user.
`sanction-report` routes are updated to import from the new module (no behavior
change).

### 2. New proxy routes (all JWT-cookie gated, same as sanction-report)

| Route | Method | Behavior |
|---|---|---|
| `src/app/api/aml-report/route.ts` | POST | Validate `company_name`, forward to upstream, return `{ job_token }` (signed `job_id` + user id) |
| `src/app/api/aml-report/status/route.ts` | GET | Verify `job_token`, proxy upstream status JSON through unchanged |
| `src/app/api/aml-report/download/route.ts` | GET | Verify `job_token`, stream PDF with `Content-Disposition: attachment; filename="AML_Report_<company>.pdf"` |

Error mapping identical to sanction-report: upstream non-OK → 502 with a
human-readable message; invalid token → 403; missing/invalid session → 401.

### 3. Client — `AmlReportClient.tsx`

Replace the placeholder `handleGenerate` and note card with the real flow:

- **Submit:** POST `/api/aml-report` with the trimmed input as `company_name`.
  Input + button disabled while a job is running.
- **Poll:** every 30 s (up to 90 min — verified runs take ~53 min) GET
  `/api/aml-report/status?job_token=…`.
- **Reload resilience:** because jobs run ~an hour, the active job
  (`job_token`, `company_name`, `startedAt`) is saved to `localStorage` on
  submit and cleared on terminal state. On mount, a saved job younger than
  90 min resumes polling automatically, so a page reload doesn't orphan the
  report. The progress card notes "You can leave this page — generation
  continues on the server."
- **Progress UI (step progress card):** while `status` is
  `submitted`/`processing`, show a progress card in place of the note card:
  spinner, "Generating AML report for <name>…", the humanized `current_step`
  (e.g. `company_report_request` → "Company report request"), and
  "Steps completed: N". Resolved CIN from the status payload is shown when present.
- **Download:** on terminal success, fetch `/api/aml-report/download?…`, trigger a
  browser download via a blob anchor (filename from `Content-Disposition`), and
  show a success card ("Report downloaded — check your downloads folder").
- **Errors:** validation, submit, poll-timeout, upstream-failure, and download
  errors all render inline in the card area; the form re-enables so the user can
  retry.
- Transient poll failures are tolerated: a non-OK / unreachable status response
  does not abort the run. Only 5 consecutive failed polls, a terminal
  `failed`/`error` status, or the 90-minute timeout aborts.

New styles for the progress/success cards go in `AmlReport.module.css`,
following the existing card look on that page.

## Error handling summary

- No session cookie / bad JWT → 401 (client shows "Session expired — log in again").
- Empty input → inline validation (already present).
- Upstream unreachable → 502, inline "Could not reach the report service."
- Job failed upstream → inline "Report generation failed. Try again."
- Poll timeout (90 min) → inline timeout message, form re-enabled.

## Testing

- `npm run build` type-checks the new routes and client.
- Manual: generate a report for "GRIDCO LIMITED" end-to-end on `localhost:3000`
  (submit → step progress updates → PDF download). Verify unauthorized access to
  the three routes returns 401, and a tampered `job_token` returns 403.

## Out of scope

- Rendering the report inline on the page (the deliverable is a downloadable PDF).
- Job history across multiple past jobs (only the single active job is resumed
  via localStorage).
- CIN-specific validation of the input.
- Email/notification when the report is ready (worth considering later given
  ~1-hour generation times).
