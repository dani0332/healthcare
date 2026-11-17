import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminAuditContext, AdminSessionUser } from '../admin-auth/admin-auth.types';
import { AdminRolesService } from './admin-roles.service';
import { AdminUsersService } from './admin-users.service';
import { CreateAdminRoleDto, UpdateAdminRoleDto } from './dto/admin-role.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { ListAdminUsersQueryDto } from './dto/list-admin-users-query.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';

/**
 * Admin account and role management.
 *
 * Both guards are required on every route: the first authenticates against `admin_users`,
 * the second enforces the declared permission. `AdminPermissionsGuard` denies by default, so
 * a route added here without `@RequirePermissions` fails closed rather than silently
 * becoming reachable by any signed-in admin.
 */
@ApiTags('admin-access')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/access')
export class AdminAccessController {
  constructor(
    private readonly adminUsersService: AdminUsersService,
    private readonly adminRolesService: AdminRolesService,
  ) {}

  private context(admin: AdminSessionUser, request: Request): AdminAuditContext {
    return {
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }

  // --- Permission catalog -------------------------------------------------

  @Get('permissions')
  @RequirePermissions('roles.read')
  getPermissionCatalog() {
    return this.adminRolesService.getPermissionCatalog();
  }

  // --- Roles --------------------------------------------------------------

  @Get('roles')
  @RequirePermissions('roles.read')
  listRoles() {
    return this.adminRolesService.list();
  }

  @Get('roles/:id')
  @RequirePermissions('roles.read')
  getRole(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminRolesService.getById(id);
  }

  @Post('roles')
  @RequirePermissions('roles.write')
  createRole(@CurrentAdmin() admin: AdminSessionUser, @Body() dto: CreateAdminRoleDto, @Req() request: Request) {
    return this.adminRolesService.create(dto, this.context(admin, request));
  }

  @Patch('roles/:id')
  @RequirePermissions('roles.write')
  updateRole(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAdminRoleDto,
    @Req() request: Request,
  ) {
    return this.adminRolesService.update(id, dto, this.context(admin, request));
  }

  @Delete('roles/:id')
  @RequirePermissions('roles.delete')
  deleteRole(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminRolesService.remove(id, this.context(admin, request));
  }

  // --- Admin users --------------------------------------------------------

  @Get('admins')
  @RequirePermissions('admins.read')
  listAdmins(@Query() query: ListAdminUsersQueryDto) {
    return this.adminUsersService.list(query);
  }

  @Get('admins/:id')
  @RequirePermissions('admins.read')
  getAdmin(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminUsersService.getById(id);
  }

  @Post('admins')
  @RequirePermissions('admins.write')
  createAdmin(@CurrentAdmin() admin: AdminSessionUser, @Body() dto: CreateAdminUserDto, @Req() request: Request) {
    return this.adminUsersService.create(dto, this.context(admin, request));
  }

  @Patch('admins/:id')
  @RequirePermissions('admins.write')
  updateAdmin(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAdminUserDto,
    @Req() request: Request,
  ) {
    return this.adminUsersService.update(id, dto, this.context(admin, request));
  }

  @Delete('admins/:id')
  @RequirePermissions('admins.delete')
  deleteAdmin(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminUsersService.remove(id, this.context(admin, request));
  }

  @Post('admins/:id/reset-password')
  @RequirePermissions('admins.security')
  resetAdminPassword(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminUsersService.resetPassword(id, this.context(admin, request));
  }

  @Post('admins/:id/reset-mfa')
  @RequirePermissions('admins.security')
  resetAdminMfa(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminUsersService.resetMfa(id, this.context(admin, request));
  }

  @Post('admins/:id/unlock')
  @RequirePermissions('admins.security')
  unlockAdmin(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminUsersService.unlock(id, this.context(admin, request));
  }

  @Post('admins/:id/force-sign-out')
  @RequirePermissions('admins.security')
  forceSignOutAdmin(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.adminUsersService.forceSignOut(id, this.context(admin, request));
  }
}
