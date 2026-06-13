import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'node:stream';
import { getEnvironment } from '../../config/environment';
import {
  ALLOWED_PROFILE_PHOTO_MIME_TYPES,
  BufferedUploadFile,
  CloudinaryUploadFile,
  CloudinaryRawUploadResult,
  CloudinaryUploadResult,
  MAX_PROFILE_PHOTO_BYTES,
} from './types';

@Injectable()
export class CloudinaryService implements OnModuleInit {
  private configured = false;
  private readonly environment = getEnvironment();

  onModuleInit() {
    const { cloudinaryCloudName, cloudinaryApiKey, cloudinaryApiSecret } = this.environment;

    if (cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret) {
      cloudinary.config({
        cloud_name: cloudinaryCloudName,
        api_key: cloudinaryApiKey,
        api_secret: cloudinaryApiSecret,
        secure: true,
      });
      this.configured = true;
    }
  }

  isConfigured() {
    return this.configured;
  }

  assertConfigured() {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      );
    }
  }

  validateImageFile(file: CloudinaryUploadFile) {
    if (!ALLOWED_PROFILE_PHOTO_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP, and HEIC images are allowed.');
    }

    if (file.size <= 0) {
      throw new BadRequestException('The selected image is empty.');
    }

    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      throw new BadRequestException('Image must be under 10MB.');
    }
  }

  async uploadImage(
    file: CloudinaryUploadFile,
    folder: string,
    publicIdPrefix: string,
  ): Promise<CloudinaryUploadResult> {
    this.assertConfigured();
    this.validateImageFile(file);

    const publicId = `${publicIdPrefix}-${Date.now()}`;

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          overwrite: true,
          resource_type: 'image',
          invalidate: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(new InternalServerErrorException('Could not upload image. Please try again.'));
            return;
          }

          resolve({
            publicId: result.public_id,
            secureUrl: result.secure_url,
            bytes: result.bytes ?? file.size,
            width: result.width ?? undefined,
            height: result.height ?? undefined,
          });
        },
      );

      Readable.from(file.buffer).pipe(uploadStream);
    });
  }

  async destroyImage(publicId: string) {
    this.assertConfigured();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true,
    });
  }

  async uploadPrivateImage(
    file: CloudinaryUploadFile,
    folder: string,
    publicIdPrefix: string,
  ): Promise<CloudinaryUploadResult> {
    this.assertConfigured();
    this.validateImageFile(file);

    const publicId = `${publicIdPrefix}-${Date.now()}`;

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          overwrite: true,
          resource_type: 'image',
          type: 'authenticated',
          invalidate: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(new InternalServerErrorException('Could not upload image. Please try again.'));
            return;
          }

          resolve({
            publicId: result.public_id,
            secureUrl: result.secure_url,
            bytes: result.bytes ?? file.size,
            width: result.width ?? undefined,
            height: result.height ?? undefined,
          });
        },
      );

      Readable.from(file.buffer).pipe(uploadStream);
    });
  }

  async destroyPrivateImage(publicId: string) {
    this.assertConfigured();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true,
    });
  }

  buildImageUrl(publicId: string) {
    if (!this.configured || !publicId.trim()) {
      return null;
    }

    return cloudinary.url(publicId, {
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
      width: 320,
      height: 320,
      crop: 'fill',
      gravity: 'face',
      sign_url: false,
    });
  }

  buildPrivateImageUrl(publicId: string) {
    if (!this.configured || !publicId.trim()) {
      return null;
    }

    return cloudinary.url(publicId, {
      secure: true,
      type: 'authenticated',
      sign_url: true,
      fetch_format: 'auto',
      quality: 'auto',
    });
  }

  async uploadPrivateRawFile(
    file: BufferedUploadFile,
    folder: string,
    publicIdPrefix: string,
  ): Promise<CloudinaryRawUploadResult> {
    this.assertConfigured();

    const publicId = `${publicIdPrefix}-${Date.now()}`;

    return new Promise<CloudinaryRawUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          overwrite: false,
          resource_type: 'raw',
          type: 'private',
          invalidate: true,
          filename_override: file.originalname,
          use_filename: false,
        },
        (error, result) => {
          if (error || !result) {
            reject(new InternalServerErrorException('Could not upload file. Please try again.'));
            return;
          }

          resolve({
            publicId: result.public_id,
            bytes: result.bytes ?? file.size,
            originalFilename: result.original_filename ?? null,
            format: result.format ?? null,
            resourceType: result.resource_type ?? 'raw',
          });
        },
      );

      Readable.from(file.buffer).pipe(uploadStream);
    });
  }

  async destroyRawFile(publicId: string) {
    this.assertConfigured();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'raw',
      type: 'private',
      invalidate: true,
    });
  }

  buildPrivateRawDownloadUrl(publicId: string, format: string, originalFilename: string, expiresAt: Date) {
    this.assertConfigured();

    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: 'raw',
      type: 'private',
      expires_at: Math.floor(expiresAt.getTime() / 1000),
      attachment: true,
    });
  }
}
