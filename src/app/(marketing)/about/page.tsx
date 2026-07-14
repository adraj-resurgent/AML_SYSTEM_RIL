import type { Metadata } from 'next';
import Link from 'next/link';
import Button from '@/components/ui/Button/Button';
import styles from '@/features/about/AboutPage.module.css';

export const metadata: Metadata = {
  title: 'About Us — Resurgent India | SEBI Registered, 25+ Years in BFSI',
  description:
    'Resurgent India Limited is a SEBI Category I Merchant Bank, ISO 9001:2015 certified, with 25+ years in institutional finance. AML platform backed by real BFSI expertise.',
};

const STATS = [
  { number: '25+', label: 'Years in institutional finance' },
  { number: '1,000+', label: 'Transactions completed' },
  { number: '13M+', label: 'AML data records' },
  { number: '6', label: 'Offices across India' },
];

const CREDENTIALS = [
  {
    title: 'SEBI Registered Category I Merchant Bank',
    desc: 'Registration under SEBI (Merchant Bankers) Regulations, 1992',
  },
  {
    title: 'ISO 9001:2015 Certified',
    desc: 'Quality management systems certified',
  },
  {
    title: 'Empanelled with 21 Public Sector Banks',
    desc: 'For TEV Studies and financial advisory',
  },
  {
    title: 'Pan India Presence',
    desc: 'Offices in Gurugram, Delhi, Mumbai, Kolkata, Bengaluru, and Jaipur',
  },
  {
    title: 'RBI / PMLA / SEBI Compliant AML Platform',
    desc: 'Built to meet every Indian BFSI regulatory standard',
  },
  {
    title: 'Data Hosted in India',
    desc: 'All AML platform data on India-region servers',
  },
];

function imgProxy(externalUrl: string) {
  return `/api/img?url=${encodeURIComponent(externalUrl)}`;
}

const LEADERS = [
  {
    name: 'Mr. Jyoti Prakash Gadia',
    title: 'Managing Director, Resurgent India Limited',
    photo: imgProxy(
      'https://www.resurgentindia.com/pro_bfloors/leaders/1456959797Jyoti%20Prakash%20Gadia,%20Managing%20Director.jpg',
    ),
    linkedin: 'https://www.linkedin.com/in/jyoti-prakash-gadia-85ab583/',
    bio: "Managing Director of Resurgent India Limited. Leads the firm's strategic direction across investment banking, institutional finance, and BFSI advisory with over 25 years of domain expertise.",
  },
  {
    name: 'Mr. Manish Kedia',
    title: 'Director, Resurgent India Limited',
    photo: imgProxy(
      'https://www.resurgentindia.com/pro_bfloors/leaders/1435961520Manish%20Kedia,%20Director.jpg',
    ),
    linkedin: 'https://www.linkedin.com/in/manish-kedia-8836316/',
    bio: 'Director with deep expertise in debt markets, structured finance, and BFSI compliance.',
  },
  {
    name: 'Mr. K K Gupta',
    title: 'Director, Resurgent India Limited',
    photo: imgProxy(
      'https://www.resurgentindia.com/pro_bfloors/leaders/621047364K%20K%20Gupta,%20Director.jpg',
    ),
    linkedin: 'https://www.linkedin.com/in/krishan-kumar-gupta-1904271a/',
    bio: 'Director with extensive experience in institutional banking, financial advisory, and corporate governance.',
  },
  {
    name: 'Mr. Pradeep Shankar',
    title: 'Executive Director, Resurgent India Limited',
    photo: imgProxy(
      'https://www.resurgentindia.com/pro_bfloors/leaders/1414399310Pradeep%20Shankar,%20Executive%20Director.jpg',
    ),
    linkedin: 'https://www.linkedin.com/in/pradeep-shankar-11180313/',
    bio: 'Executive Director overseeing transaction advisory, capital markets, and institutional client relationships.',
  },
];

const WHY = [
  {
    title: 'Deep BFSI roots',
    text: '25+ years working alongside banks, NBFCs, and financial institutions means our AML platform is built around how Indian compliance teams actually work — not adapted from a Western product.',
  },
  {
    title: 'Regulator relationships',
    text: 'Empanelled with 21 Public Sector Banks and partnered with SBICRM, we understand what RBI inspectors look for. Our workflows are designed to make your next audit straightforward.',
  },
  {
    title: 'Pan India presence',
    text: 'Six offices across India means local support in your city. Compliance officers in Mumbai, Delhi, Gurugram, Kolkata, Bengaluru, and Jaipur can reach a real person, fast.',
  },
];

