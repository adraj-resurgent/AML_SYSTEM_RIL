'use client';

import Button from '@/components/ui/Button/Button';
import type { Product } from '@/lib/types';
import styles from './ProductCard.module.css';

interface ProductCardProps {
  product: Product;
  active: boolean;
  onActivate: () => void;
}

/** A single product card. Becomes "active" on hover/focus → yellow accents. */
export default function ProductCard({ product, active, onActivate }: ProductCardProps) {
  return (
    <article
      className={[styles.card, active ? styles.active : ''].filter(Boolean).join(' ')}
      style={{ backgroundColor: '#26426e', color: '#ffffff' }}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      tabIndex={0}
      aria-label={product.title}
    >
      <h3 className={styles.title} style={{ color: '#ffffff' }}>{product.title}</h3>
      <p className={styles.description} style={{ color: 'rgba(255,255,255,0.72)' }}>{product.description}</p>

      <ul className={styles.bullets}>
        {product.bullets.map((bullet) => (
          <li key={bullet} className={styles.bullet}>
            <span className={styles.check} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>{bullet}</span>
          </li>
        ))}
      </ul>

      <div className={styles.footer}>
        <Button href="/contact-us" variant={active ? 'primary' : 'outline'} fullWidth>
          Request Demo
        </Button>
      </div>
    </article>
  );
}
