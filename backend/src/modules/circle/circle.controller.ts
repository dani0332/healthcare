import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { AcceptCircleInviteDto } from './dto/accept-circle-invite.dto';
import { InviteCircleMemberDto } from './dto/invite-circle-member.dto';
import { UpdateCircleMemberDto } from './dto/update-circle-member.dto';
import { CircleService } from './circle.service';

@ApiTags('circle')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('circle')
export class CircleController {
  constructor(private readonly circleService: CircleService) {}

  @Get(':profileId/members')
  listMembers(@CurrentUser() user: AuthSessionUser, @Param('profileId') profileId: string, @Req() request: Request) {
    return this.circleService.listMembers(user.id, profileId, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('invite')
  inviteMember(@CurrentUser() user: AuthSessionUser, @Body() dto: InviteCircleMemberDto, @Req() request: Request) {
    return this.circleService.inviteMember(user, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch('members/:id')
  updateMember(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') memberId: string,
    @Body() dto: UpdateCircleMemberDto,
    @Req() request: Request,
  ) {
    return this.circleService.updateMember(user.id, memberId, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('members/:id/resend-invite')
  resendInvite(@CurrentUser() user: AuthSessionUser, @Param('id') memberId: string, @Req() request: Request) {
    return this.circleService.resendInvite(user, memberId, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete('members/:id')
  deleteMember(@CurrentUser() user: AuthSessionUser, @Param('id') memberId: string, @Req() request: Request) {
    return this.circleService.deleteMember(user.id, memberId, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('accept-invite')
  acceptInvite(@CurrentUser() user: AuthSessionUser, @Body() dto: AcceptCircleInviteDto, @Req() request: Request) {
    return this.circleService.acceptInvite(user, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
