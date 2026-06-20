import type { Metadata } from 'next';
import { KinCareLanding } from '@/components/landing/kincare-landing';

export const metadata: Metadata = {
  title: 'WellunaCare - Care coordinated. Family connected.',
  description:
    'WellunaCare helps families coordinate eldercare: medications, appointments, documents, care circle, emergency QR, and a secure assistant - warm, secure, and free to start.',
};

export default function HomePage() {
  return <KinCareLanding fontClassName="" />;
}
