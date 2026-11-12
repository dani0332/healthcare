import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { DocumentEntity } from '../documents/entities/document.entity';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import {
  SubscriptionPlanEntity,
  SubscriptionPlanLimits,
  UNLIMITED_PLAN_LIMITS,
} from '../subscriptions/entities/subscription-plan.entity';
import { UserEntity } from '../users/entities/user.entity';
import { UserPlan } from '../users/entities/user.enums';

export const ENTITLEMENT_ENFORCEMENT_FLAG = 'entitlement_enforcement';

/**
 * Enforces what a plan actually buys.
 *
 * ## A deliberate leaf module
 *
 * This service imports repositories only — never another feature module. `ProfilesService`,
 * `CircleService`, `MedicationsService`, and `DocumentsService` all call into it, so taking a
 * dependency on any of them would close a cycle immediately. Counting rows directly is the
 * price of staying a leaf, and it is worth paying.
 *
 * ## Limits are checked, not trusted
 *
 * Every `assert*` counts live rows rather than reading a cached usage figure. Plan limits are
 * small integers and these run on create paths only, so the query cost is negligible next to
 * the cost of being wrong in the customer's favour — or against it.
 *
 * ## The kill switch
 *
 * All enforcement sits behind the `entitlement_enforcement` feature flag. Turning it off
 * makes every account behave as unlimited, which is the safe direction to fail: a bad limit
 * should degrade to "nobody is blocked", never to "paying customers are locked out".
 */
/**
 * Identifies which allowance was exhausted, so the web app can offer the right upgrade
 * rather than a generic error.
 */
export type EntitlementFeature = 'profiles' | 'circle_members' | 'medications' | 'storage';

/** Marks a 403 as "your plan does not cover this" rather than "you may not do this". */
export const PLAN_LIMIT_ERROR_CODE = 'plan_limit_reached';

export type PlanLimitPayload = {
  code: typeof PLAN_LIMIT_ERROR_CODE;
  feature: EntitlementFeature;
  /** What the plan allows. Null means unlimited, and never produces a denial. */
  limit: number | null;
  /** What they are using now, so the dialog can say "3 of 3 used" without a second call. */
  current: number;
  message: string;
};

