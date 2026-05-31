import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { getEnvironment } from '../../../config/environment';

@Injectable()
export class PasswordService {
  private readonly saltRounds = getEnvironment().bcryptSaltRounds;

  async hash(password: string) {
    return bcrypt.hash(password, this.saltRounds);
  }

  async compare(password: string, hash: string) {
    return bcrypt.compare(password, hash);
  }

  hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
