import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PlatformSettingsService } from '../platform-config/platform-settings.service';
import { ProfilesService } from '../profiles/profiles.service';
import { DocumentCategory } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { DocumentResponse, mapDocumentEntity } from './documents.mapper';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { DocumentEntity } from './entities/document.entity';

const DOCUMENT_MAX_BYTES_KEY = 'uploads.document.max_bytes';
const ALLOWED_SIGNATURES: Record<string, number[][]> = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47]],
  'image/gif': [[0x47, 0x49, 0x46, 0x38]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
  'text/plain': [],
  'text/csv': [],
  'application/msword': [[0xd0, 0xcf, 0x11, 0xe0]],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [[0x50, 0x4b, 0x03, 0x04]],
};
const SUSPICIOUS_TEXT_PATTERNS = ['<script', '<html', '<iframe', '<?php', 'javascript:', 'data:text/html'];
const PRIVATE_DOWNLOAD_TTL_SECONDS = 300;
const STORAGE_PROVIDER = 'aws_s3_private';

type DocumentsAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null;
  userAgent: string | null;
};

function sanitizeFilename(name: string) {
  const base = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return base.slice(0, 180) || 'document';
}

function normalizeOptionalText(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function getFileExtension(file: BufferedUploadFile) {
  const match = file.originalname.match(/\.([A-Za-z0-9]+)$/);
  return match ? match[1].toLowerCase() : null;
}

function getExtensionFromName(name: string | null | undefined) {
  const match = name?.match(/\.([A-Za-z0-9]+)$/);
  return match ? match[1].toLowerCase() : null;
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly storageService: S3StorageService,
    private readonly profilesService: ProfilesService,
    private readonly entitlementsService: EntitlementsService,
    private readonly settingsService: PlatformSettingsService,
  ) {}

  async listDocuments(
    ownerId: string,
    query: ListDocumentsQueryDto,
    context: DocumentsAuditContext,
  ): Promise<DocumentResponse[]> {
    const profile = await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'documents.view');

    const documents = await this.documentRepository.find({
      where: {
        profileId: profile.id,
        deletedAt: IsNull(),
      },
      order: {
        createdAt: 'DESC',
      },
    });

    await this.logAudit(context, {
      action: 'view_documents',
      resourceType: 'document',
      profileId: profile.id,
      metadata: { count: documents.length },
    });

    return documents.map(mapDocumentEntity);
  }

  async uploadDocument(
    ownerId: string,
    dto: UploadDocumentDto,
    file: BufferedUploadFile | undefined,
    context: DocumentsAuditContext,
  ): Promise<DocumentResponse> {
    if (!file) {
      throw new BadRequestException('Please choose a file to upload.');
    }

    const profile = await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'documents.add');
    // Checked before the upload reaches storage, so a file that would breach the allowance
    // never lands in S3 and then has to be cleaned up.
    await this.entitlementsService.assertWithinStorageAllowance(dto.profileId, file.size);
    await this.validateDocumentFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Document storage is not configured.');
    }

    const safeOriginalName = sanitizeFilename(file.originalname);
    const fileExtension = getFileExtension(file);
    const publicIdPrefix = `document-${profile.id}`;

    const uploadResult = await this.storageService.uploadPrivateRawFile(
      {
        ...file,
        originalname: safeOriginalName,
      },
      `${ownerId}/${profile.id}/documents`,
      publicIdPrefix,
    );

    const document = this.documentRepository.create({
      profileId: profile.id,
      name: dto.name.trim(),
      description: normalizeOptionalText(dto.description),
      category: dto.category,
      filePath: uploadResult.publicId,
      storageProvider: STORAGE_PROVIDER,
      fileSize: String(uploadResult.bytes ?? file.size),
      fileType: file.mimetype || null,
      originalFilename: safeOriginalName,
      fileExtension: fileExtension,
      uploadedById: context.userId,
    });

    const saved = await this.documentRepository.save(document);

    await this.logAudit(context, {
      action: 'upload_document',
      resourceType: 'document',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        name: saved.name,
        category: saved.category,
        bytes: saved.fileSize ? Number(saved.fileSize) : null,
      },
    });

    return mapDocumentEntity(saved);
  }

  async getDownloadUrl(ownerId: string, documentId: string, context: DocumentsAuditContext) {
    const document = await this.requireAccessibleDocument(ownerId, documentId);

    if (!document.filePath?.trim()) {
      throw new BadRequestException('This document is missing its storage path and cannot be downloaded.');
    }

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Document storage is not configured.');
    }

    const expiresAt = new Date(Date.now() + PRIVATE_DOWNLOAD_TTL_SECONDS * 1000);

    await this.logAudit(context, {
      action: 'download_document',
      resourceType: 'document',
      resourceId: document.id,
      profileId: document.profileId,
    });

    return {
      url: `/api/v1/documents/${encodeURIComponent(document.id)}/download`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async getDownloadFile(ownerId: string, documentId: string) {
    const document = await this.requireAccessibleDocument(ownerId, documentId);

    if (!document.filePath?.trim()) {
      throw new BadRequestException('This document is missing its storage path and cannot be downloaded.');
    }

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Document storage is not configured.');
    }

    const file = await this.storageService.getPrivateRawFile(document.filePath);
    const filename = sanitizeFilename(document.originalFilename ?? document.name);
    const fileExtension = document.fileExtension ?? getExtensionFromName(filename) ?? 'bin';

    return {
      buffer: file.buffer,
      contentType: document.fileType ?? file.contentType ?? 'application/octet-stream',
      contentLength: file.contentLength ?? String(file.buffer.length),
      filename: filename.includes('.') ? filename : `${filename}.${fileExtension}`,
    };
  }

  /**
   * Rename, recategorise, or re-describe a document. The stored file is untouched.
   */
  async updateDocument(
    ownerId: string,
    documentId: string,
    dto: UpdateDocumentDto,
    context: DocumentsAuditContext,
  ): Promise<DocumentResponse> {
    const document = await this.requireWritableDocument(ownerId, documentId);

    const before = { name: document.name, category: document.category, description: document.description };

    if (dto.name !== undefined) document.name = dto.name;
    if (dto.category !== undefined) document.category = dto.category;
    // `undefined` means "not sent"; an explicit null clears it. Collapsing the two would
    // make every rename also wipe the description.
    if (dto.description !== undefined) document.description = normalizeOptionalText(dto.description);

    const saved = await this.documentRepository.save(document);

    await this.logAudit(context, {
      action: 'update_document',
      resourceType: 'document',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        from: before,
        to: { name: saved.name, category: saved.category, description: saved.description },
      },
    });

    return mapDocumentEntity(saved);
  }

  /**
   * Swap the stored file, keeping the document's identity, history, and place in the chart.
   *
   * Written in an order that cannot lose data: the new file is uploaded, then the row is
   * saved, and only then is the old object destroyed. Deleting first would mean a failed
   * upload leaves a document whose file no longer exists — and the usual reason for
   * replacing one is that the first scan was unreadable, so the original still matters
   * until the new one is safely in place.
   */
  async replaceDocumentFile(
    ownerId: string,
    documentId: string,
    file: BufferedUploadFile | undefined,
    context: DocumentsAuditContext,
  ): Promise<DocumentResponse> {
    if (!file) {
      throw new BadRequestException('Please choose a file to upload.');
    }

    const document = await this.requireWritableDocument(ownerId, documentId);

    // Only the growth counts against the allowance: the file being replaced is already
    // included in what is used, so charging the full new size would refuse a swap that
    // frees space.
    const previousBytes = document.fileSize ? Number(document.fileSize) : 0;
    const additionalBytes = Math.max(0, file.size - (Number.isFinite(previousBytes) ? previousBytes : 0));
    await this.entitlementsService.assertWithinStorageAllowance(document.profileId, additionalBytes);
    await this.validateDocumentFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Document storage is not configured.');
    }

    const safeOriginalName = sanitizeFilename(file.originalname);
    const previousPath = document.filePath;

    const uploadResult = await this.storageService.uploadPrivateRawFile(
      { ...file, originalname: safeOriginalName },
      `${ownerId}/${document.profileId}/documents`,
      `document-${document.profileId}`,
    );

    document.filePath = uploadResult.publicId;
    document.storageProvider = STORAGE_PROVIDER;
    document.fileSize = String(uploadResult.bytes ?? file.size);
    document.fileType = file.mimetype || null;
    document.originalFilename = safeOriginalName;
    document.fileExtension = getFileExtension(file);

    const saved = await this.documentRepository.save(document);

    if (previousPath && previousPath !== saved.filePath) {
      try {
        await this.storageService.destroyRawFile(previousPath);
      } catch (error) {
        // The replacement is already committed and the document is correct. An orphaned
        // object costs storage; failing the request here would tell the caller their upload
        // did not work when it did.
        this.logger.warn(
          `Replaced document ${saved.id} but could not remove the previous file ${previousPath}: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }

    await this.logAudit(context, {
      action: 'replace_document_file',
      resourceType: 'document',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        name: saved.name,
        previousBytes: previousBytes || null,
        bytes: saved.fileSize ? Number(saved.fileSize) : null,
      },
    });

    return mapDocumentEntity(saved);
  }

  async deleteDocument(ownerId: string, documentId: string, context: DocumentsAuditContext) {
    const document = await this.requireWritableDocument(ownerId, documentId, 'documents.delete');

    await this.storageService.destroyRawFile(document.filePath);
    await this.documentRepository.softDelete(document.id);

    await this.logAudit(context, {
      action: 'delete_document',
      resourceType: 'document',
      resourceId: document.id,
      profileId: document.profileId,
      metadata: { name: document.name },
    });

    return { message: 'Document deleted successfully.' };
  }

  private async requireAccessibleDocument(ownerId: string, documentId: string) {
    const document = await this.documentRepository.findOne({
      where: {
        id: documentId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, document.profileId, 'documents.view');
    return document;
  }

  private async requireWritableDocument(ownerId: string, documentId: string, permission = 'documents.edit') {
    const document = await this.requireAccessibleDocument(ownerId, documentId);
    await this.profilesService.requireProfilePermission(ownerId, document.profileId, permission);
    return document;
  }

  private async validateDocumentFile(file: BufferedUploadFile) {
    if (file.size <= 0) {
      throw new BadRequestException('This file appears to be empty.');
    }

    const maxBytes = await this.settingsService.getNumber(DOCUMENT_MAX_BYTES_KEY);
    if (file.size > maxBytes) {
      // Message derived from the configured value rather than hardcoded, so it cannot drift
      // out of step with what is actually enforced.
      throw new BadRequestException(`This file is too large. Maximum size is ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    }

    const signatures = ALLOWED_SIGNATURES[file.mimetype];
    if (signatures === undefined) {
      throw new BadRequestException('File type could not be verified. Please upload a valid PDF, image, Word document, or text file.');
    }

    if (signatures.length > 0) {
      const bytes = new Uint8Array(file.buffer.subarray(0, 8));
      const matches = signatures.some((signature) => signature.every((value, index) => bytes[index] === value));

      if (!matches) {
        throw new BadRequestException('File type could not be verified. Please upload a valid PDF, image, Word document, or text file.');
      }
    }

    if (file.mimetype === 'text/plain' || file.mimetype === 'text/csv') {
      const lower = file.buffer.toString('utf8', 0, Math.min(file.buffer.length, 1024)).toLowerCase();
      const hasSuspiciousText = SUSPICIOUS_TEXT_PATTERNS.some((pattern) => lower.includes(pattern));

      if (hasSuspiciousText) {
        throw new BadRequestException('File content is not allowed.');
      }
    }
  }

  private async logAudit(
    context: DocumentsAuditContext,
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
        userName: context.userEmail,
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
