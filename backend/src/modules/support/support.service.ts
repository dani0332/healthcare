import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { EmailService } from '../notifications/email.service';
import { CreateSupportRequestDto } from './dto/create-support-request.dto';

type SupportRequester = {
  /** Null for the public form, where nobody has signed in to attribute the message to. */
  id: string | null;
  email: string;
  fullName: string | null;
};

/**
 * Messages sent through the Contact Support form.
 *
 * Nothing is stored. A support request is correspondence, not a care record — keeping a
 * second copy of whatever health detail somebody chose to put in the box would mean holding
 * that data in a place with none of the protections the rest of the record has, for no
 * benefit over the support inbox itself.
 */
@Injectable()
export class SupportService {
  private readonly logger = new Logger(SupportService.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  async submit(
    requester: SupportRequester,
    dto: CreateSupportRequestDto,
    ipAddress?: string | null,
    userAgent?: string | null,
  ) {
    try {
      await this.emailService.sendSupportRequestEmail({
        name: dto.name,
        email: dto.email,
        topic: dto.topic,
        message: dto.message,
        accountId: requester.id,
      });
    } catch (error) {
      // Reported rather than swallowed: the form shows success only when this resolves, and
      // telling somebody their message was sent when it was not is the bug being fixed.
      this.logger.error(`Support request from ${requester.email} could not be delivered: ${(error as Error).message}`);
      throw new ServiceUnavailableException('We could not send your message right now. Please try again in a moment.');
    }

    await this.auditService.record({
      userId: requester.id,
      userEmail: requester.email,
      userName: requester.fullName,
      action: 'send_support_request',
      resourceType: 'support',
      ipAddress,
      userAgent,
      // The topic and the reply address, never the message: the audit log is read by staff
      // who have no reason to see what somebody wrote to support in confidence.
      metadata: { topic: dto.topic ?? null, replyTo: dto.email },
    });

    return { message: 'Thanks — your message is with our care support team. We will reply by email.' };
  }
}
