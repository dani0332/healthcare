import { BadRequestException, ConflictException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { TermsAcceptanceEntity } from './entities/terms-acceptance.entity';
import { CareAuthorityConsentEntity } from './entities/care-authority-consent.entity';
import { UserGuideProgressEntity } from './entities/user-guide-progress.entity';
import { UserPreferencesEntity } from './entities/user-preferences.entity';
import { SecurityTokenPurpose, UserMode, UserPlan } from './entities/user.enums';
import { UserSecurityTokenEntity } from './entities/user-security-token.entity';
import { UserEntity } from './entities/user.entity';
import { mapUserProfile } from './users.mapper';
import { UpdateGuideProgressDtoInput, UpdateMeDtoInput, UpdatePreferencesDtoInput, UserProfileResponse } from './types/users.types';
import { normalizeEmail } from '../auth/auth.utils';
import { MedicationScheduleService } from '../medication-schedule/medication-schedule.service';

/**
 * Accepts any IANA zone the runtime recognises, and rejects the rest with a `400`.
 *
 * Validated with `try`/`catch` rather than `Intl.supportedValuesOf('timeZone')`, which
 * omits legitimate aliases — `Asia/Calcutta` and `Asia/Kolkata` are the same zone, and only
 * one of them appears in that list.
 */
function normalizeTimezone(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
  } catch {
    throw new BadRequestException(`"${trimmed}" is not a recognised timezone. Use an IANA name such as Asia/Karachi.`);
  }

  return trimmed;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserPreferencesEntity)
    private readonly preferencesRepository: Repository<UserPreferencesEntity>,
    @InjectRepository(UserGuideProgressEntity)
    private readonly guideProgressRepository: Repository<UserGuideProgressEntity>,
    @InjectRepository(TermsAcceptanceEntity)
    private readonly termsAcceptanceRepository: Repository<TermsAcceptanceEntity>,
    @InjectRepository(CareAuthorityConsentEntity)
    private readonly careAuthorityConsentRepository: Repository<CareAuthorityConsentEntity>,
    @InjectRepository(UserSecurityTokenEntity)
    private readonly securityTokenRepository: Repository<UserSecurityTokenEntity>,
    private readonly dataSource: DataSource,
    private readonly medicationScheduleService: MedicationScheduleService,
  ) {}

  async createUser(input: { email: string; passwordHash: string; fullName: string; plan?: UserPlan; isAdmin?: boolean }): Promise<UserEntity> {
    const email = normalizeEmail(input.email);
    const existing = await this.userRepository.findOne({ where: { email } });

    if (existing) {
      throw new ConflictException('Email address is already registered.');
    }

    return this.userRepository.manager.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const preferencesRepo = manager.getRepository(UserPreferencesEntity);
      const guideProgressRepo = manager.getRepository(UserGuideProgressEntity);

      const user = userRepo.create({
        email,
        passwordHash: input.passwordHash,
        fullName: input.fullName.trim(),
        plan: input.plan ?? UserPlan.ESSENTIAL,
        isAdmin: input.isAdmin ?? false,
        emailVerified: false,
        emailVerifiedAt: null,
        mfaEnabled: false,
        mfaSecret: null,
        mfaBackupCodesHash: null,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        lastLoginAt: null,
        loginIp: null,
        deletionRequestedAt: null,
        deletionDueAt: null,
        credentialsUpdatedAt: new Date(),
      });

      const created = await userRepo.save(user);

      await preferencesRepo.save(
        preferencesRepo.create({
          userId: created.id,
          mode: UserMode.CAREGIVER,
          notificationSettings: {},
          primaryConcern: null,
          onboardingCompleted: false,
          onboardingChecklistDismissed: false,
        }),
      );

      await guideProgressRepo.save(
        guideProgressRepo.create({
          userId: created.id,
          currentStep: 'welcome',
          completedSteps: [],
          completedItems: [],
          lastRoute: null,
          activeProfileId: null,
        }),
      );

      const createdUser = await this.findById(created.id, { includeSensitive: true, manager });
      if (!createdUser) {
        throw new InternalServerErrorException('Failed to create user.');
      }

      return createdUser;
    });
  }

  async findByEmail(
    email: string,
    options?: { includeSensitive?: boolean; manager?: EntityManager },
  ): Promise<UserEntity | null> {
    const repo = options?.manager?.getRepository(UserEntity) ?? this.userRepository;
    const query = repo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.preferences', 'preferences')
      .leftJoinAndSelect('user.guideProgress', 'guideProgress')
      .leftJoinAndSelect('user.termsAcceptances', 'termsAcceptances');

    if (options?.includeSensitive) {
      query.addSelect('user.passwordHash');
      query.addSelect('user.mfaSecret');
      query.addSelect('user.mfaBackupCodesHash');
    }

    return query.where('LOWER(user.email) = LOWER(:email)', { email: normalizeEmail(email) }).getOne();
  }

  async findById(
    id: string,
    options?: { includeSensitive?: boolean; manager?: EntityManager },
  ): Promise<UserEntity | null> {
    const repo = options?.manager?.getRepository(UserEntity) ?? this.userRepository;
    const query = repo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.preferences', 'preferences')
      .leftJoinAndSelect('user.guideProgress', 'guideProgress')
      .leftJoinAndSelect('user.termsAcceptances', 'termsAcceptances');

    if (options?.includeSensitive) {
      query.addSelect('user.passwordHash');
      query.addSelect('user.mfaSecret');
      query.addSelect('user.mfaBackupCodesHash');
    }

    return query.where('user.id = :id', { id }).getOne();
  }

  async requireById(
    id: string,
    options?: { includeSensitive?: boolean; manager?: EntityManager },
  ): Promise<UserEntity> {
    const user = await this.findById(id, options);
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  async getMe(userId: string): Promise<UserProfileResponse> {
    const user = await this.requireById(userId);
    return mapUserProfile(user);
  }

  async updateMe(userId: string, dto: UpdateMeDtoInput): Promise<UserProfileResponse> {
    const user = await this.requireById(userId);
    const previousTimezone = user.timezone;
    user.fullName = dto.fullName?.trim() ?? user.fullName;

    if (dto.timezone !== undefined) {
      user.timezone = normalizeTimezone(dto.timezone);
    }

    const saved = await this.userRepository.save(user);

    // Slots are stored as absolute instants computed from the owner's wall clock, so a
    // zone change moves every future dose. Regenerating here — rather than on next read —
    // is what makes the change take effect immediately.
    //
    // This call is the entire reason `MedicationScheduleModule` exists as a leaf: reaching
    // `MedicationsService` from here would close a module cycle.
    if (saved.timezone !== previousTimezone) {
      await this.medicationScheduleService.regenerateForUser(saved.id);
    }

    return mapUserProfile(await this.requireById(saved.id));
  }

  async getDeletionStatus(userId: string) {
    const user = await this.requireById(userId);
    return {
      isScheduled: Boolean(user.deletionDueAt),
      deletionRequestedAt: user.deletionRequestedAt,
      deletionDueAt: user.deletionDueAt,
    };
  }

  async scheduleDeletion(userId: string) {
    const user = await this.requireById(userId);
    if (user.deletionDueAt) {
      throw new ConflictException('Account deletion is already scheduled.');
    }

    user.deletionRequestedAt = new Date();
    user.deletionDueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await this.userRepository.save(user);
    return this.getDeletionStatus(userId);
  }

  async cancelDeletion(userId: string) {
    const user = await this.requireById(userId);
    user.deletionRequestedAt = null;
    user.deletionDueAt = null;
    await this.userRepository.save(user);
    return this.getDeletionStatus(userId);
  }

  async exportMyData(userId: string) {
    const user = await this.requireById(userId);
    const safeQuery = async (sql: string, params: unknown[] = []) => {
      try {
        return await this.dataSource.query(sql, params) as Array<Record<string, unknown>>;
      } catch (error) {
        const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: unknown }).code : null;
        if (code === '42P01' || code === '42703') {
          return [];
        }
        throw error;
      }
    };

    const profiles = await safeQuery(
      'SELECT * FROM care_profiles WHERE owner_id = $1 ORDER BY created_at ASC',
      [userId],
    );
    const profileIds = profiles.map((profile) => String(profile.id));

    const byProfile = async (table: string) => {
      if (profileIds.length === 0) return [];
      return safeQuery(
        `SELECT * FROM ${table} WHERE profile_id = ANY($1::uuid[]) ORDER BY created_at ASC`,
        [profileIds],
      );
    };

    const [
      medications,
      medicationDoses,
      appointments,
      vitals,
      documents,
      todos,
      symptoms,
      checkins,
      bills,
      preventiveCare,
      careFeed,
      careCircleRows,
      qrVisibility,
      wellWishes,
      contacts,
      auditLog,
      subscriptions,
    ] = await Promise.all([
      byProfile('medications'),
      byProfile('medication_doses'),
      byProfile('appointments'),
      byProfile('vitals'),
      byProfile('documents'),
      byProfile('todos'),
      byProfile('symptom_journal'),
      byProfile('daily_checkins'),
      byProfile('bills'),
      byProfile('preventive_care'),
      byProfile('notes'),
      byProfile('care_circle_members'),
      byProfile('qr_visibility'),
      byProfile('well_wishes'),
      safeQuery('SELECT * FROM contacts WHERE owner_id = $1 ORDER BY created_at ASC', [userId]),
      safeQuery('SELECT * FROM audit_logs WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      safeQuery('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
    ]);

    const careCircle = (careCircleRows as Array<Record<string, unknown>>).map(({ invite_token: _token, ...member }) => member);

    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        plan: user.plan,
        emailVerified: user.emailVerified,
        mfaEnabled: user.mfaEnabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        preferences: user.preferences,
        guideProgress: user.guideProgress,
        termsAcceptances: user.termsAcceptances,
      },
      profiles,
      medications,
      medicationDoses,
      appointments,
      vitals,
      documents,
      contacts,
      todos,
      symptoms,
      checkins,
      bills,
      preventiveCare,
      careFeed,
      careCircle,
      qrVisibility,
      wellWishes,
      subscriptions,
      auditLog,
    };
  }

  async getPreferences(userId: string) {
    const user = await this.requireById(userId);
    return user.preferences;
  }

  /**
   * Refuses a default profile this account cannot already reach.
   *
   * Without the check, any profile id could be pinned and its name would come back on the
   * next sign-in — a quiet way to confirm a profile exists and learn who it is about. Owned
   * profiles and active care-circle memberships both count, which is exactly the set the
   * profile switcher offers.
   */
  private async assertProfileIsReachable(userId: string, profileId: string) {
    const rows: unknown[] = await this.dataSource.query(
      `
      SELECT 1
      FROM "care_profiles" p
      LEFT JOIN "care_circle_members" m
        ON m."profile_id" = p."id" AND m."user_id" = $1 AND m."status" = 'active' AND m."invite_accepted" = true
      WHERE p."id" = $2
        AND p."deleted_at" IS NULL
        AND (p."owner_id" = $1 OR m."id" IS NOT NULL)
      LIMIT 1
      `,
      [userId, profileId],
    );

    if (rows.length === 0) {
      throw new NotFoundException('Care profile not found.');
    }
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDtoInput) {
    const preferences = await this.preferencesRepository.findOne({ where: { userId } });

    if (!preferences) {
      if (dto.defaultProfileId) await this.assertProfileIsReachable(userId, dto.defaultProfileId);

      const created = this.preferencesRepository.create({
        userId,
        defaultProfileId: dto.defaultProfileId ?? null,
        mode: dto.mode ?? UserMode.CAREGIVER,
        notificationSettings: dto.notificationSettings ?? {},
        primaryConcern: dto.primaryConcern ?? null,
        onboardingCompleted: dto.onboardingCompleted ?? false,
        onboardingChecklistDismissed: dto.onboardingChecklistDismissed ?? false,
      });
      return this.preferencesRepository.save(created);
    }

    if (dto.mode !== undefined) {
      preferences.mode = dto.mode;
    }

    if (dto.notificationSettings !== undefined) {
      preferences.notificationSettings = dto.notificationSettings;
    }

    if (dto.primaryConcern !== undefined) {
      preferences.primaryConcern = dto.primaryConcern;
    }

    if (dto.defaultProfileId !== undefined) {
      // Null is a real choice here — it means "go back to choosing for me".
      if (dto.defaultProfileId) await this.assertProfileIsReachable(userId, dto.defaultProfileId);
      preferences.defaultProfileId = dto.defaultProfileId;
    }

    if (dto.onboardingCompleted !== undefined) {
      preferences.onboardingCompleted = dto.onboardingCompleted;
    }

    if (dto.onboardingChecklistDismissed !== undefined) {
      preferences.onboardingChecklistDismissed = dto.onboardingChecklistDismissed;
    }

    return this.preferencesRepository.save(preferences);
  }

  async getGuideProgress(userId: string) {
    const user = await this.requireById(userId);
    return user.guideProgress;
  }

  async updateGuideProgress(userId: string, dto: UpdateGuideProgressDtoInput) {
    const progress = await this.guideProgressRepository.findOne({ where: { userId } });

    if (!progress) {
      return this.guideProgressRepository.save(
        this.guideProgressRepository.create({
          userId,
          currentStep: dto.currentStep ?? 'welcome',
          completedSteps: dto.completedSteps ?? [],
          completedItems: dto.completedItems ?? [],
          lastRoute: dto.lastRoute ?? null,
          activeProfileId: dto.activeProfileId ?? null,
        }),
      );
    }

    if (dto.currentStep !== undefined) {
      progress.currentStep = dto.currentStep;
    }

    if (dto.completedSteps !== undefined) {
      progress.completedSteps = dto.completedSteps;
    }

    if (dto.completedItems !== undefined) {
      progress.completedItems = dto.completedItems;
    }

    if (dto.lastRoute !== undefined) {
      progress.lastRoute = dto.lastRoute;
    }

    if (dto.activeProfileId !== undefined) {
      progress.activeProfileId = dto.activeProfileId;
    }

    return this.guideProgressRepository.save(progress);
  }

  async acceptTerms(userId: string, termsVersion: string, ipAddress?: string | null) {
    const acceptance = this.termsAcceptanceRepository.create({
      userId,
      termsVersion,
      ipAddress: ipAddress ?? null,
    });

    return this.termsAcceptanceRepository.save(acceptance);
  }

  /**
   * Records that someone attested to having authority over a care recipient's health data.
   *
   * Idempotent on (user, version): the onboarding page can be completed more than once —
   * a refresh, a double click — and a second row would misrepresent one attestation as two.
   */
  async recordCareAuthorityConsent(
    userId: string,
    consentVersion: string,
    ipAddress?: string | null,
    userAgent?: string | null,
  ) {
    const existing = await this.careAuthorityConsentRepository.findOne({ where: { userId, consentVersion } });
    if (existing) return existing;

    return this.careAuthorityConsentRepository.save(
      this.careAuthorityConsentRepository.create({
        userId,
        consentVersion,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent?.slice(0, 500) ?? null,
      }),
    );
  }

  async hasAcceptedCareAuthority(userId: string, consentVersion: string) {
    const consent = await this.careAuthorityConsentRepository.findOne({ where: { userId, consentVersion } });
    return Boolean(consent);
  }

  async hasAcceptedTermsVersion(userId: string, termsVersion: string) {
    const acceptance = await this.termsAcceptanceRepository.findOne({
      where: {
        userId,
        termsVersion,
      },
    });

    return Boolean(acceptance);
  }

  async createSecurityToken(
    userId: string,
    purpose: SecurityTokenPurpose,
    tokenHash: string,
    expiresAt: Date,
    metadata: Record<string, unknown> = {},
  ) {
    await this.securityTokenRepository.delete({ userId, purpose });

    const token = this.securityTokenRepository.create({
      userId,
      purpose,
      tokenHash,
      expiresAt,
      consumedAt: null,
      metadata,
    });

    return this.securityTokenRepository.save(token);
  }

  async findSecurityToken(userId: string, purpose: SecurityTokenPurpose, tokenHash: string) {
    return this.securityTokenRepository.findOne({
      where: {
        userId,
        purpose,
        tokenHash,
        consumedAt: IsNull(),
      },
    });
  }

  async findSecurityTokenByHash(purpose: SecurityTokenPurpose, tokenHash: string) {
    return this.securityTokenRepository.findOne({
      where: {
        purpose,
        tokenHash,
        consumedAt: IsNull(),
      },
    });
  }

  async findLatestSecurityToken(userId: string, purpose: SecurityTokenPurpose) {
    return this.securityTokenRepository.findOne({
      where: { userId, purpose, consumedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  async consumeSecurityToken(id: string) {
    const token = await this.securityTokenRepository.findOne({ where: { id } });
    if (!token) {
      throw new NotFoundException('Security token not found.');
    }

    token.consumedAt = new Date();
    return this.securityTokenRepository.save(token);
  }

  async deleteSecurityTokens(userId: string, purpose?: SecurityTokenPurpose) {
    return this.securityTokenRepository.delete(purpose ? { userId, purpose } : { userId });
  }

  async updateCredentialsTimestamp(userId: string) {
    await this.userRepository.update({ id: userId }, { credentialsUpdatedAt: new Date() });
  }

  async updateMfaSecret(userId: string, encryptedSecret: string | null, backupCodesHash: string[] | null, enabled: boolean) {
    await this.userRepository.update(
      { id: userId },
      {
        mfaSecret: encryptedSecret,
        mfaBackupCodesHash: backupCodesHash,
        mfaEnabled: enabled,
      },
    );
    return this.requireById(userId, { includeSensitive: true });
  }

  async updatePassword(userId: string, passwordHash: string) {
    await this.userRepository.update(
      { id: userId },
      {
        passwordHash,
        credentialsUpdatedAt: new Date(),
      },
    );
  }

  /**
   * Records a completed sign-in, carrying the one before it across.
   *
   * `previous_login_at` is set from the row's own `last_login_at` in the same statement, so
   * there is no window in which both describe the same sign-in and nothing to go wrong if two
   * sessions start at once.
   */
  async updateLoginMetadata(userId: string, metadata: { lastLoginAt: Date; loginIp: string | null }) {
    await this.userRepository
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        previousLoginAt: () => '"last_login_at"',
        lastLoginAt: metadata.lastLoginAt,
        loginIp: metadata.loginIp,
      })
      .where('id = :userId', { userId })
      .execute();
  }

  /**
   * Moves the account's login email, having already confirmed the new address.
   *
   * Sets `emailVerified` in the same write: the change is only applied after a code sent to
   * the new address came back, so the address is proven by the time this runs. Leaving it
   * false would push the owner into a verification loop on an address they just verified.
   */
  async updateEmailAddress(userId: string, email: string) {
    await this.userRepository.update(
      { id: userId },
      {
        email,
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    );
  }

  async updateEmailVerification(userId: string) {
    await this.userRepository.update(
      { id: userId },
      {
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    );
  }

  async setAdminStatus(userId: string, isAdmin: boolean) {
    await this.userRepository.update(
      { id: userId },
      {
        isAdmin,
        credentialsUpdatedAt: new Date(),
      },
    );
  }
}
