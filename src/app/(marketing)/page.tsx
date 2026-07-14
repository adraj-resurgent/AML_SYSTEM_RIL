import type { Metadata } from 'next';
import HeroSection from '@/features/hero/HeroSection';
import TrustedBy from '@/features/trusted-by/TrustedBy';
import ProductSection from '@/features/products/ProductSection';
import GetStarted from '@/features/get-started/GetStarted';
import DetailCard from '@/features/detail-card/DetailCard';
import ComplianceBanner from '@/features/compliance-banner/ComplianceBanner';
import WhyUs from '@/features/why-us/WhyUs';
import DemoSection from '@/features/demo-section/DemoSection';

export const metadata: Metadata = {
  title: 'Resurgent India — AML Compliance Platform for Indian NBFCs & BFSI',
  description:
    'Screen against 13M+ records. Auto-generate FIU-IND reports. RBI/PMLA/SEBI compliant AML platform for Indian NBFCs, banks, and payment aggregators.',
  keywords: [
    'AML compliance India',
    'NBFC AML',
    'sanction screening India',
    'PEP screening India',
    'FIU-IND STR filing',
    'PMLA compliance software',
    'RBI AML',
  ],
  openGraph: {
    title: 'Resurgent India — AML Compliance for Indian BFSI',
    description:
      'India-first AML/CFT platform. 13M+ records. RBI/PMLA compliant. Free 14-day trial.',
  },
};

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <TrustedBy />
      <ProductSection />
      <GetStarted />
      <DetailCard />
      <ComplianceBanner />
      <WhyUs />
      <DemoSection />
    </>
  );
}
