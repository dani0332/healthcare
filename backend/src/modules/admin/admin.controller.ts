import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { AdminService } from './admin.service';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminListUsersQueryDto } from './dto/admin-list-users-query.dto';
import { AdminSetPlanDto } from './dto/admin-set-plan.dto';

@ApiTags('admin')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.adminService.getStats(this.context(user, request));
  }

  @Get('users')
  listUsers(@CurrentUser() user: AuthSessionUser, @Query() query: AdminListUsersQueryDto, @Req() request: Request) {
    return this.adminService.listUsers(query, this.context(user, request));
  }

  @Get('audit')
  getAuditLog(@CurrentUser() user: AuthSessionUser, @Query() query: AdminAuditQueryDto, @Req() request: Request) {
    return this.adminService.getAuditLog(query, this.context(user, request));
  }

  @Get('users/:id/audit')
  getUserAuditLog(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.getUserAuditLog(id, this.context(user, request));
  }

  @Post('users/:id/password-reset')
  sendPasswordReset(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.sendPasswordReset(id, this.context(user, request));
  }

  @Post('users/:id/force-sign-out')
  forceSignOut(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.forceSignOut(id, this.context(user, request));
  }

  @Patch('users/:id/plan')
  setUserPlan(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: AdminSetPlanDto, @Req() request: Request) {
    return this.adminService.setUserPlan(id, dto.plan, this.context(user, request));
  }

  @Post('users/:id/cancel-deletion')
  cancelUserDeletion(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.cancelUserDeletion(id, this.context(user, request));
  }

  @Delete('users/:id')
  deleteUser(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.adminService.deleteUser(id, this.context(user, request));
  }

  private context(user: AuthSessionUser, request: Request) {
    return {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      isAdmin: user.isAdmin,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    };
  }
}
