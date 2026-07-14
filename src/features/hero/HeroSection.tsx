'use client';

import { useState } from 'react';
import Link from 'next/link';
import AnimatedOrbit from '@/components/ui/AnimatedOrbit/AnimatedOrbit';
import SandboxModal from './SandboxModal';
import styles from './HeroSection.module.css';

export default function HeroSection() {
  const [sandboxOpen, setSandboxOpen] = useState(false);

  const handleDemoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setSandboxOpen(true);
  };

  return (
    <section
      className={styles.hero}
      style={{
        backgroundColor: '#1E3A5F',
        width: '100%',
        height: 'auto',
        paddingTop: '96px',
        paddingBottom: '60px',
        position: 'relative',
        overflow: 'hidden',
        color: '#ffffff',
      }}
    >
      {/* Animated dot-grid background — sits behind all content */}
      <div
        className={styles.dotGrid}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, zIndex: 0 }}
      />

      <div className={styles.inner} style={{ position: 'relative', zIndex: 1 }}>
        {/* LEFT */}
        <div className={styles.heroLeft}>
          {/* Eyebrow */}
          <span
            style={{
              display: 'inline-block',
              alignSelf: 'flex-start',
              background: 'rgba(0, 0, 0, 0.35)',
              border: '1px solid #F5A623',
              borderRadius: '999px',
              padding: '6px 16px',
              fontSize: '13px',
              letterSpacing: '0.4px',
              color: '#F5A623',
            }}
          >
            RBI · PMLA · SEBI · IRDAI compliant
          </span>

          <h1
            style={{
              fontSize: 'clamp(2rem, 4vw, 3rem)',
              lineHeight: '1.2',
              fontWeight: '800',
              color: '#ffffff',
            }}
          >
            AI-Powered AML Compliance for Indian BFSI
          </h1>

          <p
            style={{
              color: '#d1d5db',
              lineHeight: '1.65',
              fontSize: '17px',
              maxWidth: '620px',
            }}
          >
            Powered by 13M+ records from 1,000+ global sources. Screen customers, detect financial
            crime, and auto-generate FIU-IND reports — in real time. Built for Banks, NBFCs, Insurance,
            Payment Providers, and every regulated BFSI entity in India.
          </p>

          {/* CTAs */}
          <div className={styles.ctaRow}>
            <Link href="/contact-us" className={styles.ctaPrimary}>
              Start free 14-day trial →
            </Link>
            <a href="#demo" className={styles.ctaSecondary} onClick={handleDemoClick}>
              See a live demo
            </a>
          </div>
        </div>

        {/* RIGHT */}
        <div className={styles.heroRight}>
          <AnimatedOrbit />
        </div>
      </div>

      <SandboxModal isOpen={sandboxOpen} onClose={() => setSandboxOpen(false)} />
    </section>
  );
}
