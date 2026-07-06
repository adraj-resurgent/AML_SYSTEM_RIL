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
