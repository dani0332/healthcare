type PrintableDocumentOptions = {
  title: string;
  heading?: string;
  meta?: string;
  bodyHtml: string;
};

type TextPdfOptions = {
  title: string;
  subtitle?: string;
  lines: string[];
};

export function escapePrintableHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openPrintablePdf({ title, heading, meta, bodyHtml }: PrintableDocumentOptions) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    return false;
  }

  printWindow.opener = null;
  const safeTitle = escapePrintableHtml(title);
  const safeHeading = escapePrintableHtml(heading ?? title);
  const safeMeta = meta ? `<p class="meta">${escapePrintableHtml(meta)}</p>` : '';

  printWindow.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px; color: #1a2e22; font-family: Arial, Helvetica, sans-serif; background: #ffffff; }
    h1 { margin: 0; font-size: 26px; line-height: 1.2; }
    .meta { margin: 8px 0 0; color: #5c6d5f; font-size: 13px; }
    .notice { margin: 18px 0; padding: 12px 14px; border: 1px solid #e8e0d8; background: #f9f6f2; color: #5c6d5f; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
    th, td { border: 1px solid #e8e0d8; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f3eee8; color: #1a2e22; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 18px; }
    .field { border: 1px solid #e8e0d8; padding: 12px; }
    .label { color: #6f7f72; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
    .value { margin-top: 4px; font-size: 14px; color: #1a2e22; }
    @media print { body { padding: 20px; } button { display: none; } }
  </style>
</head>
<body>
  <h1>${safeHeading}</h1>
  ${safeMeta}
  ${bodyHtml}
</body>
</html>`);
  printWindow.document.close();
  window.setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 250);
  return true;
}

export function downloadTextPdf({ title, subtitle, lines }: TextPdfOptions, filename: string) {
  const blob = createTextPdfBlob({ title, subtitle, lines });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createTextPdfBlob({ title, subtitle, lines }: TextPdfOptions) {
  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 48;
  const lineHeight = 14;
  const maxChars = 92;
  const pages: string[][] = [];
  let currentPage: string[] = [];
  let remainingLines = Math.floor((pageHeight - margin * 2 - 54) / lineHeight);

  const pushLine = (line: string) => {
    if (remainingLines <= 0) {
      pages.push(currentPage);
      currentPage = [];
      remainingLines = Math.floor((pageHeight - margin * 2 - 20) / lineHeight);
    }

    currentPage.push(line);
    remainingLines -= 1;
  };

  for (const rawLine of lines.length ? lines : ['No content available.']) {
    const wrapped = wrapPdfLine(rawLine, maxChars);
    for (const line of wrapped) {
      pushLine(line);
    }
  }

  pages.push(currentPage);

  const objects: string[] = [];
  const addObject = (value: string) => {
    objects.push(value);
    return objects.length;
  };

  const fontRegular = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontMono = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const pageRefs: number[] = [];

  for (const [pageIndex, pageLines] of pages.entries()) {
    const commands: string[] = [
      'BT',
      `/F1 18 Tf`,
      `${margin} ${pageHeight - margin} Td`,
      `(${escapePdfText(title)}) Tj`,
    ];

    if (subtitle && pageIndex === 0) {
      commands.push(`0 -22 Td`, '/F1 10 Tf', `(${escapePdfText(subtitle)}) Tj`);
      commands.push('0 -22 Td');
    } else {
      commands.push('0 -28 Td');
    }

    commands.push('/F2 9 Tf');
    for (const line of pageLines) {
      commands.push(`(${escapePdfText(line)}) Tj`, `0 -${lineHeight} Td`);
    }
    commands.push('ET');

    const stream = commands.join('\n');
    const contentRef = addObject(`<< /Length ${byteLength(stream)} >>\nstream\n${stream}\nendstream`);
    const pageRef = addObject(`<< /Type /Page /Parent __PAGES__ /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontMono} 0 R >> >> /Contents ${contentRef} 0 R >>`);
    pageRefs.push(pageRef);
  }

  const pagesRef = objects.length + 1;
  for (const pageRef of pageRefs) {
    objects[pageRef - 1] = objects[pageRef - 1].replace('__PAGES__', `${pagesRef} 0 R`);
  }
  addObject(`<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(' ')}] /Count ${pageRefs.length} >>`);
  const catalogRef = addObject(`<< /Type /Catalog /Pages ${pagesRef} 0 R >>`);

  const parts = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let offset = byteLength(parts[0]);

  objects.forEach((object, index) => {
    offsets.push(offset);
    const part = `${index + 1} 0 obj\n${object}\nendobj\n`;
    parts.push(part);
    offset += byteLength(part);
  });

  const xrefOffset = offset;
  const xref = [
    `xref`,
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((entry) => `${String(entry).padStart(10, '0')} 00000 n `),
    `trailer`,
    `<< /Size ${objects.length + 1} /Root ${catalogRef} 0 R >>`,
    `startxref`,
    String(xrefOffset),
    `%%EOF`,
  ].join('\n');

  parts.push(xref);
  return new Blob(parts, { type: 'application/pdf' });
}

function wrapPdfLine(value: string, maxChars: number) {
  const clean = value.replace(/\t/g, '    ');
  if (!clean) {
    return [''];
  }

  const wrapped: string[] = [];
  for (let index = 0; index < clean.length; index += maxChars) {
    wrapped.push(clean.slice(index, index + maxChars));
  }
  return wrapped;
}

function escapePdfText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[\r\n]+/g, ' ');
}

function byteLength(value: string) {
  return new TextEncoder().encode(value).length;
}
