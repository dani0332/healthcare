import type { Metadata } from 'next';
import { WellunaLanding } from '@/components/landing/welluna-landing';

export const metadata: Metadata = {
  title: 'Welluna · Care Coordinated',
  description:
    'Welluna helps families manage medications, appointments, documents, emergency QR cards, and care coordination in one secure place.',
};

export default function HomePage() {
  return <WellunaLanding fontClassName="" />;
}
