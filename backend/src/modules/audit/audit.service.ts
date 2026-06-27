import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { AuditLogEntity } from './entities/audit-log.entity';
import { mapAuditLogEntry } from './audit.mapper';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async record(input: {
    userId: string | null;
    userEmail: string | null;
    userName: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    profileId?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    try {
      await this.auditLogRepository.save(this.auditLogRepository.create({
        userId: input.userId,
        userEmail: input.userEmail,
        userName: input.userName,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        profileId: input.profileId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        metadata: input.metadata ?? {},
      }));
    } catch (error) {
      this.logger.warn(`Audit event could not be recorded: ${input.action}`, error instanceof Error ? error.stack : undefined);
      // Audit persistence must not interrupt the primary user action.
    }
  }

  async listCurrentUserLogs(userId: string, query: ListAuditLogsQueryDto) {
    const limit = Math.min(200, Math.max(1, query.limit ?? 200));
    const builder = this.auditLogRepository
      .createQueryBuilder('audit')
      .leftJoinAndSelect('audit.user', 'user')
      .where('audit.userId = :userId', { userId })
      .orderBy('audit.createdAt', 'DESC')
      .take(limit);

    if (query.action?.trim()) {
      builder.andWhere('audit.action = :action', { action: query.action.trim() });
    }

    if (query.resourceType?.trim()) {
      builder.andWhere('audit.resourceType = :resourceType', { resourceType: query.resourceType.trim() });
    }

    const [logs, total] = await builder.getManyAndCount();
    return { logs: logs.map((log) => mapAuditLogEntry(log)), total };
  }
}
