import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { AuditLogEntity } from './entities/audit-log.entity';
import { mapAuditLogEntry } from './audit.mapper';

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async listCurrentUserLogs(userId: string, query: ListAuditLogsQueryDto) {
    const limit = Math.min(200, Math.max(1, query.limit ?? 200));
    const builder = this.auditLogRepository
      .createQueryBuilder('audit')
      .where('audit.userId = :userId', { userId })
      .orderBy('audit.createdAt', 'DESC')
      .take(limit);

    if (query.action?.trim()) {
      builder.andWhere('audit.action = :action', { action: query.action.trim() });
    }

    if (query.resourceType?.trim()) {
      builder.andWhere('audit.resourceType = :resourceType', { resourceType: query.resourceType.trim() });
    }

    const logs = await builder.getMany();
    return { logs: logs.map((log) => mapAuditLogEntry(log)), total: logs.length };
  }
}
