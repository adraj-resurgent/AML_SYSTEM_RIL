import type { Metadata } from 'next';
import styles from '@/features/legal/LegalPage.module.css';

export const metadata: Metadata = {
  title: 'Security — Resurgent India AML Platform',
  description:
    "All data hosted in India on AWS Mumbai. TLS 1.3, AES-256, RBAC, MFA, 5-year audit logs. RBI, PMLA, and DPDPA compliant.",
};

export default function SecurityPage() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>Security &amp; Data Protection</h1>
          <p className={styles.heroSubtext}>
            We handle sensitive compliance data on behalf of regulated financial institutions. Security
            is built into every layer of our platform.
          </p>
        </div>
      </section>

      <section className={styles.body}>
        <div className={styles.container}>
          {/* 1 */}
          <div className={styles.section}>
            <h2>Your data stays in India</h2>
            <p>
              All customer data is hosted exclusively on AWS Mumbai (ap-south-1) region servers. Data
              does not leave Indian territory. This meets the data localisation requirements under the
              Digital Personal Data Protection Act 2023 and RBI&apos;s data storage norms for Indian
              financial institutions.
            </p>
          </div>

          {/* 2 */}
          <div className={styles.section}>
            <h2>Encrypted end-to-end</h2>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>All data in transit: TLS 1.3 encryption</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>All data at rest: AES-256 encryption</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Database credentials and API keys managed via environment secrets, never in code</span></li>
            </ul>
          </div>

          {/* 3 */}
          <div className={styles.section}>
            <h2>Strict access controls</h2>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Role-based access control (RBAC) — each user sees only what they need</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Multi-factor authentication (MFA) enforced for all platform accounts</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>All access events logged with timestamp, user ID, and action</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Audit logs retained for 5 years (meets PMLA record-keeping requirements)</span></li>
            </ul>
          </div>

          {/* 4 */}
          <div className={styles.section}>
            <h2>Built for Indian regulatory compliance</h2>
            <ul className={styles.list}>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>Digital Personal Data Protection Act 2023 (DPDPA)</span></li>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>IT Act 2000 and IT (Amendment) Act 2008</span></li>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>RBI Master Direction on IT Framework for NBFCs</span></li>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>PMLA 2002 — 5-year data retention for screening records</span></li>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>ISO 9001:2015 — Resurgent India Limited is ISO certified</span></li>
            </ul>
          </div>

          {/* 5 */}
          <div className={styles.section}>
            <h2>Certifications</h2>
            <ul className={styles.list}>
              <li><span className={styles.check} aria-hidden="true">✓</span><span>ISO 9001:2015 — Resurgent India Limited</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>ISO 27001 certification in progress</span></li>
            </ul>
          </div>

          {/* 6 */}
          <div className={styles.section}>
            <h2>Report a security issue</h2>
            <p className={styles.contactLine}>
              <strong>Email:</strong>{' '}
              <a href="mailto:security@resurgentindia.com">security@resurgentindia.com</a>
            </p>
            <p>We acknowledge all reports within 24 hours.</p>
            <p>Critical issues resolved within 72 hours.</p>
          </div>
        </div>
      </section>
    </>
  );
}
