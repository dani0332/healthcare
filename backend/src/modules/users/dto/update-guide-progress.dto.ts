import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateGuideProgressDto {
  @ApiPropertyOptional({ example: 'onboarding' })
  @IsOptional()
  @IsString()
  currentStep?: string;

  @ApiPropertyOptional({ example: ['welcome', 'profile'] })
  @IsOptional()
  @IsArray()
  completedSteps?: string[];

  @ApiPropertyOptional({ example: ['poa', 'medical_records'] })
  @IsOptional()
  @IsArray()
  completedItems?: string[];

  @ApiPropertyOptional({ example: '/dashboard' })
  @IsOptional()
  @IsString()
  lastRoute?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  activeProfileId?: string | null;
}
