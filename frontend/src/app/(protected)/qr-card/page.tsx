import { Suspense } from 'react';
import { QrCardPageClient } from '@/components/qr-card/qr-card-page-client';

export default function QrCardPage() {
  return (
    <Suspense
      fallback={
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading QR card...
        </section>
      }
    >
      <QrCardPageClient />
    </Suspense>
  );
}
