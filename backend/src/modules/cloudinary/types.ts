export interface CloudinaryUploadFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface CloudinaryUploadResult {
  publicId: string;
  secureUrl: string;
  bytes: number;
  width?: number;
  height?: number;
}

export const MAX_PROFILE_PHOTO_BYTES = 10 * 1024 * 1024;
export const ALLOWED_PROFILE_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
