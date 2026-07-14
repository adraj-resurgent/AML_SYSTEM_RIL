import type { NavLink } from '@/lib/types';

/* ---------------------------------------------------------------------------
   Inline SVG icon strings for dropdown items. Rendered (white stroke) inside
   the circular yellow icon badge via dangerouslySetInnerHTML.
   --------------------------------------------------------------------------- */
const ICON_SHIELD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>`;

const ICON_PERSON_BADGE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4l1.4 1.4L20 3"/></svg>`;

const ICON_MAGNIFIER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>`;

const ICON_NEWSPAPER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><path d="M4 9h16"/><path d="M8 4v5"/><path d="M8 14h8M8 18h5"/></svg>`;

const ICON_REPORT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>`;

const ICON_TEAM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.8 0 5 2 5 5"/></svg>`;

const ICON_BRIEFCASE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

const ICON_BLOG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>`;

/** Center navigation links with optional hover dropdowns. */
export const navLinks: NavLink[] = [
  { label: 'Home', href: '/' },
  {
    label: 'Products',
    href: '#products',
    wide: true,
    dropdown: [
      { label: 'Basic Screening', href: '#products', icon: ICON_MAGNIFIER },
      { label: 'Sanction Screening', href: '#products', icon: ICON_SHIELD },
      { label: 'PEP Screening', href: '#products', icon: ICON_PERSON_BADGE },
      { label: 'Adverse Media Coverage', href: '#products', icon: ICON_NEWSPAPER },
      { label: 'AML Report', href: '#products', icon: ICON_REPORT },
    ],
  },
  { label: 'Pricing', href: '/pricing' },
  {
    label: 'About Us',
    href: '/about',
    dropdown: [
      { label: 'Company', href: '/about', icon: ICON_TEAM },
      { label: 'Our Team', href: '/about#team', icon: ICON_PERSON_BADGE },
      { label: 'Security', href: '/security', icon: ICON_SHIELD },
    ],
  },
  {
    label: 'Explore',
    href: '/blog',
    dropdown: [
      { label: 'Blogs', href: '/blog', icon: ICON_BLOG },
      {
        label: 'Careers',
        href: 'https://www.resurgentindia.com/career',
        icon: ICON_BRIEFCASE,
      },
    ],
  },
  { label: 'Contact Us', href: '/contact-us' },
];
