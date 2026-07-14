'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from './SandboxModal.module.css';

const LS_KEY = 'sandboxUsageCount';
const MAX_SCANS = 2;

interface SandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SimpleMatch {
  name: string;
  source_agency: string;
  source_list: string;
  risk_category: string;
}

interface ScanResult {
  query: string;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  total: number;
  matches: SimpleMatch[];
}

type Status = 'idle' | 'loading' | 'success' | 'error';

/** Read the persisted usage count (safe on SSR). */
function readCount(): number {
  if (typeof window === 'undefined') return 0;
  const n = parseInt(localStorage.getItem(LS_KEY) ?? '0', 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Shape the raw upstream response into the small view model the modal shows. */
function shape(raw: any, query: string): ScanResult {
  const arr = raw?.matches ?? raw?.results ?? [];
  const matches: SimpleMatch[] = (Array.isArray(arr) ? arr : []).slice(0, 8).map((m: any) => ({
    name: m?.name ?? m?.entity_name ?? '—',
    source_agency: m?.source_agency ?? '—',
    source_list: m?.source_list ?? '—',
    risk_category: (m?.risk_category ?? '').toString(),
  }));
  let rl = (raw?.risk_level ?? '').toString().toUpperCase();
  if (!['HIGH', 'MEDIUM', 'LOW'].includes(rl)) {
    rl = matches.length > 5 ? 'HIGH' : matches.length > 0 ? 'MEDIUM' : 'LOW';
  }
  return {
    query,
    riskLevel: rl as 'HIGH' | 'MEDIUM' | 'LOW',
    total: raw?.total_matches ?? matches.length,
    matches,
  };
}

export default function SandboxModal({ isOpen, onClose }: SandboxModalProps) {
  const [usageCount, setUsageCount] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<ScanResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const remaining = Math.max(0, MAX_SCANS - usageCount);
  const locked = remaining <= 0;

  /* Read persisted count whenever the modal opens (persists across sessions). */
  useEffect(() => {
    if (isOpen) {
      setUsageCount(readCount());
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  /* Lock body scroll + Escape to close while open. */
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runScan = async () => {
    const name = query.trim();
    if (!name || status === 'loading' || locked) return;
    setStatus('loading');
    setResult(null);
    try {
      const res = await fetch('/api/sandbox-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus('error');
        return;
      }
      setResult(shape(data, name));
      setStatus('success');

      /* Count a successful scan and persist it. */
      const next = readCount() + 1;
      localStorage.setItem(LS_KEY, String(next));
      setUsageCount(next);
    } catch {
      setStatus('error');
    }
  };

  const riskClass =
    result?.riskLevel === 'HIGH'
      ? styles.riskHigh
      : result?.riskLevel === 'MEDIUM'
        ? styles.riskMedium
        : styles.riskLow;

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Try a live scan"
      >
        <button className={styles.close} onClick={onClose} aria-label="Close">
          ✕
        </button>

        <h2 className={styles.heading}>Try a Live Scan</h2>
        <p className={styles.subheading}>
          Run a real screening query against 13M+ global sanctions, PEP, and enforcement records.
        </p>

        {locked ? (
          <div className={styles.locked}>
            <div className={styles.lockedIcon} aria-hidden="true">
              🔒
            </div>
            <p className={styles.lockedText}>
              You have used your 2 free scans. Request a full demo to continue.
            </p>
            <Link href="/contact-us" className={styles.requestDemo} onClick={onClose}>
              Request Demo
            </Link>
          </div>
        ) : (
          <>
            <span className={styles.counter}>{remaining} of {MAX_SCANS} scans remaining</span>

            <div className={styles.inputRow}>
              <input
                ref={inputRef}
                className={styles.input}
                type="text"
                placeholder="Enter a company or person name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runScan();
                }}
                disabled={status === 'loading'}
                autoComplete="off"
                aria-label="Company or person name"
              />
              <button
                className={styles.runButton}
                onClick={runScan}
                disabled={!query.trim() || status === 'loading'}
              >
                {status === 'loading' ? 'Scanning…' : 'Run Scan'}
              </button>
            </div>

            <div className={styles.results} aria-live="polite">
              {status === 'idle' && (
                <p className={styles.placeholder}>
                  Enter a name and run a scan to see live results.
                </p>
              )}

              {status === 'loading' && (
                <div className={styles.loadingWrap}>
                  <div className={styles.spinner} aria-hidden="true" />
                  <p className={styles.loadingText}>Screening across 13M+ records…</p>
                </div>
              )}

              {status === 'error' && (
                <div className={styles.error}>
                  <span>⚠️ Scan failed. Please check your connection and try again.</span>
                  <button className={styles.retry} onClick={runScan}>
                    ↺ Retry
                  </button>
                </div>
              )}

              {status === 'success' && result && (
                <>
                  <div className={styles.resultSummary}>
                    <div>
                      <div className={styles.resultName}>{result.query}</div>
                      <div className={styles.resultMeta}>
                        {result.total} match{result.total === 1 ? '' : 'es'} found
                      </div>
                    </div>
                    <span className={`${styles.riskBadge} ${riskClass}`}>
                      {result.riskLevel} RISK
                    </span>
                  </div>

                  {result.matches.length > 0 ? (
                    <div className={styles.matchList}>
                      {result.matches.map((m, i) => (
                        <div key={`${m.name}-${i}`} className={styles.matchItem}>
                          <span className={styles.matchName}>{m.name}</span>
                          <span className={styles.matchMeta}>
                            {[m.source_agency, m.source_list, m.risk_category]
                              .filter((v) => v && v !== '—')
                              .join(' · ') || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.clear}>✓ No matches found. This entity appears clear.</p>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
