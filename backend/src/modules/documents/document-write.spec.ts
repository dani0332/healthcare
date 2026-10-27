import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PlatformSettingsService } from '../platform-config/platform-settings.service';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { DocumentCategory } from '../shared/enums/domain.enums';
import { DocumentsService } from './documents.service';
import { DocumentEntity } from './entities/document.entity';

const context = { userId: 'user-1', userEmail: 'carer@example.com', ipAddress: null, userAgent: null };

/**
 * A file that passes the magic-byte check. `validateDocumentFile` reads the first eight
 * bytes and rejects anything whose content does not match its declared mime type, so a
 * buffer of zeroes is refused before any of the behaviour below is reached.
 *
 * `size` is set independently of the buffer's length on purpose: the allowance is charged
 * against the reported size, which is what the tests here are about.
 */
function fileOf(size: number, name = 'scan.pdf') {
  return {
    originalname: name,
    mimetype: 'application/pdf',
    size,
    buffer: Buffer.from('%PDF-1.4 %%EOF'),
    fieldname: 'file',
    encoding: '7bit',
  };
}

/**
 * Replacing a document's file, and the two decisions that make it safe.
 *
 * The usual reason to replace a file is that the first scan was unreadable — so the
 * original has to survive until the new one is committed, and a swap must not be refused
 * for space the old file was already occupying.
 */
describe('DocumentsService file writes', () => {
  let service: DocumentsService;
  let documents: { save: jest.Mock; findOne: jest.Mock; softDelete: jest.Mock };
  let storage: {
    isConfigured: jest.Mock;
    uploadPrivateRawFile: jest.Mock;
    destroyRawFile: jest.Mock;
    getPrivateRawFile: jest.Mock;
  };
  let entitlements: { assertWithinStorageAllowance: jest.Mock };
  let document: Partial<DocumentEntity>;
  let calls: string[];

  beforeEach(async () => {
    calls = [];

    document = {
      id: 'doc-1',
      profileId: 'profile-1',
      name: 'Discharge summary',
      description: 'From the June admission',
      category: DocumentCategory.OTHER,
      filePath: 'old/path',
      storageProvider: 'aws_s3_private',
      fileSize: '4000',
      fileType: 'application/pdf',
      originalFilename: 'old.pdf',
      fileExtension: 'pdf',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    documents = {
      save: jest.fn(async (value) => {
        calls.push('save');
        return value;
      }),
      findOne: jest.fn(async () => document),
      softDelete: jest.fn(),
    };

    storage = {
      isConfigured: jest.fn(() => true),
      uploadPrivateRawFile: jest.fn(async () => {
        calls.push('upload');
        return { publicId: 'new/path', bytes: 9000 };
      }),
      destroyRawFile: jest.fn(async () => {
        calls.push('destroy');
      }),
      getPrivateRawFile: jest.fn(),
    };

    entitlements = { assertWithinStorageAllowance: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: getRepositoryToken(DocumentEntity), useValue: documents },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        { provide: S3StorageService, useValue: storage },
        {
          provide: ProfilesService,
          useValue: {
            requireAccessibleProfileEntity: jest.fn(async () => ({ id: 'profile-1' })),
            requireWritableProfileEntity: jest.fn(async () => ({ id: 'profile-1' })),
            // These tests are about document writes, not access control; let every
            // permission through. profile-permissions.spec.ts covers the matrix itself.
            requireProfilePermission: jest.fn(async () => ({ id: 'profile-1' })),
          },
        },
        { provide: EntitlementsService, useValue: entitlements },
        // Comfortably above every size used below, so the allowance under test is the one
        // being asserted and not the per-file maximum.
        { provide: PlatformSettingsService, useValue: { getNumber: jest.fn(async () => 10 * 1024 * 1024) } },
      ],
    }).compile();

    service = moduleRef.get(DocumentsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('replaceDocumentFile', () => {
    it('uploads and saves before destroying the file it replaces', async () => {
      await service.replaceDocumentFile('user-1', 'doc-1', fileOf(9000), context);

      // The order is the safety property: destroying first would mean a failed upload
      // leaves a document whose file no longer exists.
      expect(calls).toEqual(['upload', 'save', 'destroy']);
    });

    it('charges only the growth against the storage allowance', async () => {
      // Replacing a 4KB file with a 9KB one adds 5KB. Charging the full 9KB would refuse
      // swaps that a plan has room for.
      await service.replaceDocumentFile('user-1', 'doc-1', fileOf(9000), context);

      expect(entitlements.assertWithinStorageAllowance).toHaveBeenCalledWith('profile-1', 5000);
    });

    it('charges nothing when the replacement is smaller', async () => {
      await service.replaceDocumentFile('user-1', 'doc-1', fileOf(1000), context);

      // A swap that frees space must never be refused for lack of space.
      expect(entitlements.assertWithinStorageAllowance).toHaveBeenCalledWith('profile-1', 0);
    });

    it('keeps the replacement when the old file cannot be removed', async () => {
      storage.destroyRawFile.mockRejectedValue(new Error('S3 unavailable'));

      await expect(service.replaceDocumentFile('user-1', 'doc-1', fileOf(9000), context)).resolves.toMatchObject({
        id: 'doc-1',
      });

      // The document is already correct. Failing here would tell the caller their upload
      // did not work when it did; the orphaned object costs storage and is logged.
      expect(document.filePath).toBe('new/path');
    });

    it('refuses an empty request rather than clearing the file', async () => {
      await expect(service.replaceDocumentFile('user-1', 'doc-1', undefined, context)).rejects.toThrow(
        /choose a file/i,
      );

      expect(storage.destroyRawFile).not.toHaveBeenCalled();
      expect(document.filePath).toBe('old/path');
    });
  });

  describe('updateDocument', () => {
    it('leaves the description alone when it is not sent', async () => {
      await service.updateDocument('user-1', 'doc-1', { name: 'Discharge summary (June)' }, context);

      // Treating "not sent" as "clear it" would make every rename quietly wipe the note
      // explaining what the document is.
      expect(document.name).toBe('Discharge summary (June)');
      expect(document.description).toBe('From the June admission');
    });

    it('clears the description when it is sent as null', async () => {
      await service.updateDocument('user-1', 'doc-1', { description: null }, context);

      expect(document.description).toBeNull();
    });

    it('does not touch the stored file', async () => {
      await service.updateDocument('user-1', 'doc-1', { name: 'Renamed' }, context);

      expect(storage.uploadPrivateRawFile).not.toHaveBeenCalled();
      expect(storage.destroyRawFile).not.toHaveBeenCalled();
      expect(document.filePath).toBe('old/path');
    });
  });
});