const LINKEDIN_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

export default function AboutPage() {
  return (
    <>
      {/* Section 1 — Header */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href="/">Home</Link> &gt; About Us
          </nav>
          <h1 className={styles.heroTitle}>About Resurgent India</h1>
          <p className={styles.heroSubtext}>
            The institutional finance expertise of a 25-year SEBI-registered merchant bank, now powering
            India&apos;s most affordable AML compliance platform.
          </p>
        </div>
      </section>

      {/* Section 2 — Company overview */}
      <section className={styles.section}>
        <div className={styles.containerNarrow}>
          <p className={styles.overviewPara}>
            Resurgent India Limited is a SEBI registered Category I Merchant Bank and ISO 9001:2015
            certified financial services firm with over 25 years of institutional finance experience. We
            have advised on 1,000+ transactions worth more than USD 3 billion across banking, NBFCs,
            infrastructure, healthcare, and financial services.
          </p>
          <p className={styles.overviewPara}>
            Our AML/CFT compliance platform is built on this foundation — 25 years of working alongside
            banks, NBFCs, and regulated entities means we understand what compliance officers actually
            face during RBI inspections, PMLA audits, and FIU-IND reporting. We built the platform we
            always wished our clients had access to.
          </p>
        </div>
      </section>

      {/* Section 3 — Stats bar */}
      <section className={`${styles.section} ${styles.sectionTinted}`}>
        <div className={styles.stats}>
          {STATS.map((stat) => (
            <div key={stat.label} className={styles.statBox}>
              <div className={styles.statNumber}>{stat.number}</div>
              <div className={styles.statLabel}>{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4 — Credentials */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Our credentials</h2>
        <div className={styles.credList}>
          {CREDENTIALS.map((cred) => (
            <div key={cred.title} className={styles.credItem}>
              <span className={styles.credCheck} aria-hidden="true">
                ✓
              </span>
              <div>
                <div className={styles.credTitle}>{cred.title}</div>
                <div className={styles.credDesc}>{cred.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5 — Leadership team */}
      <section id="team" className={`${styles.section} ${styles.sectionTinted}`}>
        <h2 className={styles.sectionTitle}>Leadership team</h2>
        <div className={styles.teamGrid}>
          {LEADERS.map((leader) => (
            <article key={leader.name} className={styles.teamCard}>
              {/* External photos hosted on resurgentindia.com — plain <img> avoids
                  next/image remote-domain config. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={leader.photo}
                alt={leader.name}
                className={styles.teamPhoto}
                loading="lazy"
              />
              <div className={styles.teamBody}>
                <h3 className={styles.teamName}>{leader.name}</h3>
                <p className={styles.teamTitle}>{leader.title}</p>
                <p className={styles.teamBio}>{leader.bio}</p>
                <a
                  href={leader.linkedin}
                  className={styles.teamLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {LINKEDIN_ICON}
                  LinkedIn
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 6 — Why choose us */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Why choose us</h2>
        <div className={styles.whyGrid}>
          {WHY.map((col) => (
            <div key={col.title} className={styles.whyCol}>
              <h3 className={styles.whyTitle}>{col.title}</h3>
              <p className={styles.whyText}>{col.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 7 — Contact CTA */}
      <section className={styles.ctaSection}>
        <div className={styles.ctaInner}>
          <h2 className={styles.ctaHeading}>Talk to our compliance team</h2>
          <p className={styles.ctaBody}>
            Whether you have a question about PMLA requirements, want a product walkthrough, or need help
            before an RBI inspection — we respond within 4 business hours.
          </p>
          <div className={styles.ctaButtons}>
            <Button href="/contact-us" variant="primary">
              Request a demo →
            </Button>
          </div>
          <p className={styles.ctaSecondary}>
            Call us: <a href="tel:+917840000667">+91-78400 00667</a>
          </p>
          <p className={styles.ctaDetails}>
            Unit 903-906, 9th Floor, Tower C, Unitech Business Zone, Nirvana Country, Sector 50, Gurugram
            122018
            <br />
            <a href="mailto:aditya.kumar@resurgentindia.com">aditya.kumar@resurgentindia.com</a>
          </p>
        </div>
      </section>
    </>
  );
}
