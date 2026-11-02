import { Body, Controller, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CreateSupportRequestDto } from './dto/create-support-request.dto';
import { SupportService } from './support.service';

/**
 * Signed-in only, deliberately.
 *
 * This endpoint sends mail on request, so an unauthenticated version of it is a relay
 * anybody can point at Welluna's own inbox. The in-app Contact Support dialog is always
 * behind a session; the marketing site's form is a separate surface and would need its own
 * bot challenge before it could share this.
 */
@ApiTags('support')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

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
