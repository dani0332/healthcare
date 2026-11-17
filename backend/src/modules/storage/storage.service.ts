import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, createHmac } from 'node:crypto';
import { getEnvironment } from '../../config/environment';
import {
  ALLOWED_PROFILE_PHOTO_MIME_TYPES,
  BufferedUploadFile,
  MAX_PROFILE_PHOTO_BYTES,
  StorageRawUploadResult,
  StorageUploadFile,
  StorageUploadResult,
} from './types';

type SignedRequest = {
  url: URL;
  headers: Record<string, string>;
};

function hashHex(value: Buffer | string) {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: Buffer | string, value: string) {
  return createHmac('sha256', key).update(value).digest();
}

function hmacHex(key: Buffer | string, value: string) {
  return createHmac('sha256', key).update(value).digest('hex');
}

function amzDate(date = new Date()) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function dateStamp(date = new Date()) {
  return amzDate(date).slice(0, 8);
}

function encodePathPart(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeQueryPart(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Key(key: string) {
  return key.split('/').map(encodePathPart).join('/');
}

function safeSegment(value: string) {
  return value.replace(/[/\\]/g, '-').replace(/[^\w.\-()+ ]/g, '_').trim() || 'file';
}

function inferFormat(filename: string) {
  const match = filename.match(/\.([A-Za-z0-9]+)$/);
  return match ? match[1].toLowerCase() : null;
}

function isStorageConnectionError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const cause = (error as { cause?: unknown }).cause;
  const record = (cause && typeof cause === 'object' ? cause : error) as {
    code?: unknown;
    message?: unknown;
  };

  return (
    record.code === 'ECONNREFUSED' ||
    record.code === 'ENOTFOUND' ||
    record.code === 'ETIMEDOUT' ||
    (typeof record.message === 'string' && record.message.toLowerCase().includes('fetch failed'))
  );
}

@Injectable()
export class S3StorageService implements OnModuleInit {
  private configured = false;
  private readonly environment = getEnvironment();

  onModuleInit() {
    this.configured = Boolean(
      this.environment.s3Bucket &&
        this.environment.s3Region &&
        this.environment.s3AccessKeyId &&
        this.environment.s3SecretAccessKey,
    );
  }

  isConfigured() {
    return this.configured;
  }

  assertConfigured() {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'S3 storage is not configured. Set S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.',
      );
    }
  }

  validateImageFile(file: StorageUploadFile) {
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

  async uploadImage(file: StorageUploadFile, folder: string, publicIdPrefix: string): Promise<StorageUploadResult> {
    return this.uploadPrivateImage(file, folder, publicIdPrefix);
  }

  async uploadPrivateImage(file: StorageUploadFile, folder: string, publicIdPrefix: string): Promise<StorageUploadResult> {
    this.assertConfigured();
    this.validateImageFile(file);

    const key = this.buildObjectKey(folder, `${publicIdPrefix}-${Date.now()}-${safeSegment(file.originalname)}`);
    await this.putObject(key, file.buffer, file.mimetype, file.originalname);

    return {
      publicId: key,
      secureUrl: this.buildImageUrl(key),
      bytes: file.size,
    };
  }

  async uploadPrivateRawFile(file: BufferedUploadFile, folder: string, publicIdPrefix: string): Promise<StorageRawUploadResult> {
    this.assertConfigured();

    const key = this.buildObjectKey(folder, `${publicIdPrefix}-${Date.now()}-${safeSegment(file.originalname)}`);
    await this.putObject(key, file.buffer, file.mimetype || 'application/octet-stream', file.originalname);

    return {
      publicId: key,
      bytes: file.size,
      originalFilename: file.originalname,
      format: inferFormat(file.originalname),
      resourceType: 'raw',
    };
  }

  async destroyImage(publicId: string) {
    await this.deleteObject(publicId);
  }

  async destroyPrivateImage(publicId: string) {
    await this.deleteObject(publicId);
  }

  async destroyRawFile(publicId: string) {
    await this.deleteObject(publicId);
  }

  async getPrivateRawFile(publicId: string) {
    this.assertConfigured();

    const signed = this.signRequest('GET', publicId, 'UNSIGNED-PAYLOAD');
    const response = await this.fetchStorage(signed.url, {
      method: 'GET',
      headers: signed.headers,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new InternalServerErrorException(`Could not download file from S3. ${text}`.trim());
    }

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('content-type'),
      contentLength: response.headers.get('content-length'),
    };
  }

  buildImageUrl(publicId: string) {
    if (!this.configured || !publicId.trim()) {
      return null;
    }

    return this.buildPresignedUrl('GET', publicId, 3600).toString();
  }

  buildPrivateImageUrl(publicId: string) {
    if (!this.configured || !publicId.trim()) {
      return null;
    }

    return this.buildPresignedUrl('GET', publicId, 3600).toString();
  }

  buildPrivateRawDownloadUrl(
    publicId: string,
    _format: string,
    originalFilename: string,
    expiresAt: Date,
    disposition: 'inline' | 'attachment' = 'inline',
  ) {
    this.assertConfigured();
    const ttlSeconds = Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000));

    return this.buildPresignedUrl('GET', publicId, ttlSeconds, {
      'response-content-disposition': `${disposition}; filename="${originalFilename.replace(/"/g, '')}"`,
    }).toString();
  }

  private buildObjectKey(folder: string, filename: string) {
    return `${folder}/${filename}`
      .split('/')
      .map((part) => safeSegment(part))
      .filter(Boolean)
      .join('/');
  }

  private async putObject(key: string, body: Buffer, contentType: string, originalFilename: string) {
    const contentHash = hashHex(body);
    const encryption = this.environment.s3ServerSideEncryption.trim();
    const signed = this.signRequest('PUT', key, contentHash, {
      'content-type': contentType,
      'x-amz-meta-original-filename': encodeURIComponent(originalFilename),
      ...(encryption ? { 'x-amz-server-side-encryption': encryption } : {}),
    });

    const response = await this.fetchStorage(signed.url, {
      method: 'PUT',
      headers: signed.headers,
      body: new Uint8Array(body),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      if (/InvalidAccessKeyId|The AWS Access Key Id you provided does not exist/i.test(text)) {
        throw new ServiceUnavailableException(
          'Profile photo storage credentials are invalid or expired. Update S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY on the backend.',
        );
      }

      throw new InternalServerErrorException(`Could not upload file to S3. ${text}`.trim());
    }
  }

  private async deleteObject(key: string) {
    this.assertConfigured();
    if (!key.trim()) return;

    const signed = this.signRequest('DELETE', key, hashHex(''));
    const response = await this.fetchStorage(signed.url, {
      method: 'DELETE',
      headers: signed.headers,
    });

    if (!response.ok && response.status !== 404) {
      const text = await response.text().catch(() => '');
      throw new InternalServerErrorException(`Could not delete file from S3. ${text}`.trim());
    }
  }

  private buildBaseUrl(key: string) {
    const bucket = this.environment.s3Bucket;
    const encodedKey = encodeS3Key(key);

    if (this.environment.s3Endpoint) {
      const endpoint = new URL(this.environment.s3Endpoint);
      if (this.environment.s3ForcePathStyle) {
        endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, '')}/${bucket}/${encodedKey}`;
      } else {
        endpoint.hostname = `${bucket}.${endpoint.hostname}`;
        endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, '')}/${encodedKey}`;
      }
      return endpoint;
    }

    return new URL(`https://${bucket}.s3.${this.environment.s3Region}.amazonaws.com/${encodedKey}`);
  }

  private signRequest(method: string, key: string, payloadHash: string, extraHeaders: Record<string, string> = {}): SignedRequest {
    this.assertConfigured();

    const now = new Date();
    const stamp = dateStamp(now);
    const timestamp = amzDate(now);
    const url = this.buildBaseUrl(key);
    const headers: Record<string, string> = {
      host: url.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': timestamp,
      ...extraHeaders,
    };

    const signedHeaderKeys = Object.keys(headers).map((header) => header.toLowerCase()).sort();
    const canonicalHeaders = signedHeaderKeys.map((header) => `${header}:${headers[header] ?? headers[Object.keys(headers).find((key) => key.toLowerCase() === header) ?? '']}\n`).join('');
    const signedHeaders = signedHeaderKeys.join(';');
    const canonicalRequest = [
      method,
      url.pathname,
      url.searchParams.toString(),
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${stamp}/${this.environment.s3Region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      timestamp,
      credentialScope,
      hashHex(canonicalRequest),
    ].join('\n');
    const signingKey = this.getSigningKey(stamp);
    const signature = hmacHex(signingKey, stringToSign);

    return {
      url,
      headers: {
        ...extraHeaders,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': timestamp,
        Authorization: `AWS4-HMAC-SHA256 Credential=${this.environment.s3AccessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      },
    };
  }

  private buildPresignedUrl(method: string, key: string, expiresSeconds: number, params: Record<string, string> = {}) {
    this.assertConfigured();

    const now = new Date();
    const stamp = dateStamp(now);
    const timestamp = amzDate(now);
    const credentialScope = `${stamp}/${this.environment.s3Region}/s3/aws4_request`;
    const url = this.buildBaseUrl(key);

    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, value);
    }

    url.searchParams.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
    url.searchParams.set('X-Amz-Credential', `${this.environment.s3AccessKeyId}/${credentialScope}`);
    url.searchParams.set('X-Amz-Date', timestamp);
    url.searchParams.set('X-Amz-Expires', String(Math.min(expiresSeconds, 604800)));
    url.searchParams.set('X-Amz-SignedHeaders', 'host');

    const sortedQuery = Array.from(url.searchParams.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, value]) => `${encodeQueryPart(name)}=${encodeQueryPart(value)}`)
      .join('&');

    const canonicalRequest = [
      method,
      url.pathname,
      sortedQuery,
      `host:${url.host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      timestamp,
      credentialScope,
      hashHex(canonicalRequest),
    ].join('\n');
    const signature = hmacHex(this.getSigningKey(stamp), stringToSign);
    url.search = `${sortedQuery}&X-Amz-Signature=${encodeQueryPart(signature)}`;
    return url;
  }

  private getSigningKey(stamp: string) {
    const dateKey = hmac(`AWS4${this.environment.s3SecretAccessKey}`, stamp);
    const regionKey = hmac(dateKey, this.environment.s3Region);
    const serviceKey = hmac(regionKey, 's3');
    return hmac(serviceKey, 'aws4_request');
  }

  private async fetchStorage(url: URL, init: RequestInit) {
    try {
      return await fetch(url, init);
    } catch (error) {
      if (isStorageConnectionError(error)) {
        throw new ServiceUnavailableException(
          this.environment.s3Endpoint
            ? `Document storage is not reachable at ${this.environment.s3Endpoint}. Start MinIO or update S3_ENDPOINT to a reachable S3-compatible service.`
            : 'Document storage is not reachable. Check the AWS S3 bucket, region, credentials, and network access.',
        );
      }

      throw error;
    }
  }
}
