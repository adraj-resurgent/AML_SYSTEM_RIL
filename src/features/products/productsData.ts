import type { Product } from '@/lib/types';

/** The five products of the Resurgent India AML/CFT suite. */
export const products: Product[] = [
  {
    id: 'sanction-screening',
    title: 'Sanction Screening',
    description: 'AML screening across 13M+ global records',
    bullets: [
      '2,000+ sanction list categorisations',
      'Real-time automated screening and alerts',
      'Configurable risk thresholds per entity',
      'API-ready for BFSI integration',
    ],
  },
  {
    id: 'pep-screening',
    title: 'PEP Screening',
    description: 'PEP screening from 1,000+ verified sources',
    bullets: [
      '1,000+ government and regulatory sources',
      'All PEP levels, relatives and associates',
      'Continuous monitoring, instant alerts',
      'RBI / SEBI / PMLA compliant',
    ],
  },
  {
    id: 'basic-screening',
    title: 'Basic Screening',
    description: 'Instant organisational intelligence',
    bullets: [
      'CIN, registration and incorporation details',
      'Director and DIN details with history',
      'Authorised and paid-up capital disclosure',
      'Downloadable due diligence report',
    ],
  },
  {
    id: 'adverse-media',
    title: 'Adverse Media Coverage',
    description: 'Reputational risk across 700+ sources',
    bullets: [
      '700+ financial and regulatory sources scraped',
      'Fraud, litigation and insolvency detection',
      'Report with source citation and date',
      'Severity — Informational / Moderate / High',
    ],
  },
  {
    id: 'aml-report',
    title: 'AML Report',
    description: 'Full-spectrum AML risk in a single dossier',
    bullets: [
      'Sanction, PEP and adverse media in one report',
      'Director and KMP integrity checks',
      '22-section audit-ready document',
      'Downloadable report with overall risk verdict',
    ],
  },
];
