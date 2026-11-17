import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { ContactType } from '../shared/enums/domain.enums';
import { ContactsService } from './contacts.service';
import { ContactEntity } from './entities/contact.entity';
import { mapContactEntity } from './contacts.mapper';

/**
 * Contacts that are a business rather than a person.
 *
 * "Paramount Landscapers" has no first name, and the form required one — so the only way to
 * save a company was to invent a first name for it. These tests pin which field is required
 * for which shape, including the case the per-field version got wrong: switching an existing
 * contact from one shape to the other.
 */
describe('contact types', () => {
  let service: ContactsService;
  let contacts: { create: jest.Mock; save: jest.Mock; findOne: jest.Mock; createQueryBuilder: jest.Mock };

  const context = {
    userId: 'user-1',
    userEmail: 'carer@example.com',
    userFullName: 'Carer',
    ipAddress: null,
    userAgent: null,
  };

  beforeEach(async () => {
    contacts = {
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => ({ id: 'contact-1', ...value })),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ContactsService,
        { provide: getRepositoryToken(ContactEntity), useValue: contacts },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        { provide: ProfilesService, useValue: { requireProfilePermission: jest.fn(async () => ({ id: 'profile-1' })) } },
      ],
    }).compile();

    service = moduleRef.get(ContactsService);

    jest
      .spyOn(
        service as unknown as { requireAccessibleContact: (o: string, c: string) => Promise<unknown> },
        'requireAccessibleContact',
      )
      // Dates included because the response goes back through the mapper, which formats them.
      .mockImplementation(async () => ({ id: 'contact-1', createdAt: new Date(), updatedAt: new Date() }));
  });

  afterEach(() => jest.clearAllMocks());

  describe('creating a business', () => {
    it('saves one with no first name', async () => {
      await service.createContact(
        'user-1',
        { category: 'general', contactType: ContactType.ORGANIZATION, organization: 'Paramount Landscapers' } as never,
        context,
      );

      expect(contacts.create).toHaveBeenCalledWith(
        expect.objectContaining({
          contactType: ContactType.ORGANIZATION,
          firstName: null,
          organization: 'Paramount Landscapers',
        }),
      );
    });

    it('refuses one with no name at all', async () => {
      await expect(
        service.createContact('user-1', { category: 'general', contactType: ContactType.ORGANIZATION } as never, context),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('drops a surname that was typed before the type was switched', async () => {
      await service.createContact(
        'user-1',
        {
          category: 'general',
          contactType: ContactType.ORGANIZATION,
          organization: 'Paramount Landscapers',
          lastName: 'Smith',
        } as never,
        context,
      );

      // Otherwise the company shows with a stray personal surname after it.
      expect(contacts.create).toHaveBeenCalledWith(expect.objectContaining({ lastName: null }));
    });
  });

  describe('creating a person', () => {
    it('still requires a first name', async () => {
      await expect(
        service.createContact('user-1', { category: 'medical', organization: 'Memorial Hospital' } as never, context),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('defaults to a person when no type is sent, so existing clients are unaffected', async () => {
      await service.createContact('user-1', { category: 'medical', firstName: 'Sarah' } as never, context);

      expect(contacts.create).toHaveBeenCalledWith(
        expect.objectContaining({ contactType: ContactType.INDIVIDUAL, firstName: 'Sarah' }),
      );
    });

    it('keeps the organization as where they work', async () => {
      await service.createContact(
        'user-1',
        { category: 'medical', firstName: 'Sarah', lastName: 'Chen', organization: 'Memorial Hospital' } as never,
        context,
      );

      expect(contacts.create).toHaveBeenCalledWith(
        expect.objectContaining({ firstName: 'Sarah', organization: 'Memorial Hospital' }),
      );
    });
  });

  describe('switching an existing contact between shapes', () => {
    it('clears the person fields when it becomes a business', async () => {
      const stored = {
        id: 'contact-1',
        contactType: ContactType.INDIVIDUAL,
        firstName: 'Sarah',
        lastName: 'Chen',
        organization: 'Paramount Landscapers',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      jest
        .spyOn(
          service as unknown as { requireWritableContact: (o: string, c: string) => Promise<unknown> },
          'requireWritableContact',
        )
        .mockResolvedValue(stored);

      await service.updateContact('user-1', 'contact-1', { contactType: ContactType.ORGANIZATION } as never, context);

      expect(stored.firstName).toBeNull();
      expect(stored.lastName).toBeNull();
    });

    it('refuses to become a business with no business name', async () => {
      const stored = {
        id: 'contact-1',
        contactType: ContactType.INDIVIDUAL,
        firstName: 'Sarah',
        lastName: 'Chen',
        organization: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      jest
        .spyOn(
          service as unknown as { requireWritableContact: (o: string, c: string) => Promise<unknown> },
          'requireWritableContact',
        )
        .mockResolvedValue(stored);

      // The rule is about the merged row: the request only sends the type, and whether that
      // is legal depends on what is already stored.
      await expect(
        service.updateContact('user-1', 'contact-1', { contactType: ContactType.ORGANIZATION } as never, context),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses to clear the first name of a person', async () => {
      const stored = {
        id: 'contact-1',
        contactType: ContactType.INDIVIDUAL,
        firstName: 'Sarah',
        lastName: null,
        organization: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      jest
        .spyOn(
          service as unknown as { requireWritableContact: (o: string, c: string) => Promise<unknown> },
          'requireWritableContact',
        )
        .mockResolvedValue(stored);

      await expect(
        service.updateContact('user-1', 'contact-1', { firstName: '   ' } as never, context),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('what the client is told to render', () => {
    it('gives a business its own name', () => {
      const mapped = mapContactEntity({
        id: 'c1',
        ownerId: 'u1',
        profileId: null,
        category: 'general',
        contactType: ContactType.ORGANIZATION,
        firstName: null,
        lastName: null,
        organization: 'Paramount Landscapers',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as ContactEntity);

      // Without this every list would render an empty name for a company.
      expect(mapped.display_name).toBe('Paramount Landscapers');
    });

    it('gives a person their own name, not their employer', () => {
      const mapped = mapContactEntity({
        id: 'c2',
        ownerId: 'u1',
        profileId: null,
        category: 'medical',
        contactType: ContactType.INDIVIDUAL,
        firstName: 'Sarah',
        lastName: 'Chen',
        organization: 'Memorial Hospital',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as ContactEntity);

      expect(mapped.display_name).toBe('Sarah Chen');
    });
  });
});
