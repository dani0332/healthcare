import { Body, Controller, Delete, Get, Headers, Patch, Post, Query, RawBodyRequest, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { ChangePlanDto } from './dto/change-plan.dto';
import { DowngradePreviewQueryDto } from './dto/downgrade-preview-query.dto';
import { ScheduleDowngradeDto } from './dto/schedule-downgrade.dto';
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

  /**
   * What moving down to `plan` would do, before anybody agrees to it.
   *
   * A GET with the plan in the query, because it changes nothing and the dialog asks for it
   * again every time somebody picks a different plan to compare.
   */
  @Get('me/downgrade-preview')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  previewDowngrade(@CurrentUser() user: AuthSessionUser, @Query() query: DowngradePreviewQueryDto, @Req() request: Request) {
    return this.subscriptionsService.previewDowngrade(user.id, query.plan, this.context(user, request));
  }

  /**
   * Agree to a smaller plan, and say what should stay active when it arrives.
   *
   * Separate from `change-plan`, which applies at once. A downgrade waits for the end of
   * the period already paid for, so that nobody is charged a proration or refunded for time
   * they might still want.
   */
  @Post('me/schedule-downgrade')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  scheduleDowngrade(@CurrentUser() user: AuthSessionUser, @Body() dto: ScheduleDowngradeDto, @Req() request: Request) {
    return this.subscriptionsService.scheduleDowngrade(user.id, dto, this.context(user, request));
  }

  /** Call off a scheduled downgrade. Nothing has happened yet, so nothing has to be undone. */
  @Delete('me/pending-downgrade')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  cancelPendingDowngrade(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.subscriptionsService.cancelPendingDowngrade(user.id, this.context(user, request));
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
