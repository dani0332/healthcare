import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { CheckinAppetite, CheckinMood, CheckinQuality } from '../../shared/enums/domain.enums';

export class UpsertCheckinDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: '2026-06-09' })
  @IsDateString()
  checkinDate!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, example: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  feelingScore?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  medicationsTaken?: boolean;

  @ApiPropertyOptional({ enum: CheckinAppetite })
  @IsOptional()
  @IsEnum(CheckinAppetite)
  appetite?: CheckinAppetite;

  @ApiPropertyOptional({ enum: CheckinQuality })
  @IsOptional()
  @IsEnum(CheckinQuality)
  sleepQuality?: CheckinQuality;

  @ApiPropertyOptional({ enum: CheckinMood })
  @IsOptional()
  @IsEnum(CheckinMood)
  mood?: CheckinMood;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
