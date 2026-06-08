import { DocumentEntity } from './entities/document.entity';

export interface DocumentResponse {
  id: string;
  profileId: string;
  name: string;
  description: string | null;
  category: string;
  filePath: string;
  fileType: string | null;
  fileSize: number | null;
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function mapDocumentEntity(entity: DocumentEntity): DocumentResponse {
  return {
    id: entity.id,
    profileId: entity.profileId,
    name: entity.name,
    description: entity.description,
    category: entity.category,
    filePath: entity.filePath,
    fileType: entity.fileType,
    fileSize: entity.fileSize ? Number(entity.fileSize) : null,
    uploadedBy: entity.uploadedById,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
