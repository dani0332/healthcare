import type { Metadata } from 'next';
import { WellunaLanding } from '@/components/landing/welluna-landing';

// proxy.ts creates a CSP nonce for each request. Dynamic rendering lets
// Next.js place that nonce on the page's inline hydration scripts.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Welluna · Care Coordinated',
  description:
    'Welluna helps families manage medications, appointments, documents, LunaTag™, and care coordination in one secure place.',
};

export default function HomePage() {
  return <WellunaLanding fontClassName="" />;
}
