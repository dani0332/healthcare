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

    const row = await this.documentRepository
      .createQueryBuilder('document')
      .select('COALESCE(SUM(NULLIF(document.fileSize, \'\')::bigint), 0)', 'total')
      .where('document.profileId IN (:...profileIds)', { profileIds })
      .andWhere('document.deletedAt IS NULL')
      .getRawOne<{ total: string }>();

    return Number(row?.total ?? 0);
  }

  private deny(message: string): never {
    throw new ForbiddenException(message);
  }

  async assertCanCreateProfile(userId: string) {
    if (!(await this.enforcementEnabled())) return;

    const limits = await this.getLimitsForUser(userId);
    if (limits.maxProfiles === null) return;

    const existing = await this.profileRepository.count({ where: { ownerId: userId, deletedAt: IsNull() } });

    if (existing >= limits.maxProfiles) {
      this.deny(
        `Your plan includes ${limits.maxProfiles} care profile${limits.maxProfiles === 1 ? '' : 's'}. Upgrade to add another.`,
      );
    }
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
      this.deny(`This would exceed your ${allowanceMb} MB of storage. Delete a file or upgrade your plan.`);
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
