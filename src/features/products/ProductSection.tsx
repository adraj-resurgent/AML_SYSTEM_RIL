'use client';

import { useRef } from 'react';
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';
import type { Product } from '@/lib/types';
import ProductCard from './ProductCard';
import { products as defaultProducts } from './productsData';
import styles from './ProductSection.module.css';

interface ProductSectionProps {
  items?: Product[];
}

const arrowStyle: React.CSSProperties = {
  backgroundColor: '#1E3A5F',
  border: 'none',
  borderRadius: '50%',
  width: '44px',
  height: '44px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  color: '#FFFFFF',
  fontSize: '18px',
  flexShrink: 0,
  touchAction: 'manipulation',
  WebkitTapHighlightColor: 'transparent',
  transition: 'background-color 0.2s ease',
};

const handleArrowEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.style.backgroundColor = '#F5A623';
  e.currentTarget.style.color = '#0F2044';
};

const handleArrowLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
  e.currentTarget.style.backgroundColor = '#1E3A5F';
  e.currentTarget.style.color = '#FFFFFF';
};

export default function ProductSection({ items = defaultProducts }: ProductSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [sectionRef, isVisible] = useIntersectionObserver<HTMLElement>();

  const scrollBy = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = 344; // card width (320) + gap (24)
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  return (
    <section
      id="products"
      ref={sectionRef}
      className={[styles.section, isVisible ? styles.visible : ''].filter(Boolean).join(' ')}
      style={{ paddingTop: '40px', paddingBottom: '60px' }}
    >
      <div className={styles.header} style={{ marginBottom: 0 }}>
        <div
          aria-hidden="true"
          style={{
            width: '60px',
            height: '3px',
            backgroundColor: '#F5A623',
            margin: '0 auto 16px auto',
          }}
        />
        <h2 className={styles.heading} style={{ marginBottom: '40px', textAlign: 'center' }}>
          Our Products
        </h2>
      </div>

      <div className={styles.carouselWrap}>
        <button
          style={arrowStyle}
          onClick={() => scrollBy('left')}
          onMouseEnter={handleArrowEnter}
          onMouseLeave={handleArrowLeave}
          aria-label="Scroll products left"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div
          className={styles.track}
          ref={scrollRef}
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '24px',
            overflowX: 'auto',
            overflowY: 'visible',
            WebkitOverflowScrolling: 'touch',
            scrollBehavior: 'smooth',
            // extra top/bottom room so the hover-lift + glow isn't clipped on iOS
            padding: '30px 10px 50px',
            alignItems: 'stretch',
          }}
        >
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <button
          style={arrowStyle}
          onClick={() => scrollBy('right')}
          onMouseEnter={handleArrowEnter}
          onMouseLeave={handleArrowLeave}
          aria-label="Scroll products right"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  );
}
