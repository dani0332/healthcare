import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateGuideProgressDto {
  @ApiPropertyOptional({ example: 'onboarding' })
  @IsOptional()
  @IsString()
  currentStep?: string;

  @ApiPropertyOptional({ example: ['welcome', 'profile'] })
  @IsOptional()
  @IsArray()
  completedSteps?: string[];

  @ApiPropertyOptional({ example: '/dashboard' })
  @IsOptional()
  @IsString()
  lastRoute?: string | null;
}
