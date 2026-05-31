import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsObject, IsOptional } from 'class-validator';
import { OnboardingPrimaryConcern, UserMode } from '../entities/user.enums';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ enum: UserMode })
  @IsOptional()
  @IsEnum(UserMode)
  mode?: UserMode;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  notificationSettings?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: OnboardingPrimaryConcern })
  @IsOptional()
  @IsEnum(OnboardingPrimaryConcern)
  primaryConcern?: OnboardingPrimaryConcern | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  onboardingCompleted?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  onboardingChecklistDismissed?: boolean;
}
