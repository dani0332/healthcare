'use client';

import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { authRoutes } from '@/lib/routes';

type QrCardContentProps = {
  elderName: string;
  qrUrl: string;
  lastUpdated: string | null;
  onPreviewCard?: () => void;
};

export function QrCardContent({ elderName, qrUrl, lastUpdated, onPreviewCard }: QrCardContentProps) {
  function handlePreviewCard() {
    onPreviewCard?.();
  }

  return (
    <div className="rounded-2xl border border-[#3B6B4E]/25 bg-linear-to-br from-white to-[#3B6B4E]/[0.06] p-8 shadow-sm">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          .print-only,
          .print-only * {
            visibility: visible !important;
          }

          .print-only {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 0;
            display: flex;
            justify-content: center;
          }
        }
      `}</style>

      <div className="mb-6 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />

      <div className="print-only flex flex-col items-center text-center">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-[#3B6B4E]/20">
          <QRCodeSVG value={qrUrl} size={280} includeMargin />
        </div>
        <h2 className="mt-5 text-2xl font-semibold text-[#1a2e22]">{elderName}</h2>
        <p className="mt-2 text-sm text-[#5c6d5f]">Scan for emergency medical information</p>
        {lastUpdated ? <p className="mt-3 text-center text-xs text-[#5C6D5F]">Last updated: {lastUpdated}</p> : null}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center rounded-lg bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#315C42]"
        >
          Print QR card
        </button>
        <button
          type="button"
          onClick={handlePreviewCard}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border-2 border-[#3B6B4E] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] shadow-sm hover:bg-[#3B6B4E]/10"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="15 3 21 3 21 9" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="10" y1="14" x2="21" y2="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Preview card
        </button>
        <Link
          href={authRoutes.dashboard}
          className="inline-flex items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#5C6D5F] shadow-sm hover:bg-[#F3EEE8]"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
