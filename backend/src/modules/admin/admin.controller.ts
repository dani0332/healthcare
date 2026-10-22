import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminSessionUser } from '../admin-auth/admin-auth.types';
import { AdminService } from './admin.service';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { AdminSetPlanDto } from './dto/admin-set-plan.dto';

/**
 * Platform operations over **end-user** accounts.
 *
 * Previously guarded by `AuthGuard('jwt')` plus a hand-written `requireAdmin(context)` call
 * at the top of every service method. Both are gone: authentication now runs against
 * `admin_users` via the `admin-jwt` strategy, and authorization is declared per route and
 * enforced by `AdminPermissionsGuard`, which denies anything that forgets to declare.
 */
@ApiTags('admin')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @RequirePermissions('platform.dashboard.view')
  getStats(@CurrentAdmin() admin: AdminSessionUser, @Req() request: Request) {
    return this.adminService.getStats(this.context(admin, request));
  }

  @Get('users')
  @RequirePermissions('users.read')
  listUsers(@CurrentAdmin() admin: AdminSessionUser, @Query() query: AdminListUsersQueryDto, @Req() request: Request) {
    return this.adminService.listUsers(query, this.context(admin, request));
  }

  @Get('audit')
  @RequirePermissions('audit.read')
  getAuditLog(@CurrentAdmin() admin: AdminSessionUser, @Query() query: AdminAuditQueryDto, @Req() request: Request) {
    return this.adminService.getAuditLog(query, this.context(admin, request));
  }

  @Get('users/:id/audit')
  @RequirePermissions('audit.read')
  getUserAuditLog(@CurrentAdmin() admin: AdminSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.getUserAuditLog(id, this.context(admin, request));
  }

  @Post('users/:id/password-reset')
  @RequirePermissions('users.security')
  sendPasswordReset(@CurrentAdmin() admin: AdminSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.sendPasswordReset(id, this.context(admin, request));
  }

  @Post('users/:id/force-sign-out')
  @RequirePermissions('users.security')
  forceSignOut(@CurrentAdmin() admin: AdminSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.forceSignOut(id, this.context(admin, request));
  }

  @Patch('users/:id/plan')
  @RequirePermissions('users.write')
  setUserPlan(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id') id: string,
    @Body() dto: AdminSetPlanDto,
    @Req() request: Request,
  ) {
    return this.adminService.setUserPlan(id, dto.plan, this.context(admin, request));
  }

  @Post('users/:id/cancel-deletion')
  @RequirePermissions('users.write')
  cancelUserDeletion(@CurrentAdmin() admin: AdminSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.cancelUserDeletion(id, this.context(admin, request));
  }

  @Delete('users/:id')
  @RequirePermissions('users.delete')
  deleteUser(@CurrentAdmin() admin: AdminSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.deleteUser(id, this.context(admin, request));
  }

  private context(admin: AdminSessionUser, request: Request) {
    return {
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }
}
