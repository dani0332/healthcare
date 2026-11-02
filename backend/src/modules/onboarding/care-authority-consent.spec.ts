import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { S3StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import { OnboardingService } from './onboarding.service';
import { CARE_AUTHORITY_CONSENT_VERSION } from './onboarding.constants';

/**
 * The care-authority attestation at the end of onboarding.
 *
 * This is the record Welluna would be asked to produce if somebody disputed that a profile
 * about them should exist, so the tests are about the gate holding when the request does not
 * carry the consent, and about one attestation producing exactly one record.
 */
describe('onboarding care-authority consent', () => {
  let service: OnboardingService;
  let users: {
    requireById: jest.Mock;
    acceptTerms: jest.Mock;
    updatePreferences: jest.Mock;
    updateGuideProgress: jest.Mock;
    hasAcceptedCareAuthority: jest.Mock;
    recordCareAuthorityConsent: jest.Mock;
  };
  let audit: { record: jest.Mock };

  const user = {
    id: 'user-1',
    email: 'carer@example.com',
    fullName: 'Carer',
    termsAcceptances: [],
    guideProgress: { completedSteps: [] },
    preferences: {},
  };

  beforeEach(async () => {
    // The service reads the environment to build the post-onboarding redirect; without this
    // every test fails on configuration rather than on the behaviour under test.
    process.env.FRONTEND_URL = 'https://staging.getwelluna.com';

    users = {
      requireById: jest.fn(async () => user),
      acceptTerms: jest.fn(),
      updatePreferences: jest.fn(),
      updateGuideProgress: jest.fn(),
      hasAcceptedCareAuthority: jest.fn(async () => false),
      recordCareAuthorityConsent: jest.fn(),
    };
    audit = { record: jest.fn() };

    const profiles = { findOne: jest.fn(async () => null), count: jest.fn(async () => 0) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OnboardingService,
        { provide: UsersService, useValue: users },
        { provide: getRepositoryToken(CareProfileEntity), useValue: profiles },
        { provide: getRepositoryToken(MedicationEntity), useValue: { count: jest.fn(async () => 0) } },
        { provide: S3StorageService, useValue: { isConfigured: () => false, buildPrivateImageUrl: jest.fn() } },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = moduleRef.get(OnboardingService);
  });

  afterEach(() => jest.clearAllMocks());

  it('refuses to finish onboarding when the attestation is absent', async () => {
    await expect(service.completeOnboarding('user-1', {}, '203.0.113.5', 'jest')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    // Nothing is written either: a half-finished completion would leave the account past the
    // gate without a record of having passed it.
    expect(users.updatePreferences).not.toHaveBeenCalled();
    expect(users.recordCareAuthorityConsent).not.toHaveBeenCalled();
  });

  it('records the attestation with the wording version, address and agent', async () => {
    await service.completeOnboarding('user-1', { careAuthorityAccepted: true }, '203.0.113.5', 'jest');

    expect(users.recordCareAuthorityConsent).toHaveBeenCalledWith(
      'user-1',
      CARE_AUTHORITY_CONSENT_VERSION,
      '203.0.113.5',
      'jest',
    );
  });

  it('writes an audit entry naming what was agreed to', async () => {
    await service.completeOnboarding('user-1', { careAuthorityAccepted: true }, '203.0.113.5', 'jest');

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'accept_care_authority',
        metadata: { consentVersion: CARE_AUTHORITY_CONSENT_VERSION },
      }),
    );
  });

  it('lets an account that already attested through without asking again', async () => {
    users.hasAcceptedCareAuthority.mockResolvedValue(true);

    await service.completeOnboarding('user-1', {}, '203.0.113.5', 'jest');

    // Re-running the page must not file a second attestation against the same wording.
    expect(users.recordCareAuthorityConsent).not.toHaveBeenCalled();
    expect(users.updatePreferences).toHaveBeenCalled();
  });

  it('reports whether the attestation is on record so the page knows what to ask', async () => {
    users.hasAcceptedCareAuthority.mockResolvedValue(true);

    const state = await service.getState('user-1');

    expect(state.careAuthorityVersion).toBe(CARE_AUTHORITY_CONSENT_VERSION);
    expect(state.hasAcceptedCareAuthority).toBe(true);
  });
});
