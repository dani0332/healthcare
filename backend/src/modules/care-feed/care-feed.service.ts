import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { IsNull, MoreThanOrEqual, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthSessionUser } from '../auth/auth.types';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { PlatformSettingsService } from '../platform-config/platform-settings.service';
import { ProfilesService } from '../profiles/profiles.service';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { resolveMemberRole } from '../profiles/profile-role.resolver';
import { QrVisibilityEntity } from '../qr/entities/qr-visibility.entity';
import { QR_VISIBILITY_DEFAULTS } from '../qr/qr.constants';
import { CircleMemberStatus, WellWishStatus } from '../shared/enums/domain.enums';
import { WellWishEntity } from '../well-wishes/entities/well-wish.entity';
import { CareFeedNoteEntity } from './entities/care-feed-note.entity';
import { mapCareFeedNoteEntity, mapCareFeedSettings, mapPublicWellWishEntity, mapWellWishEntity } from './care-feed.mapper';
import { CreateCareFeedNoteDto } from './dto/create-care-feed-note.dto';
import { ListCareFeedQueryDto } from './dto/list-care-feed-query.dto';
import { ListWellWishesQueryDto } from './dto/list-well-wishes-query.dto';
import { ModerateWellWishDto } from './dto/moderate-well-wish.dto';
import { SubmitWellWishDto } from './dto/submit-well-wish.dto';
import { UpdateCareFeedNoteDto } from './dto/update-care-feed-note.dto';
import { UpdateCareFeedSettingsDto } from './dto/update-care-feed-settings.dto';
import { CareFeedWebSocketGateway } from './care-feed-websocket.gateway';

