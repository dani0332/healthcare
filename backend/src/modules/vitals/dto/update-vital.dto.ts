import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BloodSugarContext, BloodSugarUnit, VitalType } from '../../shared/enums/domain.enums';

export class UpdateVitalDto {
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @IsOptional()
  @Transform(({ value }) => (value === 'spo2' ? VitalType.OXYGEN : value))
  @IsEnum(VitalType)
  vitalType?: VitalType;

  @IsOptional()
  @IsDateString()
  measuredAt?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(40)
  @Max(260)
  systolic?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(30)
  @Max(200)
  diastolic?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(20)
  @Max(240)
  heartRate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  bloodSugarValue?: number;

  @IsOptional()
  @IsEnum(BloodSugarUnit)
  bloodSugarUnit?: BloodSugarUnit;

  @IsOptional()
  @IsEnum(BloodSugarContext)
  bloodSugarContext?: BloodSugarContext;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1500)
  weightValue?: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  weightUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(25)
  @Max(120)
  temperatureValue?: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  temperatureUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(100)
  oxygenSaturation?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  genericValue?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
