import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { RequireTurnstile, TurnstileGuard } from '../../common/guards/turnstile.guard';
import { CreateSupportRequestDto } from './dto/create-support-request.dto';
import { SupportService } from './support.service';

/**
 * Two ways in, each with its own proof that a person is behind it.
 *
 * This endpoint sends mail on request, so an unauthenticated version of it is a relay
 * anybody can point at Welluna's own inbox. The in-app form is behind a session. The
 * marketing site's form is behind Turnstile, verified on the server by `TurnstileGuard`
 * before the handler is reached -- the widget alone proves nothing, because a direct POST
 * never renders it.
 */
@ApiTags('support')
@Controller('support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  /**
   * The marketing site's contact form.
   *
   * No session, so there is no account to attribute the message to: the reply address is
   * whatever was typed, and the audit entry records that rather than a user id.
   */
  @UseGuards(TurnstileGuard)
  @RequireTurnstile('contact')
  @Post('public-contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a message to Welluna care support from the public site.' })
  @ApiResponse({ status: 200, description: 'Message delivered to the support inbox.' })
  @ApiResponse({ status: 400, description: 'The bot challenge was missing or invalid.' })
  publicContact(@Body() dto: CreateSupportRequestDto, @Req() request: Request) {
    return this.supportService.submit(
      { id: null, email: dto.email, fullName: dto.name },
      dto,
      resolveClientIp(request),
      request.headers['user-agent'] ?? null,
    );
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Post('contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a message to Welluna care support.' })
  @ApiResponse({ status: 200, description: 'Message delivered to the support inbox.' })
  @ApiResponse({ status: 503, description: 'Mail delivery failed; nothing was sent.' })
  contact(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateSupportRequestDto, @Req() request: Request) {
    return this.supportService.submit(
      { id: user.id, email: user.email, fullName: user.fullName },
      dto,
      resolveClientIp(request),
      request.headers['user-agent'] ?? null,
    );
  }
}
