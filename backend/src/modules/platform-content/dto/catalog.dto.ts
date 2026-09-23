import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class UpsertFrequencyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({ type: [String], example: ['08:00', '20:00'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  times?: string[];

  @ApiPropertyOptional({ enum: ['day', 'week', 'month'] })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsIn(['day', 'week', 'month'])
  intervalUnit?: 'day' | 'week' | 'month' | null;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(365)
  intervalCount?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(3650)
  maxScheduleDays?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  schedulable?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertPreventiveRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: ['USPSTF', 'CDC', 'ACS', 'AAO', 'ADA'] })
  @IsOptional()
  @IsIn(['USPSTF', 'CDC', 'ACS', 'AAO', 'ADA'])
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  frequencyMonths?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  minAge?: number;

  @ApiPropertyOptional({ description: 'Null means no upper age bound.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(120)
  maxAge?: number | null;

  @ApiPropertyOptional({ enum: ['male', 'female'], description: 'Null means the rule applies to everyone.' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsIn(['male', 'female'])
  sex?: 'male' | 'female' | null;

  @ApiPropertyOptional({ enum: ['essential', 'recommended', 'optional'] })
  @IsOptional()
  @IsIn(['essential', 'recommended', 'optional'])
  priority?: 'essential' | 'recommended' | 'optional';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SaveGuideDocumentDto {
  @ApiProperty({ description: 'The whole document as a list. Replaces what is stored.' })
  @IsArray()
  content!: unknown[];
}
