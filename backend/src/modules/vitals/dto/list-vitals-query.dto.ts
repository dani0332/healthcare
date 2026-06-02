import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { VitalType } from '../../shared/enums/domain.enums';

export class ListVitalsQueryDto {
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @IsOptional()
  @IsEnum(VitalType)
  type?: VitalType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
