type Props = {
  onUpload: () => void;
  emptyMessage?: string;
  isSelf?: boolean;
  firstName?: string;
};

export function EmptyDocuments({
  onUpload,
  emptyMessage,
  isSelf = true,
  firstName = 'your loved one',
}: Props) {
  return (
    <div className="mt-4 rounded-xl border border-[#DCE8E0] bg-white px-6 py-10 text-center shadow-sm">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-lg bg-[#EFF8F1]" aria-hidden>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0B8738" strokeWidth="1.75">
          <path d="M4 6h6l2 2h8v12H4V6z" strokeLinejoin="round" />
          <path d="M12 11v5M9.5 13.5l2.5-2.5 2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#1a2e22]">
        Your vault is empty
      </h3>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        {emptyMessage ??
          (isSelf
            ? 'Upload insurance cards, prescriptions, and legal documents so they stay easy to reach.'
            : `Store ${firstName}'s important documents here so they stay easy to reach.`)}
      </p>
      <button
        type="button"
        onClick={onUpload}
        className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
          <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Upload first document
      </button>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {[
          { label: 'Insurance', color: '#F2A97E', bg: '#FDF0E8', border: '#F2A97E50' },
          { label: 'Prescriptions', color: '#3B6B4E', bg: '#EBF4EE', border: '#3B6B4E50' },
          { label: 'Medical Records', color: '#89B8D4', bg: '#EBF4F8', border: '#89B8D450' },
          { label: 'Legal', color: '#A89CC8', bg: '#F0EEF8', border: '#A89CC850' },
        ].map((category) => (
          <span
            key={category.label}
            className="rounded-full border px-3 py-1 text-xs font-semibold"
            style={{ color: category.color, backgroundColor: category.bg, borderColor: category.border }}
          >
            {category.label}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-[#8A9A8D]">Supports PDF, JPG, PNG, TXT, CSV, DOC, and DOCX files</p>
    </div>
  );
}
