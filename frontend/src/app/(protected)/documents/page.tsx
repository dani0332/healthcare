import { DocumentsPageClient } from '@/components/documents/documents-page-client';
import { LockedDocumentsPage } from '@/components/documents/locked-documents-page';

export default function DocumentsPage() {
  return (
    <>
      <LockedDocumentsPage />
      <DocumentsPageClient />
    </>
  );
}
