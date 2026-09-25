export const ADMIN_PAGE_CLASS = 'pb-16 pt-8';
export const ADMIN_CONTENT_CLASS = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';
export const ADMIN_WIDE_CONTENT_CLASS = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';

export const ADMIN_CARD_CLASS = 'rounded-2xl border border-[#E6EDEB] bg-white';
export const ADMIN_INPUT_CLASS =
  'h-11 w-full rounded-lg border border-[#E6EDEB] bg-white px-3.5 py-2.5 text-sm text-[#1E2E28] outline-none transition placeholder:text-[#778E88] focus:border-[#108135] focus:ring-4 focus:ring-[#108135]/10 disabled:cursor-not-allowed disabled:opacity-60';
export const ADMIN_LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-[#1E2E28]';

export const ADMIN_PRIMARY_BUTTON_CLASS =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#108135] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D] focus:outline-none focus:ring-2 focus:ring-[#108135]/25 disabled:cursor-not-allowed disabled:opacity-50';
export const ADMIN_SECONDARY_BUTTON_CLASS =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7] focus:outline-none focus:ring-2 focus:ring-[#108135]/15 disabled:cursor-not-allowed disabled:opacity-50';
export const ADMIN_DANGER_BUTTON_CLASS =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#A32D2D]/25 bg-white px-4 py-2 text-sm font-medium text-[#A32D2D] transition-colors hover:bg-[#FDF0F0] focus:outline-none focus:ring-2 focus:ring-[#A32D2D]/15 disabled:cursor-not-allowed disabled:opacity-50';
export const ADMIN_DANGER_SOLID_BUTTON_CLASS =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#A32D2D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#8A2626] focus:outline-none focus:ring-2 focus:ring-[#A32D2D]/25 disabled:cursor-not-allowed disabled:opacity-50';

/** Shared chevron for admin accordions and select-like controls. */
export function AdminChevron({ expanded = false }: { expanded?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 text-[#315C42] transition-transform ${expanded ? 'rotate-180' : ''}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
