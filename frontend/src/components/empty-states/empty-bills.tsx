type EmptyBillsProps = {
  scrollToForm: string;
};

export function EmptyBills({ scrollToForm }: EmptyBillsProps) {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-5 py-10 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#EFF8F1]" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0B8738" strokeWidth="1.75">
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M9 9h6M9 13h4M9 17h2" strokeLinecap="round" />
        </svg>
      </div>
      <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-base font-medium text-[#1a2e22]">No bills tracked</p>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">Add medical bills and insurance claims to stay on top of healthcare costs.</p>
      <a
        href={scrollToForm}
        className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        Add first bill
      </a>
    </div>
  );
}