@Injectable()
export class EntitlementsService {
  private readonly logger = new Logger(EntitlementsService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(SubscriptionPlanEntity)
    private readonly planRepository: Repository<SubscriptionPlanEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  private async enforcementEnabled() {
    return this.featureFlags.isEnabled(ENTITLEMENT_ENFORCEMENT_FLAG);
  }

  async getLimitsForPlan(plan: UserPlan): Promise<SubscriptionPlanLimits> {
    const row = await this.planRepository.findOne({ where: { key: plan } });

    if (!row) {
      // A plan with no row is a configuration gap, not a reason to lock someone out.
      this.logger.warn(`No subscription_plans row for "${plan}"; treating as unlimited.`);
      return UNLIMITED_PLAN_LIMITS;
    }

    return { ...UNLIMITED_PLAN_LIMITS, ...row.limits };
  }

  async getLimitsForUser(userId: string): Promise<SubscriptionPlanLimits> {
    const user = await this.userRepository.findOne({ where: { id: userId }, select: { id: true, plan: true } });
    return this.getLimitsForPlan(user?.plan ?? UserPlan.ESSENTIAL);
  }

  /** What the user has used against what they may use. Powers the usage panel in Settings. */
  async getUsage(userId: string) {
    const limits = await this.getLimitsForUser(userId);

    const profiles = await this.profileRepository.find({
      where: { ownerId: userId, deletedAt: IsNull() },
      select: { id: true },
    });
    const profileIds = profiles.map((profile) => profile.id);

    const [medications, documents, storageRow] = await Promise.all([
      profileIds.length
        ? this.medicationRepository.count({ where: profileIds.map((profileId) => ({ profileId, deletedAt: IsNull() })) })
        : Promise.resolve(0),
      profileIds.length
        ? this.documentRepository.count({ where: profileIds.map((profileId) => ({ profileId, deletedAt: IsNull() })) })
        : Promise.resolve(0),
      this.sumStorageBytes(profileIds),
    ]);

    return {
      limits,
      usage: {
        profiles: profiles.length,
        medications,
        documents,
        storageBytes: storageRow,
      },
      enforced: await this.enforcementEnabled(),
    };
  }

  private async sumStorageBytes(profileIds: string[]) {
    if (profileIds.length === 0) {
      return 0;
    }

    // `document.file_size` is a bigint column, so it is summed directly.
    //
    // This used to read `SUM(NULLIF(document.fileSize, '')::bigint)`, which was written for a
    // text column that does not exist here. Postgres resolves the empty-string literal
    // against the column's type and fails with `invalid input syntax for type bigint: ""` —
    // at plan time, so it threw even against an empty table. Nothing called this method
    // until the usage panel was built, which is why it took until then to surface.
    const row = await this.documentRepository
      .createQueryBuilder('document')
      .select('COALESCE(SUM(document.fileSize), 0)', 'total')
      .where('document.profileId IN (:...profileIds)', { profileIds })
      .andWhere('document.deletedAt IS NULL')
      .getRawOne<{ total: string }>();

    return Number(row?.total ?? 0);
  }

  /**
   * Refuses with a payload the client can act on.
   *
   * A bare `ForbiddenException` is indistinguishable from "you are not allowed to touch this
   * profile", so the web app could only ever show a generic error — which is why hitting a
   * plan limit felt like a bug rather than an invitation to upgrade. The `code` is what lets
   * the UI open the upgrade dialog instead, and `feature` is what lets it name the right one.
   *
   * The human-readable `message` stays first in the payload so anything rendering errors
   * generically still shows something sensible.
   */
  private deny(feature: EntitlementFeature, limit: number | null, current: number, message: string): never {
    const payload: PlanLimitPayload = { code: PLAN_LIMIT_ERROR_CODE, feature, limit, current, message };
    throw new ForbiddenException(payload);
  }

  async assertCanCreateProfile(userId: string) {
    if (!(await this.enforcementEnabled())) return;

    const limits = await this.getLimitsForUser(userId);
    if (limits.maxProfiles === null) return;

    const existing = await this.profileRepository.count({ where: { ownerId: userId, deletedAt: IsNull() } });

    if (existing >= limits.maxProfiles) {
      this.deny(
        'profiles',
        limits.maxProfiles,
        existing,
        `Your plan includes ${limits.maxProfiles} care profile${limits.maxProfiles === 1 ? '' : 's'}. Upgrade to add another.`,
      );
    }
  }

  /**
   * Whether this account would still fit inside a plan it is asking to move to.
   *
   * Upgrades always fit, so this only ever refuses a move *down*. It exists because nothing
   * did: plan limits were checked on the create paths alone, which answers "may I add
   * another profile" and never "may I keep the four I have". An account on Family with four
   * care profiles could switch to Solo — through checkout, through `PATCH /subscriptions/me`
   * or through the Stripe portal — and land on a plan that allows one, holding four, with
   * every one of them still fully readable. Nothing was lost and nothing was blocked; the
   * limit had simply stopped meaning anything.
   *
   * The refusal carries the arithmetic rather than a slogan, because the person reading it
   * has to act on it: which plan, how many they hold, how many to remove.
   */
  async assertCanSwitchToPlan(userId: string, plan: UserPlan) {
    if (!(await this.enforcementEnabled())) return;

    const limits = await this.getLimitsForPlan(plan);
    if (limits.maxProfiles === null) return;

    const existing = await this.profileRepository.count({ where: { ownerId: userId, deletedAt: IsNull() } });
    if (existing <= limits.maxProfiles) return;

    const planRow = await this.planRepository.findOne({ where: { key: plan }, select: { key: true, name: true } });
    const planName = planRow?.name ?? plan;
    const surplus = existing - limits.maxProfiles;

    this.deny(
      'profiles',
      limits.maxProfiles,
      existing,
      `The ${planName} plan allows ${limits.maxProfiles} care profile${limits.maxProfiles === 1 ? '' : 's'}. ` +
        `You currently have ${existing}. Delete ${surplus} care profile${surplus === 1 ? '' : 's'} to switch to ${planName}.`,
    );
  }

  /**
   * Counts against the **profile owner's** plan, not the inviter's — the owner is who pays
   * for the profile, and an editor inviting someone must not spend their own allowance.
   */
  async assertCanAddCircleMember(profileId: string, addingCount = 1) {
    if (!(await this.enforcementEnabled())) return;

    const profile = await this.profileRepository.findOne({ where: { id: profileId }, select: { id: true, ownerId: true } });
    if (!profile) return;

    const limits = await this.getLimitsForUser(profile.ownerId);
    if (limits.maxCircleMembersPerProfile === null) return;

    // Pending invitations count: an unaccepted invite is a seat already spoken for, and not
    // counting it would let the limit be walked past by inviting everyone at once.
    const existing = await this.circleRepository.count({
      where: { profileId, status: Not(CircleMemberStatus.INACTIVE) },
    });

    if (existing + addingCount > limits.maxCircleMembersPerProfile) {
      this.deny(
        'circle_members',
        limits.maxCircleMembersPerProfile,
        existing,
        `This care profile's plan allows ${limits.maxCircleMembersPerProfile} circle member${
          limits.maxCircleMembersPerProfile === 1 ? '' : 's'
        }. Upgrade the plan or remove a member first.`,
      );
    }
  }

  async assertCanAddMedication(profileId: string) {
    if (!(await this.enforcementEnabled())) return;

    const profile = await this.profileRepository.findOne({ where: { id: profileId }, select: { id: true, ownerId: true } });
    if (!profile) return;

    const limits = await this.getLimitsForUser(profile.ownerId);
    if (limits.maxMedicationsPerProfile === null) return;

    const existing = await this.medicationRepository.count({ where: { profileId, deletedAt: IsNull() } });

    if (existing >= limits.maxMedicationsPerProfile) {
      this.deny(
        'medications',
        limits.maxMedicationsPerProfile,
        existing,
        `Your plan tracks ${limits.maxMedicationsPerProfile} medication${
          limits.maxMedicationsPerProfile === 1 ? '' : 's'
        } per profile. Upgrade for unlimited medications.`,
      );
    }
  }

  async assertWithinStorageAllowance(profileId: string, incomingBytes: number) {
    if (!(await this.enforcementEnabled())) return;

    const profile = await this.profileRepository.findOne({ where: { id: profileId }, select: { id: true, ownerId: true } });
    if (!profile) return;

    const limits = await this.getLimitsForUser(profile.ownerId);
    if (limits.storageBytes === null) return;

    const owned = await this.profileRepository.find({
      where: { ownerId: profile.ownerId, deletedAt: IsNull() },
      select: { id: true },
    });

    const used = await this.sumStorageBytes(owned.map((owner) => owner.id));

    if (used + incomingBytes > limits.storageBytes) {
      const allowanceMb = Math.round(limits.storageBytes / (1024 * 1024));
      this.deny(
        'storage',
        allowanceMb,
        Math.round(used / (1024 * 1024)),
        `This would exceed your ${allowanceMb} MB of storage. Delete a file or upgrade your plan.`,
      );
    }
  }

  /**
   * The monthly AI allowance. Returns `null` for unlimited, `0` when the plan includes no AI
   * at all. Callers compare against their own usage count.
   */
  async getAiMonthlyAllowance(userId: string) {
    const limits = await this.getLimitsForUser(userId);

    if (!(await this.enforcementEnabled())) {
      return null;
    }

    return limits.aiMonthlyMessages;
  }
}
