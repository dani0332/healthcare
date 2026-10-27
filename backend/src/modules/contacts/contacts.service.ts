import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { CircleMemberStatus, ContactCategory } from '../shared/enums/domain.enums';
import { CreateContactDto } from './dto/create-contact.dto';
import { ListContactsQueryDto } from './dto/list-contacts-query.dto';
import { SetContactFavoriteDto } from './dto/set-contact-favorite.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { ContactEntity } from './entities/contact.entity';
import { mapContactEntity } from './contacts.mapper';

type ContactAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function buildLegacyName(firstName: string, lastName?: string | null, organization?: string | null) {
  return [firstName, lastName].map((value) => value?.trim()).filter(Boolean).join(' ') || organization?.trim() || 'Contact';
}

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(ContactEntity)
    private readonly contactRepository: Repository<ContactEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  async listContacts(ownerId: string, query: ListContactsQueryDto, context: ContactAuditContext) {
    const builder = this.contactRepository
      .createQueryBuilder('contact')
      .leftJoin('contact.profile', 'profile')
      .leftJoin(
        CareCircleMemberEntity,
        'member',
        [
          'member.profileId = contact.profileId',
          'member.userId = :ownerId',
          'member.status = :activeStatus',
          'member.inviteAccepted = true',
        ].join(' AND '),
      )
      .where(
        `(${[
          'contact.ownerId = :ownerId',
          'profile.ownerId = :ownerId',
          'member.id IS NOT NULL',
        ].join(' OR ')})`,
        { ownerId, activeStatus: CircleMemberStatus.ACTIVE },
      )
      .andWhere('contact.deletedAt IS NULL');
    builder.andWhere('(contact.profileId IS NULL OR profile.deletedAt IS NULL)');

    if (query.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'contacts.view');
      builder.where('contact.profileId = :profileId', { profileId: query.profileId });
      builder.andWhere('contact.deletedAt IS NULL');
    }

    if (query.category) {
      builder.andWhere('contact.category = :category', { category: query.category });
    }

    const contacts = await builder
      .orderBy('contact.isFavorite', 'DESC')
      .addOrderBy('contact.firstName', 'ASC')
      .addOrderBy('contact.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'view_contacts',
      resourceType: 'contact',
      profileId: query.profileId ?? null,
      metadata: {
        category: query.category ?? null,
        count: contacts.length,
      },
    });

    return contacts.map((contact) => mapContactEntity(contact));
  }

  async getContact(ownerId: string, contactId: string, context: ContactAuditContext) {
    const contact = await this.requireAccessibleContact(ownerId, contactId);

    await this.logAudit(context, {
      action: 'view_contact',
      resourceType: 'contact',
      resourceId: contact.id,
      profileId: contact.profileId,
    });

    return mapContactEntity(contact);
  }

  async createContact(ownerId: string, dto: CreateContactDto, context: ContactAuditContext) {
    const firstName = dto.firstName.trim();
    if (!firstName) {
      throw new BadRequestException('First name is required.');
    }

    const profileId = dto.profileId ?? null;
    if (profileId) {
      await this.profilesService.requireProfilePermission(ownerId, profileId, 'contacts.add');
    }

    const contact = this.contactRepository.create({
      ownerId,
      profileId,
      category: dto.category ?? ContactCategory.GENERAL,
      firstName,
      lastName: normalizeText(dto.lastName),
      organization: normalizeText(dto.organization),
      legacyName: buildLegacyName(firstName, dto.lastName, dto.organization),
      title: normalizeText(dto.title),
      email: normalizeText(dto.email),
      phone: normalizeText(dto.phone),
      phoneAlt: normalizeText(dto.phoneAlt),
      address: normalizeText(dto.address),
      city: normalizeText(dto.city),
      state: normalizeText(dto.state),
      zip: normalizeText(dto.zip),
      notes: normalizeText(dto.notes),
      isFavorite: Boolean(dto.isFavorite),
    });

    const saved = await this.contactRepository.save(contact);
    const hydrated = await this.requireAccessibleContact(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_contact',
      resourceType: 'contact',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        category: hydrated.category,
        firstName: hydrated.firstName,
        lastName: hydrated.lastName,
      },
    });

    return mapContactEntity(hydrated);
  }

  async updateContact(ownerId: string, contactId: string, dto: UpdateContactDto, context: ContactAuditContext) {
    const contact = await this.requireWritableContact(ownerId, contactId);

    if (dto.profileId !== undefined) {
      if (dto.profileId) {
        await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'contacts.edit');
        contact.profileId = dto.profileId;
      } else {
        contact.profileId = null;
      }
    }

    if (dto.category !== undefined) {
      contact.category = dto.category;
    }

    if (dto.firstName !== undefined) {
      const firstName = dto.firstName.trim();
      if (!firstName) {
        throw new BadRequestException('First name is required.');
      }

      contact.firstName = firstName;
    }

    if (dto.lastName !== undefined) {
      contact.lastName = normalizeText(dto.lastName);
    }

    if (dto.organization !== undefined) {
      contact.organization = normalizeText(dto.organization);
    }

    if (dto.title !== undefined) {
      contact.title = normalizeText(dto.title);
    }

    if (dto.email !== undefined) {
      contact.email = normalizeText(dto.email);
    }

    if (dto.phone !== undefined) {
      contact.phone = normalizeText(dto.phone);
    }

    if (dto.phoneAlt !== undefined) {
      contact.phoneAlt = normalizeText(dto.phoneAlt);
    }

    if (dto.address !== undefined) {
      contact.address = normalizeText(dto.address);
    }

    if (dto.city !== undefined) {
      contact.city = normalizeText(dto.city);
    }

    if (dto.state !== undefined) {
      contact.state = normalizeText(dto.state);
    }

    if (dto.zip !== undefined) {
      contact.zip = normalizeText(dto.zip);
    }

    if (dto.notes !== undefined) {
      contact.notes = normalizeText(dto.notes);
    }

    if (dto.isFavorite !== undefined) {
      contact.isFavorite = dto.isFavorite;
    }

    if (dto.firstName !== undefined || dto.lastName !== undefined || dto.organization !== undefined) {
      contact.legacyName = buildLegacyName(contact.firstName, contact.lastName, contact.organization);
    }

    const saved = await this.contactRepository.save(contact);
    const hydrated = await this.requireAccessibleContact(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_contact',
      resourceType: 'contact',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        category: hydrated.category,
        firstName: hydrated.firstName,
        lastName: hydrated.lastName,
      },
    });

    return mapContactEntity(hydrated);
  }

  async setFavorite(ownerId: string, contactId: string, dto: SetContactFavoriteDto, context: ContactAuditContext) {
    const contact = await this.requireWritableContact(ownerId, contactId);
    contact.isFavorite = dto.isFavorite;
    const saved = await this.contactRepository.save(contact);

    await this.logAudit(context, {
      action: 'update_contact',
      resourceType: 'contact',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        isFavorite: saved.isFavorite,
      },
    });

    return mapContactEntity(saved);
  }

  async deleteContact(ownerId: string, contactId: string, context: ContactAuditContext) {
    const contact = await this.requireWritableContact(ownerId, contactId, 'contacts.delete');
    await this.contactRepository.softDelete(contact.id);

    await this.logAudit(context, {
      action: 'delete_contact',
      resourceType: 'contact',
      resourceId: contact.id,
      profileId: contact.profileId,
      metadata: {
        category: contact.category,
        firstName: contact.firstName,
        lastName: contact.lastName,
      },
    });

    return { message: 'Contact deleted.' };
  }

  private async requireAccessibleContact(ownerId: string, contactId: string) {
    const contact = await this.contactRepository.findOne({
      where: {
        id: contactId,
        deletedAt: IsNull(),
      },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found.');
    }

    if (contact.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, contact.profileId, 'contacts.view');
      return contact;
    }

    if (contact.ownerId !== ownerId) {
      throw new NotFoundException('Contact not found.');
    }

    return contact;
  }

  private async requireWritableContact(ownerId: string, contactId: string, permission = 'contacts.edit') {
    const contact = await this.requireAccessibleContact(ownerId, contactId);
    if (contact.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, contact.profileId, permission);
      return contact;
    }

    if (contact.ownerId !== ownerId) {
      throw new NotFoundException('Contact not found.');
    }

    return contact;
  }

  private async logAudit(
    context: ContactAuditContext,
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
