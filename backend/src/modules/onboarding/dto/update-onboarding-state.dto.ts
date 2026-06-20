import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { OnboardingPrimaryConcern, UserMode } from '../../users/entities/user.enums';

export class UpdateOnboardingStateDto {
  @ApiPropertyOptional({ enum: UserMode })
  @IsOptional()
  @IsEnum(UserMode)
  mode?: UserMode;

  @ApiPropertyOptional({ enum: OnboardingPrimaryConcern, nullable: true })
  @IsOptional()
  @IsEnum(OnboardingPrimaryConcern)
  primaryConcern?: OnboardingPrimaryConcern | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  onboardingChecklistDismissed?: boolean;

  @ApiPropertyOptional({ example: 'profile' })
  @IsOptional()
  @IsString()
  currentStep?: string;

  @ApiPropertyOptional({ example: ['concern', 'mode', 'preview'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  completedSteps?: string[];

  @ApiPropertyOptional({ example: '/onboarding/profile' })
  @IsOptional()
  @IsString()
  lastRoute?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  activeProfileId?: string | null;
}
