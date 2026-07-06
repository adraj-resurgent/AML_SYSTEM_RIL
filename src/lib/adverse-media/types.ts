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
