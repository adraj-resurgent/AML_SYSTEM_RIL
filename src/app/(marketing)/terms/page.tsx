import type { Metadata } from 'next';
import styles from '@/features/legal/LegalPage.module.css';

export const metadata: Metadata = {
  title: 'Terms & Conditions — Resurgent India AML Platform',
  description:
    'Terms and conditions for using the Resurgent India AML/CFT compliance platform.',
};

export default function TermsPage() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>Terms &amp; Conditions</h1>
          <span className={styles.updated}>Last updated: June 2025</span>
        </div>
      </section>

      <section className={styles.body}>
        <div className={styles.container}>
          {/* 1 */}
          <div className={styles.section}>
            <h2>1. Acceptance of terms</h2>
            <p>
              By accessing or using the Resurgent India AML/CFT compliance platform, you agree to be
              bound by these Terms and Conditions.
            </p>
          </div>

          {/* 2 */}
          <div className={styles.section}>
            <h2>2. Services</h2>
            <p>
              Resurgent India Limited provides AML/CFT screening, PEP screening, sanction screening,
              regulatory monitoring, and related compliance services as described on this website.
            </p>
          </div>

          {/* 3 */}
          <div className={styles.section}>
            <h2>3. Account responsibilities</h2>
            <p>
              You are responsible for maintaining the confidentiality of your login credentials. Notify
              us immediately of any unauthorised access to your account.
            </p>
          </div>

          {/* 4 */}
          <div className={styles.section}>
            <h2>4. Data and screening results</h2>
            <p>
              Screening results are provided for compliance purposes based on our database at the time
              of query. Results must be reviewed by a qualified compliance professional. We do not
              guarantee that all sanctioned or high-risk entities will be identified in every search.
            </p>
          </div>

          {/* 5 */}
          <div className={styles.section}>
            <h2>5. Acceptable use</h2>
            <p>You may use the platform only for lawful compliance purposes. You may not:</p>
            <ul className={styles.list}>
              <li><span className={styles.dot} aria-hidden="true" /><span>Use screening results for any purpose other than your own compliance obligations</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Share access credentials with third parties outside your organisation</span></li>
              <li><span className={styles.dot} aria-hidden="true" /><span>Attempt to reverse-engineer or circumvent any platform security</span></li>
            </ul>
          </div>

          {/* 6 */}
          <div className={styles.section}>
            <h2>6. Limitation of liability</h2>
            <p>
              To the maximum extent permitted by applicable law, Resurgent India Limited shall not be
              liable for any indirect, incidental, or consequential damages arising from use of the
              platform.
            </p>
          </div>

          {/* 7 */}
          <div className={styles.section}>
            <h2>7. Governing law</h2>
            <p>
              These Terms are governed by the laws of India. Any disputes are subject to the exclusive
              jurisdiction of the courts of Gurugram, Haryana.
            </p>
          </div>

          {/* 8 */}
          <div className={styles.section}>
            <h2>8. Contact</h2>
            <p className={styles.contactLine}>
              <strong>Email:</strong>{' '}
              <a href="mailto:aditya.kumar@resurgentindia.com">aditya.kumar@resurgentindia.com</a>
              <br />
              <strong>Phone:</strong> +91-78400 00667
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
