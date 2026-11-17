import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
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

/**
 * What a downgrade would actually do, across all three limits that can bite.
 *
 * Exported because the API returns it verbatim: the dialog that asks somebody to choose has
 * to show exactly the numbers the server will later check the choice against, and a second
 * shape written on the client is how those two drift.
 */
export type DowngradePreview = {
  plan: UserPlan;
  planName: string;
  limits: {
    maxProfiles: number | null;
    maxCircleMembersPerProfile: number | null;
    storageBytes: number | null;
  };
  profiles: {
    allowed: number | null;
    current: number;
    /** How many would be archived if nothing is chosen. Never a count of deletions. */
    overBy: number;
    items: Array<{
      id: string;
      fullName: string;
      relationship: string;
      isSelf: boolean;
      circleMembers: number;
    }>;
  };
  circleMembers: {
    allowedPerProfile: number | null;
    byProfile: Array<{
      profileId: string;
      profileName: string;
      current: number;
      overBy: number;
      members: Array<{ id: string; fullName: string | null; email: string; role: string; status: string }>;
    }>;
  };
  storage: {
    allowed: number | null;
    used: number;
    /** Bytes beyond the allowance. Blocks new uploads; deletes nothing. */
    overBy: number;
  };
};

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
      select: { id: true, archivedAt: true },
    });
    // Archived profiles keep their documents, so they keep spending storage — but they do
    // not spend the profile allowance, which is the whole point of archiving them.
    const profileIds = profiles.map((profile) => profile.id);
    // Truthiness rather than `=== null`: a caller that selected without the column gets
    // `undefined`, and treating that as archived would report every profile parked.
    const activeProfiles = profiles.filter((profile) => !profile.archivedAt);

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
        profiles: activeProfiles.length,
        archivedProfiles: profiles.length - activeProfiles.length,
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

    const existing = await this.countActiveProfiles(userId);

    if (existing >= limits.maxProfiles) {
      this.deny(
        'profiles',
        limits.maxProfiles,
        existing,
        `Your plan includes ${limits.maxProfiles} care profile${limits.maxProfiles === 1 ? '' : 's'}. Upgrade to add another.`,
      );
    }
  }

  private async countActiveProfiles(userId: string) {
    return this.profileRepository.count({ where: { ownerId: userId, deletedAt: IsNull(), archivedAt: IsNull() } });
  }

  /**
   * Everything a person needs in front of them before they agree to a smaller plan.
   *
   * Three limits, not one. A downgrade from Family to Duo can be over on care profiles, on
   * Care Circle members and on storage at the same time, and finding out about the second
   * one only after dealing with the first is what makes people give up halfway through and
   * ring support. They are shown together, with real numbers, before anything is agreed.
   *
   * Returns the lists to choose from as well as the counts, because the next thing the
   * person has to do is pick — and a dialog that says "remove 4" without saying *from what*
   * is not a choice, it is a chore sent somewhere else.
   */
  async getDowngradePreview(userId: string, plan: UserPlan): Promise<DowngradePreview> {
    const limits = await this.getLimitsForPlan(plan);
    const planRow = await this.planRepository.findOne({ where: { key: plan }, select: { key: true, name: true } });

    const profiles = await this.profileRepository.find({
      where: { ownerId: userId, deletedAt: IsNull() },
      select: { id: true, fullName: true, relationship: true, isSelf: true, archivedAt: true, createdAt: true },
      order: { isSelf: 'DESC', createdAt: 'ASC' },
    });
    const active = profiles.filter((profile) => !profile.archivedAt);
    const activeIds = active.map((profile) => profile.id);

    const members = activeIds.length
      ? await this.circleRepository.find({
          where: activeIds.map((profileId) => ({ profileId, status: Not(CircleMemberStatus.INACTIVE) })),
          select: { id: true, profileId: true, fullName: true, email: true, role: true, status: true, createdAt: true },
          order: { createdAt: 'ASC' },
        })
      : [];
    const membersByProfile = new Map<string, typeof members>();
    for (const member of members) {
      const list = membersByProfile.get(member.profileId) ?? [];
      list.push(member);
      membersByProfile.set(member.profileId, list);
    }

    const storageUsed = await this.sumStorageBytes(profiles.map((profile) => profile.id));

    return {
      plan,
      planName: planRow?.name ?? plan,
      limits: {
        maxProfiles: limits.maxProfiles,
        maxCircleMembersPerProfile: limits.maxCircleMembersPerProfile,
        storageBytes: limits.storageBytes,
      },
      profiles: {
        allowed: limits.maxProfiles,
        current: active.length,
        // Archiving is reversible and keeps everything, so "over by" counts what goes
        // read-only — never what is lost.
        overBy: limits.maxProfiles === null ? 0 : Math.max(0, active.length - limits.maxProfiles),
        items: active.map((profile) => ({
          id: profile.id,
          fullName: profile.fullName,
          relationship: profile.relationship,
          isSelf: profile.isSelf,
          circleMembers: (membersByProfile.get(profile.id) ?? []).length,
        })),
      },
      circleMembers: {
        allowedPerProfile: limits.maxCircleMembersPerProfile,
        byProfile: active.map((profile) => {
          const list = membersByProfile.get(profile.id) ?? [];
          return {
            profileId: profile.id,
            profileName: profile.fullName,
            current: list.length,
            overBy:
              limits.maxCircleMembersPerProfile === null
                ? 0
                : Math.max(0, list.length - limits.maxCircleMembersPerProfile),
            members: list.map((member) => ({
              id: member.id,
              fullName: member.fullName,
              email: member.email,
              role: member.role,
              status: member.status,
            })),
          };
        }),
      },
      storage: {
        allowed: limits.storageBytes,
        used: storageUsed,
        // Documents are never deleted to fit a plan. Being over means new uploads are
        // refused until something is removed or the plan goes back up: a restriction, not a
        // loss, and the only one of the three that cannot be settled by choosing.
        overBy: limits.storageBytes === null ? 0 : Math.max(0, storageUsed - limits.storageBytes),
      },
    };
  }

  /**
   * Does what the owner chose actually fit?
   *
   * The dialog enforces this too, but the dialog is a convenience and this is the rule. A
   * selection arrives from a browser: it can name profiles belonging to somebody else,
   * profiles deleted since the page loaded, or simply too many.
   */
  async assertSelectionFits(
    userId: string,
    plan: UserPlan,
    selection: { profileIds: string[]; circleMemberIds: string[] },
  ) {
    if (!(await this.enforcementEnabled())) return;

    const limits = await this.getLimitsForPlan(plan);
    const preview = await this.getDowngradePreview(userId, plan);

    const ownedProfiles = new Set(preview.profiles.items.map((profile) => profile.id));
    const chosen = new Set(selection.profileIds);
    const keptProfiles = [...chosen].filter((id) => ownedProfiles.has(id));

    if (keptProfiles.length !== chosen.size) {
      throw new BadRequestException('One of the care profiles you chose is no longer on this account.');
    }

    if (limits.maxProfiles !== null) {
      if (keptProfiles.length > limits.maxProfiles) {
        this.deny(
          'profiles',
          limits.maxProfiles,
          keptProfiles.length,
          `${preview.planName} keeps ${limits.maxProfiles} care profile${limits.maxProfiles === 1 ? '' : 's'} active. You chose ${keptProfiles.length}.`,
        );
      }

      // Fewer than the allowance is fine — somebody may want to park a profile they are not
      // using. None at all is not: an account with nothing active has nothing to sign in to.
      if (keptProfiles.length === 0 && preview.profiles.current > 0) {
        throw new BadRequestException('Choose at least one care profile to keep active.');
      }
    }

    if (limits.maxCircleMembersPerProfile === null) return;

    const keptMembers = new Set(selection.circleMemberIds);
    for (const profile of preview.circleMembers.byProfile) {
      if (!keptProfiles.includes(profile.profileId)) continue;

      const keeping = profile.members.filter((member) => keptMembers.has(member.id)).length;
      if (keeping > limits.maxCircleMembersPerProfile) {
        this.deny(
          'circle_members',
          limits.maxCircleMembersPerProfile,
          keeping,
          `${preview.planName} keeps ${limits.maxCircleMembersPerProfile} Care Circle member${
            limits.maxCircleMembersPerProfile === 1 ? '' : 's'
          } active on ${profile.profileName}. You chose ${keeping}.`,
        );
      }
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
    //
    // Paused members do not. They are over the allowance already and hold no access; making
    // them count would mean an account that downgraded could never invite anybody again
    // without first removing people it has deliberately kept.
    const existing = await this.circleRepository.count({
      where: { profileId, status: Not(In([CircleMemberStatus.INACTIVE, CircleMemberStatus.PAUSED])) },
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
