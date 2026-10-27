'use client';

import { useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { apiClient, getApiErrorMessage, readApiMessage } from '@/lib/api-client';
import { useDeleteDocumentMutation, useReplaceDocumentFileMutation } from '@/store/api/documentsApi';
import type { CareDocument } from '@/types/documents';
import { DocumentEditDialog } from './document-edit-dialog';

type Props = {
  document: CareDocument;
  canEdit: boolean;
  canDelete: boolean;
};

/**
 * Everything you can do to one document.
 *
 * This used to offer a single button — Download — which converted whatever the file was
 * into a PDF. Opening a scan to look at it, correcting a name, swapping an unreadable
 * upload, and removing a file that should not be in the record all had no route through
 * the interface at all, although three of the four already existed on the server.
 *
 * The file is fetched as a blob through the API client rather than linked directly, because
 * the download route needs the bearer token and object storage is private.
 */
export function DocumentRowActions({ document: careDocument, canEdit, canDelete }: Props) {
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [deleteDocument, deleteState] = useDeleteDocumentMutation();
  const [replaceFile, replaceState] = useReplaceDocumentFileMutation();

  const fetchDocumentBlob = async () => {
    try {
      const response = await apiClient.get<Blob>(`/documents/${encodeURIComponent(careDocument.id)}/download`, {
        params: { disposition: 'inline' },
        responseType: 'blob',
      });

      return {
        blob: response.data,
        contentType: response.headers['content-type'] as string | undefined,
        filename:
          getFilenameFromContentDisposition(response.headers['content-disposition']) ??
          careDocument.name ??
          'welluna-document',
      };
    } catch (fileError) {
      // An error response on a blob request arrives as a Blob, so the server's message has
      // to be read out of it or every failure reads as a generic network error.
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

  /** Opens the file in a new tab, as itself. */
  const handleView = async () => {
    setIsLoadingFile(true);
    try {
      const { blob, contentType } = await fetchDocumentBlob();
      if (blob.size <= 0) throw new Error('This document appears to be empty.');

      // Re-typed from the response: a blob with no type opens as a download in some
      // browsers even when it is a PDF.
      const typed = contentType ? new Blob([blob], { type: contentType.split(';')[0]?.trim() }) : blob;
      const url = URL.createObjectURL(typed);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        toast.error('Your browser blocked the preview. Allow pop-ups for this site, or download instead.');
      }
      // Long enough for the new tab to have read it; revoking immediately leaves a blank
      // tab in Safari.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not open this document. Please try again.'));
    } finally {
      setIsLoadingFile(false);
    }
  };

  /** Saves the file as it was uploaded, under its own name and extension. */
  const handleDownload = async () => {
    setIsLoadingFile(true);
    try {
      const { blob, filename } = await fetchDocumentBlob();
      if (blob.size <= 0) throw new Error('This document appears to be empty.');

      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener noreferrer';
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Download started.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not download this document. Please try again.'));
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleReplaceSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      await replaceFile({ documentId: careDocument.id, profileId: careDocument.profileId, file }).unwrap();
      toast.success('File replaced.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not replace this file.'));
    } finally {
      // Cleared so choosing the same file again still fires a change event.
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    try {
      await deleteDocument({ documentId: careDocument.id, profileId: careDocument.profileId }).unwrap();
      toast.success('Document deleted.');
      setPendingDelete(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not delete this document.'));
    }
  };

  const busy = isLoadingFile || replaceState.isLoading || deleteState.isLoading;

  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => void handleView()}
        disabled={busy}
        aria-label={`Open ${careDocument.name}`}
        title="Open"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#315C42] transition hover:border-[#B8D9C2] hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M1.8 10S4.6 4.8 10 4.8 18.2 10 18.2 10 15.4 15.2 10 15.2 1.8 10 1.8 10Z" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="10" cy="10" r="2.4" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={busy}
        aria-label={`Download ${careDocument.name}`}
        title="Download"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#315C42] transition hover:border-[#B8D9C2] hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M10 3v9m0 0 3.25-3.25M10 12 6.75 8.75M4 15.5v1h12v-1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {canEdit || canDelete ? (
        <>
          <TableActionsMenu
            label={`More actions for ${careDocument.name}`}
            items={[
              ...(canEdit
                ? [
                    { label: 'Edit details', onSelect: () => setEditOpen(true) },
                    {
                      label: 'Replace file',
                      onSelect: () => replaceInputRef.current?.click(),
                      disabled: replaceState.isLoading,
                    },
                  ]
                : []),
              ...(canDelete ? [{ label: 'Delete', onSelect: () => setPendingDelete(true), destructive: true }] : []),
            ]}
          />
          <input
            ref={replaceInputRef}
            type="file"
            className="hidden"
            aria-hidden
            tabIndex={-1}
            onChange={(event) => void handleReplaceSelected(event.target.files?.[0])}
          />
        </>
      ) : null}

      {editOpen ? <DocumentEditDialog document={careDocument} onClose={() => setEditOpen(false)} /> : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Delete this document?"
          body={`"${careDocument.name}" will be removed from this care profile's records, and the stored file will be deleted. This cannot be undone.`}
          confirmLabel="Delete document"
          isPending={deleteState.isLoading}
          onConfirm={() => void handleDelete()}
          onCancel={() => setPendingDelete(false)}
        />
      ) : null}
    </div>
  );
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
