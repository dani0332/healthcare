import { Body, Controller, Get, Headers, Patch, Post, RawBodyRequest, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { ChangePlanDto } from './dto/change-plan.dto';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  private context(user: AuthSessionUser, request: Request) {
    return {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    };
  }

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
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('checkout-session')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  createCheckoutSession(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateCheckoutSessionDto, @Req() request: Request) {
    return this.subscriptionsService.createEmbeddedCheckoutSession(user.id, user.email, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /**
   * Move an existing subscription onto another plan.
   *
   * Distinct from `checkout-session`, which is for an account that has never paid. Sending
   * an existing subscriber through checkout creates a second subscription beside the first.
   */
  @Post('me/change-plan')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  changePlan(@CurrentUser() user: AuthSessionUser, @Body() dto: ChangePlanDto, @Req() request: Request) {
    return this.subscriptionsService.changePlan(user.id, dto, this.context(user, request));
  }

  @Post('me/cancel')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  cancelSubscription(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.cancelSubscription(user.id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('me/resume')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  resumeSubscription(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.resumeSubscription(user.id, this.context(user, request));
  }

  /** Stripe-hosted page for changing card details, viewing invoices and self-service cancel. */
  @Post('me/billing-portal')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  createBillingPortalSession(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.createBillingPortalSession(user.id, this.context(user, request));
  }

  /**
   * Unauthenticated by design — Stripe calls it, and the signature on the raw body is the
   * authentication. `rawBody: true` is set in main.ts because any reserialisation of the
   * payload invalidates that signature.
   */
  @Post('webhook')
  handleWebhook(@Req() request: RawBodyRequest<Request>, @Headers('stripe-signature') signature: string | undefined) {
    return this.subscriptionsService.handleWebhook(request.rawBody, signature);
  }
}
