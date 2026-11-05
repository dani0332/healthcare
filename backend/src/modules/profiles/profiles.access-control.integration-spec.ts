import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { CareProfileEntity } from './entities/care-profile.entity';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PreventiveCareService } from '../preventive-care/preventive-care.service';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import { UsersService } from '../users/users.service';
import { ProfilesService } from './profiles.service';
import { DataSource } from 'typeorm';

function repositoryMock(overrides: Record<string, jest.Mock> = {}) {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    create: jest.fn((value) => value),
    remove: jest.fn(),
    softDelete: jest.fn(),
    ...overrides,
  };
}

describe('ProfilesService access control integration', () => {
  const profile = {
    id: 'profile-1',
    ownerId: 'owner-1',
    deletedAt: null,
    fullName: 'Care Profile',
  };
  let service: ProfilesService;
  let profileRepository: ReturnType<typeof repositoryMock>;
  let circleRepository: ReturnType<typeof repositoryMock>;
  let roleRepository: ReturnType<typeof repositoryMock>;
  let documentRepository: ReturnType<typeof repositoryMock>;
  let symptomRepository: ReturnType<typeof repositoryMock>;
  let auditLogRepository: ReturnType<typeof repositoryMock>;
  let storageService: { getPublicUrl: jest.Mock; destroyImage: jest.Mock; destroyRawFile: jest.Mock; uploadImage: jest.Mock };

  beforeEach(async () => {
    profileRepository = repositoryMock();
    circleRepository = repositoryMock();
    roleRepository = repositoryMock({ findOne: jest.fn(async () => null), find: jest.fn(async () => []) });
    documentRepository = repositoryMock();
    symptomRepository = repositoryMock();
    auditLogRepository = repositoryMock();
    storageService = {
      getPublicUrl: jest.fn(() => null),
      destroyImage: jest.fn(),
      destroyRawFile: jest.fn(),
      uploadImage: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProfilesService,
        { provide: getRepositoryToken(CareProfileEntity), useValue: profileRepository },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: circleRepository },
        // Access resolves through the permission matrix now. Empty is the ordinary case: a
        // member with no role row falls back to their legacy enum, which is what every
        // member invited before roles existed does.
        { provide: getRepositoryToken(ProfileRoleEntity), useValue: roleRepository },
        { provide: getRepositoryToken(DocumentEntity), useValue: documentRepository },
        { provide: getRepositoryToken(SymptomJournalEntryEntity), useValue: symptomRepository },
        { provide: getRepositoryToken(AuditLogEntity), useValue: auditLogRepository },
        { provide: S3StorageService, useValue: storageService },
        { provide: UsersService, useValue: { requireById: jest.fn() } },
        { provide: PreventiveCareService, useValue: { seedForProfile: jest.fn() } },
        // These tests are about access control, not plan limits; let every create through.
        { provide: EntitlementsService, useValue: { assertCanCreateProfile: jest.fn() } },
        // Used only by the default-profile recovery path, which these tests do not reach.
        { provide: DataSource, useValue: { transaction: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(ProfilesService);
  });

  it('allows the owner to write the profile', async () => {
    profileRepository.findOne.mockResolvedValue(profile);

    await expect(service.requireWritableProfileEntity('owner-1', 'profile-1')).resolves.toEqual(profile);
    expect(circleRepository.findOne).not.toHaveBeenCalled();
  });

  it('denies write access for view-only care circle members', async () => {
    profileRepository.findOne.mockResolvedValue(profile);
    circleRepository.findOne.mockResolvedValue({
      id: 'member-1',
      role: CircleMemberRole.VIEWER,
      status: CircleMemberStatus.ACTIVE,
      inviteAccepted: true,
    });

    await expect(service.requireWritableProfileEntity('viewer-1', 'profile-1')).rejects.toThrow(ForbiddenException);
  });

  it('hides inaccessible profiles as not found', async () => {
    profileRepository.findOne.mockResolvedValue(profile);
    circleRepository.findOne.mockResolvedValue(null);

    await expect(service.requireAccessibleProfileEntity('stranger-1', 'profile-1')).rejects.toThrow(NotFoundException);
  });

  it('soft deletes owned profiles so append-only audit logs are not mutated by cascading deletes', async () => {
    profileRepository.findOne.mockResolvedValue({ ...profile, photoKey: 'profiles/profile-1/avatar.jpg' });
    documentRepository.find.mockResolvedValue([{ filePath: 'documents/profile-1/directive.pdf' }]);
    symptomRepository.find.mockResolvedValue([{ photoKey: 'symptoms/profile-1/photo.jpg' }]);
    profileRepository.softDelete.mockResolvedValue({ affected: 1 });

    await expect(
      service.deleteProfile('owner-1', 'profile-1', {
        userId: 'owner-1',
        userEmail: 'owner@example.com',
      }),
    ).resolves.toEqual({ message: 'Care profile deleted successfully.' });

    expect(profileRepository.softDelete).toHaveBeenCalledWith('profile-1');
    expect(profileRepository.remove).not.toHaveBeenCalled();
    expect(storageService.destroyRawFile).toHaveBeenCalledTimes(3);
    expect(auditLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'delete_profile',
        resourceType: 'care_profile',
        resourceId: 'profile-1',
      }),
    );
  });
});
