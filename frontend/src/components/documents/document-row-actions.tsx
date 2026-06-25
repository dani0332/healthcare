'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useDeleteDocumentMutation, useGetDocumentDownloadUrlMutation } from '@/store/api/documentsApi';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';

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
      toast.success('Download link opened.');
    } catch (downloadError) {
      const message = downloadError && typeof downloadError === 'object' && 'message' in downloadError
        ? String(downloadError.message)
        : 'We could not create a download link. Please try again.';
      setError(message);
      toast.error(message);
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
      toast.error(message);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      {error ? <p className="max-w-[220px] text-right text-xs text-[#9b4336]">{error}</p> : null}
      <TableActionsMenu label="Document actions" items={[{ label: 'View / download', onSelect: handleDownload, disabled: isBusy }, { label: 'Delete', onSelect: handleDelete, disabled: isBusy, destructive: true }]} />
    </div>
  );
}
