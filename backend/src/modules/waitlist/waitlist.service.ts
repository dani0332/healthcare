import { BadRequestException, ForbiddenException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '../notifications/email.service';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { CreateWaitlistEntryDto } from './dto/create-waitlist-entry.dto';
import { WaitlistEntryEntity } from './entities/waitlist-entry.entity';

const UNIQUE_VIOLATION = '23505';

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === UNIQUE_VIOLATION;
}

@Injectable()
export class WaitlistService {
  private readonly logger = new Logger(WaitlistService.name);

  constructor(
    @InjectRepository(WaitlistEntryEntity)
    private readonly waitlistRepository: Repository<WaitlistEntryEntity>,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  private async verifyTurnstile(token: string, remoteIp?: string) {
    const secret = this.config.get<string>('TURNSTILE_SECRET_KEY')?.trim();
    if (!secret) {
      throw new ServiceUnavailableException('Waitlist verification is not configured.');
    }

    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) {
      body.set('remoteip', remoteIp);
    }

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const verification = (await response.json()) as { success?: boolean; ['error-codes']?: string[] };

    if (!verification.success) {
      this.logger.warn(`Turnstile verification failed: ${(verification['error-codes'] ?? ['unknown-error']).join(', ')}`);
      throw new BadRequestException('Please complete the security check and try again.');
    }
  }

  async join(dto: CreateWaitlistEntryDto, remoteIp?: string) {
    // Checked before the captcha so a closed waitlist costs nothing to refuse. The web app
    // hides the form when this is off; this is what actually enforces it.
    if (!(await this.featureFlags.isEnabled('customer_waitlist'))) {
      throw new ForbiddenException('The waitlist is closed right now.');
    }

    // Verify before touching the database so bots never create rows.
    await this.verifyTurnstile(dto.turnstileToken, remoteIp);

    const existing = await this.waitlistRepository.findOne({ where: { email: dto.email } });
    let entry: WaitlistEntryEntity;
    let alreadyJoined = Boolean(existing);

    if (existing) {
      existing.firstName = dto.firstName;
      existing.lastName = dto.lastName;
      entry = await this.waitlistRepository.save(existing);
    } else {
      try {
        entry = await this.waitlistRepository.save(
          this.waitlistRepository.create({
            firstName: dto.firstName,
            lastName: dto.lastName,
            email: dto.email,
          }),
        );
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }

        // Concurrent submit of the same address won the partial unique index.
        const concurrent = await this.waitlistRepository.findOne({ where: { email: dto.email } });
        if (!concurrent) {
          throw error;
        }

        entry = concurrent;
        alreadyJoined = true;
      }
    }

    // A signup must never be lost to a mail outage; the row is already committed.
    try {
      await this.emailService.sendWaitlistConfirmationEmail(entry.email, entry.firstName);
    } catch (error) {
      this.logger.error(`Failed to send waitlist confirmation email to ${entry.email}`, error as Error);
    }

    return { id: entry.id, email: entry.email, alreadyJoined };
  }
}