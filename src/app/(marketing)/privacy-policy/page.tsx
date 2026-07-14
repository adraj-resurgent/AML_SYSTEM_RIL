import type { Metadata } from 'next';
import styles from '@/features/legal/LegalPage.module.css';

export const metadata: Metadata = {
  title: 'Privacy Policy — Resurgent India AML Platform',
  description:
    'How Resurgent India collects, uses, and protects your data. All data hosted in India. DPDPA and PMLA compliant.',
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>Privacy Policy</h1>
          <span className={styles.updated}>Last updated: June 2025</span>
        </div>
      </section>

      <section className={styles.body}>
        <div className={styles.container}>
          {/* 1 */}
          <div className={styles.section}>
            <h2>1. Who we are</h2>
            <p>
              Resurgent India Limited (&ldquo;Resurgent India&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;,
              &ldquo;our&rdquo;) operates the AML/CFT compliance platform available at this website.
              Resurgent India Limited is a SEBI registered Category I Merchant Bank and ISO 9001:2015
              certified company with its registered office at Unit 903-906, 9th Floor, Tower C, Unitech
              Business Zone, Nirvana Country, Sector 50, Gurugram 122018, Haryana, India.
            </p>
          </div>

          {/* 2 */}
          <div className={styles.section}>
            <h2>2. What data we collect</h2>
            <ul className={styles.list}>
              <li>
                <span className={styles.dot} aria-hidden="true" />
                <span>
                  <strong>a) Account data:</strong> name, email address, company name, phone number,
                  designation collected when you register or contact us.
                </span>
              </li>
              <li>
                <span className={styles.dot} aria-hidden="true" />
                <span>
                  <strong>b) Customer screening data:</strong> names, entity names, and identifiers you
                  submit for AML/PEP/sanction screening. Used solely to run screening checks on your
                  behalf. Not stored beyond the period required for audit trails.
                </span>
              </li>
              <li>
                <span className={styles.dot} aria-hidden="true" />
                <span>
                  <strong>c) Usage data:</strong> pages visited, features used, session duration, IP
                  address, browser type — collected automatically for product improvement and security.
                </span>
              </li>
              <li>
                <span className={styles.dot} aria-hidden="true" />
                <span>
                  <strong>d) Communication data:</strong> emails, form submissions, and support requests
                  you send us.
                </span>
              </li>
            </ul>
          </div>

          {/* 3 */}
          <div className={styles.section}>
            <h2>3. How we use your data</h2>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Provide and operate the AML compliance platform</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Run screening queries against our databases on your behalf</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Generate compliance reports and audit trails for your records</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Respond to your enquiries and provide support</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Send product updates and regulatory alerts (unsubscribe anytime)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Improve our platform based on usage patterns</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Comply with our own legal and regulatory obligations</span></li>
            </ul>
            <p>
              We do <strong>NOT</strong> sell your data to third parties. We do <strong>NOT</strong> use
              your customer screening data for any purpose other than running the screening you request.
            </p>
          </div>

          {/* 4 */}
          <div className={styles.section}>
            <h2>4. Data storage and security</h2>
            <p>
              All data is stored on servers located in India (AWS Mumbai / ap-south-1 region). Data does
              not leave Indian territory except where required by the specific international screening
              databases we query (e.g. OFAC, UN lists) solely to return screening results to you.
            </p>
            <p>We protect your data with:</p>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Encryption in transit (TLS 1.3)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Encryption at rest (AES-256)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Role-based access controls</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Multi-factor authentication for all staff with data access</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Regular security audits</span></li>
            </ul>
          </div>

          {/* 5 */}
          <div className={styles.section}>
            <h2>5. Data retention</h2>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Account data: retained for the duration of your subscription plus 3 years</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Screening records: retained for 5 years (PMLA 2002, Section 12 requirement)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Usage data: retained for 12 months</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Communications: retained for 3 years</span></li>
            </ul>
          </div>

          {/* 6 */}
          <div className={styles.section}>
            <h2>6. Your rights</h2>
            <p>
              Under the Digital Personal Data Protection Act 2023 (DPDPA), you have the right to:
            </p>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Access the personal data we hold about you</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Correct inaccurate personal data</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Request erasure of your data (subject to legal retention obligations)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Withdraw consent for processing where consent is the legal basis</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Nominate a person to exercise your rights on your behalf</span></li>
            </ul>
            <p>
              To exercise any of these rights:{' '}
              <a href="mailto:aditya.kumar@resurgentindia.com">aditya.kumar@resurgentindia.com</a>
            </p>
          </div>

          {/* 7 */}
          <div className={styles.section}>
            <h2>7. Cookies</h2>
            <p>We use essential cookies for session management and security.</p>
            <p>We use analytics cookies (Google Analytics) to understand platform usage.</p>
            <p>You may disable analytics cookies without affecting platform functionality.</p>
          </div>

          {/* 8 */}
          <div className={styles.section}>
            <h2>8. Third-party services</h2>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Google Analytics (usage analytics)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>AWS Mumbai region (cloud hosting)</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Screening data providers: OFAC, UN, HMT, Interpol — query-only, no data stored</span></li>
            </ul>
          </div>

          {/* 9 */}
          <div className={styles.section}>
            <h2>9. Changes to this policy</h2>
            <p>
              We will notify registered users by email of any material changes at least 30 days before
              they take effect.
            </p>
          </div>

          {/* 10 */}
          <div className={styles.section}>
            <h2>10. Contact us</h2>
            <p className={styles.contactLine}>
              <strong>Data Protection Contact:</strong> Aditya Kumar
              <br />
              <strong>Email:</strong>{' '}
              <a href="mailto:aditya.kumar@resurgentindia.com">aditya.kumar@resurgentindia.com</a>
              <br />
              <strong>Phone:</strong> +91-78400 00667
              <br />
              <strong>Address:</strong> Unit 903-906, 9th Floor, Tower C, Unitech Business Zone, Nirvana
              Country, Sector 50, Gurugram 122018, Haryana, India
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
