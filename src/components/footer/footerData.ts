import type { FooterColumn, FooterLink } from '@/lib/types';

/** The three link columns shown in the footer body. */
export const footerColumns: FooterColumn[] = [
  {
    heading: 'Products',
    links: [
      { label: 'Sanction Screening', href: '#products' },
      { label: 'PEP Screening', href: '#products' },
      { label: 'Regulatory & Enforcement Monitoring', href: '#products' },
      { label: 'AML Screening', href: '#products' },
      { label: 'Credit & Risk Analytics (BRE)', href: '#products' },
    ],
  },
  {
    heading: 'About',
    links: [
      { label: 'Company', href: '/about' },
      { label: 'Our Team', href: '/about#team' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Careers', href: 'https://www.resurgentindia.com/career' },
    ],
  },
  {
    heading: 'Help and Information',
    links: [
      { label: 'Security', href: '/security' },
      { label: 'Blog', href: '/blog' },
      { label: 'FAQs', href: '/pricing' },
      { label: 'Contact Us', href: '/contact-us' },
    ],
  },
];

/** Links shown in the bottom legal bar. */
export const footerLegalLinks: FooterLink[] = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
];
