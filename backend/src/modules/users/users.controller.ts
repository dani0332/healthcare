import { Body, Controller, Delete, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { getEnvironment } from '../../config/environment';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateGuideProgressDto } from './dto/update-guide-progress.dto';
import { AcceptTermsDto } from './dto/accept-terms.dto';
import { AuthSessionUser } from '../auth/auth.types';
import { AuditService } from '../audit/audit.service';

@ApiTags('users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService, private readonly auditService: AuditService) {}

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  me(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  updateMe(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateMeDto) {
    return this.usersService.updateMe(user.id, dto);
  }

  @Get('me/preferences')
  @UseGuards(AuthGuard('jwt'))
  getPreferences(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getPreferences(user.id);
  }

  @Patch('me/preferences')
  @UseGuards(AuthGuard('jwt'))
  updatePreferences(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdatePreferencesDto) {
    return this.usersService.updatePreferences(user.id, dto);
  }

  @Get('me/guide-progress')
  @UseGuards(AuthGuard('jwt'))
  getGuideProgress(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getGuideProgress(user.id);
  }

  @Patch('me/guide-progress')
  @UseGuards(AuthGuard('jwt'))
  updateGuideProgress(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateGuideProgressDto) {
    return this.usersService.updateGuideProgress(user.id, dto);
  }

  @Post('me/accept-terms')
  @UseGuards(AuthGuard('jwt'))
  acceptTerms(@CurrentUser() user: AuthSessionUser, @Body() dto: AcceptTermsDto, @Req() request: Request) {
    const termsVersion = dto.termsVersion ?? getEnvironment().appTermsVersion;
    return this.usersService.acceptTerms(user.id, termsVersion, resolveClientIp(request));
  }

  @Get('me/deletion')
  @UseGuards(AuthGuard('jwt'))
  getDeletionStatus(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getDeletionStatus(user.id);
  }

  @Get('me/export')
  @UseGuards(AuthGuard('jwt'))
  async exportMyData(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    const result = await this.usersService.exportMyData(user.id);
    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'account_data_exported',
      resourceType: 'account',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
      metadata: { format: 'json', profileCount: result.profiles.length },
    });
    return result;
  }

  @Post('me/deletion')
  @UseGuards(AuthGuard('jwt'))
  async scheduleDeletion(
    @CurrentUser() user: AuthSessionUser,
    @Body() body: { reason?: string },
    @Req() request: Request,
  ) {
    const result = await this.usersService.scheduleDeletion(user.id);
    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'account_deletion_scheduled',
      resourceType: 'account',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
      metadata: { reason: body.reason?.trim() || null, deletionDueAt: result.deletionDueAt },
    });
    return result;
  }

  @Delete('me/deletion')
  @UseGuards(AuthGuard('jwt'))
  async cancelDeletion(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    const result = await this.usersService.cancelDeletion(user.id);
    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'account_deletion_cancelled',
      resourceType: 'account',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
    return result;
  }
}
