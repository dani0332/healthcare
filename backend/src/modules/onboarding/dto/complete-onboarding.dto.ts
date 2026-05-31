import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CompleteOnboardingDto {
  @ApiPropertyOptional({ example: '2026-05-20' })
  @IsOptional()
  @IsString()
  termsVersion?: string;
}
