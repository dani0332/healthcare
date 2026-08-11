import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CreateWaitlistDto } from './dto';

@Injectable()
export class WaitlistService { constructor(private readonly config: ConfigService) {} 
 async create(dto: CreateWaitlistDto, remoteIp?: string) {
  if (!dto.consent) throw new BadRequestException('Consent is required.');
  const secret = this.config.get<string>('TURNSTILE_SECRET_KEY')?.trim();
  if (!secret) throw new ServiceUnavailableException('Waitlist verification is not configured.');
  const body = new URLSearchParams({ secret, response: dto.turnstileToken }); if (remoteIp) body.set('remoteip', remoteIp);
  const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  const verification = await result.json() as { success?: boolean; ['error-codes']?: string[] }; if (!verification.success) { console.warn('[waitlist] Turnstile verification failed:', verification['error-codes'] ?? ['unknown-error']); throw new BadRequestException('Please complete the security check and try again.'); }
  return { message: 'Thanks for joining the Welluna waitlist!' };
 }
}
