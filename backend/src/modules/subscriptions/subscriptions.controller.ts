import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('plans')
  getPlans() {
    return this.subscriptionsService.getPlans();
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  getCurrentSubscription(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.getCurrentSubscription(user.id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch('me')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  updateSubscription(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateSubscriptionDto, @Req() request: Request) {
    return this.subscriptionsService.updateSubscription(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('me/cancel')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  cancelSubscription(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.cancelSubscription(user.id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
