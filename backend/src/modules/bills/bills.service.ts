import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { BillCategory, BillRecurrence, BillStatus } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { CreateBillDto } from './dto/create-bill.dto';
import { ListBillsQueryDto } from './dto/list-bills-query.dto';
import { UpdateBillStatusDto } from './dto/update-bill-status.dto';
import { UpdateBillDto } from './dto/update-bill.dto';
import { BillEntity } from './entities/bill.entity';
import { mapBillEntity } from './bills.mapper';

type BillAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const MAX_BILL_RECEIPT_BYTES = 10 * 1024 * 1024;

function sanitizeAttachmentFilename(name: string) {
  const safe = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return safe.slice(0, 180) || 'receipt';
}

function validateReceiptFile(file: BufferedUploadFile | undefined) {
  if (!file) {
    throw new BadRequestException('Please choose a receipt to upload.');
  }
  if (file.size <= 0) {
    throw new BadRequestException('The selected receipt is empty.');
  }
  if (file.size > MAX_BILL_RECEIPT_BYTES) {
    throw new BadRequestException('Receipt must be under 10MB.');
  }
  return file;
}

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeDateOnly(value: string, field: string) {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  return trimmed;
}

function normalizeAmount(value: string | undefined | null) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    throw new BadRequestException('Please enter a valid amount, or leave it blank.');
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 99_999_999.99) {
    throw new BadRequestException('Please enter a valid amount, or leave it blank.');
  }

  return parsed.toFixed(2);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMonthsClamped(date: Date, months: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(year, month + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month + months, Math.min(day, lastDayOfTargetMonth)));
}

function addYearsClamped(date: Date, years: number) {
  const year = date.getUTCFullYear() + years;
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDayOfTargetMonth)));
}

function getNextRecurringDueDate(dueDate: string, recurrence: BillRecurrence) {
  const parsed = new Date(`${dueDate}T00:00:00.000Z`);
  const next =
    recurrence === BillRecurrence.WEEKLY
      ? addDays(parsed, 7)
      : recurrence === BillRecurrence.MONTHLY
        ? addMonthsClamped(parsed, 1)
        : recurrence === BillRecurrence.QUARTERLY
          ? addMonthsClamped(parsed, 3)
          : addYearsClamped(parsed, 1);

  return next.toISOString().slice(0, 10);
}

@Injectable()
export class BillsService {
  constructor(
    @InjectRepository(BillEntity)
    private readonly billRepository: Repository<BillEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly storageService: S3StorageService,
  ) {}

  async listBills(ownerId: string, query: ListBillsQueryDto, context: BillAuditContext) {
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'bills.view')
      : null;

    const builder = this.billRepository
      .createQueryBuilder('bill')
      .leftJoin('bill.profile', 'profile')
      .where(
        accessibleProfile ? 'bill.profileId = :profileId' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      )
      .andWhere('bill.deletedAt IS NULL');

