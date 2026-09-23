import { ForbiddenException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { SubscriptionPlanEntity } from '../subscriptions/entities/subscription-plan.entity';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';
import { EntitlementsService } from './entitlements.service';

const ESSENTIAL_LIMITS = {
  maxProfiles: 1,
  maxCircleMembersPerProfile: 2,
  maxMedicationsPerProfile: 3,
  maxUpcomingAppointments: 5,
  vitalsHistoryDays: 30,
  storageBytes: 100 * 1024 * 1024,
  aiMonthlyMessages: 0,
};

describe('EntitlementsService', () => {
  let service: EntitlementsService;
  let userRepository: { findOne: jest.Mock };
  let planRepository: { findOne: jest.Mock };
  let profileRepository: { count: jest.Mock; find: jest.Mock; findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let circleRepository: { count: jest.Mock };
  let medicationRepository: { count: jest.Mock };
  let documentRepository: { count: jest.Mock; createQueryBuilder: jest.Mock };
  let featureFlags: { isEnabled: jest.Mock };

  beforeEach(async () => {
    userRepository = { findOne: jest.fn().mockResolvedValue({ id: 'user-1', plan: UserPlan.ESSENTIAL }) };
    planRepository = { findOne: jest.fn().mockResolvedValue({ key: UserPlan.ESSENTIAL, limits: ESSENTIAL_LIMITS }) };
    profileRepository = {
      count: jest.fn().mockResolvedValue(0),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue({ id: 'profile-1', ownerId: 'user-1' }),
      createQueryBuilder: jest.fn(),
    };
    circleRepository = { count: jest.fn().mockResolvedValue(0) };
    medicationRepository = { count: jest.fn().mockResolvedValue(0) };
    documentRepository = {
      count: jest.fn().mockResolvedValue(0),
      createQueryBuilder: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ total: '0' }),
      })),
    };
    featureFlags = { isEnabled: jest.fn().mockResolvedValue(true) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        EntitlementsService,
        { provide: getRepositoryToken(UserEntity), useValue: userRepository },
        { provide: getRepositoryToken(SubscriptionPlanEntity), useValue: planRepository },
        { provide: getRepositoryToken(CareProfileEntity), useValue: profileRepository },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: circleRepository },
        { provide: getRepositoryToken(MedicationEntity), useValue: medicationRepository },
        { provide: getRepositoryToken(DocumentEntity), useValue: documentRepository },
        { provide: FeatureFlagsService, useValue: featureFlags },
      ],
    }).compile();

    service = moduleRef.get(EntitlementsService);
  });

  describe('profile limit', () => {
    it('allows the first profile on Essential', async () => {
      profileRepository.count.mockResolvedValue(0);
      await expect(service.assertCanCreateProfile('user-1')).resolves.toBeUndefined();
    });

    it('blocks the second profile on Essential', async () => {
      profileRepository.count.mockResolvedValue(1);
      await expect(service.assertCanCreateProfile('user-1')).rejects.toThrow(ForbiddenException);
    });

    it('treats a null limit as unlimited', async () => {
      planRepository.findOne.mockResolvedValue({ limits: { ...ESSENTIAL_LIMITS, maxProfiles: null } });
      profileRepository.count.mockResolvedValue(999);
      await expect(service.assertCanCreateProfile('user-1')).resolves.toBeUndefined();
    });
  });

  describe('circle member limit', () => {
    it('allows an invite while under the limit', async () => {
      circleRepository.count.mockResolvedValue(1);
      await expect(service.assertCanAddCircleMember('profile-1')).resolves.toBeUndefined();
    });

    it('blocks the invite that would exceed the limit', async () => {
      circleRepository.count.mockResolvedValue(2);
      await expect(service.assertCanAddCircleMember('profile-1')).rejects.toThrow(/2 circle members/);
    });

    it('charges the profile owner, not the admin doing the inviting', async () => {
      profileRepository.findOne.mockResolvedValue({ id: 'profile-1', ownerId: 'owner-9' });
      circleRepository.count.mockResolvedValue(0);

      await service.assertCanAddCircleMember('profile-1');

      expect(userRepository.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'owner-9' } }));
    });
  });

  describe('medication limit', () => {
    it('blocks the fourth medication on Essential', async () => {
      medicationRepository.count.mockResolvedValue(3);
      await expect(service.assertCanAddMedication('profile-1')).rejects.toThrow(/3 medications/);
    });

    it('allows the fourth when the plan is unlimited', async () => {
      planRepository.findOne.mockResolvedValue({ limits: { ...ESSENTIAL_LIMITS, maxMedicationsPerProfile: null } });
      medicationRepository.count.mockResolvedValue(3);
      await expect(service.assertCanAddMedication('profile-1')).resolves.toBeUndefined();
    });
  });

  describe('storage allowance', () => {
    function withUsedBytes(total: string) {
      documentRepository.createQueryBuilder.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ total }),
      });
      profileRepository.find.mockResolvedValue([{ id: 'profile-1' }]);
    }

    it('allows an upload that fits', async () => {
      withUsedBytes(String(10 * 1024 * 1024));
      await expect(service.assertWithinStorageAllowance('profile-1', 1024)).resolves.toBeUndefined();
    });

    it('blocks an upload that would cross the allowance', async () => {
      withUsedBytes(String(99 * 1024 * 1024));
      await expect(service.assertWithinStorageAllowance('profile-1', 5 * 1024 * 1024)).rejects.toThrow(/100 MB/);
    });
  });

  describe('AI allowance', () => {
    it('returns the plan allowance', async () => {
      planRepository.findOne.mockResolvedValue({ limits: { ...ESSENTIAL_LIMITS, aiMonthlyMessages: 100 } });
      await expect(service.getAiMonthlyAllowance('user-1')).resolves.toBe(100);
    });

    it('returns 0 for a plan with no AI, which callers must treat as "not included"', async () => {
      await expect(service.getAiMonthlyAllowance('user-1')).resolves.toBe(0);
    });
  });

  describe('the enforcement kill switch', () => {
    beforeEach(() => featureFlags.isEnabled.mockResolvedValue(false));

    it('lets every limit through when enforcement is off', async () => {
      profileRepository.count.mockResolvedValue(99);
      circleRepository.count.mockResolvedValue(99);
      medicationRepository.count.mockResolvedValue(99);

      await expect(service.assertCanCreateProfile('user-1')).resolves.toBeUndefined();
      await expect(service.assertCanAddCircleMember('profile-1')).resolves.toBeUndefined();
      await expect(service.assertCanAddMedication('profile-1')).resolves.toBeUndefined();
    });

    it('reports the AI allowance as unlimited when enforcement is off', async () => {
      await expect(service.getAiMonthlyAllowance('user-1')).resolves.toBeNull();
    });
  });

  describe('missing configuration', () => {
    it('treats a plan with no row as unlimited rather than locking the user out', async () => {
      planRepository.findOne.mockResolvedValue(null);
      profileRepository.count.mockResolvedValue(50);

      await expect(service.assertCanCreateProfile('user-1')).resolves.toBeUndefined();
    });

    it('fills in missing limit fields from the unlimited defaults', async () => {
      planRepository.findOne.mockResolvedValue({ limits: { maxProfiles: 2 } });

      const limits = await service.getLimitsForPlan(UserPlan.SOLO);

      expect(limits.maxProfiles).toBe(2);
      expect(limits.storageBytes).toBeNull();
    });
  });
});
