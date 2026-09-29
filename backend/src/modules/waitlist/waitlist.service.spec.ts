import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { EmailService } from '../notifications/email.service';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { CreateWaitlistEntryDto } from './dto/create-waitlist-entry.dto';
import { WaitlistEntryEntity } from './entities/waitlist-entry.entity';
import { WaitlistService } from './waitlist.service';

const dto: CreateWaitlistEntryDto = {
  firstName: 'Ava',
  lastName: 'Nguyen',
  email: 'ava@example.com',
  consent: true,
  turnstileToken: 'turnstile-token',
};

function buildEntry(overrides: Partial<WaitlistEntryEntity> = {}): WaitlistEntryEntity {
  return {
    id: 'waitlist-1',
    firstName: 'Ava',
    lastName: 'Nguyen',
    email: 'ava@example.com',
    status: 'pending',
    notes: null,
    invitedAt: null,
    statusUpdatedByEmail: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  };
}

describe('WaitlistService', () => {
  let repository: jest.Mocked<Pick<Repository<WaitlistEntryEntity>, 'findOne' | 'create' | 'save'>>;
  let emailService: jest.Mocked<Pick<EmailService, 'sendWaitlistConfirmationEmail'>>;
  let service: WaitlistService;
  let fetchMock: jest.Mock;
  let featureFlags: { isEnabled: jest.Mock };

  beforeEach(() => {
    repository = {
      findOne: jest.fn(),
      create: jest.fn((input) => input as WaitlistEntryEntity),
      save: jest.fn(),
    } as unknown as jest.Mocked<Pick<Repository<WaitlistEntryEntity>, 'findOne' | 'create' | 'save'>>;
    emailService = {
      sendWaitlistConfirmationEmail: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<Pick<EmailService, 'sendWaitlistConfirmationEmail'>>;
    fetchMock = jest.fn().mockResolvedValue({ json: async () => ({ success: true }) });
    global.fetch = fetchMock as unknown as typeof fetch;
    featureFlags = { isEnabled: jest.fn().mockResolvedValue(true) };
    service = new WaitlistService(
      repository as unknown as Repository<WaitlistEntryEntity>,
      emailService as unknown as EmailService,
      { get: () => 'turnstile-secret' } as unknown as ConfigService,
      featureFlags as unknown as FeatureFlagsService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stores a new entry and sends the confirmation email', async () => {
    repository.findOne.mockResolvedValue(null);
    repository.save.mockResolvedValue(buildEntry());

    const result = await service.join(dto);

    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(emailService.sendWaitlistConfirmationEmail).toHaveBeenCalledWith('ava@example.com', 'Ava');
    expect(result).toEqual({ id: 'waitlist-1', email: 'ava@example.com', alreadyJoined: false });
  });

  it('treats a duplicate active email as a successful re-submit and still emails', async () => {
    const existing = buildEntry({ firstName: 'Old', lastName: 'Name' });
    repository.findOne.mockResolvedValue(existing);
    repository.save.mockImplementation(async (entity) => entity as WaitlistEntryEntity);

    const result = await service.join(dto);

    expect(repository.create).not.toHaveBeenCalled();
    expect(existing.firstName).toBe('Ava');
    expect(existing.lastName).toBe('Nguyen');
    expect(emailService.sendWaitlistConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(result.alreadyJoined).toBe(true);
  });

  it('resolves successfully when the confirmation email fails', async () => {
    repository.findOne.mockResolvedValue(null);
    repository.save.mockResolvedValue(buildEntry());
    emailService.sendWaitlistConfirmationEmail.mockRejectedValue(new Error('SendGrid down'));

    await expect(service.join(dto)).resolves.toEqual({
      id: 'waitlist-1',
      email: 'ava@example.com',
      alreadyJoined: false,
    });
  });

  it('recovers from a concurrent unique violation via the already-joined path', async () => {
    const stored = buildEntry({ id: 'waitlist-2' });
    repository.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(stored);
    repository.save.mockRejectedValue(Object.assign(new Error('duplicate key'), { code: '23505' }));

    const result = await service.join(dto);

    expect(result).toEqual({ id: 'waitlist-2', email: 'ava@example.com', alreadyJoined: true });
    expect(emailService.sendWaitlistConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  it('rejects a failed Turnstile check without touching the database', async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }) });

    await expect(service.join(dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.findOne).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
    expect(emailService.sendWaitlistConfirmationEmail).not.toHaveBeenCalled();
  });

  it('fails closed when the Turnstile secret is not configured', async () => {
    service = new WaitlistService(
      repository as unknown as Repository<WaitlistEntryEntity>,
      emailService as unknown as EmailService,
      { get: () => undefined } as unknown as ConfigService,
      featureFlags as unknown as FeatureFlagsService,
    );

    await expect(service.join(dto)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('refuses the submission when the waitlist is switched off', async () => {
    featureFlags.isEnabled.mockResolvedValue(false);

    await expect(service.join(dto)).rejects.toBeInstanceOf(ForbiddenException);
    // Checked before the captcha, so a closed waitlist costs no Turnstile round trip.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });
});
