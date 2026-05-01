"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";

type Props = {
  elderName: string;
  qrUrl: string;
  lastUpdated: string | null;
};

export function QrCardContent({ elderName, qrUrl, lastUpdated }: Props) {
  return (
    <div className="rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-8 shadow-sm">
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
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-[#7BAE8A]/20">
          <QRCodeSVG value={qrUrl} size={280} includeMargin />
        </div>
        <h2 className="mt-5 text-2xl font-semibold text-[#1a2e22]">{elderName}</h2>
        <p className="mt-2 text-sm text-[#5c6d5f]">Scan for emergency medical information</p>
        {lastUpdated && (
          <p className="mt-3 text-center text-xs text-[#5C6D5F]">
            Last updated: {lastUpdated}
          </p>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#6a9e7a]"
        >
          Print QR card
        </button>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-lg border-2 border-[#7BAE8A] bg-white px-5 py-2.5 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#7BAE8A]/10"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
