import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { OnboardingService } from './onboarding.service';

@ApiTags('onboarding')
@ApiBearerAuth('access-token')
@Controller('onboarding')
@UseGuards(AuthGuard('jwt'))
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get('state')
  getState(@CurrentUser() user: AuthSessionUser) {
    return this.onboardingService.getState(user.id);
  }

  @Patch('state')
  updateState(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateOnboardingStateDto) {
    return this.onboardingService.updateState(user.id, dto);
  }

  @Post('complete')
  complete(@CurrentUser() user: AuthSessionUser, @Body() dto: CompleteOnboardingDto, @Req() request: Request) {
    return this.onboardingService.completeOnboarding(user.id, dto, resolveClientIp(request), request.headers['user-agent'] ?? null);
  }
}
