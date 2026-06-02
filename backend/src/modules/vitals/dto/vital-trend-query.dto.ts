import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { VitalType } from '../../shared/enums/domain.enums';

export class VitalTrendQueryDto {
  @IsUUID()
  profileId!: string;

  @IsEnum(VitalType)
  type!: VitalType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
