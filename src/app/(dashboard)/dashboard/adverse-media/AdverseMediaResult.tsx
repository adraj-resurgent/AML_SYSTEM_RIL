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
