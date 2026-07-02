'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import s from './Screening.module.css';

/* ─── Types ─────────────────────────────────────────────────── */
interface Match {
  name: string;
  source_agency: string;
  source_list: string;
  dob: string | null;
  similarity: number | null;
  risk_category: string;
  detail_page_url: string | null;
}

interface Normalized {
  queriedName: string;
  matches: Match[];
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  total: number;
  timeSec: string;
  odi: Record<string, any> | null;
  fatf: string | null;
}

interface HistoryEntry {
  id: number;
  query: string;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  matchCount: number;
  screeningTimeMs: number | null;
  timestamp: number;
  fullResults?: any;   // raw API response; may be absent on old entries
}

/* ─── Normaliser ────────────────────────────────────────────── */
function normalize(raw: any, queriedName: string): Normalized {
  const arr = raw?.matches ?? raw?.results ?? [];
  const matches: Match[] = (Array.isArray(arr) ? arr : []).map((m: any) => ({
    name: m?.name ?? m?.entity_name ?? '—',
    source_agency: m?.source_agency ?? '—',
    source_list: m?.source_list ?? '—',
    dob: m?.date_of_birth ?? m?.dob ?? null,
    similarity: typeof m?.similarity === 'number' ? m.similarity : null,
    risk_category: (m?.risk_category ?? '').toString().toLowerCase(),
    detail_page_url:
      [m?.detail_page_url, m?.source_url, m?.source_page_url, m?.document_url]
        .find((u: unknown) => typeof u === 'string' && u.trim().length > 0) ?? null,
  }));
  let rl = (raw?.risk_level ?? '').toString().toUpperCase();
  if (!['HIGH', 'MEDIUM', 'LOW'].includes(rl)) {
    rl = matches.length > 5 ? 'HIGH' : matches.length > 0 ? 'MEDIUM' : 'LOW';
  }
  const ms = raw?.screening_time_ms ?? null;
  return {
    queriedName,
    matches,
    riskLevel: rl as 'HIGH' | 'MEDIUM' | 'LOW',
    total: raw?.total_matches ?? matches.length,
    timeSec: ms !== null ? `${(ms / 1000).toFixed(1)}s` : '—',
    odi: raw?.odi_cross_reference ?? null,
    fatf: raw?.fatf_jurisdiction_flag ?? null,
  };
}

