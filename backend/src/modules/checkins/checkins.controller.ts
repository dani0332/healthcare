import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CheckinsService } from './checkins.service';
import { ListCheckinsQueryDto } from './dto/list-checkins-query.dto';
import { UpsertCheckinDto } from './dto/upsert-checkin.dto';

@ApiTags('checkins')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('checkins')
export class CheckinsController {
  constructor(private readonly checkinsService: CheckinsService) {}

  @Get()
  listCheckins(@CurrentUser() user: AuthSessionUser, @Query() query: ListCheckinsQueryDto, @Req() request: Request) {
    return this.checkinsService.listCheckins(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  upsertCheckin(@CurrentUser() user: AuthSessionUser, @Body() dto: UpsertCheckinDto, @Req() request: Request) {
    return this.checkinsService.upsertCheckin(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