type CareFeedAuditContext = {
  userId: string | null;
  userEmail: string | null;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

type FeedAccess = {
  profile: CareProfileEntity;
  role: string;
  /** Holds `care_feed.edit`: may pin notes, moderate well wishes and manage the public page. */
  isAdmin: boolean;
  /** Holds `care_feed.add`: may post an update, and amend or remove their own. */
  canEdit: boolean;
};

// Defaults now live in the platform settings registry; these keys are read per request so
// an admin change takes effect without a deploy.
const NOTE_LENGTH_KEY = 'care_feed.note.max_length';
const NOTE_DEPTH_KEY = 'care_feed.note.max_depth';
const WELL_WISH_LENGTH_KEY = 'care_feed.well_wish.max_length';

function normalizeText(value: string | undefined | null) {
  return value?.trim() ?? '';
}

function slugPart(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generatePublicSlug(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = slugPart(parts[0] ?? 'care');
  const lastName = slugPart(parts[parts.length - 1] ?? 'profile');
  return `${firstName}-${lastName}-${randomBytes(5).toString('hex')}`;
}

function generateEmergencyToken() {
  return randomBytes(32).toString('hex');
}

@Injectable()
export class CareFeedService {
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(CareFeedNoteEntity)
    private readonly noteRepository: Repository<CareFeedNoteEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(ProfileRoleEntity)
    private readonly profileRoleRepository: Repository<ProfileRoleEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(QrVisibilityEntity)
    private readonly qrRepository: Repository<QrVisibilityEntity>,
    @InjectRepository(WellWishEntity)
    private readonly wellWishRepository: Repository<WellWishEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly settingsService: PlatformSettingsService,
    private readonly websocketGateway: CareFeedWebSocketGateway,
  ) {}

  async getCareFeed(user: AuthSessionUser, query: ListCareFeedQueryDto, context: CareFeedAuditContext) {
    const access = await this.requireFeedAccess(query.profileId, user.id);
    const notes = await this.noteRepository.find({
      where: { profileId: query.profileId },
      order: {
        isPinned: 'DESC',
        createdAt: 'DESC',
      },
    });

    const roleByUser = await this.getRoleByUserMap(query.profileId, notes.map((note) => note.authorId), access.profile.ownerId);
    const visibility = access.isAdmin ? await this.ensureQrVisibility(access.profile.id) : null;
    const pendingWishes = access.isAdmin
      ? await this.wellWishRepository.find({
          where: { profileId: query.profileId, status: WellWishStatus.PENDING },
          order: { createdAt: 'DESC' },
        })
      : [];

    await this.logAudit(context, {
      action: 'view_care_feed',
      resourceType: 'care_feed',
      profileId: query.profileId,
      metadata: { count: notes.length },
    });

    const firstName = access.profile.fullName.trim().split(/\s+/)[0] ?? 'Profile';

    return {
      profileId: query.profileId,
      currentUserId: user.id,
      currentUserName: user.fullName?.trim() || user.email,
      currentUserRole: access.role,
      isAdmin: access.isAdmin,
      canEdit: access.canEdit,
      isSelf: access.profile.isSelf,
      firstName,
      title: access.profile.isSelf ? 'Your Care Feed' : `${firstName}'s Care Feed`,
      notes: notes.map((note) => mapCareFeedNoteEntity(note, roleByUser.get(note.authorId) ?? note.authorRole)),
      settings: mapCareFeedSettings(visibility, this.env.frontendUrl),
      pendingWishes: pendingWishes.map((wish) => mapWellWishEntity(wish)),
    };
  }

  async createNote(user: AuthSessionUser, dto: CreateCareFeedNoteDto, context: CareFeedAuditContext) {
    const access = await this.requireFeedAccess(dto.profileId, user.id);
    this.assertFeedWritable(access);
    const content = normalizeText(dto.content);

    if (!content) {
      throw new BadRequestException('Please write something before posting.');
    }

    const maxNoteLength = await this.settingsService.getNumber(NOTE_LENGTH_KEY);
    if (content.length > maxNoteLength) {
      throw new BadRequestException(`Notes can be at most ${maxNoteLength} characters.`);
    }

    let depth = 0;
    let parentId: string | null = null;

    if (dto.parentId) {
      const parent = await this.noteRepository.findOne({ where: { id: dto.parentId, profileId: dto.profileId } });
      if (!parent) {
        throw new NotFoundException('Parent post not found.');
      }

      const maxDepth = await this.settingsService.getNumber(NOTE_DEPTH_KEY);
      if (parent.depth >= maxDepth) {
        throw new BadRequestException('Maximum reply depth reached.');
      }

      parentId = parent.id;
      depth = parent.depth + 1;
    }

    const note = this.noteRepository.create({
      profileId: dto.profileId,
      parentId,
      depth,
      isPinned: false,
      isDeleted: false,
      authorId: user.id,
      authorName: user.fullName?.trim() || user.email,
      authorRole: access.role,
      content,
    });

    const saved = await this.noteRepository.save(note);
    const response = mapCareFeedNoteEntity(saved, access.role);
    this.websocketGateway.broadcastNoteCreated(saved.profileId, response);

    await this.logAudit(context, {
      action: 'create_care_feed',
      resourceType: 'care_feed',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { parentId: saved.parentId, depth: saved.depth },
    });

    return response;
  }

  async updateNote(user: AuthSessionUser, noteId: string, dto: UpdateCareFeedNoteDto, context: CareFeedAuditContext) {
    const note = await this.noteRepository.findOne({ where: { id: noteId } });
    if (!note) {
      throw new NotFoundException('Note not found.');
    }

    if (note.authorId !== user.id) {
      throw new BadRequestException('You can only edit your own notes.');
    }

    if (note.isDeleted) {
      throw new BadRequestException('Deleted notes cannot be edited.');
    }

    const access = await this.requireFeedAccess(note.profileId, user.id);
    this.assertFeedWritable(access);

    const content = normalizeText(dto.content);
    if (!content) {
      throw new BadRequestException('Note content cannot be empty.');
    }

    const maxNoteLength = await this.settingsService.getNumber(NOTE_LENGTH_KEY);
    if (content.length > maxNoteLength) {
      throw new BadRequestException(`Notes can be at most ${maxNoteLength} characters.`);
    }

    note.content = content;
    const saved = await this.noteRepository.save(note);
    const response = mapCareFeedNoteEntity(saved);
    this.websocketGateway.broadcastNoteUpdated(saved.profileId, response);

    await this.logAudit(context, {
      action: 'edit_care_feed',
      resourceType: 'care_feed',
      resourceId: saved.id,
      profileId: saved.profileId,
    });

    return response;
  }

  async deleteNote(user: AuthSessionUser, noteId: string, context: CareFeedAuditContext) {
    const note = await this.noteRepository.findOne({ where: { id: noteId } });
    if (!note) {
      throw new NotFoundException('That note could not be found.');
    }

    if (note.authorId !== user.id) {
      throw new BadRequestException('You can only delete your own notes.');
    }

    const access = await this.requireFeedAccess(note.profileId, user.id);
    this.assertFeedWritable(access);

    note.isDeleted = true;
    note.isPinned = false;
    note.content = '[This post was removed]';
    const saved = await this.noteRepository.save(note);
    const response = mapCareFeedNoteEntity(saved);
    this.websocketGateway.broadcastNoteDeleted(saved.profileId, response);

    await this.logAudit(context, {
      action: 'delete_care_feed',
      resourceType: 'care_feed',
      resourceId: saved.id,
      profileId: saved.profileId,
    });

    return response;
  }

  async togglePin(user: AuthSessionUser, noteId: string, context: CareFeedAuditContext) {
    const note = await this.noteRepository.findOne({ where: { id: noteId } });
    if (!note) {
      throw new NotFoundException('Note not found.');
    }

    await this.requireAdminAccess(note.profileId, user.id);

    note.isPinned = !note.isPinned;
    const saved = await this.noteRepository.save(note);
    const response = mapCareFeedNoteEntity(saved);
    this.websocketGateway.broadcastNoteUpdated(saved.profileId, response);

    await this.logAudit(context, {
      action: 'pin_care_feed',
      resourceType: 'care_feed',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { isPinned: saved.isPinned },
    });

    return response;
  }

  async updateSettings(user: AuthSessionUser, profileId: string, dto: UpdateCareFeedSettingsDto, context: CareFeedAuditContext) {
    const access = await this.requireAdminAccess(profileId, user.id);
    const visibility = await this.ensureQrVisibility(profileId);

    visibility.wellWishesEnabled = dto.wellWishesEnabled;
    if (dto.wellWishesEnabled && !visibility.publicSlug) {
      visibility.publicSlug = generatePublicSlug(access.profile.fullName);
    }

    const saved = await this.qrRepository.save(visibility);

    await this.logAudit(context, {
      action: 'update_well_wishes_settings',
      resourceType: 'well_wish',
      profileId,
      metadata: { enabled: saved.wellWishesEnabled },
    });

    return mapCareFeedSettings(saved, this.env.frontendUrl);
  }

  async listWellWishes(user: AuthSessionUser, query: ListWellWishesQueryDto, context: CareFeedAuditContext) {
    await this.requireAdminAccess(query.profileId, user.id);

    const where: { profileId: string; status?: WellWishStatus } = { profileId: query.profileId };
    if (query.status) {
      where.status = query.status as WellWishStatus;
    }

    const wishes = await this.wellWishRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });

    await this.logAudit(context, {
      action: 'view_well_wishes',
      resourceType: 'well_wish',
      profileId: query.profileId,
      metadata: { status: query.status ?? 'all', count: wishes.length },
    });

    return wishes.map((wish) => mapWellWishEntity(wish));
  }

  async moderateWellWish(user: AuthSessionUser, wishId: string, dto: ModerateWellWishDto, context: CareFeedAuditContext) {
    const wish = await this.wellWishRepository.findOne({ where: { id: wishId } });
    if (!wish) {
      throw new NotFoundException('Well wish not found.');
    }

    await this.requireAdminAccess(wish.profileId, user.id);

    wish.status = dto.action === 'approved' ? WellWishStatus.APPROVED : WellWishStatus.REJECTED;
    wish.reviewedById = user.id;
    wish.reviewedAt = new Date();
    const saved = await this.wellWishRepository.save(wish);

    await this.logAudit(context, {
      action: 'moderate_well_wish',
      resourceType: 'well_wish',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { action: dto.action },
    });

    return mapWellWishEntity(saved);
  }

  async getPublicCarePage(slug: string) {
    const publicSlug = normalizeText(slug);
    if (!publicSlug) {
      throw new NotFoundException('This page is not available.');
    }

    const visibility = await this.qrRepository.findOne({ where: { publicSlug } });
    if (!visibility || !visibility.wellWishesEnabled) {
      throw new NotFoundException('This page is not available.');
    }

    const profile = await this.profileRepository.findOne({ where: { id: visibility.profileId, deletedAt: IsNull() } });
    if (!profile) {
      throw new NotFoundException('This page is not available.');
    }

    const wishes = await this.wellWishRepository.find({
      where: { profileId: visibility.profileId, status: WellWishStatus.APPROVED },
      order: { createdAt: 'DESC' },
    });

    const firstName = profile.fullName.trim().split(/\s+/)[0] ?? 'Care Recipient';

    return {
      profileId: profile.id,
      firstName,
      bio: visibility.publicPageBio ?? null,
      wishes: wishes.map((wish) => mapPublicWellWishEntity(wish)),
    };
  }

  async submitWellWish(dto: SubmitWellWishDto, context: CareFeedAuditContext) {
    if (normalizeText(dto.website)) {
      return { success: true };
    }

    const senderName = normalizeText(dto.senderName);
    const senderEmail = normalizeText(dto.senderEmail) || null;
    const message = normalizeText(dto.message);

    if (!senderName) {
      throw new BadRequestException('Your name is required.');
    }

    if (!message) {
      throw new BadRequestException('Message is required.');
    }

    const maxWellWishLength = await this.settingsService.getNumber(WELL_WISH_LENGTH_KEY);
    if (message.length > maxWellWishLength) {
      throw new BadRequestException(`Message must be ${maxWellWishLength} characters or fewer.`);
    }

    const profile = await this.profilesService.requireOwnedProfileEntity(await this.resolveProfileOwnerId(dto.profileId), dto.profileId);
    const visibility = await this.qrRepository.findOne({ where: { profileId: dto.profileId } });
    if (!visibility?.wellWishesEnabled) {
      throw new BadRequestException('Well-wishes page is not enabled.');
    }

    const ipAddress = normalizeText(context.ipAddress);
    if (ipAddress) {
      const recentIpCount = await this.wellWishRepository.count({
        where: {
          profileId: dto.profileId,
          ipAddress,
          createdAt: MoreThanOrEqual(new Date(Date.now() - 15 * 60 * 1000)),
        },
      });
      if (recentIpCount >= 5) {
        throw new HttpException('Too many submissions. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
      }
    }

    const count = await this.wellWishRepository.count({
      where: {
        profileId: dto.profileId,
        createdAt: MoreThanOrEqual(new Date(Date.now() - 60 * 60 * 1000)),
      },
    });
    if (count >= 10) {
      throw new HttpException('Too many submissions. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.verifyWellWishCaptcha(dto.captchaToken, ipAddress);

    await this.wellWishRepository.save(
      this.wellWishRepository.create({
        profileId: profile.id,
        senderName,
        senderEmail,
        message,
        status: WellWishStatus.PENDING,
        ipAddress,
      }),
    );

    return { success: true };
  }

  private async verifyWellWishCaptcha(token: string | undefined, remoteIp: string | null) {
    const secret = this.env.turnstileSecretKey.trim();
    if (!secret) {
      if (this.env.nodeEnv === 'production') {
        throw new ServiceUnavailableException('Message verification is not configured.');
      }
      return;
    }

    const responseToken = token?.trim();
    if (!responseToken) {
      throw new BadRequestException('Please complete the security check.');
    }

    const payload = new URLSearchParams({ secret, response: responseToken });
    if (remoteIp) {
      payload.set('remoteip', remoteIp);
    }

    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: payload,
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        throw new Error(`Turnstile returned ${response.status}.`);
      }

      const result = (await response.json()) as { success?: boolean };
      if (!result.success) {
        throw new BadRequestException('Security verification failed. Please try again.');
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new ServiceUnavailableException('Security verification is temporarily unavailable.');
    }
  }

  private async resolveProfileOwnerId(profileId: string) {
    const profile = await this.profileRepository.findOne({ where: { id: profileId, deletedAt: IsNull() } });
    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    return profile.ownerId;
  }

  /**
   * The feed's own access check, answered from the permission matrix.
   *
   * This used to compare `member.role` against the role names directly, which meant a custom
   * role could not reach the feed at all. It now asks what the member holds, so "may post
   * updates but may not pin or moderate" is expressible.
   */
  private async requireFeedAccess(profileId: string, userId: string): Promise<FeedAccess> {
    const profile = await this.profileRepository.findOne({ where: { id: profileId, deletedAt: IsNull() } });
    if (!profile) {
      throw new NotFoundException('Care profile not found.');
    }

    if (profile.ownerId === userId) {
      return { profile, role: 'admin', isAdmin: true, canEdit: true };
    }

    const member = await this.circleRepository.findOne({
      where: {
        profileId,
        userId,
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
      },
    });

    if (!member) {
      throw new BadRequestException('Access denied.');
    }

    const resolved = await resolveMemberRole(this.profileRoleRepository, profileId, member);
    const permissions = new Set(resolved.permissions);

    if (!permissions.has('care_feed.view')) {
      throw new BadRequestException('Access denied.');
    }

    return {
      profile,
      role: member.role,
      isAdmin: permissions.has('care_feed.edit'),
      canEdit: permissions.has('care_feed.add'),
    };
  }

  private assertFeedWritable(access: FeedAccess) {
    if (!access.canEdit) {
      throw new ForbiddenException('Your access to this care profile does not allow posting updates.');
    }
  }

  private async requireAdminAccess(profileId: string, userId: string) {
    const access = await this.requireFeedAccess(profileId, userId);
    if (!access.isAdmin) {
      throw new ForbiddenException('Your access to this care profile does not allow that.');
    }

    return access;
  }

  private async getRoleByUserMap(profileId: string, authorIds: string[], ownerId: string) {
    const uniqueAuthorIds = Array.from(new Set(authorIds.filter(Boolean)));
    const roleByUser = new Map<string, string | null>();

    if (uniqueAuthorIds.length > 0) {
      const members = await this.circleRepository.find({
        where: { profileId, userId: uniqueAuthorIds.length === 1 ? uniqueAuthorIds[0] : undefined },
      });

      if (uniqueAuthorIds.length > 1) {
        const hydrated = await this.circleRepository
          .createQueryBuilder('member')
          .select(['member.userId', 'member.role'])
          .where('member.profileId = :profileId', { profileId })
          .andWhere('member.userId IN (:...authorIds)', { authorIds: uniqueAuthorIds })
          .getMany();

        for (const member of hydrated) {
          if (member.userId) {
            roleByUser.set(member.userId, member.role);
          }
        }
      } else {
        for (const member of members) {
          if (member.userId) {
            roleByUser.set(member.userId, member.role);
          }
        }
      }
    }

    roleByUser.set(ownerId, 'admin');
    return roleByUser;
  }

  private async ensureQrVisibility(profileId: string) {
    const existing = await this.qrRepository.findOne({ where: { profileId } });
    if (existing) {
      return existing;
    }

    return this.qrRepository.save(
      this.qrRepository.create({
        profileId,
        emergencyToken: generateEmergencyToken(),
        showAge: QR_VISIBILITY_DEFAULTS.showAge,
        showDateOfBirth: QR_VISIBILITY_DEFAULTS.showDateOfBirth,
        showBloodType: QR_VISIBILITY_DEFAULTS.showBloodType,
        showMedicalConditions: QR_VISIBILITY_DEFAULTS.showMedicalConditions,
        showAllergies: QR_VISIBILITY_DEFAULTS.showAllergies,
        showMedications: QR_VISIBILITY_DEFAULTS.showMedications,
        showMedicalDirectives: QR_VISIBILITY_DEFAULTS.showMedicalDirectives,
        showPrescribingDoctors: QR_VISIBILITY_DEFAULTS.showPrescribingDoctors,
        showPharmacy: QR_VISIBILITY_DEFAULTS.showPharmacy,
        showEmergencyContactName: QR_VISIBILITY_DEFAULTS.showEmergencyContactName,
        showEmergencyContactPhone: QR_VISIBILITY_DEFAULTS.showEmergencyContactPhone,
        showPrimaryCareDoctor: QR_VISIBILITY_DEFAULTS.showPrimaryCareDoctor,
        showInsurance: QR_VISIBILITY_DEFAULTS.showInsurance,
        showPinnedNotes: QR_VISIBILITY_DEFAULTS.showPinnedNotes,
        showPreferredHospital: QR_VISIBILITY_DEFAULTS.showPreferredHospital,
        showPreferredLanguage: QR_VISIBILITY_DEFAULTS.showPreferredLanguage,
        showAdditionalEmergencyContacts: QR_VISIBILITY_DEFAULTS.showAdditionalEmergencyContacts,
        wellWishesEnabled: false,
        publicSlug: null,
        publicPageBio: null,
      }),
    );
  }

  private async logAudit(
    context: CareFeedAuditContext,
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