/* ─── Similarity cell ───────────────────────────────────────── */
function SimCell({ value }: { value: number | null }) {
  if (value === null) return <span className={`${s.simPill} ${s.simGrey}`}>N/A</span>;
  const pct = Math.round(value * 100);
  const pillCls = value >= 0.9 ? s.simGold : value >= 0.6 ? s.simOrange : s.simGrey;
  const barCls  = value >= 0.9 ? s.barGold  : value >= 0.6 ? s.barOrange  : s.barGrey;
  return (
    <div className={s.simCell}>
      <span className={`${s.simPill} ${pillCls}`}>{pct}%</span>
      <div className={s.simBar}>
        <div className={`${s.simBarFill} ${barCls}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ─── Risk category badge ────────────────────────────────────── */
function RiskBadge({ category }: { category: string }) {
  const c = category.toLowerCase();
  if (c === 'criminal')       return <span className={`${s.catBadge} ${s.catCriminal}`}>Criminal</span>;
  if (c === 'informational')  return <span className={`${s.catBadge} ${s.catInfo}`}>Info</span>;
  if (c.includes('sanction')) return <span className={`${s.catBadge} ${s.catSanction}`}>Sanctioned</span>;
  if (c === 'pep')            return <span className={`${s.catBadge} ${s.catPep}`}>PEP</span>;
  const label = category ? category.charAt(0).toUpperCase() + category.slice(1) : '—';
  return <span className={`${s.catBadge} ${s.catDefault}`}>{label}</span>;
}

/* ─── Time formatter ─────────────────────────────────────────── */
function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return 'Just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const now = new Date();
  const d   = new Date(ts);
  const hhmm = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (
    d.getDate()  === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  ) return `Today, ${hhmm}`;
  const dd  = d.getDate().toString().padStart(2, '0');
  const mmm = d.toLocaleString('en-IN', { month: 'short' });
  return `${dd} ${mmm}, ${hhmm}`;
}

/* ─── localStorage helpers ───────────────────────────────────── */
const LS_KEY = 'ri_search_history';

function loadHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch { return []; }
}

function saveHistory(entries: HistoryEntry[]): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(entries.slice(0, 50))); } catch { /* ignore */ }
}

/* ─── Pagination constant ────────────────────────────────────── */
const PAGE_SIZE = 10;

/* ─── Component ─────────────────────────────────────────────── */
export default function ScreeningClient() {
  const [paletteOpen,    setPaletteOpen]    = useState(false);
  const [query,          setQuery]          = useState('');
  const [isLoading,      setIsLoading]      = useState(false);
  const [rawResults,     setRawResults]     = useState<any>(null);
  const [queryUsed,      setQueryUsed]      = useState('');   // query that produced current results
  const [error,          setError]          = useState(false);
  const [activeView,     setActiveView]     = useState<'inbox' | 'results'>('inbox');
  const [history,        setHistory]        = useState<HistoryEntry[]>([]);
  const [currentPage,    setCurrentPage]    = useState(1);
  const [mounted,        setMounted]        = useState(false);
  const [isDownloading,  setIsDownloading]  = useState(false);
  const [downloadError,  setDownloadError]  = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const [activeTab,      setActiveTab]      = useState<'basic' | 'entity'>('basic');

  // Basic Screening state
  const [bsQuery,        setBsQuery]        = useState('');
  const [bsStatus,       setBsStatus]       = useState<'idle' | 'loading' | 'success' | 'error' | 'not-found'>('idle');
  const [bsPdfUrl,       setBsPdfUrl]       = useState<string | null>(null);
  const [bsCompany,      setBsCompany]      = useState('');
  const [bsErrMsg,       setBsErrMsg]       = useState<string | null>(null);
  const [bsValidation,   setBsValidation]   = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const bsAbortRef    = useRef<AbortController | null>(null);
  const bsObjectUrlRef = useRef<string | null>(null);

  /* ── On mount ── */
  useEffect(() => {
    setMounted(true);
    setHistory(loadHistory());
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
      bsAbortRef.current?.abort();
      if (bsObjectUrlRef.current) URL.revokeObjectURL(bsObjectUrlRef.current);
    };
  }, []);

  /* ── Escape key closes palette ── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && paletteOpen) closePalette(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [paletteOpen]);

  /* ── Palette open / close ── */
  const openPalette = () => {
    setPaletteOpen(true);
    document.body.style.overflow = 'hidden';
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const closePalette = () => {
    setPaletteOpen(false);
    document.body.style.overflow = '';
  };

  const prefillAndOpen = (name: string) => {
    setQuery(name);
    openPalette();
  };

  /* ── Basic Screening search ── */
  const handleBsSearch = async () => {
    const name = bsQuery.trim();
    if (!name) {
      setBsValidation('Please enter an organisation name');
      return;
    }
    setBsValidation(null);

    // Abort any in-flight request and revoke previous object URL
    bsAbortRef.current?.abort();
    const controller = new AbortController();
    bsAbortRef.current = controller;

    if (bsObjectUrlRef.current) {
      URL.revokeObjectURL(bsObjectUrlRef.current);
      bsObjectUrlRef.current = null;
      setBsPdfUrl(null);
    }

    setBsStatus('loading');
    setBsErrMsg(null);

    try {
      const res = await fetch('/api/basic-screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: name }),
        signal: controller.signal,
      });

      const ct = res.headers.get('content-type') ?? '';

      if (!res.ok) {
        if (res.status === 404) {
          setBsCompany(name);
          setBsStatus('not-found');
          return;
        }
        let msg = `Request failed (${res.status})`;
        if (ct.includes('application/json')) {
          const errBody = await res.json().catch(() => null);
          if (errBody?.error) msg = errBody.error;
        }
        setBsErrMsg(msg);
        setBsStatus('error');
        return;
      }

      if (!ct.includes('application/pdf')) {
        setBsErrMsg('Unexpected response from report API.');
        setBsStatus('error');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      bsObjectUrlRef.current = url;
      setBsPdfUrl(url);
      setBsCompany(name);
      setBsStatus('success');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error('Basic screening error:', err);
      setBsErrMsg('Network error — please try again.');
      setBsStatus('error');
    }
  };

  /* ── Basic Screening download ── */
  const handleBsDownload = () => {
    if (!bsPdfUrl) return;
    const safe = bsCompany
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const date = new Date().toISOString().slice(0, 10);
    const filename = `Basic-Screening-${safe}-${date}.pdf`;
    const a = document.createElement('a');
    a.href = bsPdfUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  /* ── Search ── */
  const handleSearch = async () => {
    const name = query.trim();
    if (!name || isLoading) return;
    setIsLoading(true);
    setError(false);
    try {
      const res  = await fetch('/api/screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) { setError(true); return; }

      /* Save full response in history */
      const entry: HistoryEntry = {
        id: Date.now(),
        query: name,
        riskLevel:
          (['HIGH','MEDIUM','LOW'].includes((data.risk_level ?? '').toUpperCase())
            ? data.risk_level.toUpperCase()
            : data.matches?.length > 5 ? 'HIGH' : data.matches?.length > 0 ? 'MEDIUM' : 'LOW'
          ) as 'HIGH' | 'MEDIUM' | 'LOW',
        matchCount: data.total_matches ?? (data.matches?.length ?? 0),
        screeningTimeMs: data.screening_time_ms ?? null,
        timestamp: Date.now(),
        fullResults: data,
      };
      const updated = [entry, ...history].slice(0, 50);
      saveHistory(updated);
      setHistory(updated);

      setRawResults(data);
      setQueryUsed(name);
      setCurrentPage(1);
      closePalette();
      setActiveView('results');
    } catch {
      setError(true);
    } finally {
      setIsLoading(false);
    }
  };

  /* ── View results from history ── */
  const viewResults = (entry: HistoryEntry) => {
    if (entry.fullResults) {
      setRawResults(entry.fullResults);
      setQueryUsed(entry.query);
      setQuery(entry.query);
      setCurrentPage(1);
      setActiveView('results');
    } else {
      /* Old entry without stored results → re-open palette pre-filled */
      prefillAndOpen(entry.query);
    }
  };

  /* ── Back to inbox ── */
  const backToInbox = () => setActiveView('inbox');

  /* ── Download report (async: submit → poll → download) ── */
  const handleDownloadReport = async () => {
    if (!norm || isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    setDownloadStatus('Submitting…');

    try {
      // Step 1: Submit job
      const submitRes = await fetch('/api/sanction-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: norm.queriedName }),
      });
      if (!submitRes.ok) {
        const msg = await submitRes.json().then((d: any) => d?.error).catch(() => null);
        setDownloadError(msg ?? `Failed to submit report job (${submitRes.status}).`);
        return;
      }
      const { job_token } = await submitRes.json();

      // Step 2: Poll status every 10 seconds (up to 10 minutes)
      const MAX_WAIT_MS = 10 * 60 * 1000;
      const POLL_MS = 10_000;
      const startedAt = Date.now();

      while (Date.now() - startedAt < MAX_WAIT_MS) {
        await new Promise(r => setTimeout(r, POLL_MS));
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        const mins = Math.floor(elapsed / 60);
        const secs = elapsed % 60;
        const elapsedLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        setDownloadStatus(`Generating report… (${elapsedLabel})`);

        const statusRes = await fetch(`/api/sanction-report/status?job_token=${encodeURIComponent(job_token)}`);
        if (!statusRes.ok) {
          setDownloadError('Status check failed. Please try again.');
          return;
        }
        const statusData = await statusRes.json();
        const status = (statusData.status ?? '').toLowerCase();

        if (status === 'failed' || status === 'error') {
          setDownloadError('Report generation failed on server.');
          return;
        }
        if (status === 'completed' || status === 'ready' || status === 'done') {
          break;
        }
      }

      // Step 3: Fetch blob and auto-download — page stays open
      setDownloadStatus('Downloading…');
      const safeCompany = norm.queriedName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const downloadRes = await fetch(
        `/api/sanction-report/download?job_token=${encodeURIComponent(job_token)}&company_name=${encodeURIComponent(safeCompany)}`
      );
      if (!downloadRes.ok) {
        const msg = await downloadRes.json().then((d: any) => d?.error).catch(() => null);
        setDownloadError(msg ?? 'Failed to download the report.');
        return;
      }
      const blob = await downloadRes.blob();
      const disposition = downloadRes.headers.get('Content-Disposition') ?? '';
      const filenameMatch = disposition.match(/filename[^;=\n]*=\s*["']?([^"';\n]+)["']?/i);
      const filename = filenameMatch?.[1]?.trim()
        || `Sanction_Screening_${safeCompany}.pdf`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError('Network error — could not download report.');
    } finally {
      setIsDownloading(false);
      setDownloadStatus(null);
    }
  };

  /* ── Clear history ── */
  const clearHistory = () => {
    localStorage.removeItem(LS_KEY);
    setHistory([]);
    if (activeView === 'results') setActiveView('inbox');
  };

  /* ── Derived / pagination ── */
  const norm = rawResults ? normalize(rawResults, queryUsed) : null;
  const showDOB = (norm?.matches ?? []).some(m => m.dob && m.dob.trim().length > 0);
  const totalMatches = norm?.matches.length ?? 0;
  const totalPages   = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
  const displayed    = (norm?.matches ?? []).slice((currentPage-1)*PAGE_SIZE, currentPage*PAGE_SIZE);

  const riskBorderColor =
    norm?.riskLevel === 'HIGH'   ? '#dc2626'
    : norm?.riskLevel === 'MEDIUM' ? '#d97706'
    : '#16a34a';

  /* ── Render ── */
  return (
    <div className={s.screeningPage}>

      {/* ── Breadcrumb (fixed) ── */}
      <nav className={s.breadcrumb} aria-label="Breadcrumb">
        <Link href="/dashboard" className={s.breadcrumbLink}>Dashboard</Link>
        <span className={s.breadcrumbSep}>›</span>
        <span className={s.breadcrumbCurrent}>Entity Screening</span>
      </nav>

      {/* ═══════════════════════════════════════
          TOP BAR — always visible
          ═══════════════════════════════════════ */}
      <div className={s.topBar}>
        <div className={s.topBarLeft}>
          <h1 className={s.pageTitle}>Entity &amp; Organisation Screening</h1>
          <p className={s.pageSubtitle}>
            Screen individuals and entities across 13M+ global sanctions, PEP, and criminal records instantly.
          </p>
        </div>
        <div className={s.topBarRight}>
          <div className={s.searchTrigger} onClick={openPalette} role="button" tabIndex={0}
               onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') openPalette(); }}>
            <span className={s.searchTriggerIcon}>🔍</span>
            <span className={s.searchTriggerText}>Search any entity or individual...</span>
            <span className={s.searchTriggerHint}>Click to search</span>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════
          TAB BAR — Basic Screening / Entity Screening
          ═══════════════════════════════════════ */}
      <div className={s.bsTabBar} role="tablist">
        <button
          id="bs-tab"
          role="tab"
          aria-selected={activeTab === 'basic'}
          aria-controls="bs-panel"
          className={`${s.bsTab} ${activeTab === 'basic' ? s.bsTabActive : ''}`}
          onClick={() => setActiveTab('basic')}
        >
          Basic Screening
        </button>
        <button
          id="entity-tab"
          role="tab"
          aria-selected={activeTab === 'entity'}
          aria-controls="entity-panel"
          className={`${s.bsTab} ${activeTab === 'entity' ? s.bsTabActive : ''}`}
          onClick={() => setActiveTab('entity')}
        >
          Entity Screening
        </button>
      </div>

      {/* ═══════════════════════════════════════
          BASIC SCREENING PANEL
          ═══════════════════════════════════════ */}
      <div
        id="bs-panel"
        role="tabpanel"
        aria-labelledby="bs-tab"
        className={activeTab === 'basic' ? s.bsContent : s.bsContentHidden}
      >
        {/* ── Search card ── */}
        <div className={s.bsSearchCard}>
          <label htmlFor="bsInput" className={s.bsLabel}>Organisation name</label>
          <div className={s.bsInputRow}>
            <input
              id="bsInput"
              className={s.bsInput}
              type="text"
              placeholder="Enter organisation name (e.g. GLOBAL INDUSTRIAL CHEMICALS LIMITED)"
              value={bsQuery}
              onChange={e => { setBsQuery(e.target.value); if (bsValidation) setBsValidation(null); }}
              onKeyDown={e => { if (e.key === 'Enter') handleBsSearch(); }}
              disabled={bsStatus === 'loading'}
              autoComplete="off"
            />
            <button
              className={s.bsSearchBtn}
              onClick={handleBsSearch}
              disabled={bsStatus === 'loading' || !bsQuery.trim()}
              aria-label="Generate basic screening report"
            >
              {bsStatus === 'loading'
                ? <><span className={s.bsSpinner} /> Generating report&hellip;</>
                : 'Generate Report →'
              }
            </button>
          </div>
          {bsValidation && <p className={s.bsValidationError}>{bsValidation}</p>}
          {bsStatus !== 'loading' && (
            <p className={s.bsHelperText}>
              Returns company registration details, director &amp; DIN information,
              capital structure, and a due-diligence summary.
            </p>
          )}
        </div>

        {/* ── Success: inline PDF viewer ── */}
        {bsStatus === 'success' && bsPdfUrl && (
          <div className={s.bsResultCard}>
            <div className={s.bsResultHeader}>
              <h2 className={s.bsCompanyHeading}>{bsCompany}</h2>
              <button
                className={s.bsDownloadBtn}
                onClick={handleBsDownload}
                aria-label="Download PDF report"
              >
                &darr; Download PDF
              </button>
            </div>
            <iframe
              src={bsPdfUrl}
              className={s.bsPdfFrame}
              title="Basic Screening Report"
              aria-label="Basic screening PDF report"
            />
          </div>
        )}

        {/* ── Error ── */}
        {bsStatus === 'error' && (
          <div className={s.bsErrorCard}>
            <p className={s.bsErrorMsg}>
              {bsErrMsg ?? "Couldn't generate the report. Please try again."}
            </p>
            <button className={s.bsRetryBtn} onClick={handleBsSearch}>
              &circlearrowleft; Retry
            </button>
          </div>
        )}

        {/* ── Not found ── */}
        {bsStatus === 'not-found' && (
          <div className={s.bsNotFoundCard}>
            <p className={s.bsNotFoundMsg}>
              No details found for &ldquo;{bsCompany}&rdquo;. Please check the name and try again.
            </p>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════
          ENTITY SCREENING PANEL — existing mainContent
          ═══════════════════════════════════════ */}
      <div
        id="entity-panel"
        role="tabpanel"
        aria-labelledby="entity-tab"
        className={activeTab === 'entity' ? s.mainContent : s.mainContentHidden}
      >

        {/* ── VIEW 1: INBOX ── */}
        <div className={activeView === 'inbox' ? s.inboxView : s.inboxViewHidden}
             aria-hidden={activeView !== 'inbox'}>
          <div className={s.inboxHeader}>
            <div className={s.inboxHeaderLeft}>
              <h2 className={s.inboxTitle}>Recent Screenings</h2>
              {mounted && (
                <span className={s.inboxCount}>
                  {history.length} screening{history.length === 1 ? '' : 's'} this session
                </span>
              )}
            </div>
            {mounted && history.length > 0 && (
              <button className={s.clearHistoryBtn} onClick={clearHistory}>Clear History</button>
            )}
          </div>

          {!mounted ? null : history.length === 0 ? (
            /* Empty state */
            <div className={s.emptyInbox}>
              <div className={s.emptyInboxIcon}>🔍</div>
              <h3>No screenings yet</h3>
              <p>
                Search for any individual or organisation to begin.
                Your screening history will appear here.
              </p>
              <div className={s.exampleChips}>
                {['Nirav Modi', 'Goldman Sachs', 'Vijay Mallya'].map(name => (
                  <span key={name} className={s.chip}
                        onClick={() => prefillAndOpen(name)} role="button" tabIndex={0}
                        onKeyDown={e => { if (e.key === 'Enter') prefillAndOpen(name); }}>
                    Try: {name}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            /* History table */
            <div className={s.historyTable}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Entity / Individual</th>
                    <th>Risk Level</th>
                    <th>Matches</th>
                    <th>Screened At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry, i) => (
                    <tr key={entry.id ?? i} onClick={() => viewResults(entry)} className={s.historyRow}>
                      <td className={s.cellMuted}>{i + 1}</td>
                      <td className={s.historyQuery}>{entry.query}</td>
                      <td>
                        <span className={`${s.riskBadge} ${
                          entry.riskLevel === 'HIGH'   ? s.riskHigh
                          : entry.riskLevel === 'MEDIUM' ? s.riskMedium
                          : s.riskLow
                        }`}>{entry.riskLevel}</span>
                      </td>
                      <td>{entry.matchCount} matches</td>
                      <td className={s.cellMuted}>{formatTime(entry.timestamp)}</td>
                      <td onClick={e => e.stopPropagation()} className={s.actionCell}>
                        {entry.fullResults && (
                          <button className={s.viewReportBtn}
                                  onClick={() => viewResults(entry)}>View Report</button>
                        )}
                        <button className={s.reScreenBtn}
                                onClick={() => prefillAndOpen(entry.query)}>Re-screen</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── VIEW 3: RESULTS ── */}
        <div className={activeView === 'results' ? s.resultsView : s.resultsViewHidden}
             aria-hidden={activeView !== 'results'}>
          {norm && (
            <>
              {/* Results header */}
              <div className={s.resultsViewHeader}>
                <button className={s.backToInbox} onClick={backToInbox}>
                  ← Back to Screenings
                </button>
                <div className={s.resultsSummaryBar}
                     style={{ borderLeft: `4px solid ${riskBorderColor}` }}>
                  <div className={s.resultsSummaryLeft}>
                    <h2 className={s.resultsEntityName}>{norm.queriedName}</h2>
                    <span className={s.resultsMetaLine}>
                      {norm.total} match{norm.total === 1 ? '' : 'es'} found
                      {' · '}Screened in {norm.timeSec}
                    </span>
                  </div>
                  <div className={s.resultsSummaryRight}>
                    <span className={`${s.riskBadgeXL} ${
                      norm.riskLevel === 'HIGH'   ? s.riskBadgeXLHigh
                      : norm.riskLevel === 'MEDIUM' ? s.riskBadgeXLMedium
                      : s.riskBadgeXLLow
                    }`}>{norm.riskLevel} RISK</span>
                    <button
                      className={s.downloadReportBtn}
                      onClick={handleDownloadReport}
                      disabled={isDownloading}
                    >
                      {isDownloading
                        ? <><span className={s.downloadSpinner} />{downloadStatus ?? 'Generating…'}</>
                        : <>↓ Download Report</>
                      }
                    </button>
                    <button className={s.newSearchBtn} onClick={openPalette}>+ New Search</button>
                  </div>
                </div>
                {downloadError && (
                  <p className={s.downloadError}>⚠ {downloadError}</p>
                )}
              </div>

              {/* FATF flag */}
              {norm.fatf && (
                <div className={s.fatfBanner}>
                  ⚠️ FATF Jurisdiction Flag: <strong>{norm.fatf}</strong>
                </div>
              )}

              {/* Results table */}
              {norm.matches.length > 0 ? (
                <>
                  <div className={s.resultsTableWrap}>
                    <table className={s.resultsTable}>
                      <thead>
                        <tr>
                          <th>#</th><th>Name</th><th>Source Agency</th><th>Source List</th>
                          {showDOB && <th>DOB</th>}
                          <th>Similarity</th><th>Risk Category</th>
                          <th className={s.stickyRight}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayed.map((m, i) => {
                          const c = m.risk_category;
                          const rowCls =
                            c === 'criminal' || c.includes('sanction') ? s.rowDanger
                            : c === 'informational' ? s.rowInfo
                            : c === 'pep' ? s.rowPep
                            : '';
                          return (
                            <tr key={(currentPage-1)*PAGE_SIZE+i} className={rowCls}>
                              <td className={s.cellMuted}>{(currentPage-1)*PAGE_SIZE+i+1}</td>
                              <td className={s.cellName}>{m.name}</td>
                              <td>{m.source_agency}</td>
                              <td>{m.source_list}</td>
                              {showDOB && <td className={s.cellMuted}>{m.dob || '—'}</td>}
                              <td><SimCell value={m.similarity} /></td>
                              <td><RiskBadge category={m.risk_category} /></td>
                              <td className={s.stickyRight}>
                                {m.detail_page_url ? (
                                  <a
                                    href={m.detail_page_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={s.viewBtn}
                                  >
                                    View Source
                                  </a>
                                ) : (
                                  <span className={s.viewBtnDisabled}>N/A</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {totalPages > 1 && (
                    <div className={s.pagination}>
                      <button className={s.pageBtn}
                              onClick={() => setCurrentPage(p => Math.max(1, p-1))}
                              disabled={currentPage === 1}>← Prev</button>
                      <span className={s.pageInfo}>Page {currentPage} of {totalPages}</span>
                      <button className={s.pageBtn}
                              onClick={() => setCurrentPage(p => Math.min(totalPages, p+1))}
                              disabled={currentPage === totalPages}>Next →</button>
                    </div>
                  )}
                </>
              ) : (
                <div className={s.noMatches}>✓ No matches found. This entity appears clear.</div>
              )}

              {/* ODI */}
              <div className={s.odiCard}>
                <h3 className={s.odiTitle}>ODI Cross Reference</h3>
                {norm.odi?.found ? (
                  <>
                    <div className={s.odiSummary}>
                      {norm.odi.total_investments != null && (
                        <span><strong>{norm.odi.total_investments}</strong> investment{norm.odi.total_investments === 1 ? '' : 's'}</span>
                      )}
                      {norm.odi.total_usd_mn != null && (
                        <span><strong>${norm.odi.total_usd_mn}M</strong></span>
                      )}
                      {Array.isArray(norm.odi.countries) && norm.odi.countries.length > 0 && (
                        <span>{norm.odi.countries.join(', ')}</span>
                      )}
                    </div>
                    {(Array.isArray(norm.odi.top_investments) ? norm.odi.top_investments : []).map((inv: any, i: number) => (
                      <div key={i} className={s.odiItem}>
                        <strong>{inv.indian_party ?? '—'}</strong>
                        {inv.jv_wos_name ? ` → ${inv.jv_wos_name}` : ''}
                        {inv.country ? ` · ${inv.country}` : ''}
                        {inv.total_usd_mn != null ? ` · $${inv.total_usd_mn}M` : ''}
                        {inv.period_from ? ` · from ${inv.period_from}` : ''}
                      </div>
                    ))}
                  </>
                ) : (
                  <p className={s.odiEmpty}>ℹ️ No ODI cross-reference data found for this entity.</p>
                )}
              </div>
            </>
          )}
        </div>

      </div>{/* /entity-panel */}

      {/* ═══════════════════════════════════════
          COMMAND PALETTE — VIEW 2
          ═══════════════════════════════════════ */}
      <div
        className={`${s.paletteOverlay} ${paletteOpen ? s.paletteOverlayOpen : ''}`}
        onClick={closePalette}
        aria-hidden={!paletteOpen}
      >
        <div
          className={`${s.palette} ${paletteOpen ? s.paletteOpen : ''}`}
          onClick={e => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="Search entities"
        >
          {/* Palette header */}
          <div className={s.paletteHeader}>
            <span className={s.paletteLogoMark}>🔍</span>
            <h3 className={s.paletteTitle}>Screen Entity or Individual</h3>
            <button className={s.paletteClose} onClick={closePalette} aria-label="Close">✕</button>
          </div>

          {/* Search input */}
          <div className={s.paletteInputRow}>
            <span className={s.paletteInputIcon}>🏢</span>
            <input
              ref={inputRef}
              className={s.paletteInput}
              type="text"
              placeholder="e.g. Goldman Sachs, Nirav Modi, Vijay Mallya..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSearch(); }}
              disabled={isLoading}
              autoComplete="off"
            />
            {query && !isLoading && (
              <button className={s.clearInputBtn} onClick={() => setQuery('')} aria-label="Clear">✕</button>
            )}
          </div>

          {/* Example chips — only when query empty and not loading */}
          {!query && !isLoading && !error && (
            <div className={s.paletteExamples}>
              <p className={s.paletteExamplesLabel}>Suggested searches</p>
              <div className={s.paletteChips}>
                {['Nirav Modi', 'Goldman Sachs', 'Vijay Mallya'].map(name => (
                  <span key={name} className={s.paletteChip}
                        onClick={() => { setQuery(name); setTimeout(() => inputRef.current?.focus(), 10); }}
                        role="button" tabIndex={0}
                        onKeyDown={e => { if (e.key === 'Enter') { setQuery(name); inputRef.current?.focus(); } }}>
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Loading state */}
          {isLoading && (
            <div className={s.paletteLoading}>
              <div className={s.paletteSpinner} />
              <div className={s.paletteLoadingText}>
                <p className={s.paletteLoadingTitle}>Screening in progress...</p>
                <p className={s.paletteLoadingSubtitle}>
                  Checking across 13M+ records from global sanctions, Interpol, PEP databases and more
                </p>
              </div>
            </div>
          )}

          {/* Error state */}
          {error && !isLoading && (
            <div className={s.paletteError}>
              <span>⚠️ Screening failed. Please check your connection and try again.</span>
              <button onClick={handleSearch} className={s.paletteRetryBtn}>↺ Retry</button>
            </div>
          )}

          {/* Footer */}
          <div className={s.paletteFooter}>
            <span className={s.paletteFooterHint}>Press Enter or click Screen Now to search</span>
            <button
              className={s.paletteScreenBtn}
              onClick={handleSearch}
              disabled={!query.trim() || isLoading}
            >
              {isLoading ? 'Screening...' : 'Screen Now →'}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
