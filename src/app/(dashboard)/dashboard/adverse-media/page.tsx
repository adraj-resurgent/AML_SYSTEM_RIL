import type { Metadata } from 'next';
import AdverseMediaClient from './AdverseMediaClient';

export const metadata: Metadata = {
  title: 'Adverse Media Coverage — Resurgent India',
  description: 'Surface reputational and regulatory risk from financial and regulatory news sources',
};

export default function AdverseMediaPage() {
  return <AdverseMediaClient />;
}
