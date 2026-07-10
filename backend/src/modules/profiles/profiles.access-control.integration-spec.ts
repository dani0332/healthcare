import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { CareProfileEntity } from './entities/care-profile.entity';
import { PreventiveCareService } from '../preventive-care/preventive-care.service';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import { UsersService } from '../users/users.service';
import { ProfilesService } from './profiles.service';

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

  beforeEach(async () => {
    profileRepository = repositoryMock();
    circleRepository = repositoryMock();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProfilesService,
        { provide: getRepositoryToken(CareProfileEntity), useValue: profileRepository },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: circleRepository },
        { provide: getRepositoryToken(DocumentEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(SymptomJournalEntryEntity), useValue: repositoryMock() },
        { provide: getRepositoryToken(AuditLogEntity), useValue: repositoryMock() },
        {
          provide: S3StorageService,
          useValue: {
            getPublicUrl: jest.fn(() => null),
            destroyImage: jest.fn(),
            destroyRawFile: jest.fn(),
            uploadImage: jest.fn(),
          },
        },
        { provide: UsersService, useValue: { requireById: jest.fn() } },
        { provide: PreventiveCareService, useValue: { seedForProfile: jest.fn() } },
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
});
