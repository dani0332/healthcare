import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/**
 * `null` means unlimited and must survive validation, so every field is nullable and
 * `ValidateIf` skips the numeric checks rather than rejecting the null.
 */
export class PlanLimitsDto {
  @ApiPropertyOptional({ description: 'Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  maxProfiles?: number | null;

  @ApiPropertyOptional({ description: 'Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  maxCircleMembersPerProfile?: number | null;

  @ApiPropertyOptional({ description: 'Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  maxMedicationsPerProfile?: number | null;

  @ApiPropertyOptional({ description: 'Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  maxUpcomingAppointments?: number | null;

  @ApiPropertyOptional({ description: 'Null for full history.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  vitalsHistoryDays?: number | null;

  @ApiPropertyOptional({ description: 'Bytes. Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  storageBytes?: number | null;

  @ApiPropertyOptional({ description: '0 means the plan includes no AI. Null for unlimited.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  aiMonthlyMessages?: number | null;
}

export class UpdatePlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tagline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthlyPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  annualPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  annualTotal?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  highlighted?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(60)
  badge?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional({ type: PlanLimitsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlanLimitsDto)
  limits?: PlanLimitsDto;

  @ApiPropertyOptional({ description: 'Hide from the public pricing page. Existing subscribers keep their plan.' })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}
