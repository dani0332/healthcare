import {
  BadRequestException,
  Injectable,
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
    const profile = await this.profilesService.requireAccessibleProfileEntity(ownerId, query.profileId);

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

    const profile = await this.profilesService.requireWritableProfileEntity(ownerId, dto.profileId);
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

  async deleteDocument(ownerId: string, documentId: string, context: DocumentsAuditContext) {
    const document = await this.requireWritableDocument(ownerId, documentId);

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

    await this.profilesService.requireAccessibleProfileEntity(ownerId, document.profileId);
    return document;
  }

  private async requireWritableDocument(ownerId: string, documentId: string) {
    const document = await this.requireAccessibleDocument(ownerId, documentId);
    await this.profilesService.requireWritableProfileEntity(ownerId, document.profileId);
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
