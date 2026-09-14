import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateMedicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: 'Metformin' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ example: '500 mg' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  dosage?: string;

  @ApiPropertyOptional({ example: 'Twice daily' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  frequency?: string;

  @ApiPropertyOptional({ example: 'Dr. Sarah Chen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  prescribingDoctor?: string;

  @ApiPropertyOptional({ example: 'CVS Main Street' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  pharmacy?: string;

  @ApiPropertyOptional({ example: '2026-06-15' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Refill date must be in YYYY-MM-DD format.' })
  refillDate?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Start date must be in YYYY-MM-DD format.' })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'End date must be in YYYY-MM-DD format.' })
  endDate?: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  refillsRemaining?: number;

  @ApiPropertyOptional({ example: 'RX-123456' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  prescriptionNumber?: string;

  @ApiPropertyOptional({ example: 'Supports blood sugar control.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  uses?: string;

  @ApiPropertyOptional({ example: 'May cause stomach upset.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  sideEffects?: string;

  @ApiPropertyOptional({ example: 'Take with food. Imported from CSV.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  needsReview?: boolean;
}
