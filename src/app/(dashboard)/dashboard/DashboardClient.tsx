'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { saveUserSession } from '@/hooks/useUserSession';
import { loadAuditHistory } from '@/components/AuditTrail/AuditTrail';
import s from './Dashboard.module.css';

/* ─── Time of day greeting ──────────────────────────────────── */
function getTimeOfDay(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

/* ─── Relative time ─────────────────────────────────────────── */
function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* ─── Particle network (light bg, subtle gold) ──────────────── */
type Dot = { x: number; y: number; vx: number; vy: number; r: number; a: number };

function useHeroParticles(ref: React.RefObject<HTMLCanvasElement>) {
  const raf  = useRef(0);
  const dots = useRef<Dot[]>([]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const parent = cv.parentElement!;
    const init = () => {
      cv.width = parent.clientWidth;
      cv.height = parent.clientHeight;
      const n = Math.min(Math.floor((cv.width * cv.height) / 22_000), 40);
      dots.current = Array.from({ length: n }, () => ({
        x: Math.random() * cv.width, y: Math.random() * cv.height,
        vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
        r: Math.random() * 1.2 + 0.3, a: Math.random() * 0.22 + 0.06,
      }));
    };
    init();
    window.addEventListener('resize', init);
    const LINK = 110;
    const tick = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      const p = dots.current;
      for (const d of p) {
        d.x += d.vx; d.y += d.vy;
        if (d.x < 0 || d.x > cv.width)  d.vx *= -1;
        if (d.y < 0 || d.y > cv.height) d.vy *= -1;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(201,168,76,${d.a * 0.3})`;
        ctx.fill();
      }
      for (let i = 0; i < p.length; i++) {
        for (let j = i + 1; j < p.length; j++) {
          const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < LINK) {
            ctx.beginPath();
            ctx.moveTo(p[i].x, p[i].y);
            ctx.lineTo(p[j].x, p[j].y);
            ctx.strokeStyle = `rgba(201,168,76,${(1 - dist / LINK) * 0.08})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      raf.current = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener('resize', init); };
  }, [ref]);
}

/* ─── Product card data ─────────────────────────────────────── */
const PRODUCTS = [
  { id: 'screening', icon: '🔍', name: 'Basic Screening',
    desc: 'Instantly access company registration details, director and DIN information, capital structure, and generate a due diligence summary report for any entity in seconds.',
    active: true, href: '/dashboard/basic-screening' },
  { id: 'sanction', icon: '🛡️', name: 'Sanction Screening',
    desc: 'Screen individuals and entities in real-time against 2,000+ global sanction lists including OFAC, UN, HMT, DFAT and more with configurable risk thresholds and instant alerts.',
    active: true, href: '/dashboard/screening' },
  { id: 'pep', icon: '👤', name: 'PEP Screening',
    desc: 'Identify Politically Exposed Persons across 1,000+ government and regulatory sources. Covers all PEP levels including relatives, associates and RBI / SEBI / PMLA workflows.',
    active: true, href: '/dashboard/pep-screening' },
  { id: 'adverse', icon: '📰', name: 'Adverse Media Coverage',
    desc: 'Surface reputational and regulatory risk by scanning 700+ financial and regulatory sources for adverse signals — fraud, litigation, insolvency — with severity classification.',
    active: true, href: '/dashboard/adverse-media' },
  { id: 'aml-report', icon: '📋', name: 'AML Report',
    desc: 'Compile sanction, PEP, adverse media and director integrity checks into a single audit-ready AML due diligence report with an overall risk verdict.',
    active: true, href: '/dashboard/aml-report' },
];

/* ─── Props ─────────────────────────────────────────────────── */
interface Props {
  userName: string;
  userRole: string;
  userCompany: string;
}

