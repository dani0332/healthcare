import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CompleteOnboardingDto {
  @ApiPropertyOptional({ example: '2026-05-20' })
  @IsOptional()
  @IsString()
  termsVersion?: string;

  @ApiPropertyOptional({ example: '/medications?profileId=profile_123&onboarding=true' })
  @IsOptional()
  @IsString()
  destination?: string;

  /**
   * The care-authority attestation from the final onboarding screen.
   *
   * Optional on the wire so an account that already has it on record is not forced to send
   * it again; the service still refuses to finish onboarding without one or the other.
   */
  @ApiPropertyOptional({ description: 'The user confirmed they may manage the care recipient’s health information.' })
  @IsOptional()
  @IsBoolean()
  careAuthorityAccepted?: boolean;
}
