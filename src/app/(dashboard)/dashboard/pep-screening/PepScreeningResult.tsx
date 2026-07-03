// src/app/(dashboard)/dashboard/pep-screening/PepScreeningResult.tsx
'use client';

import { useState } from 'react';
import type { PepScreeningResult as ResultType, PepCheckRecord } from '@/lib/prescreening/types';
import { PEP_TYPE_LABELS } from '@/lib/prescreening/screening';
import s from './PepScreening.module.css';

// ── Helpers ──────────────────────────────────────────────────────────────────

function statusClass(status?: string): string {
  const v = (status ?? '').toLowerCase();
  if (v === 'red')   return s.statusRed;
  if (v === 'amber') return s.statusAmber;
  if (v === 'green') return s.statusGreen;
  return s.statusNeutral;
}

function safeHostname(src: string): string {
  try { return new URL(src).hostname; } catch { return src; }
}

function splitSources(raw?: string): string[] {
  if (!raw) return [];
  return [...new Set(raw.split('|').map(str => str.trim()).filter(Boolean))];
}

function buildAliasLabel(hit: PepCheckRecord): string {
  const parts = [hit.Alias, hit['Derived Aliases']].filter(Boolean);
  return parts.join(' · ') || '—';
}

// ── Photo with fallback ──────────────────────────────────────────────────────
function HitPhoto({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <div className={s.hitPhotoFallback} aria-hidden="true">👤</div>;
  }
  return (
    <img
      src={url}
      alt="PEP photo"
      className={s.hitPhoto}
      onError={() => setFailed(true)}
    />
  );
}