export default function DashboardClient({ userName, userRole, userCompany }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useHeroParticles(canvasRef);

  /* Quick stats from localStorage audit history */
  const [stats, setStats] = useState({
    total: 0,
    highRisk: 0,
    lastTs: null as number | null,
    riskDist: { high: 0, medium: 0, low: 0 },
  });

  useEffect(() => {
    /* Save session so DashboardNav can read user info */
    saveUserSession({ name: userName, role: userRole, company: userCompany });

    /* Hide root site footer */
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';

    /* Compute quick stats */
    const history = loadAuditHistory();
    const highRisk = history.filter((e) => e.riskLevel === 'HIGH').length;
    const lastTs = history[0]?.timestamp ?? null;
    const high   = history.filter((e) => e.riskLevel === 'HIGH').length;
    const medium = history.filter((e) => e.riskLevel === 'MEDIUM').length;
    const low    = history.filter((e) => e.riskLevel === 'LOW').length;
    setStats({ total: history.length, highRisk, lastTs, riskDist: { high, medium, low } });

    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, [userName, userRole, userCompany]);

  /* Display name = company || firstName */
  const displayName = userCompany || userName.split(' ')[0] || userName;
  const greeting    = getTimeOfDay();

  return (
    <div className={s.page}>

      {/* ── SECTION 1 — Hero (two-column) ── */}
      <section className={s.hero}>
        <canvas ref={canvasRef} className={s.heroCanvas} aria-hidden="true" />
        <div className={s.heroRow}>

          {/* Left: greeting */}
          <div className={s.heroLeft}>
            <p className={s.greetingLabel}>{greeting},</p>
            <h2 className={s.greetingName}>
              <span className={s.nameGold}>{displayName}</span>
              <span className={s.wave}> 👋</span>
            </h2>
            <p className={s.greetingSubtitle}>
              Your AI-powered compliance command centre is ready.
              Stay ahead of financial crime with real-time intelligence.
            </p>
            <div className={s.goldUnderline} />
          </div>

          {/* Right: quick stat cards */}
          <div className={s.heroRight}>
            <div className={s.statCard}>
              <span className={s.statIcon}>🔍</span>
              <span className={s.statValue}>{stats.total || '—'}</span>
              <span className={s.statLabel}>Total Screenings</span>
            </div>
            <div className={s.statCard}>
              <span className={s.statIcon}>⚠️</span>
              <span
                className={s.statValue}
                style={{ color: stats.highRisk > 0 ? '#dc2626' : '#16a34a' }}
              >
                {stats.total > 0 ? stats.highRisk : '—'}
              </span>
              <span className={s.statLabel}>High Risk Flagged</span>
            </div>
            <div className={s.statCard}>
              <span className={s.statIcon}>🕐</span>
              <span className={s.statValue} style={{ fontSize: stats.lastTs ? '16px' : '13px' }}>
                {stats.lastTs ? timeAgo(stats.lastTs) : 'None yet'}
              </span>
              <span className={s.statLabel}>Last Screened</span>
            </div>
          </div>

        </div>
      </section>

      {/* ── SECTION 1.5 — First-time empty state ── */}
      {stats.total === 0 && (
        <div className={s.emptyState}>
          <span className={s.emptyIcon}>🚀</span>
          <h3 className={s.emptyTitle}>Welcome to your compliance dashboard</h3>
          <p className={s.emptyDesc}>
            Run your first screening to see risk stats, history, and analytics here.
          </p>
          <Link href="/dashboard/screening" className={s.emptyBtn}>
            Start Screening →
          </Link>
        </div>
      )}

      {/* ── SECTION 2 — Compliance Modules ── */}
      <section className={s.modulesSection}>
        <div className={s.modulesLabel}>
          <div className={s.labelAccent} aria-hidden="true" />
          <span>Compliance Modules</span>
          <div className={s.labelLine} aria-hidden="true" />
        </div>

        <div className={s.cardsGrid}>
          {PRODUCTS.map((p) => {
            const { high, medium } = stats.riskDist;
            const highPct   = stats.total > 0 ? Math.round((high   / stats.total) * 100) : 0;
            const mediumPct = stats.total > 0 ? Math.round((medium / stats.total) * 100) : 0;
            const lowPct    = 100 - highPct - mediumPct;

            const cardContent = (
              <>
                <span className={s.cardIcon}>{p.icon}</span>
                <span className={`${s.badge} ${p.active ? s.badgeActive : s.badgeSoon}`}>
                  {p.active ? 'Active' : 'Coming Soon'}
                </span>
                <h3 className={s.cardName}>{p.name}</h3>
                <p className={s.cardDesc}>{p.desc}</p>
                {p.id === 'screening' && stats.total > 0 && (
                  <div className={s.cardReveal}>
                    <p className={s.revealTitle}>Risk Distribution ({stats.total} screenings)</p>
                    <div className={s.riskBar}>
                      {highPct   > 0 && <div className={`${s.seg} ${s.segRed}`}   style={{ width: `${highPct}%` }} />}
                      {mediumPct > 0 && <div className={`${s.seg} ${s.segAmber}`} style={{ width: `${mediumPct}%` }} />}
                      {lowPct    > 0 && <div className={`${s.seg} ${s.segGreen}`} style={{ width: `${lowPct}%` }} />}
                    </div>
                    <div className={s.riskLegend}>
                      <span><i className={`${s.dot} ${s.dotRed}`}   />{highPct}% High</span>
                      <span><i className={`${s.dot} ${s.dotAmber}`} />{mediumPct}% Medium</span>
                      <span><i className={`${s.dot} ${s.dotGreen}`} />{lowPct}% Low</span>
                    </div>
                  </div>
                )}
              </>
            );

            return p.active && p.href ? (
              <Link key={p.id} href={p.href} className={s.cardActive}>
                {cardContent}
              </Link>
            ) : (
              <article key={p.id} className={s.cardSoon} aria-disabled="true">
                {cardContent}
              </article>
            );
          })}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className={s.footer}>
        <div className={s.footerInner}>
          <span className={s.footerCopy}>© 2026 Resurgent India Pvt Ltd. All rights reserved.</span>
          <Link href="/privacy-policy" className={s.footerLink}>Privacy Policy</Link>
          <span className={s.footerSep}>·</span>
          <Link href="/terms" className={s.footerLink}>Terms of Service</Link>
          <span className={s.footerSep}>·</span>
          <Link href="/contact-us" className={s.footerLink}>Contact Us</Link>
        </div>
      </footer>
    </div>
  );
}
