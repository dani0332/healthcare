import { Injectable } from '@nestjs/common';
import * as speakeasy from 'speakeasy';
import { randomBytes } from 'crypto';
import { EncryptionService } from './encryption.service';
import { PasswordService } from './password.service';
import { UserEntity } from '../../users/entities/user.entity';

@Injectable()
export class MfaService {
  constructor(
    private readonly encryptionService: EncryptionService,
    private readonly passwordService: PasswordService,
  ) {}

  generateSecret(email: string) {
    const secret = speakeasy.generateSecret({
      name: `Welluna (${email})`,
      issuer: 'Welluna',
      length: 20,
    });

    return {
      secret: secret.base32,
      otpauthUrl: secret.otpauth_url ?? '',
    };
  }

  encryptSecret(secret: string) {
    return this.encryptionService.encrypt(secret);
  }

  decryptSecret(secret: string) {
    return this.encryptionService.decrypt(secret);
  }

  verifyTotp(secret: string, code: string) {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 1,
    });
  }

  generateBackupCodes(count = 10) {
    return Array.from({ length: count }, () => {
      const code = randomBytes(4).toString('hex').toUpperCase();
      return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
    });
  }

  hashBackupCodes(codes: string[]) {
    return codes.map((code) => this.passwordService.hashToken(code));
  }

  /**
   * Structurally typed rather than bound to `UserEntity` so admin accounts, which live in
   * their own table, can reuse the same backup-code handling.
   */
  consumeBackupCode(user: Pick<UserEntity, 'mfaBackupCodesHash'>, code: string) {
    const hashes = user.mfaBackupCodesHash ?? [];
    const hashedCode = this.passwordService.hashToken(code);
    const matchIndex = hashes.findIndex((hash) => hash === hashedCode);

    if (matchIndex === -1) {
      return { valid: false, remainingHashes: hashes };
    }

    const remainingHashes = hashes.filter((_, index) => index !== matchIndex);
    return { valid: true, remainingHashes };
  }
}
