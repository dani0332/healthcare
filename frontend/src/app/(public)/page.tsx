import { DM_Sans, Lora } from 'next/font/google';
import type { Metadata } from 'next';
import { KinCareLanding } from '@/components/landing/kincare-landing';

export const metadata: Metadata = {
  title: 'WellunaCare - Care coordinated. Family connected.',
  description:
    'WellunaCare helps families coordinate eldercare: medications, appointments, documents, care circle, emergency QR, and a secure assistant - warm, secure, and free to start.',
};

const lora = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-lora',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export default function HomePage() {
  return <KinCareLanding fontClassName={`${lora.variable} ${dmSans.variable}`} />;
}
