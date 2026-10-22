import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { EmailService } from '../notifications/email.service';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { SubscriptionEntity } from './entities/subscription.entity';

/** How long before a trial ends that the warning goes out. */
export const TRIAL_REMINDER_LEAD_DAYS = 3;

const POLL_INTERVAL_MS = 6 * 60 * 60 * 1000;
const INITIAL_POLL_DELAY_MS = 60 * 1000;
const BATCH_SIZE = 50;

/**
 * Warns customers before a free trial converts into a charge.
 *
 * Polling rather than a scheduler, matching `AppointmentReminderService`: the project runs
 * on ECS with no cron, so the same pattern — an interval started on module init, a column
 * recording what has been sent — is what makes a reminder survive a restart without firing
 * twice.
 *
 * Every six hours is deliberately coarse. The deadline this describes is days away, and a
 * tighter poll would buy nothing while multiplying the chance of two tasks sweeping at
 * once. Where that does happen, the `trial_ending_notified_at` write is the arbiter: a
 * second sweep finds nothing left to send.
 */
@Injectable()
export class TrialReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TrialReminderService.name);
  private readonly env = getEnvironment();
  private interval: ReturnType<typeof setInterval> | null = null;
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private sweeping = false;

  constructor(
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly emailService: EmailService,
  ) {}

  onModuleInit() {
    this.initialTimer = setTimeout(() => void this.sendDueReminders(), INITIAL_POLL_DELAY_MS);
    this.interval = setInterval(() => void this.sendDueReminders(), POLL_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.initialTimer) clearTimeout(this.initialTimer);
    if (this.interval) clearInterval(this.interval);
  }

  /**
   * One sweep. Public so it can be driven directly from a test rather than by waiting for
   * an interval.
   */
  async sendDueReminders(now = new Date()): Promise<number> {
    // Overlapping sweeps would race on the same rows for no benefit.
    if (this.sweeping) return 0;
    this.sweeping = true;

    try {
      const windowEnd = new Date(now.getTime() + TRIAL_REMINDER_LEAD_DAYS * 24 * 60 * 60 * 1000);

      const due = await this.subscriptionRepository.find({
        where: {
          status: SubscriptionStatus.TRIALING,
          trialEndingNotifiedAt: IsNull(),
          // `now` as the lower bound, so a trial that has already ended is not warned about
          // retrospectively — by then the charge has happened and the message would be wrong.
          trialEndsAt: Between(now, windowEnd),
        },
        order: { trialEndsAt: 'ASC' },
        take: BATCH_SIZE,
      });

      if (!due.length) return 0;

      let sent = 0;
      for (const subscription of due) {
        // Claimed before the send, not after. If the email throws, this customer is not
        // retried on the next sweep — which is the right trade for a billing warning: one
        // missed notice is recoverable, a loop of duplicates is what gets support called.
        subscription.trialEndingNotifiedAt = new Date();
        await this.subscriptionRepository.save(subscription);

        try {
          await this.notify(subscription);
          sent += 1;
        } catch (error) {
          this.logger.error(
            `Could not send the trial-ending reminder for subscription ${subscription.id}: ${
              error instanceof Error ? error.message : 'unknown error'
            }`,
          );
        }
      }

      if (sent > 0) {
        this.logger.log(`Sent ${sent} trial-ending reminder(s).`);
      }

      return sent;
    } catch (error) {
      this.logger.error(
        `Trial-ending reminder sweep failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return 0;
    } finally {
      this.sweeping = false;
    }
  }

  private async notify(subscription: SubscriptionEntity) {
    const user = await this.userRepository.findOne({
      where: { id: subscription.userId },
      select: { id: true, email: true, fullName: true },
    });

    if (!user?.email) {
      this.logger.warn(`Subscription ${subscription.id} has no user to email.`);
      return;
    }

    if (!subscription.trialEndsAt) return;

    await this.emailService.sendTrialEndingEmail({
      to: user.email,
      recipientName: user.fullName,
      planName: subscription.plan,
      trialEndsAt: subscription.trialEndsAt,
      billingUrl: `${this.env.frontendUrl}/settings`,
    });
  }

  /** Rows whose trial has already converted but which were never warned. For reconciliation. */
  async countMissedWarnings(now = new Date()) {
    return this.subscriptionRepository.count({
      where: {
        trialEndingNotifiedAt: IsNull(),
        // A bounded range rather than a null check plus a comparison: `Between` already
        // excludes nulls, and the epoch lower bound covers every row that has a date.
        trialEndsAt: Between(new Date(0), now),
      },
    });
  }
}
