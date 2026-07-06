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
