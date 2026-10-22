import Image from 'next/image';
import type { CareDocument } from '@/types/documents';

function matches(fileType: string | null, name: string, type: string, pattern: RegExp) {
  const normalized = (fileType ?? '').toLowerCase();
  return normalized.includes(type) || pattern.test(name);
}

export function isPdf(fileType: string | null, name: string) {
  return matches(fileType, name, 'pdf', /\.pdf$/i);
}

export function isImage(fileType: string | null, name: string) {
  return (fileType ?? '').toLowerCase().startsWith('image/') || /\.(jpe?g|png|gif|webp)$/i.test(name);
}

export function isWordDocument(fileType: string | null, name: string) {
  const normalized = (fileType ?? '').toLowerCase();
  return normalized.includes('msword') || normalized.includes('wordprocessingml') || /\.docx?$/i.test(name);
}

export function isCsv(fileType: string | null, name: string) {
  return matches(fileType, name, 'csv', /\.csv$/i);
}

export function isTextDocument(fileType: string | null, name: string) {
  return (fileType ?? '').toLowerCase().startsWith('text/') || /\.txt$/i.test(name);
}

/**
 * The file-type badge beside a document's name.
 *
 * Typed from the stored mime type first and the filename second: an upload that lost its
 * mime type still shows the right icon, and a file misnamed `.pdf` shows what it actually
 * is.
 */
export function DocumentFileIcon({ document }: { document: CareDocument }) {
  const pdf = isPdf(document.fileType, document.name);
  const image = !pdf && isImage(document.fileType, document.name);
  const wordDocument = !pdf && !image && isWordDocument(document.fileType, document.name);
  const csv = !pdf && !image && !wordDocument && isCsv(document.fileType, document.name);
  const textDocument = !pdf && !image && !wordDocument && !csv && isTextDocument(document.fileType, document.name);

  const icon = pdf
    ? '/images/dashboard/pdf.svg'
    : image
      ? '/images/dashboard/jpg.svg'
      : wordDocument
        ? '/images/dashboard/doc.svg'
        : csv
          ? '/images/dashboard/csv.svg'
          : textDocument
            ? '/images/dashboard/txt.svg'
            : '/images/dashboard/documents.svg';

  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg border ${
        pdf
          ? 'border-[#c45c4a]/30 bg-[#fdf4f2]'
          : image
            ? 'border-[#B8D9C2] bg-[#F1F8F3]'
            : csv
              ? 'border-[#1E8B78]/35 bg-[#1E8B78]/10'
              : 'border-[#DCE8E0] bg-[#F6FAF7]'
      }`}
      aria-hidden
    >
      <Image src={icon} alt="" width={18} height={18} />
    </span>
  );
}
