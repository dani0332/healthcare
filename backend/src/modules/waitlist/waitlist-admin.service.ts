import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { ListWaitlistQueryDto } from './dto/list-waitlist-query.dto';
import { UpdateWaitlistEntryDto } from './dto/update-waitlist-entry.dto';
import { WAITLIST_STATUSES, WaitlistEntryEntity, WaitlistStatus } from './entities/waitlist-entry.entity';

/** Escapes the LIKE metacharacters so a search for "a_b" does not also match "axb". */
function escapeLike(value: string) {
  return value.replace(/[%_\\]/g, '\\$&');
}

/**
 * RFC 4180 quoting, plus the leading apostrophe that stops Excel evaluating a cell starting
 * with `=`, `+`, `-` or `@` as a formula. Names and notes are attacker-supplied text.
 */
function csvCell(value: unknown) {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export type WaitlistStats = {
  total: number;
  byStatus: Record<WaitlistStatus, number>;
  joinedLast7Days: number;
  joinedLast30Days: number;
  latestJoinedAt: string | null;
};

/**
 * Read and triage side of the waitlist, for the admin console.
 *
 * Kept apart from `WaitlistService` — that one backs a public, unauthenticated endpoint whose
 * only job is to accept a submission, and it has no business growing an admin query surface.
 */
@Injectable()
export class WaitlistAdminService {
  private readonly logger = new Logger(WaitlistAdminService.name);

  constructor(
    @InjectRepository(WaitlistEntryEntity)
    private readonly waitlistRepository: Repository<WaitlistEntryEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  private async audit(
    context: AdminAuditContext,
    action: string,
    resourceId: string | null,
    metadata: Record<string, unknown> = {},
  ) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'waitlist_entry',
          resourceId,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata,
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write waitlist audit entry "${action}": ${(error as Error).message}`);
    }
  }

  private map(entry: WaitlistEntryEntity) {
    return {
      id: entry.id,
      firstName: entry.firstName,
      lastName: entry.lastName,
      fullName: `${entry.firstName} ${entry.lastName}`.trim(),
      email: entry.email,
      status: entry.status,
      notes: entry.notes,
      joinedAt: entry.createdAt.toISOString(),
      invitedAt: entry.invitedAt?.toISOString() ?? null,
      statusUpdatedByEmail: entry.statusUpdatedByEmail,
      updatedAt: entry.updatedAt.toISOString(),
    };
  }

  async stats(): Promise<WaitlistStats> {
    const rows = await this.waitlistRepository
      .createQueryBuilder('entry')
      .select('entry.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('entry.deletedAt IS NULL')
      .groupBy('entry.status')
      .getRawMany<{ status: string; count: string }>();

    const byStatus = Object.fromEntries(WAITLIST_STATUSES.map((status) => [status, 0])) as Record<WaitlistStatus, number>;
    let total = 0;

    for (const row of rows) {
      const count = Number(row.count);
      total += count;
      // A status written by a newer build than this one still counts toward the total.
      if (row.status in byStatus) {
        byStatus[row.status as WaitlistStatus] = count;
      }
    }

    const since = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [joinedLast7Days, joinedLast30Days, latest] = await Promise.all([
      this.waitlistRepository
        .createQueryBuilder('entry')
        .where('entry.deletedAt IS NULL')
        .andWhere('entry.createdAt >= :since', { since: since(7) })
        .getCount(),
      this.waitlistRepository
        .createQueryBuilder('entry')
        .where('entry.deletedAt IS NULL')
        .andWhere('entry.createdAt >= :since', { since: since(30) })
        .getCount(),
      this.waitlistRepository.findOne({ where: { deletedAt: IsNull() }, order: { createdAt: 'DESC' } }),
    ]);

    return {
      total,
      byStatus,
      joinedLast7Days,
      joinedLast30Days,
      latestJoinedAt: latest?.createdAt.toISOString() ?? null,
    };
  }

  private buildQuery(query: ListWaitlistQueryDto) {
    const builder = this.waitlistRepository.createQueryBuilder('entry').where('entry.deletedAt IS NULL');

    const search = query.search?.trim();
    if (search) {
      builder.andWhere(
        "(entry.email ILIKE :search OR entry.firstName ILIKE :search OR entry.lastName ILIKE :search OR (entry.firstName || ' ' || entry.lastName) ILIKE :search)",
        { search: `%${escapeLike(search)}%` },
      );
    }

    if (query.status && query.status !== 'all') {
      builder.andWhere('entry.status = :status', { status: query.status });
    }

    if (query.sort === 'oldest') {
      builder.orderBy('entry.createdAt', 'ASC');
    } else if (query.sort === 'name') {
      builder.orderBy('entry.firstName', 'ASC').addOrderBy('entry.lastName', 'ASC');
    } else {
      builder.orderBy('entry.createdAt', 'DESC');
    }

    return builder;
  }

  async list(query: ListWaitlistQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(200, Math.max(1, query.pageSize ?? 25));

    const [entries, total] = await this.buildQuery(query)
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      entries: entries.map((entry) => this.map(entry)),
      // `total` is the filtered count; `stats.total` is the whole list. The console shows
      // both, because "12 results" and "1,482 people waiting" answer different questions.
      total,
      page,
      pageSize,
      stats: await this.stats(),
    };
  }

  async update(id: string, dto: UpdateWaitlistEntryDto, context: AdminAuditContext) {
    const entry = await this.waitlistRepository.findOne({ where: { id, deletedAt: IsNull() } });
    if (!entry) {
      throw new NotFoundException('Waitlist entry not found.');
    }

    const changes: Record<string, unknown> = {};

    if (dto.status && dto.status !== entry.status) {
      changes.status = { from: entry.status, to: dto.status };
      entry.status = dto.status;
      entry.statusUpdatedByEmail = context.adminEmail;

      // Stamped once, on the first move to `invited`, so the original invite date survives a
      // later correction back and forth.
      if (dto.status === 'invited' && !entry.invitedAt) {
        entry.invitedAt = new Date();
      }
    }

    if (typeof dto.notes === 'string') {
      const nextNotes = dto.notes.trim() || null;
      if (nextNotes !== entry.notes) {
        // The note text itself is not audited — it is free-form and may carry personal
        // detail. That it changed, and who changed it, is.
        changes.notes = { changed: true };
        entry.notes = nextNotes;
      }
    }

    if (Object.keys(changes).length === 0) {
      return this.map(entry);
    }

    const saved = await this.waitlistRepository.save(entry);
    await this.audit(context, 'waitlist_entry_updated', id, { email: entry.email, ...changes });

    return this.map(saved);
  }

  async remove(id: string, context: AdminAuditContext) {
    const entry = await this.waitlistRepository.findOne({ where: { id, deletedAt: IsNull() } });
    if (!entry) {
      throw new NotFoundException('Waitlist entry not found.');
    }

    // Soft delete: the partial unique index is scoped to `deleted_at IS NULL`, so the same
    // address can sign up again afterwards without colliding with the removed row.
    await this.waitlistRepository.softDelete(id);
    await this.audit(context, 'waitlist_entry_deleted', id, { email: entry.email });

    return { deleted: true };
  }

  /**
   * Exports the current filter as CSV. Recorded in the audit log with the row count, because
   * this is the one action here that takes personal data out of the platform.
   */
  async exportCsv(query: ListWaitlistQueryDto, context: AdminAuditContext) {
    const entries = await this.buildQuery(query).getMany();

    const header = ['First name', 'Last name', 'Email', 'Status', 'Joined at', 'Invited at', 'Notes'];
    const rows = entries.map((entry) =>
      [
        entry.firstName,
        entry.lastName,
        entry.email,
        entry.status,
        entry.createdAt.toISOString(),
        entry.invitedAt?.toISOString() ?? '',
        entry.notes ?? '',
      ]
        .map(csvCell)
        .join(','),
    );

    await this.audit(context, 'waitlist_exported', null, {
      rowCount: entries.length,
      status: query.status ?? 'all',
      search: query.search ? 'applied' : 'none',
    });

    return {
      filename: `welluna-waitlist-${new Date().toISOString().slice(0, 10)}.csv`,
      // The BOM makes Excel open the file as UTF-8 rather than the local ANSI codepage,
      // which otherwise mangles any non-ASCII name in the list.
      csv: `﻿${[header.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`,
    };
  }
}
