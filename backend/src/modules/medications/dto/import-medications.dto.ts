import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ImportMedicationItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  dosage?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  frequency?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  prescribingDoctor?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  pharmacy?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  refillDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  needsReview?: boolean;
}

export class ImportMedicationsDto {
  @IsUUID()
  profileId!: string;

  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ImportMedicationItemDto)
  medications!: ImportMedicationItemDto[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1024 * 1024)
  csvSizeBytes?: number;
}