    const bills = await builder
      .orderBy('bill.dueDate', 'ASC')
      .addOrderBy('bill.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'view_bills',
      resourceType: 'bill',
      profileId: query.profileId ?? null,
      metadata: { count: bills.length },
    });

    return bills.map((bill) => mapBillEntity(bill, this.storageService));
  }

  async getBill(ownerId: string, billId: string, context: BillAuditContext) {
    const bill = await this.requireAccessibleBill(ownerId, billId);

    await this.logAudit(context, {
      action: 'view_bill',
      resourceType: 'bill',
      resourceId: bill.id,
      profileId: bill.profileId,
    });

    return mapBillEntity(bill, this.storageService);
  }

  async createBill(ownerId: string, dto: CreateBillDto, context: BillAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'bills.add');

    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Please enter a bill name.');
    }

    const dueDate = normalizeDateOnly(dto.dueDate, 'dueDate');
    const amount = normalizeAmount(dto.amount);
    const isRecurring = Boolean(dto.isRecurring);
    const recurrence = this.resolveRecurrence(dto.recurrence ?? null, isRecurring);

    const bill = this.billRepository.create({
      profileId: dto.profileId,
      name,
      category: dto.category ?? BillCategory.OTHER,
      amount,
      dueDate,
      isRecurring,
      recurrence,
      status: BillStatus.DUE,
      notes: normalizeText(dto.notes),
      paidDate: null,
    });

    const saved = await this.billRepository.save(bill);
    const hydrated = await this.requireAccessibleBill(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_bill',
      resourceType: 'bill',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        amount,
        dueDate,
      },
    });

    return mapBillEntity(hydrated, this.storageService);
  }

  async updateBill(ownerId: string, billId: string, dto: UpdateBillDto, context: BillAuditContext) {
    const bill = await this.requireWritableBill(ownerId, billId);

    if (dto.profileId && dto.profileId !== bill.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'bills.edit');
      bill.profileId = dto.profileId;
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Please enter a bill name.');
      }
      bill.name = name;
    }

    if (dto.category !== undefined) {
      bill.category = dto.category;
    }

    if (dto.amount !== undefined) {
      bill.amount = normalizeAmount(dto.amount);
    }

    if (dto.dueDate !== undefined) {
      bill.dueDate = normalizeDateOnly(dto.dueDate, 'dueDate');
    }

    const nextRecurring = dto.isRecurring !== undefined ? dto.isRecurring : bill.isRecurring;
    const nextRecurrenceInput = dto.recurrence !== undefined ? dto.recurrence : bill.recurrence;
    if (dto.isRecurring !== undefined || dto.recurrence !== undefined) {
      bill.isRecurring = Boolean(nextRecurring);
      bill.recurrence = this.resolveRecurrence(nextRecurrenceInput ?? null, bill.isRecurring);
    }

    if (dto.notes !== undefined) {
      bill.notes = normalizeText(dto.notes);
    }

    const saved = await this.billRepository.save(bill);
    const hydrated = await this.requireAccessibleBill(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_bill',
      resourceType: 'bill',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        status: hydrated.status,
      },
    });

    return mapBillEntity(hydrated, this.storageService);
  }

  async updateBillStatus(ownerId: string, billId: string, dto: UpdateBillStatusDto, context: BillAuditContext) {
    const bill = await this.requireWritableBill(ownerId, billId);
    bill.status = dto.status;
    bill.paidDate = dto.status === BillStatus.PAID ? normalizeDateOnly(dto.paidDate ?? new Date().toISOString().slice(0, 10), 'paidDate') : null;

    const saved = await this.billRepository.save(bill);
    const nextRecurringBill =
      saved.status === BillStatus.PAID && saved.isRecurring && saved.recurrence
        ? await this.ensureNextRecurringBill(saved, context)
        : null;

    await this.logAudit(context, {
      action: 'update_bill',
      resourceType: 'bill',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        status: saved.status,
        paidDate: saved.paidDate,
        nextRecurringBillId: nextRecurringBill?.id ?? null,
      },
    });

    return mapBillEntity(saved, this.storageService);
  }

  async uploadReceipt(ownerId: string, billId: string, file: BufferedUploadFile | undefined, context: BillAuditContext) {
    const bill = await this.requireWritableBill(ownerId, billId);
    const uploadFile = validateReceiptFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Bill receipt storage is not configured.');
    }

    if (bill.receiptKey) {
      await this.storageService.destroyRawFile(bill.receiptKey);
    }

    const originalname = sanitizeAttachmentFilename(uploadFile.originalname);
    const upload = await this.storageService.uploadPrivateRawFile(
      { ...uploadFile, originalname },
      `${ownerId}/${bill.profileId}/bills`,
      `bill-${bill.id}`,
    );

    bill.receiptKey = upload.publicId;
    bill.receiptFilename = originalname;
    bill.receiptMimeType = uploadFile.mimetype || 'application/octet-stream';
    bill.receiptSize = String(upload.bytes ?? uploadFile.size);

    const saved = await this.billRepository.save(bill);

    await this.logAudit(context, {
      action: 'upload_bill_receipt',
      resourceType: 'bill',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { filename: originalname, bytes: upload.bytes ?? uploadFile.size },
    });

    return mapBillEntity(saved, this.storageService);
  }

  async deleteBill(ownerId: string, billId: string, context: BillAuditContext) {
    const bill = await this.requireWritableBill(ownerId, billId, 'bills.delete');
    await this.billRepository.softDelete(bill.id);

    await this.logAudit(context, {
      action: 'delete_bill',
      resourceType: 'bill',
      resourceId: bill.id,
      profileId: bill.profileId,
      metadata: { name: bill.name },
    });

    return { message: 'Bill deleted.' };
  }

  private resolveRecurrence(recurrence: BillEntity['recurrence'], isRecurring: boolean) {
    if (!isRecurring) {
      return null;
    }

    if (!recurrence) {
      throw new BadRequestException('Please choose how often this bill repeats.');
    }

    return recurrence;
  }

  private async ensureNextRecurringBill(paidBill: BillEntity, context: BillAuditContext) {
    if (!paidBill.recurrence) {
      return null;
    }

    const nextDueDate = getNextRecurringDueDate(paidBill.dueDate, paidBill.recurrence);
    const existing = await this.billRepository
      .createQueryBuilder('bill')
      .where('bill.profileId = :profileId', { profileId: paidBill.profileId })
      .andWhere('bill.deletedAt IS NULL')
      .andWhere('bill.isRecurring = true')
      .andWhere('bill.recurrence = :recurrence', { recurrence: paidBill.recurrence })
      .andWhere('bill.name = :name', { name: paidBill.name })
      .andWhere('bill.category = :category', { category: paidBill.category })
      .andWhere('bill.dueDate = :nextDueDate', { nextDueDate })
      .getOne();

    if (existing) {
      return existing;
    }

    const nextBill = this.billRepository.create({
      profileId: paidBill.profileId,
      name: paidBill.name,
      category: paidBill.category,
      amount: paidBill.amount,
      dueDate: nextDueDate,
      isRecurring: true,
      recurrence: paidBill.recurrence,
      status: BillStatus.DUE,
      notes: paidBill.notes,
      paidDate: null,
    });
    const saved = await this.billRepository.save(nextBill);

    await this.logAudit(context, {
      action: 'create_recurring_bill',
      resourceType: 'bill',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        sourceBillId: paidBill.id,
        recurrence: saved.recurrence,
        dueDate: saved.dueDate,
      },
    });

    return saved;
  }

  private async requireAccessibleBill(ownerId: string, billId: string) {
    const bill = await this.billRepository.findOne({
      where: {
        id: billId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!bill) {
      throw new NotFoundException('Bill not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, bill.profileId, 'bills.view');
    return bill;
  }

  private async requireWritableBill(ownerId: string, billId: string, permission = 'bills.edit') {
    const bill = await this.requireAccessibleBill(ownerId, billId);
    await this.profilesService.requireProfilePermission(ownerId, bill.profileId, permission);
    return bill;
  }

  private async logAudit(
    context: BillAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      profileId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: payload.profileId ?? null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
