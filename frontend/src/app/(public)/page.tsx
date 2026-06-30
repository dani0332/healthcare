import type { Metadata } from 'next';
import { WellunaLanding } from '@/components/landing/welluna-landing';

export const metadata: Metadata = {
  title: 'Welluna - Care coordinated. Family connected.',
  description:
    'Welluna helps families coordinate eldercare: medications, appointments, documents, care circle, emergency QR, and a secure assistant - warm, secure, and free to start.',
};

export default function HomePage() {
  return <WellunaLanding fontClassName="" />;
}
