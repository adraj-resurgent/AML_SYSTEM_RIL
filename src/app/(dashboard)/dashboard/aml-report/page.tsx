import type { Metadata } from 'next';
import AmlReportClient from './AmlReportClient';

export const metadata: Metadata = {
  title: 'AML Report — Resurgent India',
  description: 'Generate a consolidated AML due diligence report for any company',
};

export default function AmlReportPage() {
  return <AmlReportClient />;
}
