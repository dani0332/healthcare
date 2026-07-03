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
  Matches,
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
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Refill date must be in YYYY-MM-DD format.' })
  refillDate?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(99)
  refillsRemaining?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  prescriptionNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  uses?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  sideEffects?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  needsReview?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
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
