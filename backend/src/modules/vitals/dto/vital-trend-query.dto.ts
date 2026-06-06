import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { VitalType } from '../../shared/enums/domain.enums';

export class VitalTrendQueryDto {
  @IsUUID()
  profileId!: string;

  @Transform(({ value }) => (value === 'spo2' ? VitalType.OXYGEN : value))
  @IsEnum(VitalType)
  type!: VitalType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
