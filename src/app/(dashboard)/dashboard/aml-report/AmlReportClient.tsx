'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import s from './AmlReport.module.css';

export default function AmlReportClient() {
  const [companyName, setCompanyName] = useState('');
  const [validation,  setValidation]  = useState<string | null>(null);
  const [showNote,    setShowNote]    = useState(false);

  useEffect(() => {
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, []);

  // Non-functional for now — the AML Report API is not yet connected.
  // When the endpoint is ready, replace the body of this handler with the
  // submit → (poll) → render/download flow.
  const handleGenerate = () => {
    const name = companyName.trim();
    if (!name) { setValidation('Please enter a CIN or company name'); return; }
    setValidation(null);
    setShowNote(true);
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
                if (showNote) setShowNote(false);
              }}
              onKeyDown={e => { if (e.key === 'Enter') handleGenerate(); }}
              autoComplete="off"
            />
            <button
              className={s.generateBtn}
              onClick={handleGenerate}
              disabled={!companyName.trim()}
              aria-label="Generate AML report"
            >
              Generate Report →
            </button>
          </div>
          {validation && <p className={s.validationError}>{validation}</p>}
          <p className={s.helperText}>
            Compiles sanction, PEP, adverse media, and director integrity checks into a
            single downloadable AML report.
          </p>
        </div>

        {/* Pending-API note */}
        {showNote && (
          <div className={s.noteCard}>
            <span className={s.noteIcon} aria-hidden="true">⏳</span>
            <p className={s.noteText}>
              Report generation isn’t connected yet. This button will produce the AML report
              once the API is wired up.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
