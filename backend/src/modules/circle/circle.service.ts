import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthSessionUser } from '../auth/auth.types';
import { EmailService } from '../notifications/email.service';
import { ProfilesService } from '../profiles/profiles.service';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';
import { UsersService } from '../users/users.service';
import { AcceptCircleInviteDto } from './dto/accept-circle-invite.dto';
import { InviteCircleMemberDto } from './dto/invite-circle-member.dto';
import { UpdateCircleMemberDto } from './dto/update-circle-member.dto';
import { CareCircleMemberEntity } from './entities/care-circle-member.entity';
import { mapCareCircleMemberEntity } from './circle.mapper';

type CircleAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function inviteExpiryDate() {
  const date = new Date();
  date.setHours(date.getHours() + 48);
  return date;
}

@Injectable()
export class CircleService {
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly emailService: EmailService,
    private readonly usersService: UsersService,
  ) {}

  async listMembers(ownerId: string, profileId: string, context: CircleAuditContext) {
    await this.profilesService.requireAccessibleProfileEntity(ownerId, profileId);

    const members = await this.circleRepository.find({
      where: { profileId },
      order: {
        createdAt: 'ASC',
      },
    });

    await this.logAudit(context, {
      action: 'list_circle_members',
      resourceType: 'circle_member',
      profileId,
      metadata: { count: members.length },
    });

    return members.map((member) => mapCareCircleMemberEntity(member));
  }

  async inviteMember(user: AuthSessionUser, dto: InviteCircleMemberDto, context: CircleAuditContext) {
    const profile = await this.requireCircleManager(user.id, dto.profileId);
    const email = normalizeEmail(dto.email);
    const fullName = normalizeName(dto.fullName);

    if (!fullName) {
      throw new BadRequestException("Please enter the invitee's full name.");
    }

    if (email === normalizeEmail(user.email)) {
      throw new BadRequestException('You already own this care profile, so you do not need to invite yourself.');
    }

    const inviteeUser = await this.usersService.findByEmail(email);
    if (!inviteeUser) {
      throw new BadRequestException(
        'This email is not registered on Welluna. Please ask the person to create a Welluna account before inviting them.',
      );
    }

    const existingMember = await this.circleRepository.findOne({
      where: {
        profileId: dto.profileId,
        email,
      },
    });

    if (existingMember?.userId && existingMember.status === CircleMemberStatus.ACTIVE) {
      throw new BadRequestException('This person already has access to the care circle.');
    }

    const inviteToken = randomBytes(32).toString('hex');
    const inviteExpiresAt = inviteExpiryDate();

    const member = existingMember ?? this.circleRepository.create({ profileId: dto.profileId });
    member.email = email;
    member.fullName = inviteeUser.fullName?.trim() || fullName;
    member.role = dto.role;
    member.status = CircleMemberStatus.PENDING;
    member.inviteToken = inviteToken;
    member.inviteExpiresAt = inviteExpiresAt;
    member.inviteAccepted = false;
    member.inviteAcceptedAt = null;
    member.userId = null;

    const saved = await this.circleRepository.save(member);
    const inviteUrl = `${this.env.frontendUrl}/accept-invite?token=${encodeURIComponent(inviteToken)}`;

    await this.emailService.sendCareCircleInviteEmail({
      to: email,
      inviteeName: fullName,
      inviterName: user.fullName?.trim() || user.email,
      elderName: profile.fullName,
      role: dto.role,
      inviteUrl,
    });

    await this.logAudit(context, {
      action: 'invite_circle_member',
      resourceType: 'circle_member',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        email,
        role: saved.role,
        inviteExpiresAt: saved.inviteExpiresAt?.toISOString() ?? null,
      },
    });

    return mapCareCircleMemberEntity(saved);
  }

  async updateMember(ownerId: string, memberId: string, dto: UpdateCircleMemberDto, context: CircleAuditContext) {
    const member = await this.requireManageableMember(ownerId, memberId);

    if (!dto.role && !dto.status) {
      throw new BadRequestException('Please provide at least one change.');
    }

    if (dto.role !== undefined) {
      member.role = dto.role;
    }

    if (dto.status !== undefined) {
      member.status = dto.status;

      if (dto.status === CircleMemberStatus.PENDING) {
        member.userId = null;
        member.inviteAccepted = false;
        member.inviteAcceptedAt = null;
        member.inviteToken = randomBytes(32).toString('hex');
        member.inviteExpiresAt = inviteExpiryDate();
      }

      if (dto.status === CircleMemberStatus.INACTIVE) {
        member.inviteToken = null;
        member.inviteExpiresAt = null;
      }
    }

    const saved = await this.circleRepository.save(member);

    await this.logAudit(context, {
      action: 'update_circle_member',
      resourceType: 'circle_member',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        role: saved.role,
        status: saved.status,
      },
    });

    return mapCareCircleMemberEntity(saved);
  }

  async resendInvite(user: AuthSessionUser, memberId: string, context: CircleAuditContext) {
    const member = await this.requireManageableMember(user.id, memberId);

    if (member.status === CircleMemberStatus.ACTIVE && member.inviteAccepted) {
      throw new BadRequestException('This person has already accepted the invitation.');
    }

    const inviteeUser = await this.usersService.findByEmail(member.email);
    if (!inviteeUser) {
      throw new BadRequestException(
        'This email is not registered on Welluna. Please ask the person to create a Welluna account before inviting them.',
      );
    }

    member.userId = null;
    member.fullName = inviteeUser.fullName?.trim() || member.fullName;
    member.status = CircleMemberStatus.PENDING;
    member.inviteAccepted = false;
    member.inviteAcceptedAt = null;
    const inviteToken = randomBytes(32).toString('hex');
    const inviteExpiresAt = inviteExpiryDate();
    member.inviteToken = inviteToken;
    member.inviteExpiresAt = inviteExpiresAt;

    const saved = await this.circleRepository.save(member);
    const inviteUrl = `${this.env.frontendUrl}/accept-invite?token=${encodeURIComponent(inviteToken)}`;

    await this.emailService.sendCareCircleInviteEmail({
      to: saved.email,
      inviteeName: saved.fullName,
      inviterName: user.fullName?.trim() || user.email,
      elderName: saved.profile.fullName,
      role: saved.role,
      inviteUrl,
    });

    await this.logAudit(context, {
      action: 'resend_circle_invite',
      resourceType: 'circle_member',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        email: saved.email,
        inviteExpiresAt: inviteExpiresAt.toISOString(),
      },
    });

    return mapCareCircleMemberEntity(saved);
  }

  async deleteMember(ownerId: string, memberId: string, context: CircleAuditContext) {
    const member = await this.requireManageableMember(ownerId, memberId);
    await this.circleRepository.delete(member.id);

    await this.logAudit(context, {
      action: 'delete_circle_member',
      resourceType: 'circle_member',
      resourceId: member.id,
      profileId: member.profileId,
      metadata: {
        email: member.email,
        role: member.role,
      },
    });

    return { message: 'Care circle member removed successfully.' };
  }

  async acceptInvite(user: AuthSessionUser, dto: AcceptCircleInviteDto, context: CircleAuditContext) {
    const token = dto.token.trim();
    if (!token) {
      throw new BadRequestException('This invite link is invalid.');
    }

    const member = await this.circleRepository.findOne({
      where: {
        inviteToken: token,
        profile: {
          deletedAt: IsNull(),
        },
      },
      relations: {
        profile: true,
      },
    });

    if (!member) {
      throw new NotFoundException('This invite link is invalid.');
    }

    if (!member.inviteExpiresAt || member.inviteExpiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('This invite link has expired. Please request a new invitation.');
    }

    if (member.inviteAccepted || member.userId || member.status !== CircleMemberStatus.PENDING) {
      throw new BadRequestException('This invite link has already been used.');
    }

    const invitedEmail = normalizeEmail(member.email);
    const currentUserEmail = normalizeEmail(user.email);

    if (invitedEmail !== currentUserEmail) {
      throw new BadRequestException(
        'This invitation was sent to a different email address. Please sign in with the invited email.',
      );
    }

    const invitedUser = await this.usersService.findByEmail(currentUserEmail);
    if (!invitedUser) {
      throw new BadRequestException(
        'This invitation is no longer linked to a registered Welluna account. Please request a new invitation.',
      );
    }

    if (invitedUser.id !== user.id && normalizeEmail(invitedUser.email) !== currentUserEmail) {
      throw new BadRequestException(
        'This invitation was sent to a different email address. Please sign in with the invited email.',
      );
    }

    member.userId = user.id;
    member.email = currentUserEmail;
    member.fullName = user.fullName?.trim() || invitedUser.fullName?.trim() || member.fullName;
    member.status = CircleMemberStatus.ACTIVE;
    member.inviteAccepted = true;
    member.inviteAcceptedAt = new Date();
    member.inviteToken = null;
    member.inviteExpiresAt = null;

    const saved = await this.circleRepository.save(member);

    await this.logAudit(context, {
      action: 'accept_circle_invite',
      resourceType: 'circle_member',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        email: saved.email,
        role: saved.role,
      },
    });

    return {
      message: 'Invitation accepted. You now have access to this care circle.',
      member: mapCareCircleMemberEntity(saved),
    };
  }

  private async requireManageableMember(userId: string, memberId: string) {
    const member = await this.circleRepository.findOne({
      where: {
        id: memberId,
        profile: {
          deletedAt: IsNull(),
        },
      },
      relations: {
        profile: true,
      },
    });

    if (!member) {
      throw new NotFoundException('Care circle member not found.');
    }

    await this.requireCircleManager(userId, member.profileId);

    return member;
  }

  private async requireCircleManager(userId: string, profileId: string) {
    const profile = await this.profilesService.requireAccessibleProfileEntity(userId, profileId);
    if (profile.ownerId === userId) {
      return profile;
    }

    const adminMembership = await this.circleRepository.findOne({
      where: {
        profileId,
        userId,
        role: CircleMemberRole.ADMIN,
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
      },
      select: { id: true },
    });

    if (!adminMembership) {
      throw new NotFoundException('Care circle member not found.');
    }

    return profile;
  }

  private async logAudit(
    context: CircleAuditContext,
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
