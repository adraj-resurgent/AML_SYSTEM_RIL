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
