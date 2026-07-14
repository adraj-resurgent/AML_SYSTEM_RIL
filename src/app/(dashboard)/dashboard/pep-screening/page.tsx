import type { Metadata } from 'next';
import PepScreeningClient from './PepScreeningClient';

export const metadata: Metadata = {
  title: 'PEP Screening — Resurgent India',
  description: 'Identify Politically Exposed Persons across global databases',
};

export default function PepScreeningPage() {
  return <PepScreeningClient />;
}
