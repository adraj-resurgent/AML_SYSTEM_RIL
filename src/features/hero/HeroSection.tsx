'use client';

import { useState } from 'react';
import { TAGLINES } from '@/lib/constants';
import AnimatedOrbit from '@/components/ui/AnimatedOrbit/AnimatedOrbit';
import styles from './HeroSection.module.css';

export default function HeroSection() {
  const [query, setQuery] = useState('');

  const scrollToDemo = () => {
    const demoSection = document.getElementById('get-demo');
    if (demoSection) {
      demoSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    scrollToDemo();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      scrollToDemo();
    }
  };

  return (
    <section
      className={styles.hero}
      style={{ background: 'linear-gradient(135deg, #172e52 0%, #1e4078 100%)', color: '#ffffff' }}
    >
      {/* Animated dot-grid background */}
      <div className={styles.dotGrid} aria-hidden="true" />

      <div className={styles.inner}>
        {/* LEFT */}
        <div className={styles.content}>
          <span className={styles.label}>{TAGLINES.heroLabel}</span>
          <h1 className={styles.title}>
            AI-Powered{' '}
            <span className={styles.accent}>Financial Crime Prevention:</span> Sanctions, Money
            Laundering, Terrorism Financing &amp; Fraud
          </h1>
          <p className={styles.subtext}>
            Powered by {TAGLINES.dataRecords} proprietary data records from {TAGLINES.dataSources}{' '}
            global sources, Resurgent India&apos;s AML/CFT suite detects, screens, and neutralises
            financial threats in real time. Built for Banks, NBFCs, Insurance, Payment Providers and
            every regulated BFSI entity.
          </p>

          <form className={styles.searchBar} onSubmit={handleScan}>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Scan a person or company..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Scan a person or company"
            />
            <button type="submit" className={styles.scanButton}>
              Scan
            </button>
          </form>
        </div>

        {/* RIGHT */}
        <div className={styles.visual}>
          <AnimatedOrbit />
        </div>
      </div>
    </section>
  );
}
