import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthSessionService } from '../auth/services/auth-session.service';
import { AuthSessionUser } from '../auth/auth.types';
import { EmailService } from '../notifications/email.service';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ProfilePermissionsService } from '../profiles/profile-permissions.service';
import { ProfilesService } from '../profiles/profiles.service';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';
import { UserEntity } from '../users/entities/user.entity';
import { UserSecurityTokenEntity } from '../users/entities/user-security-token.entity';
import { UsersService } from '../users/users.service';
import { AcceptCircleInviteDto } from './dto/accept-circle-invite.dto';
import { InviteCircleMemberDto } from './dto/invite-circle-member.dto';
import { UpdateCircleMemberDto } from './dto/update-circle-member.dto';
import { CareCircleMemberEntity } from './entities/care-circle-member.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { pickMemberRole } from '../profiles/profile-role.resolver';
import { CircleInvitePreviewResponse, mapCareCircleMemberEntity } from './circle.mapper';
import { maskEmail } from '../../common/mask-email';
import { invitedEmailLockMessage } from './invite-email-lock';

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

function uniqueValues(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

@Injectable()
export class CircleService {
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @InjectRepository(ProfileRoleEntity)
    private readonly profileRoleRepository: Repository<ProfileRoleEntity>,
    private readonly profilesService: ProfilesService,
    private readonly profilePermissionsService: ProfilePermissionsService,
    private readonly emailService: EmailService,
    private readonly usersService: UsersService,
    private readonly authSessionService: AuthSessionService,
    private readonly entitlementsService: EntitlementsService,
  ) {}

  async listMembers(ownerId: string, profileId: string, context: CircleAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, profileId, 'circle.view');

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

    // One query for the profile's roles, then resolve each member against it, so the list
    // shows the role each person actually holds rather than the legacy enum behind it.
    const roles = await this.profileRoleRepository.find({ where: { profileId } });

    return members.map((member) => mapCareCircleMemberEntity(member, pickMemberRole(roles, profileId, member)));
  }

  async inviteMember(user: AuthSessionUser, dto: InviteCircleMemberDto, context: CircleAuditContext) {
    const profileIds = uniqueValues(dto.profileIds?.length ? dto.profileIds : [dto.profileId]);
    if (profileIds.length === 0) {
      throw new BadRequestException('Please select at least one care profile for this invitation.');
    }

    const profiles = await Promise.all(
      profileIds.map((profileId) => this.requireCircleManager(user.id, profileId, 'circle.add')),
    );

    // One invite can target several profiles, and each has its own allowance because each
    // may belong to a different owner on a different plan.
    for (const profileId of profileIds) {
      await this.entitlementsService.assertCanAddCircleMember(profileId);
    }

    const email = normalizeEmail(dto.email);
    const fullName = normalizeName(dto.fullName);

    if (!fullName) {
      throw new BadRequestException("Please enter the invitee's full name.");
    }

    if (email === normalizeEmail(user.email)) {
      throw new BadRequestException('You already own this care profile, so you do not need to invite yourself.');
    }

    const inviteeUser = await this.usersService.findByEmail(email);

    const inviteToken = randomBytes(32).toString('hex');
    const inviteGroupToken = randomBytes(32).toString('hex');
    const inviteExpiresAt = inviteExpiryDate();
    const savedMembers: CareCircleMemberEntity[] = [];
    let activeAccessCount = 0;

    for (const profile of profiles) {
      const existingMember = await this.circleRepository.findOne({
        where: {
          profileId: profile.id,
          email,
        },
      });

      if (existingMember?.userId && existingMember.status === CircleMemberStatus.ACTIVE && existingMember.inviteAccepted) {
        activeAccessCount += 1;
        continue;
      }

      // Resolved per profile: a custom role belongs to one profile, so inviting somebody to
      // several at once can only carry a role every one of them defines.
      const assigned = dto.roleSlug
        ? await this.profilePermissionsService.resolveAssignableRole(profile.id, dto.roleSlug)
        : { roleId: null, legacyRole: dto.role };

      const member = existingMember ?? this.circleRepository.create({ profileId: profile.id });
      member.email = email;
      member.fullName = inviteeUser?.fullName?.trim() || fullName;
      member.role = assigned.legacyRole as CircleMemberRole;
      member.roleId = assigned.roleId;
      member.status = CircleMemberStatus.PENDING;
      member.inviteToken = savedMembers.length === 0 ? inviteToken : null;
      member.inviteGroupToken = inviteGroupToken;
      member.inviteExpiresAt = inviteExpiresAt;
      member.inviteAccepted = false;
      member.inviteAcceptedAt = null;
      member.userId = null;
      savedMembers.push(await this.circleRepository.save(member));
    }

    if (savedMembers.length === 0) {
      throw new BadRequestException('This person already has access to the selected care profile.');
    }

    const saved = savedMembers[0];
    const inviteUrl = `${this.env.frontendUrl}/accept-invite?token=${encodeURIComponent(inviteToken)}`;
    const inviteTargetName = profiles.length === 1 ? profiles[0].fullName : `${profiles.length} care profiles`;

    await this.emailService.sendCareCircleInviteEmail({
      to: email,
      inviteeName: fullName,
      inviterName: user.fullName?.trim() || user.email,
      elderName: inviteTargetName,
      role: dto.role,
      inviteUrl,
    });

    await Promise.all(
      savedMembers.map((member) =>
        this.logAudit(context, {
          action: 'invite_circle_member',
          resourceType: 'circle_member',
          resourceId: member.id,
          profileId: member.profileId,
          metadata: {
            email,
            role: member.role,
            roleId: member.roleId,
            roleSlug: dto.roleSlug ?? member.role,
            inviteExpiresAt: member.inviteExpiresAt?.toISOString() ?? null,
            inviteGroupToken,
            selectedProfileCount: profiles.length,
            skippedActiveProfileCount: activeAccessCount,
          },
        }),
      ),
    );

    return mapCareCircleMemberEntity(saved);
  }

  async updateMember(ownerId: string, memberId: string, dto: UpdateCircleMemberDto, context: CircleAuditContext) {
    const member = await this.requireManageableMember(ownerId, memberId, 'circle.edit');

    if (!dto.role && !dto.roleSlug && !dto.status) {
      throw new BadRequestException('Please provide at least one change.');
    }

    if (dto.roleSlug) {
      const assigned = await this.profilePermissionsService.resolveAssignableRole(member.profileId, dto.roleSlug);
      member.role = assigned.legacyRole as CircleMemberRole;
      member.roleId = assigned.roleId;
    } else if (dto.role !== undefined) {
      member.role = dto.role;
      // Clearing the row is the point: picking a built-in role must take a custom one away.
      member.roleId = null;
    }

    if (dto.status !== undefined) {
      // Bringing somebody back from `paused` takes a seat the plan may not have. The same
      // check an invitation runs, for the same reason: this is how an owner would otherwise
      // walk past the allowance one member at a time.
      if (member.status === CircleMemberStatus.PAUSED && dto.status === CircleMemberStatus.ACTIVE) {
        await this.entitlementsService.assertCanAddCircleMember(member.profileId);
      }

      member.status = dto.status;

      if (dto.status === CircleMemberStatus.PENDING) {
        member.userId = null;
        member.inviteAccepted = false;
        member.inviteAcceptedAt = null;
        member.inviteToken = randomBytes(32).toString('hex');
        member.inviteGroupToken = null;
        member.inviteExpiresAt = inviteExpiryDate();
      }

      if (dto.status === CircleMemberStatus.INACTIVE) {
        member.inviteToken = null;
        member.inviteGroupToken = null;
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
        roleId: saved.roleId,
        roleSlug: dto.roleSlug ?? saved.role,
        status: saved.status,
      },
    });

    return mapCareCircleMemberEntity(saved);
  }

  async resendInvite(user: AuthSessionUser, memberId: string, context: CircleAuditContext) {
    const member = await this.requireManageableMember(user.id, memberId, 'circle.add');

    if (member.status === CircleMemberStatus.ACTIVE && member.inviteAccepted) {
      throw new BadRequestException('This person has already accepted the invitation.');
    }

    member.userId = null;
    member.status = CircleMemberStatus.PENDING;
    member.inviteAccepted = false;
    member.inviteAcceptedAt = null;
    const inviteToken = randomBytes(32).toString('hex');
    const inviteExpiresAt = inviteExpiryDate();
    member.inviteToken = inviteToken;
    member.inviteGroupToken = null;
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
    const member = await this.requireManageableMember(ownerId, memberId, 'circle.delete');
    const inviteeUserId = member.userId;
    const inviteeEmail = normalizeEmail(member.email);
    let deletedInviteeAccount = false;

    await this.circleRepository.manager.transaction(async (manager) => {
      const circleRepository = manager.getRepository(CareCircleMemberEntity);
      const profileRepository = manager.getRepository(CareProfileEntity);
      const userRepository = manager.getRepository(UserEntity);

      await circleRepository.delete(member.id);

      if (!inviteeUserId || inviteeUserId === ownerId) {
        return;
      }

      const [ownedProfileCount, remainingMembershipCount, inviteeUser] = await Promise.all([
        profileRepository.count({ where: { ownerId: inviteeUserId, deletedAt: IsNull() } }),
        circleRepository.count({
          where: [
            { userId: inviteeUserId },
            { email: inviteeEmail },
          ],
        }),
        userRepository.findOne({ where: { id: inviteeUserId, deletedAt: IsNull() } }),
      ]);

      if (!inviteeUser || inviteeUser.isAdmin || ownedProfileCount > 0 || remainingMembershipCount > 0) {
        return;
      }

      inviteeUser.email = `deleted-${randomBytes(8).toString('hex')}@deleted.local`;
      inviteeUser.fullName = 'Deleted user';
      inviteeUser.deletionRequestedAt = new Date();
      inviteeUser.deletionDueAt = new Date();
      await userRepository.save(inviteeUser);
      await manager.getRepository(UserSecurityTokenEntity).delete({ userId: inviteeUser.id });
      await userRepository.softDelete(inviteeUser.id);
      deletedInviteeAccount = true;
    });

    if (deletedInviteeAccount && inviteeUserId) {
      await this.authSessionService.revokeAllUserSessions(inviteeUserId);
    }

    await this.logAudit(context, {
      action: 'delete_circle_member',
      resourceType: 'circle_member',
      resourceId: member.id,
      profileId: member.profileId,
      metadata: {
        email: member.email,
        role: member.role,
        deletedInviteeAccount,
      },
    });

    return {
      message: deletedInviteeAccount
        ? 'Care circle member removed and invited user account deleted successfully.'
        : 'Care circle member removed successfully.',
    };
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

    // Accepted is checked first. Acceptance clears the expiry, so the other order reported
    // every already-used link as expired and sent people off to ask for a new invitation
    // they did not need.
    if (member.inviteAccepted || member.userId || member.status !== CircleMemberStatus.PENDING) {
      throw new BadRequestException('This invite link has already been used.');
    }

    if (!member.inviteExpiresAt || member.inviteExpiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('This invite link has expired. Please request a new invitation.');
    }

    const invitedEmail = normalizeEmail(member.email);
    const currentUserEmail = normalizeEmail(user.email);

    // Names the address, masked. "A different email address" left somebody holding a
    // forwarded link with no idea which of their inboxes to sign in from, and printing it
    // in full would mean every forwarded link disclosed the invitee's address.
    if (invitedEmail !== currentUserEmail) {
      throw new BadRequestException(invitedEmailLockMessage(invitedEmail));
    }

    const invitedUser = await this.usersService.findByEmail(currentUserEmail);
    if (!invitedUser) {
      throw new BadRequestException(
        'This invitation is no longer linked to a registered Welluna account. Please request a new invitation.',
      );
    }

    if (invitedUser.id !== user.id && normalizeEmail(invitedUser.email) !== currentUserEmail) {
      throw new BadRequestException(invitedEmailLockMessage(invitedEmail));
    }

    const groupedMembers = member.inviteGroupToken
      ? await this.circleRepository.find({
          where: {
            inviteGroupToken: member.inviteGroupToken,
            email: invitedEmail,
            status: CircleMemberStatus.PENDING,
            inviteAccepted: false,
            profile: {
              deletedAt: IsNull(),
            },
          },
          relations: {
            profile: true,
          },
        })
      : [member];

    const pendingMembers = groupedMembers.filter((groupMember) => !groupMember.userId);
    if (pendingMembers.length === 0) {
      throw new BadRequestException('This invite link has already been used.');
    }

    if (pendingMembers.some((groupMember) => !groupMember.inviteExpiresAt || groupMember.inviteExpiresAt.getTime() <= Date.now())) {
      throw new BadRequestException('This invite link has expired. Please request a new invitation.');
    }

    const acceptedAt = new Date();
    const savedMembers = await Promise.all(
      pendingMembers.map((groupMember) => {
        groupMember.userId = user.id;
        groupMember.email = currentUserEmail;
        groupMember.fullName = user.fullName?.trim() || invitedUser.fullName?.trim() || groupMember.fullName;
        groupMember.status = CircleMemberStatus.ACTIVE;
        groupMember.inviteAccepted = true;
        groupMember.inviteAcceptedAt = acceptedAt;
        // The token is kept, not cleared. It is inert -- every accept path refuses on
        // `inviteAccepted` before it looks at anything else -- and keeping it is what lets
        // somebody who returns to their own invitation link be told they already have
        // access, rather than that the link is invalid.
        groupMember.inviteGroupToken = null;
        groupMember.inviteExpiresAt = null;
        return this.circleRepository.save(groupMember);
      }),
    );

    const saved = savedMembers.find((savedMember) => savedMember.id === member.id) ?? savedMembers[0];

    await this.usersService.updatePreferences(user.id, { onboardingCompleted: true });

    await Promise.all(
      savedMembers.map((savedMember) =>
        this.logAudit(context, {
          action: 'accept_circle_invite',
          resourceType: 'circle_member',
          resourceId: savedMember.id,
          profileId: savedMember.profileId,
          metadata: {
            email: savedMember.email,
            role: savedMember.role,
            acceptedProfileCount: savedMembers.length,
          },
        }),
      ),
    );

    return {
      message:
        savedMembers.length > 1
          ? `Invitation accepted. You now have access to ${savedMembers.length} care profiles.`
          : 'Invitation accepted. You now have access to this care circle.',
      member: mapCareCircleMemberEntity(saved),
    };
  }

  async previewInvite(tokenValue: string): Promise<CircleInvitePreviewResponse> {
    const token = tokenValue.trim();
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

    // Accepted is checked first. An accepted invitation has no expiry left on it, so the
    // other order would report every spent link as expired.
    let status: CircleInvitePreviewResponse['status'] = 'ready';
    if (member.inviteAccepted || member.userId || member.status !== CircleMemberStatus.PENDING) {
      status = 'used';
    } else if (!member.inviteExpiresAt || member.inviteExpiresAt.getTime() <= Date.now()) {
      status = 'expired';
    }

    // A spent link can be forwarded like any other, and this endpoint needs no session, so
    // the address is masked once the invitation has been used. A live invitation still shows
    // it in full: the page has to tell somebody which account to sign in with.
    const email = normalizeEmail(member.email);
    // Does the invited address already have an account? It decides whether the accept
    // screen sends the person to sign in or to sign up, rather than asking them to choose.
    const invitedUser = status === 'ready' ? await this.usersService.findByEmail(email) : null;

    return {
      email: status === 'used' ? maskEmail(email) : email,
      maskedEmail: maskEmail(email),
      hasAccount: Boolean(invitedUser),
      fullName: member.fullName,
      role: member.role,
      status,
      inviteExpiresAt: member.inviteExpiresAt ? member.inviteExpiresAt.toISOString() : null,
      profileId: member.profileId,
      profileName: member.profile?.fullName ?? 'this care profile',
      acceptedByUserId: status === 'used' ? member.userId : null,
    };
  }

  private async requireManageableMember(userId: string, memberId: string, permission = 'circle.edit') {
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

    await this.requireCircleManager(userId, member.profileId, permission);

    return member;
  }

  /**
   * The profile, provided this user may perform `permission` on its care circle.
   *
   * This used to look for an ACTIVE membership with the admin enum. It now asks the
   * permission matrix, so a custom role that grants `circle.add` but not `circle.delete` can
   * invite without being able to remove anybody.
   */
  private async requireCircleManager(userId: string, profileId: string, permission = 'circle.edit') {
    return this.profilesService.requireProfilePermission(userId, profileId, permission);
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
