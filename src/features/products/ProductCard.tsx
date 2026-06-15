'use client';

import Button from '@/components/ui/Button/Button';
import type { Product } from '@/lib/types';

interface ProductCardProps {
  product: Product;
  active: boolean;
  onActivate: () => void;
}

/**
 * Colors and the 3D lift + corner-glow effect are applied as inline styles
 * (not CSS classes/variables) so they survive the Next.js 16 Turbopack
 * production build on Render, which drops `var(--…)` references and was
 * stripping the active-card styling on deploy.
 */
const ACCENT = '#f5a623'; // amber — active card background, inactive accents
const NAVY = '#1a2a4a'; // inactive card background
const WHITE = '#ffffff';

const ACTIVE_GLOW =
  '0 0 25px 6px rgba(245, 166, 35, 0.55), 0 0 10px 2px rgba(245, 166, 35, 0.35)';

/** A single product card. Becomes "active" on hover/focus → amber, lifted, glowing. */
export default function ProductCard({ product, active, onActivate }: ProductCardProps) {
  const cardStyle: React.CSSProperties = {
    flex: '0 0 340px',
    width: 340,
    height: 510,
    boxSizing: 'border-box',
    scrollSnapAlign: 'start',
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 24,
    padding: '32px 28px',
    color: WHITE,
    backgroundColor: active ? ACCENT : NAVY,
    transform: active ? 'translateY(-10px) scale(1.04)' : 'translateY(0) scale(1)',
    boxShadow: active ? ACTIVE_GLOW : '0 8px 24px rgba(13, 27, 53, 0.18)',
    transition:
      'transform 0.3s ease, box-shadow 0.3s ease, background-color 0.3s ease, color 0.3s ease',
    outline: 'none',
    cursor: 'pointer',
  };

  const checkStyle: React.CSSProperties = {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderRadius: '50%',
    marginTop: 1,
    backgroundColor: active ? 'rgba(255, 255, 255, 0.22)' : 'rgba(245, 166, 35, 0.18)',
    color: active ? WHITE : ACCENT,
    transition: 'background-color 0.3s ease, color 0.3s ease',
  };

  return (
    <article
      style={cardStyle}
      onMouseEnter={onActivate}
      onFocus={onActivate}
      tabIndex={0}
      aria-label={product.title}
    >
      <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12, color: WHITE }}>
        {product.title}
      </h3>
      <p
        style={{
          fontSize: 15,
          lineHeight: 1.55,
          marginBottom: 22,
          color: 'rgba(255, 255, 255, 0.85)',
        }}
      >
        {product.description}
      </p>

      <ul
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 13,
          flex: 1,
          marginBottom: 22,
          listStyle: 'none',
          padding: 0,
        }}
      >
        {product.bullets.map((bullet) => (
          <li
            key={bullet}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              fontSize: 14,
              lineHeight: 1.4,
              color: 'rgba(255, 255, 255, 0.92)',
            }}
          >
            <span style={checkStyle} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>{bullet}</span>
          </li>
        ))}
      </ul>

      <div style={{ marginTop: 'auto' }}>
        <Button href="/contact-us" variant={active ? 'dark' : 'outline'} fullWidth>
          Request Demo
        </Button>
      </div>
    </article>
  );
}
