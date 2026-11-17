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
  let circleRepository: { count: jest.Mock; find: jest.Mock };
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
    circleRepository = { count: jest.fn().mockResolvedValue(0), find: jest.fn().mockResolvedValue([]) };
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
   * The 13 November revision: a downgrade parks what does not fit instead of refusing until
   * the customer deletes it. These cover the rule the choice is checked against.
   */
  describe('choosing what stays active', () => {
    const duoLimits = { ...ESSENTIAL_LIMITS, maxProfiles: 2, maxCircleMembersPerProfile: 10, storageBytes: 5_368_709_120 };
    const profileRows = [
      { id: 'p1', fullName: 'Margaret Doyle', relationship: 'parent', isSelf: false, archivedAt: null, createdAt: new Date(1) },
      { id: 'p2', fullName: 'Ronald Doyle', relationship: 'parent', isSelf: false, archivedAt: null, createdAt: new Date(2) },
      { id: 'p3', fullName: 'Arthur Finch', relationship: 'parent', isSelf: false, archivedAt: null, createdAt: new Date(3) },
      { id: 'p4', fullName: 'Beatrice Finch', relationship: 'parent', isSelf: false, archivedAt: null, createdAt: new Date(4) },
    ];
    const memberRows = Array.from({ length: 12 }, (_, index) => ({
      id: `m${index + 1}`,
      profileId: 'p1',
      fullName: `Helper ${index + 1}`,
      email: `helper${index + 1}@example.com`,
      role: 'viewer',
      status: 'active',
      createdAt: new Date(index + 1),
    }));

    beforeEach(() => {
      planRepository.findOne.mockResolvedValue({ key: UserPlan.DUO, name: 'Duo', limits: duoLimits });
      profileRepository.find.mockResolvedValue(profileRows);
      circleRepository.find.mockResolvedValue(memberRows);
    });

    it('reports all three limits in one answer', async () => {
      const preview = await service.getDowngradePreview('user-1', UserPlan.DUO);

      expect(preview.profiles).toMatchObject({ current: 4, allowed: 2, overBy: 2 });
      expect(preview.circleMembers.byProfile[0]).toMatchObject({ profileName: 'Margaret Doyle', current: 12, overBy: 2 });
      expect(preview.storage.allowed).toBe(5_368_709_120);
    });

    it('lists what there is to choose from, not just how many', async () => {
      // A refusal that says "remove two" without saying from what is not a choice.
      const preview = await service.getDowngradePreview('user-1', UserPlan.DUO);

      expect(preview.profiles.items.map((profile) => profile.fullName)).toEqual([
        'Margaret Doyle',
        'Ronald Doyle',
        'Arthur Finch',
        'Beatrice Finch',
      ]);
      expect(preview.circleMembers.byProfile[0].members).toHaveLength(12);
    });

    it('accepts a selection that fits', async () => {
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, {
          profileIds: ['p1', 'p2'],
          circleMemberIds: memberRows.slice(0, 10).map((member) => member.id),
        }),
      ).resolves.toBeUndefined();
    });

    it('refuses more care profiles than the plan keeps active', async () => {
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, { profileIds: ['p1', 'p2', 'p3'], circleMemberIds: [] }),
      ).rejects.toMatchObject({
        response: { code: 'plan_limit_reached', message: 'Duo keeps 2 care profiles active. You chose 3.' },
      });
    });

    it('refuses more circle members than a kept profile has seats for', async () => {
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, {
          profileIds: ['p1', 'p2'],
          circleMemberIds: memberRows.map((member) => member.id),
        }),
      ).rejects.toMatchObject({
        response: {
          feature: 'circle_members',
          message: 'Duo keeps 10 Care Circle members active on Margaret Doyle. You chose 12.',
        },
      });
    });

    it('ignores members on a profile nobody is keeping', async () => {
      // They are not competing for a seat on a profile that is being archived, and counting
      // them would refuse a selection that is perfectly valid.
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, {
          profileIds: ['p2', 'p3'],
          circleMemberIds: memberRows.map((member) => member.id),
        }),
      ).resolves.toBeUndefined();
    });

    it('refuses a profile that is not on this account', async () => {
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, { profileIds: ['p1', 'somebody-elses'], circleMemberIds: [] }),
      ).rejects.toThrow('no longer on this account');
    });

    it('refuses keeping nothing at all', async () => {
      // Fewer than the allowance is fine; none is not. An account with nothing active has
      // nothing to sign in to.
      await expect(
        service.assertSelectionFits('user-1', UserPlan.DUO, { profileIds: [], circleMemberIds: [] }),
      ).rejects.toThrow('at least one care profile');
    });

    it('does not count archived profiles against the allowance', async () => {
      profileRepository.find.mockResolvedValue([
        ...profileRows.slice(0, 2),
        { ...profileRows[2], archivedAt: new Date() },
        { ...profileRows[3], archivedAt: new Date() },
      ]);

      const preview = await service.getDowngradePreview('user-1', UserPlan.DUO);
      expect(preview.profiles).toMatchObject({ current: 2, overBy: 0 });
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
