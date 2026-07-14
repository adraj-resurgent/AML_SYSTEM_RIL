'use client';

import { useState } from 'react';
import styles from './BlogPage.module.css';

/** Newsletter signup for the blog page. Client-only — captures email locally
    and shows a confirmation (no backend wired yet). */
export default function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubmitted(true);
    }
  };

  return (
    <div className={styles.newsletter}>
      <h2 className={styles.nlHeading}>Get regulatory updates in your inbox</h2>
      <p className={styles.nlBody}>
        We track every RBI, SEBI, and PMLA circular so you don&apos;t have to. New circulars summarised
        and sent to you every week.
      </p>

      {submitted ? (
        <p className={styles.nlSuccess}>Thanks — you&apos;re on the list. We&apos;ll be in touch.</p>
      ) : (
        <form className={styles.nlForm} onSubmit={handleSubmit}>
          <input
            type="email"
            required
            className={styles.nlInput}
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email address"
          />
          <button type="submit" className={styles.nlButton}>
            Subscribe
          </button>
        </form>
      )}

      <p className={styles.nlNote}>No spam. Unsubscribe anytime.</p>
    </div>
  );
}
