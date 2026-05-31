import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { getEnvironment } from '../../../config/environment';

@Injectable()
export class EncryptionService {
  private readonly key: Buffer;

  constructor() {
    const env = getEnvironment();
    if (!env.appEncryptionKey) {
      throw new InternalServerErrorException('APP_ENCRYPTION_KEY is required for encrypted MFA secrets.');
    }

    const rawKey = env.appEncryptionKey.includes('-----BEGIN') ? Buffer.from(env.appEncryptionKey) : Buffer.from(env.appEncryptionKey, 'base64');
    this.key = rawKey.length === 32 ? rawKey : Buffer.from(rawKey.toString('utf8').slice(0, 32).padEnd(32, '0'));
  }

  encrypt(value: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, encrypted]).toString('base64');
  }

  decrypt(value: string) {
    const buffer = Buffer.from(value, 'base64');
    const iv = buffer.subarray(0, 12);
    const tag = buffer.subarray(12, 28);
    const encrypted = buffer.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }
}
