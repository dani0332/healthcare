'use client';

import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { apiClient, getApiErrorMessage, readApiMessage } from '@/lib/api-client';
import { downloadTextPdf } from '@/lib/pdf-export';

type Props = {
  documentId: string;
};

export function DocumentRowActions({ documentId }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const isBusy = isLoadingFile;

  const fetchDocumentBlob = async (disposition: 'inline' | 'attachment') => {
    try {
      const response = await apiClient.get<Blob>(`/documents/${encodeURIComponent(documentId)}/download`, {
        params: { disposition },
        responseType: 'blob',
      });

      return {
        blob: response.data,
        contentType: response.headers['content-type'],
        filename: getFilenameFromContentDisposition(response.headers['content-disposition']) ?? 'welluna-document',
      };
    } catch (fileError) {
      if (axios.isAxiosError(fileError) && fileError.response?.data instanceof Blob) {
        const text = await fileError.response.data.text();
        try {
          const payload = JSON.parse(text) as unknown;
          throw new Error(readApiMessage(payload) ?? 'We could not load this document. Please try again.');
        } catch (parseError) {
          if (parseError instanceof Error && parseError.message !== 'Unexpected end of JSON input') {
            throw parseError;
          }
        }
      }

      throw fileError;
    }
  };

  const handleDownload = async () => {
    setError(null);
    setIsLoadingFile(true);

    try {
      const { blob, contentType, filename } = await fetchDocumentBlob('inline');
      if (blob.size <= 0) {
        throw new Error('This document appears to be empty.');
      }

      await downloadDocumentAsPdf(blob, contentType || blob.type, filename);
      toast.success('Document PDF download started.');
    } catch (downloadError) {
      const message = getApiErrorMessage(downloadError, 'We could not download this document. Please try again.');
      setError(message);
      toast.error(message);
    } finally {
      setIsLoadingFile(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      {error ? <p className="max-w-[220px] text-right text-xs text-[#9b4336]">{error}</p> : null}
      <button
        type="button"
        onClick={handleDownload}
        disabled={isBusy}
        aria-label="Download document"
        title="Download document"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#315C42] transition hover:border-[#B8D9C2] hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M10 3v9m0 0 3.25-3.25M10 12 6.75 8.75M4 15.5v1h12v-1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

function isPdfDocument(contentType: unknown, filename: string) {
  const type = typeof contentType === 'string' ? contentType.toLowerCase().split(';')[0]?.trim() : '';
  const lowerFilename = filename.toLowerCase();

  return type === 'application/pdf' || lowerFilename.endsWith('.pdf');
}

function isImageDocument(contentType: unknown, filename: string) {
  const type = typeof contentType === 'string' ? contentType.toLowerCase().split(';')[0]?.trim() : '';
  const lowerFilename = filename.toLowerCase();

  return (
    type.startsWith('image/') ||
    lowerFilename.endsWith('.png') ||
    lowerFilename.endsWith('.jpg') ||
    lowerFilename.endsWith('.jpeg') ||
    lowerFilename.endsWith('.gif') ||
    lowerFilename.endsWith('.webp')
  );
}

function isTextDocument(contentType: unknown, filename: string) {
  const type = typeof contentType === 'string' ? contentType.toLowerCase().split(';')[0]?.trim() : '';
  const lowerFilename = filename.toLowerCase();

  return type.startsWith('text/') || lowerFilename.endsWith('.txt') || lowerFilename.endsWith('.csv');
}

async function writePrintableDocumentPreview(targetWindow: Window, blob: Blob, contentType: unknown, filename: string) {
  let contentHtml = '';

  if (isImageDocument(contentType, filename)) {
    const dataUrl = await blobToDataUrl(blob);
    contentHtml = `<div class="image-frame"><img src="${escapeHtml(dataUrl)}" alt="${escapeHtml(filename)}"></div>`;
  } else if (isTextDocument(contentType, filename)) {
    const text = await blob.text();
    contentHtml = `<pre>${escapeHtml(text)}</pre>`;
  } else {
    contentHtml = `<div class="notice"><p>This file type cannot be previewed directly in the browser.</p><p>A PDF summary is shown here so it can still be saved or printed as PDF.</p></div>`;
  }

  targetWindow.document.open();
  targetWindow.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pdfFilename(filename))}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f9f6f2; color: #1a2e22; font-family: Arial, Helvetica, sans-serif; }
    header { border-bottom: 1px solid #e8e0d8; background: #fff; padding: 20px 28px; }
    main { max-width: 920px; margin: 24px auto; border: 1px solid #e8e0d8; border-radius: 18px; background: #fff; padding: 28px; box-shadow: 0 18px 40px rgba(26,46,34,0.1); }
    h1 { margin: 0; font-size: 22px; line-height: 1.25; }
    .meta { margin: 6px 0 0; color: #5c6d5f; font-size: 12px; }
    pre { margin: 0; max-width: 100%; overflow-wrap: anywhere; white-space: pre-wrap; color: #1a2e22; font: 12px/1.55 Consolas, Monaco, monospace; }
    .image-frame { text-align: center; }
    img { max-width: 100%; height: auto; border: 1px solid #e8e0d8; border-radius: 12px; }
    .notice { border: 1px solid #e8e0d8; border-radius: 14px; background: #fbf8f4; padding: 18px; color: #5c6d5f; line-height: 1.55; }
    @media print {
      body { background: #fff; }
      header { padding: 0 0 14px; }
      main { margin: 0; max-width: none; border: 0; border-radius: 0; box-shadow: none; padding: 18px 0 0; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(filename)}</h1>
    <p class="meta">Welluna document preview</p>
  </header>
  <main>${contentHtml}</main>
</body>
</html>`);
  targetWindow.document.close();
}

async function downloadDocumentAsPdf(blob: Blob, contentType: unknown, filename: string) {
  if (isPdfDocument(contentType, filename)) {
    const url = URL.createObjectURL(blob);
    downloadBlob(url, pdfFilename(filename));
    URL.revokeObjectURL(url);
    return;
  }

  if (isTextDocument(contentType, filename)) {
    const text = await blob.text();
    downloadTextPdf(
      {
        title: filename,
        subtitle: `Generated ${new Date().toLocaleString()} by Welluna`,
        lines: text.split(/\r?\n/),
      },
      pdfFilename(filename),
    );
    return;
  }

  downloadTextPdf(
    {
      title: filename,
      subtitle: `Generated ${new Date().toLocaleString()} by Welluna`,
      lines: [
        'This document type cannot be converted into a text PDF in the browser.',
        '',
        `Original filename: ${filename}`,
        `Content type: ${typeof contentType === 'string' ? contentType : 'unknown'}`,
        `File size: ${blob.size} bytes`,
      ],
    },
    pdfFilename(filename),
  );
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read document.'));
    reader.readAsDataURL(blob);
  });
}

function pdfFilename(filename: string) {
  const base = filename.replace(/\.[^.]+$/, '').trim() || 'welluna-document';
  return `${base}.pdf`;
}

function downloadBlob(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function writeDocumentWindowMessage(targetWindow: Window, title: string, message: string) {
  targetWindow.document.open();
  targetWindow.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f9f6f2; color: #1a2e22; font-family: Arial, Helvetica, sans-serif; }
    main { width: min(520px, calc(100vw - 32px)); border: 1px solid #e8e0d8; border-radius: 18px; background: #fff; padding: 28px; box-shadow: 0 18px 40px rgba(26,46,34,0.1); }
    h1 { margin: 0; font-size: 22px; }
    p { margin: 10px 0 0; color: #5c6d5f; line-height: 1.5; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
  </main>
</body>
</html>`);
  targetWindow.document.close();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFilenameFromContentDisposition(contentDisposition: unknown) {
  if (typeof contentDisposition !== 'string') {
    return null;
  }

  const encoded = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded).replace(/[/\\]/g, '').trim() || null;
    } catch {
      return encoded.replace(/[/\\]/g, '').trim() || null;
    }
  }

  const quoted = contentDisposition.match(/filename="([^"]+)"/i)?.[1];
  if (quoted) {
    return quoted.replace(/[/\\]/g, '').trim() || null;
  }

  const plain = contentDisposition.match(/filename=([^;]+)/i)?.[1];
  return plain?.replace(/[/\\"]/g, '').trim() || null;
}
