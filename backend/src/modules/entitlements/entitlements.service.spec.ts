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

    it('keeps blocking an account that is already over its allowance', async () => {
      // A plan downgrade does not delete anyone's records, so an account can legitimately
      // sit above its limit. It must not be able to add more, and nothing here removes
      // what is already there — the existing profiles stay readable and editable.
      profileRepository.count.mockResolvedValue(2);

      await expect(service.assertCanCreateProfile('user-1')).rejects.toThrow(ForbiddenException);
    });

    it('reports the real counts in the refusal so the prompt can explain itself', async () => {
      profileRepository.count.mockResolvedValue(2);

      await expect(service.assertCanCreateProfile('user-1')).rejects.toMatchObject({
        response: { code: 'plan_limit_reached', feature: 'profiles', limit: 1, current: 2 },
      });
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

  describe('getUsage', () => {
    /**
     * The storage sum is hand-written SQL against a bigint column, and it shipped broken:
     * `SUM(NULLIF(document.fileSize, '')::bigint)` made Postgres resolve an empty-string
     * literal against a numeric column and fail with `invalid input syntax for type
     * bigint: ""`. It failed at plan time, so even an account with no documents got a 500,
     * and nothing called this method until the usage panel was built.
     */
    it('sums the stored bytes without comparing a numeric column to a string', async () => {
      const select = jest.fn().mockReturnThis();
      documentRepository.createQueryBuilder.mockReturnValue({
        select,
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ total: '2048' }),
      });
      profileRepository.find.mockResolvedValue([{ id: 'profile-1' }]);

      const usage = await service.getUsage('user-1');

      const expression = select.mock.calls[0][0] as string;
      expect(expression).not.toContain("''");
      expect(expression).not.toContain('::bigint');
      expect(usage.usage.storageBytes).toBe(2048);
    });

    it('reports zero storage for an account with no profiles, without querying', async () => {
      profileRepository.find.mockResolvedValue([]);

      const usage = await service.getUsage('user-1');

      // `IN (:...profileIds)` with an empty array is invalid SQL, so the query is skipped
      // rather than built and thrown away.
      expect(documentRepository.createQueryBuilder).not.toHaveBeenCalled();
      expect(usage.usage.storageBytes).toBe(0);
      expect(usage.usage.profiles).toBe(0);
    });

    it('returns the plan limits alongside what is used', async () => {
      profileRepository.find.mockResolvedValue([{ id: 'profile-1' }, { id: 'profile-2' }]);
      medicationRepository.count.mockResolvedValue(7);
      documentRepository.count.mockResolvedValue(3);

      const usage = await service.getUsage('user-1');

      expect(usage.limits.maxProfiles).toBe(1);
      expect(usage.usage).toMatchObject({ profiles: 2, medications: 7, documents: 3 });
    });

    it('reports whether limits are actually being enforced', async () => {
      // The panel shows the numbers either way, but must not present them as hard caps
      // when the enforcement flag is off and nothing would block.
      featureFlags.isEnabled.mockResolvedValue(false);

      await expect(service.getUsage('user-1')).resolves.toMatchObject({ enforced: false });
    });
  });

  /**
   * Item 2 of the 12 November fix list. Before this, plan limits were checked only when
   * something was created, so an account could move *down* onto a plan it did not fit and
   * nothing anywhere noticed.
   */
  describe('switching to a smaller plan', () => {
    const soloLimits = { ...ESSENTIAL_LIMITS, maxProfiles: 1 };

    it('refuses a plan that holds fewer care profiles than the account has', async () => {
      planRepository.findOne.mockImplementation(async ({ where }: { where: { key: UserPlan } }) =>
        where.key === UserPlan.SOLO ? { key: UserPlan.SOLO, name: 'Solo', limits: soloLimits } : null,
      );
      profileRepository.count.mockResolvedValue(4);

      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.SOLO)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('says which plan, how many are held, and how many to remove', async () => {
      planRepository.findOne.mockResolvedValue({ key: UserPlan.SOLO, name: 'Solo', limits: soloLimits });
      profileRepository.count.mockResolvedValue(4);

      // The exact sentence the fix list asks for. A caller cannot act on "upgrade to add
      // another" when the thing they are trying to do is go the other way.
      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.SOLO)).rejects.toMatchObject({
        response: {
          code: 'plan_limit_reached',
          feature: 'profiles',
          limit: 1,
          current: 4,
          message: 'The Solo plan allows 1 care profile. You currently have 4. Delete 3 care profiles to switch to Solo.',
        },
      });
    });

    it('allows the switch once the account fits', async () => {
      planRepository.findOne.mockResolvedValue({ key: UserPlan.SOLO, name: 'Solo', limits: soloLimits });
      profileRepository.count.mockResolvedValue(1);

      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.SOLO)).resolves.toBeUndefined();
    });

    it('never stands in the way of an upgrade', async () => {
      planRepository.findOne.mockResolvedValue({ key: UserPlan.FAMILY, name: 'Family', limits: { ...ESSENTIAL_LIMITS, maxProfiles: 6 } });
      profileRepository.count.mockResolvedValue(2);

      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.FAMILY)).resolves.toBeUndefined();
    });

    it('allows anything when the plan has no profile limit', async () => {
      planRepository.findOne.mockResolvedValue({ key: UserPlan.FAMILY, name: 'Family', limits: { ...ESSENTIAL_LIMITS, maxProfiles: null } });
      profileRepository.count.mockResolvedValue(99);

      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.FAMILY)).resolves.toBeUndefined();
    });

    it('is off when enforcement is off, like every other limit', async () => {
      featureFlags.isEnabled.mockResolvedValue(false);
      profileRepository.count.mockResolvedValue(40);

      await expect(service.assertCanSwitchToPlan('user-1', UserPlan.SOLO)).resolves.toBeUndefined();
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
