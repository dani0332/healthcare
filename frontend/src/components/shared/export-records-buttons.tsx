'use client';

import { toast } from 'sonner';
import { exportRecordsToSpreadsheet, printRecords, type RecordExportOptions } from '@/lib/record-export';

/**
 * Print and download for a list of care records.
 *
 * One pair of buttons for medications, symptoms and vitals, driven by the same column
 * definitions, so the three lists cannot drift into three different ideas of what an export
 * contains.
 */
export function ExportRecordsButtons<T>({
  options,
  emptyMessage = 'There is nothing to export yet.',
  className = '',
}: {
  options: RecordExportOptions<T>;
  emptyMessage?: string;
  className?: string;
}) {
  const isEmpty = options.rows.length === 0;

  function handlePrint() {
    if (isEmpty) {
      toast.info(emptyMessage);
      return;
    }

    // Opening a tab needs a user gesture; a blocker is the usual reason nothing happens, and
    // silence looks identical to a bug.
    if (!printRecords(options)) {
      toast.error('Your browser blocked the print window. Allow pop-ups for Welluna and try again.');
    }
  }

  function handleExport() {
    if (isEmpty) {
      toast.info(emptyMessage);
      return;
    }

    exportRecordsToSpreadsheet(options);
  }

  const buttonClass =
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE8E0] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:border-[#8CBD99] hover:bg-[#F4F8F5] disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <button type="button" onClick={handlePrint} disabled={isEmpty} className={buttonClass}>
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Print
      </button>
      <button type="button" onClick={handleExport} disabled={isEmpty} className={buttonClass}>
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Export
      </button>
    </div>
  );
}
