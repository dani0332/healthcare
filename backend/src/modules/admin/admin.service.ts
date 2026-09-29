import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuthService } from '../auth/auth.service';
import { AuthSessionService } from '../auth/services/auth-session.service';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { SubscriptionEntity } from '../subscriptions/entities/subscription.entity';
import { UserEntity } from '../users/entities/user.entity';
import { WaitlistEntryEntity } from '../waitlist/entities/waitlist-entry.entity';
import { UserPlan } from '../users/entities/user.enums';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { mapAdminUser, mapAuditLog } from './admin.mapper';

/**
 * The acting console admin. Authorization is no longer carried in this object — the
 * `AdminPermissionsGuard` has already run by the time any method here executes, so there is
 * no `isAdmin` flag left to forget to check.
 */
type AdminContext = {
  adminUserId: string;
  adminEmail: string;
  adminFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(WaitlistEntryEntity)
    private readonly waitlistRepository: Repository<WaitlistEntryEntity>,
    private readonly authService: AuthService,
    private readonly authSessionService: AuthSessionService,
  ) {}

  async getStats(context: AdminContext) {
    const [totalUsers, totalProfiles, totalMedications, totalDocuments, pendingDeletions, waitlistTotal] = await Promise.all([
      this.userRepository.count({ where: { deletedAt: IsNull() } }),
      this.profileRepository.count({ where: { deletedAt: IsNull() } }),
      this.medicationRepository.count({ where: { deletedAt: IsNull() } }),
      this.documentRepository.count({ where: { deletedAt: IsNull() } }),
      this.userRepository
        .createQueryBuilder('user')
        .where('user.deletedAt IS NULL')
        .andWhere('user.deletionDueAt IS NOT NULL')
        .getCount(),
      // Surfaced on the dashboard because during a pre-launch phase it is the number the
      // business actually watches.
      this.waitlistRepository.count({ where: { deletedAt: IsNull() } }),
    ]);

    return { totalUsers, totalProfiles, totalMedications, totalDocuments, pendingDeletions, waitlistTotal };
  }

  async listUsers(query: AdminListUsersQueryDto, context: AdminContext) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
    const search = query.search?.trim();

    const builder = this.userRepository
      .createQueryBuilder('user')
      .where('user.deletedAt IS NULL')
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (search) {
      builder.andWhere('(user.email ILIKE :search OR user.fullName ILIKE :search)', { search: `%${search.replace(/[%_]/g, '\\$&')}%` });
    }

    if (query.filter === 'deletion') {
      builder.andWhere('user.deletionDueAt IS NOT NULL');
    }

    const [users, total] = await builder.getManyAndCount();
    const counts = await this.buildUserCounts(users.map((user) => user.id));

    await this.logAdminAction(context, 'admin_view_users', { search: search ?? null, filter: query.filter ?? null, total });

    return {
      users: users.map((user) => mapAdminUser(user, counts[user.id] ?? { profileCount: 0, totalMedications: 0, totalDocuments: 0 })),
      total,
    };
  }

  async getUserAuditLog(userId: string, context: AdminContext) {
    await this.requireUser(userId);

    const logs = await this.auditLogRepository.find({
      where: { userId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
      take: 50,
    });

    return { data: logs.map((log) => mapAuditLog(log)) };
  }

  async getAuditLog(query: AdminAuditQueryDto, context: AdminContext) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 50));
    const builder = this.auditLogRepository
      .createQueryBuilder('audit')
      .leftJoinAndSelect('audit.user', 'user')
      .orderBy('audit.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.filterEmail?.trim()) {
      builder.andWhere(
        '(audit.userEmail ILIKE :email OR audit.userName ILIKE :email OR user.email ILIKE :email OR user.fullName ILIKE :email)',
        { email: `%${query.filterEmail.trim().replace(/[%_]/g, '\\$&')}%` },
      );
    }
    if (query.action?.trim()) {
      const actionSearch = query.action.trim().replace(/\s+/g, '_').replace(/[%_]/g, '\\$&');
      builder.andWhere('audit.action ILIKE :action', { action: `%${actionSearch}%` });
    }
    if (query.resourceType?.trim()) {
      const resourceSearch = query.resourceType.trim().replace(/\s+/g, '_').replace(/[%_]/g, '\\$&');
      builder.andWhere('audit.resourceType ILIKE :resourceType', {
        resourceType: `%${resourceSearch}%`,
      });
    }
    if (query.userId?.trim()) {
      builder.andWhere('audit.userId = :userId', { userId: query.userId.trim() });
    }
    if (query.profileId?.trim()) {
      builder.andWhere('audit.profileId = :profileId', { profileId: query.profileId.trim() });
    }

    const [logs, total] = await builder.getManyAndCount();
    return { logs: logs.map((log) => mapAuditLog(log)), total };
  }

  async sendPasswordReset(userId: string, context: AdminContext) {
    const user = await this.requireUser(userId);
    const result = await this.authService.forgotPassword(user.email);

    await this.logAdminAction(context, 'admin_password_reset_sent', { targetUserId: user.id, targetEmail: user.email });
    return { message: result.message ?? 'Password reset email sent.' };
  }

  async forceSignOut(userId: string, context: AdminContext) {
    const user = await this.requireUser(userId);
    await this.authSessionService.revokeAllUserSessions(user.id);

    await this.logAdminAction(context, 'admin_force_sign_out', { targetUserId: user.id, targetEmail: user.email });
    return { message: 'User signed out.' };
  }

  async setUserPlan(userId: string, plan: UserPlan, context: AdminContext) {
    const user = await this.requireUser(userId);
    user.plan = plan;
    await this.userRepository.save(user);

    const subscription = await this.subscriptionRepository.findOne({ where: { userId } });
    if (subscription) {
      subscription.plan = plan;
      await this.subscriptionRepository.save(subscription);
    }

    await this.logAdminAction(context, 'admin_plan_changed', { targetUserId: user.id, targetEmail: user.email, newPlan: plan });
    return { message: 'Plan updated.' };
  }

  async cancelUserDeletion(userId: string, context: AdminContext) {
    const user = await this.requireUser(userId);
    user.deletionRequestedAt = null;
    user.deletionDueAt = null;
    await this.userRepository.save(user);

    await this.logAdminAction(context, 'admin_deletion_cancelled', { targetUserId: user.id, targetEmail: user.email });
    return { message: 'Scheduled deletion cancelled.' };
  }

  async deleteUser(userId: string, context: AdminContext) {
    const user = await this.requireUser(userId);
    user.email = `deleted-${randomBytes(8).toString('hex')}@deleted.local`;
    user.fullName = 'Deleted user';
    user.deletionRequestedAt = new Date();
    user.deletionDueAt = new Date();
    await this.userRepository.save(user);
    await this.userRepository.softDelete(user.id);
    await this.authSessionService.revokeAllUserSessions(user.id);

    await this.logAdminAction(context, 'admin_user_deleted', { targetUserId: userId });
    return { message: 'User account deleted.' };
  }

  private async buildUserCounts(userIds: string[]) {
    if (userIds.length === 0) {
      return {};
    }

    const profiles = await this.profileRepository.find({
      where: userIds.map((ownerId) => ({ ownerId, deletedAt: IsNull() })),
      select: { id: true, ownerId: true },
    });
    const profileIds = profiles.map((profile) => profile.id);
    const counts: Record<string, { profileCount: number; totalMedications: number; totalDocuments: number }> = {};

    for (const userId of userIds) {
      counts[userId] = { profileCount: 0, totalMedications: 0, totalDocuments: 0 };
    }
    for (const profile of profiles) {
      counts[profile.ownerId].profileCount += 1;
    }

    if (profileIds.length === 0) {
      return counts;
    }

    const [medicationRows, documentRows] = await Promise.all([
      this.medicationRepository
        .createQueryBuilder('medication')
        .select('medication.profileId', 'profileId')
        .addSelect('COUNT(*)', 'count')
        .where('medication.profileId IN (:...profileIds)', { profileIds })
        .andWhere('medication.deletedAt IS NULL')
        .groupBy('medication.profileId')
        .getRawMany<{ profileId: string; count: string }>(),
      this.documentRepository
        .createQueryBuilder('document')
        .select('document.profileId', 'profileId')
        .addSelect('COUNT(*)', 'count')
        .where('document.profileId IN (:...profileIds)', { profileIds })
        .andWhere('document.deletedAt IS NULL')
        .groupBy('document.profileId')
        .getRawMany<{ profileId: string; count: string }>(),
    ]);

    const ownerByProfile = new Map(profiles.map((profile) => [profile.id, profile.ownerId]));
    for (const row of medicationRows) {
      const ownerId = ownerByProfile.get(row.profileId);
      if (ownerId) counts[ownerId].totalMedications += Number(row.count);
    }
    for (const row of documentRows) {
      const ownerId = ownerByProfile.get(row.profileId);
      if (ownerId) counts[ownerId].totalDocuments += Number(row.count);
    }

    return counts;
  }

  private async requireUser(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId, deletedAt: IsNull() } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }

  private async logAdminAction(context: AdminContext, action: string, metadata: Record<string, unknown>) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'admin',
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress ?? null,
          userAgent: context.userAgent ?? null,
          metadata,
        }),
      );
    } catch (error) {
      this.logger.warn(`Admin audit event could not be recorded: ${action}`, error instanceof Error ? error.stack : undefined);
    }
  }
}
