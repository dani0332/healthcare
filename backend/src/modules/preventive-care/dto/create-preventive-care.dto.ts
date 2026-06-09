import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreatePreventiveCareDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: 'Eye exam' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  careType!: string;

  @ApiProperty({ minimum: 1, maximum: 999, example: 12 })
  @IsInt()
  @Min(1)
  @Max(999)
  recommendedIntervalMonths!: number;

  @ApiPropertyOptional({ example: '2026-05-01' })
  @IsOptional()
  @IsDateString()
  lastCompletedDate?: string;

  @ApiPropertyOptional({ example: 'Dr. Sarah Chen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  providerName?: string;

  @ApiPropertyOptional({ example: '(555) 123-4567' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  providerPhone?: string;

  @ApiPropertyOptional({ example: 'City Health Center' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  providerAddress?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
