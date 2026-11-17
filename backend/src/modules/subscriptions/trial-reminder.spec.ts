import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { EmailService } from '../notifications/email.service';
import { SubscriptionStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { SubscriptionEntity } from './entities/subscription.entity';
import { TRIAL_REMINDER_LEAD_DAYS, TrialReminderService } from './trial-reminder.service';

const NOW = new Date('2026-06-01T12:00:00.000Z');

function days(count: number) {
  return new Date(NOW.getTime() + count * 24 * 60 * 60 * 1000);
}

/**
 * The trial-ending warning, and the thing that must not happen: sending it twice.
 *
 * A sweep runs every few hours, so anything that matches the window keeps matching until
 * something records that it was sent. Without that record a customer three days from the
 * end of a trial would be emailed on every pass.
 */
describe('TrialReminderService', () => {
  let service: TrialReminderService;
  let subscriptions: { find: jest.Mock; save: jest.Mock; count: jest.Mock };
  let email: { sendTrialEndingEmail: jest.Mock };
  let subscription: Partial<SubscriptionEntity>;

  beforeEach(async () => {
    // The service reads the environment to build the settings link in the email.
    process.env.FRONTEND_URL = 'http://localhost:3000';

    subscription = {
      id: 'sub-1',
      userId: 'user-1',
      plan: 'duo' as SubscriptionEntity['plan'],
      status: SubscriptionStatus.TRIALING,
      trialEndsAt: days(2),
      trialEndingNotifiedAt: null,
    };

    subscriptions = {
      find: jest.fn(async () => [subscription]),
      save: jest.fn(async (value) => value),
      count: jest.fn(async () => 0),
    };
    email = { sendTrialEndingEmail: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        TrialReminderService,
        { provide: getRepositoryToken(SubscriptionEntity), useValue: subscriptions },
        {
          provide: getRepositoryToken(UserEntity),
          useValue: { findOne: jest.fn(async () => ({ id: 'user-1', email: 'carer@example.com', fullName: 'Dana' })) },
        },
        { provide: EmailService, useValue: email },
      ],
    }).compile();

    service = moduleRef.get(TrialReminderService);
  });

  afterEach(() => jest.clearAllMocks());

  it('emails a trial ending inside the warning window', async () => {
    const sent = await service.sendDueReminders(NOW);

    expect(sent).toBe(1);
    expect(email.sendTrialEndingEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'carer@example.com', trialEndsAt: subscription.trialEndsAt }),
    );
  });

  it('records that the warning was sent', async () => {
    await service.sendDueReminders(NOW);

    // This is what stops the next sweep from sending it again.
    expect(subscription.trialEndingNotifiedAt).toBeInstanceOf(Date);
  });

  it('claims the row before sending, not after', async () => {
    const order: string[] = [];
    subscriptions.save.mockImplementation(async (value) => {
      order.push('save');
      return value;
    });
    email.sendTrialEndingEmail.mockImplementation(async () => {
      order.push('send');
    });

    await service.sendDueReminders(NOW);

    // If the email throws, this customer is not retried — the right trade for a billing
    // warning, where one missed notice is recoverable but a loop of duplicates is not.
    expect(order).toEqual(['save', 'send']);
  });

  it('still counts the row as notified when the email fails', async () => {
    email.sendTrialEndingEmail.mockRejectedValue(new Error('SMTP down'));

    const sent = await service.sendDueReminders(NOW);

    expect(sent).toBe(0);
    expect(subscription.trialEndingNotifiedAt).toBeInstanceOf(Date);
  });

  it('asks only for trialling rows that have not been warned, ending between now and the lead time', async () => {
    await service.sendDueReminders(NOW);

    const where = subscriptions.find.mock.calls[0]?.[0]?.where;
    expect(where.status).toBe(SubscriptionStatus.TRIALING);
    // The lower bound is `now`: a trial that already converted must not be warned about
    // retrospectively, because by then the charge has happened and the message is wrong.
    expect(where.trialEndsAt._value).toEqual([NOW, days(TRIAL_REMINDER_LEAD_DAYS)]);
  });

  it('does not run two sweeps at once', async () => {
    let release: () => void = () => {};
    subscriptions.find.mockImplementation(
      () => new Promise((resolve) => {
        release = () => resolve([subscription]);
      }),
    );

    const first = service.sendDueReminders(NOW);
    const second = await service.sendDueReminders(NOW);

    // The second call returns immediately rather than racing the first over the same rows.
    expect(second).toBe(0);
    release();
    await first;
  });
});
