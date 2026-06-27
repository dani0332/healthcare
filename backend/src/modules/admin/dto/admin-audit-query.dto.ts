import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, Max, Min } from 'class-validator';

export class AdminAuditQueryDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @ApiPropertyOptional({ example: 'caregiver@example.com' })
  @IsOptional()
  @IsString()
  filterEmail?: string;

  @ApiPropertyOptional({ example: 'search' })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({ example: 'appointment' })
  @IsOptional()
  @IsString()
  resourceType?: string;

  @ApiPropertyOptional({ example: 'f9b5d4f4-2f1a-44ac-badf-315f1ddc736a' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ example: '457086f1-75fd-4c50-89d3-472a9c9b6dfd' })
  @IsOptional()
  @IsString()
  profileId?: string;
}
