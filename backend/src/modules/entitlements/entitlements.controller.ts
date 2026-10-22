import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { EntitlementsService } from './entitlements.service';

/**
 * What the current plan allows, and how much of it is used.
 *
 * `EntitlementsService.getUsage` already existed and was documented as powering the usage
 * panel in Settings, but nothing served it — so the panel could not exist, and the only way
 * to discover a limit was to hit it. This is the read side of the limits the feature modules
 * already enforce on write.
 *
 * Read-only and scoped to the caller: there is no route here that reports on anyone else.
 */
@ApiTags('entitlements')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('entitlements')
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  @Get('usage')
  getUsage(@CurrentUser() user: AuthSessionUser) {
    return this.entitlementsService.getUsage(user.id);
  }
}