// ── Single hit card ──────────────────────────────────────────────────────────
function HitCard({ hit, index }: { hit: PepCheckRecord; index: number }) {
  const sources = splitSources(hit['Source Link']);
  const confidence = hit.composite_score ?? hit.per_score;

  return (
    <div className={s.hitCard} role="region" aria-label={`PEP Match ${index + 1}`}>
      <div className={s.hitCardHeader}>
        <HitPhoto url={hit['Image URL']} />
        <div>
          <h3 className={s.hitName}>{hit.full_name || '—'}</h3>
          <p className={s.hitAliases}>Also known as: {buildAliasLabel(hit)}</p>
        </div>
        {hit.match_status && (
          <span className={`${s.statusBadge} ${statusClass(hit.match_status)}`} style={{ marginLeft: 'auto' }}>
            {hit.match_status}
          </span>
        )}
      </div>

      <div className={s.hitBody}>
        {hit.DOB && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Date of Birth</span>
            <span className={s.hitFieldValue}>{hit.DOB}</span>
          </div>
        )}
        {hit.Gender && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Gender</span>
            <span className={s.hitFieldValue}>{hit.Gender}</span>
          </div>
        )}
        {hit.country_name && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Country</span>
            <span className={s.hitFieldValue}>{hit.country_name}</span>
          </div>
        )}
        {hit.Pep_Type && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>PEP Type</span>
            <span className={s.hitFieldValue}>
              {PEP_TYPE_LABELS[hit.Pep_Type] ?? hit.Pep_Type}
            </span>
          </div>
        )}
        {hit['PEP Category'] && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Category</span>
            <span className={s.hitFieldValue}>{hit['PEP Category']}</span>
          </div>
        )}
        {hit['PEP Status'] && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Status</span>
            <span className={s.hitFieldValue}>{hit['PEP Status']}</span>
          </div>
        )}
        {confidence && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Match Confidence</span>
            <span className={s.hitFieldValue}>
              <span className={s.hitConfidence}>{confidence}</span>
            </span>
          </div>
        )}
        {hit.timestamp && (
          <div className={s.hitField}>
            <span className={s.hitFieldLabel}>Screened At</span>
            <span className={s.hitFieldValue}>{hit.timestamp}</span>
          </div>
        )}

        {/* Associations — full width */}
        {hit.Associations && hit.Associations.length > 0 && (
          <div className={`${s.hitField} ${s.hitFieldFull}`}>
            <span className={s.hitFieldLabel}>Linked PEPs</span>
            <div className={s.associationList}>
              {hit.Associations.map((assoc, i) => (
                <div key={i} className={s.associationItem}>
                  <div className={s.assocName}>{assoc.Name}</div>
                  <div className={s.assocMeta}>
                    {assoc['Position Description']}
                    {assoc.Timeline ? ` · ${assoc.Timeline}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Source links — full width */}
        {sources.length > 0 && (
          <div className={`${s.hitField} ${s.hitFieldFull}`}>
            <span className={s.hitFieldLabel}>Sources</span>
            <div className={s.sourceLinks}>
              {sources.map((src, i) => (
                <a key={i} href={src} className={s.sourceLink} target="_blank" rel="noopener noreferrer">
                  ↗ {safeHostname(src)}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Download handler ─────────────────────────────────────────────────────────
async function generateClientPdf(result: ResultType): Promise<void> {
  // Dynamic import keeps jsPDF out of the initial bundle.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const entityName = result.caseOutcome?.Name ?? 'Entity';
  const caseId     = result.caseOutcome?.CaseId ?? 'Report';
  const now        = new Date().toLocaleString('en-IN');

  // ── Header ──
  doc.setFontSize(18);
  doc.setTextColor(26, 35, 64); // #1a2340
  doc.text('PEP Screening Report', 20, 22);

  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(`Generated: ${now}`, 20, 30);
  doc.text(`Customer ID: ${result.customerId}`, 20, 36);

  // ── Case outcome ──
  if (result.caseOutcome) {
    const co = result.caseOutcome;
    doc.setFontSize(13);
    doc.setTextColor(26, 35, 64);
    doc.text('Case Summary', 20, 48);

    doc.setFontSize(10);
    doc.setTextColor(55, 65, 81);
    doc.text(`Case ID: ${co.CaseId}`, 20, 55);
    doc.text(`Entity: ${co.Name}`, 20, 61);
    doc.text(`Score: ${co.Score}`, 20, 67);
    doc.text(`Status: ${co.Status}`, 20, 73);
    doc.text(`Entity ID: ${co.EntityId}`, 20, 79);
  }

  // ── Hits ──
  let y = 92;
  result.hits.forEach((hit, i) => {
    if (y > 260) { doc.addPage(); y = 20; }
    doc.setFontSize(12);
    doc.setTextColor(26, 35, 64);
    doc.text(`Match ${i + 1}: ${hit.full_name ?? '—'}`, 20, y); y += 8;

    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    if (hit.Alias)        { doc.text(`Alias: ${hit.Alias}`, 20, y); y += 6; }
    if (hit.DOB)          { doc.text(`DOB: ${hit.DOB}`, 20, y); y += 6; }
    if (hit.country_name) { doc.text(`Country: ${hit.country_name}`, 20, y); y += 6; }
    if (hit.Pep_Type)     { doc.text(`PEP Type: ${PEP_TYPE_LABELS[hit.Pep_Type] ?? hit.Pep_Type}`, 20, y); y += 6; }
    if (hit.match_status) { doc.text(`Risk Status: ${hit.match_status}`, 20, y); y += 6; }
    if (hit.composite_score) { doc.text(`Confidence: ${hit.composite_score}`, 20, y); y += 6; }

    if (hit.Associations?.length) {
      doc.text('Linked PEPs:', 20, y); y += 5;
      hit.Associations.forEach(a => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(`  - ${a.Name}: ${a['Position Description']}`, 20, y); y += 5;
      });
    }
    y += 4;
  });

  doc.save(`PEP-Screening-${entityName.replace(/\s+/g, '-')}-${caseId}.pdf`);
}

// ── Main result component ────────────────────────────────────────────────────
interface Props {
  result: ResultType;
  onReset: () => void;
}

export function PepScreeningResultView({ result, onReset }: Props) {
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      if (result.pdfUrl) {
        // Proxy route: server fetches the upstream PDF and streams it back.
        const proxyUrl = `/api/pep-screening/report?url=${encodeURIComponent(result.pdfUrl)}`;
        const link = document.createElement('a');
        link.href = proxyUrl;
        link.download = 'PEP-Screening-Report.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        // Client-side PDF generation (pdfUrl was "NA").
        await generateClientPdf(result);
      }
    } finally {
      setDownloading(false);
    }
  }

  // ── No-match state ──
  if (result.hitCount === 0) {
    return (
      <div className={s.resultWrapper}>
        <div className={s.noMatchCard}>
          <div className={s.noMatchIcon}>✅</div>
          <h2 className={s.noMatchTitle}>No PEP matches found</h2>
          <p className={s.noMatchSubtitle}>
            <strong>{result.caseOutcome?.Name ?? 'The entity'}</strong> does not appear in any PEP database records.
          </p>
          {result.caseOutcome?.CaseId && (
            <p className={s.noMatchMeta}>Case ID: {result.caseOutcome.CaseId}</p>
          )}
        </div>
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <button className={s.successBtn} onClick={onReset}>← Screen Another Entity</button>
        </div>
      </div>
    );
  }

  // ── Hit-found state ──
  const co = result.caseOutcome;
  return (
    <div className={s.resultWrapper}>

      {/* Case-level header */}
      {co && (
        <div className={s.caseHeader}>
          <h2 className={s.caseHeaderTitle}>
            {co.Name} — PEP Match Found
          </h2>
          <div className={s.caseMeta}>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Case ID</span>
              <span className={s.caseMetaValue}>{co.CaseId}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Score</span>
              <span className={s.caseMetaValue}>{co.Score}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Entity ID</span>
              <span className={s.caseMetaValue}>{co.EntityId}</span>
            </span>
            <span className={s.caseMetaItem}>
              <span className={s.caseMetaLabel}>Application Status</span>
              <span className={s.caseMetaValue}>{co.CompositeApplicationStatus}</span>
            </span>
          </div>
          <span className={`${s.statusBadge} ${statusClass(co.Status)}`}>
            ● {co.Status}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className={s.resultActions}>
        <button
          className={s.downloadBtn}
          onClick={handleDownload}
          disabled={downloading}
        >
          {downloading ? '⏳ Generating…' : '⬇ Download Report'}
        </button>
        <button className={s.successBtn} onClick={onReset}>← Screen Another Entity</button>
      </div>

      {/* Hit count label */}
      <p className={s.resultSection}>
        {result.hitCount} PEP {result.hitCount === 1 ? 'Match' : 'Matches'} Found
      </p>

      {/* Hit cards */}
      {result.hits.map((hit, i) => (
        <HitCard key={i} hit={hit} index={i} />
      ))}
    </div>
  );
}
