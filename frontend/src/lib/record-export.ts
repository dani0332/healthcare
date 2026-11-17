import { escapePrintableHtml, openPrintablePdf } from './pdf-export';
import { createXlsxWorkbook, type XlsxExportRow } from './xlsx';

/**
 * Printing and exporting a list of care records.
 *
 * Three lists needed this — current medications, the symptom journal and health vitals — and
 * each had a different answer: vitals called `window.print()` on the whole page, symptoms had
 * a report of its own, medications had nothing. Printing a page prints the navigation, the
 * sidebar and whatever was scrolled into view, which is not something to hand a doctor.
 *
 * One table definition drives both outputs here, so what is printed and what is downloaded
 * can never disagree about which columns exist.
 */

export type ExportColumn<T> = {
  header: string;
  value: (row: T) => string | number | null | undefined;
};

export type RecordExportOptions<T> = {
  /** Shown as the document heading and used for the file name. */
  title: string;
  /** Who the records belong to. */
  profileName: string;
  rows: T[];
  columns: ExportColumn<T>[];
  /** A sentence under the heading, for anything a reader needs in order to trust the list. */
  note?: string;
};

function cell<T>(row: T, column: ExportColumn<T>) {
  const value = column.value(row);
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

function fileStem(title: string, profileName: string) {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${profileName}-${title}-${stamp}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Generated line, so a printout handed over later still says what it is and when it was made. */
function metaLine(profileName: string, count: number) {
  const generated = new Date().toLocaleString(undefined, {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  return `${profileName} · ${count} ${count === 1 ? 'record' : 'records'} · Generated ${generated}`;
}

/**
 * Opens a clean, printable version of the list in a new tab.
 *
 * Returns false when the browser blocked the popup, so the caller can say so rather than
 * leaving somebody waiting for a window that never appears.
 */
export function printRecords<T>({ title, profileName, rows, columns, note }: RecordExportOptions<T>) {
  const head = columns.map((column) => `<th>${escapePrintableHtml(column.header)}</th>`).join('');
  const body = rows
    .map(
      (row) =>
        `<tr>${columns.map((column) => `<td>${escapePrintableHtml(cell(row, column))}</td>`).join('')}</tr>`,
    )
    .join('');

  const empty = `<p class="notice">No records to show.</p>`;
  const table = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;

  return openPrintablePdf({
    title: `${profileName} — ${title}`,
    heading: title,
    meta: metaLine(profileName, rows.length),
    bodyHtml: `${note ? `<p class="notice">${escapePrintableHtml(note)}</p>` : ''}${rows.length ? table : empty}`,
  });
}

/** Downloads the same table as a spreadsheet, using the same column definitions. */
export function exportRecordsToSpreadsheet<T>({ title, profileName, rows, columns }: RecordExportOptions<T>) {
  const sheetRows: XlsxExportRow[] = rows.map((row) => {
    const entry: XlsxExportRow = {};
    for (const column of columns) entry[column.header] = cell(row, column);
    return entry;
  });

  // The helper returns raw workbook bytes; wrapping them is the caller's job.
  const workbook = createXlsxWorkbook(sheetRows, title.slice(0, 31));
  const blob = new Blob([workbook as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileStem(title, profileName)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick: Safari needs the object URL to survive the click.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
