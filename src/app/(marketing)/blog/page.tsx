import type { Metadata } from 'next';
import NewsletterSignup from '@/features/blog/NewsletterSignup';
import styles from '@/features/blog/BlogPage.module.css';

export const metadata: Metadata = {
  title: 'Blog & Regulatory Insights — Resurgent India AML Platform',
  description:
    'AML compliance guides, RBI circular updates, and PMLA insights for Indian BFSI teams.',
};

const ARTICLES = [
  {
    category: 'Compliance Guide',
    title:
      'NBFC AML compliance checklist 2026: Everything RBI will check in your annual inspection',
  },
  {
    category: 'How-to Guide',
    title: 'How to file an STR to FIU-IND: Step-by-step guide for NBFCs (2026)',
  },
  {
    category: 'Regulatory Update',
    title:
      "PEP screening requirements under RBI's Master Direction on KYC — what changed in 2025",
  },
  {
    category: 'Comparison',
    title:
      'LSEG World-Check vs Indian AML solutions: What compliance officers need to know',
  },
];

export default function BlogPage() {
  return (
    <>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>Blog &amp; Regulatory Insights</h1>
          <p className={styles.heroSubtext}>
            AML compliance guides, RBI circular updates, and PMLA insights for Indian BFSI teams.
          </p>
        </div>
      </section>

      <section className={styles.body}>
        <div className={styles.container}>
          <div className={styles.grid}>
            {ARTICLES.map((article) => (
              <article key={article.title} className={styles.card}>
                <span className={styles.cardCategory}>{article.category}</span>
                <h2 className={styles.cardTitle}>{article.title}</h2>
                <span className={styles.cardStatus}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  Coming soon
                </span>
              </article>
            ))}
          </div>

          <NewsletterSignup />
        </div>
      </section>
    </>
  );
}
