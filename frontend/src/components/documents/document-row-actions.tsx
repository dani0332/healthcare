'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useDeleteDocumentMutation, useGetDocumentDownloadUrlMutation } from '@/store/api/documentsApi';

type Props = {
  documentId: string;
  profileId: string;
};

export function DocumentRowActions({ documentId, profileId }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [getDownloadUrl, { isLoading: isLoadingDownload }] = useGetDocumentDownloadUrlMutation();
  const [deleteDocument, { isLoading: isDeleting }] = useDeleteDocumentMutation();
  const isBusy = isLoadingDownload || isDeleting;

  const handleDownload = async () => {
    setError(null);
    try {
      const result = await getDownloadUrl(documentId).unwrap();
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (downloadError) {
      const message = downloadError && typeof downloadError === 'object' && 'message' in downloadError
        ? String(downloadError.message)
        : 'We could not create a download link. Please try again.';
      setError(message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this document? This cannot be undone.')) {
      return;
    }

    setError(null);
    try {
      await deleteDocument({ documentId, profileId }).unwrap();
      toast.success('Document deleted.');
    } catch (deleteError) {
      const message = deleteError && typeof deleteError === 'object' && 'message' in deleteError
        ? String(deleteError.message)
        : 'We could not delete this document. Please try again.';
      setError(message);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      {error ? <p className="max-w-[220px] text-right text-xs text-[#9b4336]">{error}</p> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isBusy}
          className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6a9e7a] disabled:opacity-60"
        >
          View / download
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={isBusy}
          className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
