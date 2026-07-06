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
