export interface BufferedUploadFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export type StorageUploadFile = BufferedUploadFile;

export interface StorageUploadResult {
  publicId: string;
  secureUrl: string | null;
  bytes: number;
  width?: number;
  height?: number;
}

export interface StorageRawUploadResult {
  publicId: string;
  bytes: number;
  originalFilename: string | null;
  format: string | null;
  resourceType: string;
}

export const MAX_PROFILE_PHOTO_BYTES = 10 * 1024 * 1024;
export const ALLOWED_PROFILE_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
]);
