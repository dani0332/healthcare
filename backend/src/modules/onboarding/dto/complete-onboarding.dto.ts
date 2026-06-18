import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CompleteOnboardingDto {
  @ApiPropertyOptional({ example: '2026-05-20' })
  @IsOptional()
  @IsString()
  termsVersion?: string;

  @ApiPropertyOptional({ example: '/medications?profileId=profile_123&onboarding=true' })
  @IsOptional()
  @IsString()
  destination?: string;
}
