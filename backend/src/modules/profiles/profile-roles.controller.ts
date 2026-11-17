import { Body, Controller, Delete, Get, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CreateProfileRoleDto } from './dto/create-profile-role.dto';
import { UpdateProfileRoleDto } from './dto/update-profile-role.dto';
import { ProfilePermissionsService } from './profile-permissions.service';

/**
 * Roles and permissions for one care profile.
 *
 * Separate from `ProfilesController` because that controller owns `profiles/:id` and these
 * routes read better grouped under the profile they belong to. Everything here resolves
 * through the profile's own access check, so a care circle member cannot read or edit the
 * roles of a profile they are not on.
 */
@ApiTags('profiles')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('profiles/:profileId/roles')
export class ProfileRolesController {
  constructor(private readonly permissions: ProfilePermissionsService) {}

  @Get()
  listRoles(@CurrentUser() user: AuthSessionUser, @Param('profileId') profileId: string) {
    return this.permissions.listRoles(user.id, profileId);
  }

  /** What the current user may do on this profile. Drives which controls the app shows. */
  @Get('me')
  async myAccess(@CurrentUser() user: AuthSessionUser, @Param('profileId') profileId: string) {
    const access = await this.permissions.resolve(user.id, profileId);
    return {
      profileId: access.profileId,
      isOwner: access.isOwner,
      roleSlug: access.roleSlug,
      roleName: access.roleName,
      permissions: [...access.permissions],
      canEdit: access.canEdit,
      canManageCircle: access.canManageCircle,
    };
  }

  @Post()
  createRole(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId') profileId: string,
    @Body() dto: CreateProfileRoleDto,
    @Req() request: Request,
  ) {
    return this.permissions.createRole(user.id, profileId, dto, this.auditContext(user, request));
  }

  @Put(':slug')
  updateRole(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId') profileId: string,
    @Param('slug') slug: string,
    @Body() dto: UpdateProfileRoleDto,
    @Req() request: Request,
  ) {
    return this.permissions.updateRole(user.id, profileId, slug, dto, this.auditContext(user, request));
  }

  @Delete(':slug')
  deleteRole(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId') profileId: string,
    @Param('slug') slug: string,
    @Req() request: Request,
  ) {
    return this.permissions.deleteRole(user.id, profileId, slug, this.auditContext(user, request));
  }

  private auditContext(user: AuthSessionUser, request: Request) {
    return {
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    };
  }
}
