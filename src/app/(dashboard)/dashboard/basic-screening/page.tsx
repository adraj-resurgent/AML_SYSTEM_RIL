import type { Metadata } from 'next';
import BasicScreeningClient from './BasicScreeningClient';

export const metadata: Metadata = {
  title: 'Basic Screening — Resurgent India',
  description: 'Generate a due diligence summary report for any company',
};

export default function BasicScreeningPage() {
  return <BasicScreeningClient />;
}
