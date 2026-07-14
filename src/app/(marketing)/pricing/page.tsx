import type { Metadata } from 'next';
import PricingSection from '@/features/pricing/PricingSection';

export const metadata: Metadata = {
  title: 'Pricing — Resurgent India AML Platform | From ₹15,000/year',
  description:
    'AML compliance plans from ₹15,000/year. Sanction screening, PEP screening, and API access included. Free 14-day trial, no credit card.',
};

export default function PricingPage() {
  return <PricingSection />;
}
