'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import s from './BasicScreening.module.css';

export default function BasicScreeningClient() {
  const [companyName,  setCompanyName]  = useState('');
  const [validation,   setValidation]   = useState<string | null>(null);
  const [isLoading,    setIsLoading]    = useState(false);
  const [elapsed,      setElapsed]      = useState(0);
  const [downloadError,setDownloadError]= useState<string | null>(null);
  const [success,      setSuccess]      = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, []);

  const startTimer = () => {
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const fmtElapsed = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  const handleGenerate = async () => {
    const name = companyName.trim();
    if (!name) { setValidation('Please enter a company name'); return; }
    setValidation(null);
    setDownloadError(null);
    setSuccess(false);
    setIsLoading(true);
    startTimer();

    try {
      const res = await fetch('/api/basic-screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: name }),
      });

      if (!res.ok) {
        const msg = await res.json().then((d: any) => d?.error).catch(() => null);
        setDownloadError(msg ?? `Report generation failed (${res.status}). Please try again.`);
        return;
      }

      const blob = await res.blob();
      const safe = name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const filenameMatch = disposition.match(/filename[^;=\n]*=\s*["']?([^"';\n]+)["']?/i);
      const filename = filenameMatch?.[1]?.trim() || `Basic_Screening_${safe}.pdf`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setSuccess(true);
    } catch {
      setDownloadError('Network error — could not download report. Please try again.');
    } finally {
      setIsLoading(false);
      stopTimer();
    }
  };

  return (
    <div className={s.page}>

      {/* Breadcrumb */}
      <nav className={s.breadcrumb} aria-label="Breadcrumb">
        <Link href="/dashboard" className={s.breadcrumbLink}>Dashboard</Link>
        <span className={s.breadcrumbSep}>›</span>
        <span className={s.breadcrumbCurrent}>Basic Screening</span>
      </nav>

      {/* Top bar */}
      <div className={s.topBar}>
        <div className={s.topBarLeft}>
          <h1 className={s.pageTitle}>Basic Screening</h1>
          <p className={s.pageSubtitle}>
            Generate a due diligence summary report — company registration details, director
            information, DIN records, and capital structure in seconds.
          </p>
        </div>
      </div>

      {/* Search card */}
      <div className={s.content}>
        <div className={s.searchCard}>
          <label htmlFor="companyInput" className={s.label}>Company name</label>
          <div className={s.inputRow}>
            <input
              id="companyInput"
              className={s.input}
              type="text"
              placeholder="e.g. GLOBAL INDUSTRIAL CHEMICALS LIMITED"
              value={companyName}
              onChange={e => { setCompanyName(e.target.value); if (validation) setValidation(null); if (success) setSuccess(false); if (downloadError) setDownloadError(null); }}
              onKeyDown={e => { if (e.key === 'Enter') handleGenerate(); }}
              disabled={isLoading}
              autoComplete="off"
            />
            <button
              className={s.generateBtn}
              onClick={handleGenerate}
              disabled={isLoading || !companyName.trim()}
              aria-label="Generate basic screening report"
            >
              {isLoading
                ? <><span className={s.spinner} /> Generating…</>
                : 'Generate Report →'
              }
            </button>
          </div>
          {validation && <p className={s.validationError}>{validation}</p>}
          {!isLoading && !success && !downloadError && (
            <p className={s.helperText}>
              Retrieves MCA / ROC records and generates a downloadable PDF due diligence report.
            </p>
          )}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className={s.loadingCard}>
            <div className={s.loadingSpinner} />
            <div className={s.loadingText}>
              <p className={s.loadingTitle}>Generating report…</p>
              <p className={s.loadingSubtitle}>
                Fetching company records and building your due diligence report.
                {elapsed > 0 && <span className={s.elapsed}> {fmtElapsed(elapsed)}</span>}
              </p>
              <p className={s.loadingHint}>This may take up to a few minutes. Please keep this page open.</p>
            </div>
          </div>
        )}

        {/* Success */}
        {success && !isLoading && (
          <div className={s.successCard}>
            <span className={s.successIcon}>✓</span>
            <div>
              <p className={s.successTitle}>Report downloaded successfully</p>
              <p className={s.successSub}>
                Your due diligence report for <strong>{companyName}</strong> has been saved to your downloads.
              </p>
            </div>
            <button className={s.runAgainBtn} onClick={() => { setCompanyName(''); setSuccess(false); }}>
              Screen another →
            </button>
          </div>
        )}

        {/* Error */}
        {downloadError && !isLoading && (
          <div className={s.errorCard}>
            <p className={s.errorMsg}>⚠ {downloadError}</p>
            <button className={s.retryBtn} onClick={handleGenerate}>↺ Retry</button>
          </div>
        )}
      </div>
    </div>
  );
}
