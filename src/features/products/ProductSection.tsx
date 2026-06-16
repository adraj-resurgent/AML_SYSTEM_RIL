'use client';

import { useRef, useState } from 'react';
import SectionDivider from '@/components/ui/SectionDivider/SectionDivider';
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';
import type { Product } from '@/lib/types';
import ProductCard from './ProductCard';
import { products as defaultProducts } from './productsData';
import styles from './ProductSection.module.css';

interface ProductSectionProps {
  items?: Product[];
}

export default function ProductSection({ items = defaultProducts }: ProductSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');
  const [sectionRef, isVisible] = useIntersectionObserver<HTMLElement>();

  const scrollBy = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = 388; // card width + gap
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  return (
    <section
      id="products"
      ref={sectionRef}
      className={[styles.section, isVisible ? styles.visible : ''].filter(Boolean).join(' ')}
      style={{ paddingTop: '60px' }}
    >
      <div className={styles.header}>
        <SectionDivider />
        <h2 className={styles.heading}>Our Products</h2>
      </div>

      <div className={styles.carouselWrap}>
        <button
          className={[styles.arrow, styles.arrowLeft].join(' ')}
          onClick={() => scrollBy('left')}
          aria-label="Scroll products left"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className={styles.track} ref={scrollRef}>
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              active={activeId === product.id}
              onActivate={() => setActiveId(product.id)}
            />
          ))}
        </div>

        <button
          className={[styles.arrow, styles.arrowRight].join(' ')}
          onClick={() => scrollBy('right')}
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
