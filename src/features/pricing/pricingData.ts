import type { PricingPlan } from '@/lib/types';

/** The three AML platform pricing plans. */
export const pricingPlans: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    badge: '14-day free trial',
    price: '₹15,000',
    period: '/ year',
    secondaryPrice: '(~$180/year)',
    target: 'Small NBFCs, co-operatives, fintechs',
    description: 'Essential sanction and PEP screening for smaller compliance teams.',
    features: [
      'Sanction + PEP screening',
      'Up to 500 screenings/month',
      'API access',
      'Automated alerts',
      'Email support',
    ],
    highlighted: false,
    ctaLabel: 'Start free trial',
    ctaHref: '/contact-us',
  },
  {
    id: 'professional',
    name: 'Professional',
    badge: 'Most Popular',
    price: '₹75,000',
    period: '/ year',
    secondaryPrice: '(~$900/year)',
    target: 'Mid-size NBFCs, payment aggregators',
    description: 'The full AML suite with automated reporting and compliance workflows.',
    features: [
      'All 5 products included',
      'Up to 5,000 screenings/month',
      'Automated STR/CTR report generation',
      'RBI/PMLA compliance workflows',
      'Priority support + onboarding call',
      '14-day free trial',
    ],
    highlighted: true,
    ctaLabel: 'Start free trial',
    ctaHref: '/contact-us',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    badge: 'For banks & large NBFCs',
    price: 'Custom',
    period: '',
    secondaryPrice: '₹2L–10L/year depending on volume',
    target: 'Banks, large NBFCs, insurance companies',
    description: 'Unlimited scale, dedicated support, and deployment built for institutions.',
    features: [
      'Unlimited screenings',
      'Dedicated compliance manager',
      'On-premise deployment option',
      'Annual RBI inspection support',
      'SLA-backed 99.9% uptime',
      'Custom API rate limits',
    ],
    highlighted: false,
    ctaLabel: 'Talk to us →',
    ctaHref: '/contact-us',
  },
];

/** Pricing FAQ accordion items. */
export const pricingFaqs: { question: string; answer: string }[] = [
  {
    question: 'Is there a free trial?',
    answer: 'Yes — 14 days, full access to all features, no credit card required.',
  },
  {
    question: 'Do you issue GST invoices?',
    answer: 'Yes. All Indian clients receive GST-compliant INR invoices.',
  },
  {
    question: 'What happens if I exceed my monthly screening limit?',
    answer:
      "We notify you when you reach 80% of your limit. No service interruption — we'll discuss an upgrade before throttling anything.",
  },
  {
    question: 'Can I integrate screening into my existing onboarding system?',
    answer:
      'Yes. Our REST API is available on all plans with full documentation and sandbox access provided on signup.',
  },
  {
    question: 'Do you offer custom enterprise pricing?',
    answer:
      'Yes. Contact our team for volume pricing, on-premise deployment, and SLA-backed contracts.',
  },
];
