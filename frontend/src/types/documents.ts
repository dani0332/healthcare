export type DocumentCategory =
  | 'general'
  | 'insurance'
  | 'prescription'
  | 'legal'
  | 'medical-record'
  | 'glasses-rx'
  | 'other';

export type CareDocument = {
  id: string;
  profileId: string;
  name: string;
  description: string | null;
  category: DocumentCategory;
  filePath: string;
  fileType: string | null;
  fileSize: number | null;
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DocumentUploadInput = {
  profileId: string;
  name: string;
  description?: string;
  category: DocumentCategory;
  file: File;
};

export type DocumentDownloadResponse = {
  url: string;
  expiresAt: string;
};
