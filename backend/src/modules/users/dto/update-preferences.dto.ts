import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsObject, IsOptional, IsUUID, ValidateIf } from 'class-validator';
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

  /**
   * The care profile to open on. Send null to go back to choosing automatically.
   *
   * Checked against the profiles this account can reach before it is stored, so one account
   * cannot pin another's profile and discover its name on next sign-in.
   */
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsUUID()
  defaultProfileId?: string | null;
}
