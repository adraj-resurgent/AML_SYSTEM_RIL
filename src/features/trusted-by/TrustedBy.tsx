'use client';

import styles from './TrustedBy.module.css';

const LOGOS = [
  { src: '/hdfc.png', alt: 'HDFC Bank' },
  { src: '/uco.png', alt: 'UCO Bank' },
  { src: '/boi.jpg', alt: 'Bank of India' },
  { src: '/IndianBank.png', alt: 'Indian Bank' },
  { src: '/SBI.png', alt: 'State Bank of India' },
];

/** Client logo strip shown directly below the hero. */
export default function TrustedBy() {
  return (
    <section className={styles.section} aria-label="Trusted by leading institutions">
      <div className={styles.inner}>
        <p className={styles.label}>
          Trusted by India&apos;s leading banks and financial institutions
        </p>

        {/* Marquee track — two copies for seamless infinite loop */}
        <div className={styles.marqueeWrapper} aria-hidden="false">
          <div className={styles.marqueeTrack}>
            {[...LOGOS, ...LOGOS].map((logo, i) => (
              <div key={`${logo.src}-${i}`} className={styles.logoCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logo.src}
                  alt={logo.alt}
                  className={styles.logo}
                  loading="lazy"
                  draggable={false}
                />
              </div>
            ))}
          </div>
        </div>

        <p className={styles.disclaimer}>
          Resurgent India Limited has worked with these institutions across financial advisory and
          compliance services.
        </p>
      </div>
    </section>
  );
}
