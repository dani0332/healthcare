import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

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

  /**
   * A `key` from `GET /medications/frequencies` (`twice_daily`). The server resolves it
   * and stores the canonical label, so what comes back on read is `Twice daily`.
   * Labels and prescription shorthand are accepted too; unrecognised text is a `400`.
   */
  @ApiPropertyOptional({ example: 'twice_daily', description: 'A key from GET /medications/frequencies.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  frequency?: string;

  /**
   * When the schedule begins. ISO-8601, with or without an offset — offset-bearing values
   * (`2026-08-21T00:00:00+05:00`, `...Z`) are used as-is; a bare value (`2026-08-21T00:00:00`
   * or just `2026-08-21`) is interpreted as wall-clock time in the caller's own
   * `users.timezone`, falling back to UTC when unset. See `parseZonedTimestamp`.
   *
   * What you send decides whether today's earlier slots exist. Start-of-day backfills
   * them as missed; the current moment generates only what remains.
   */
  @ApiPropertyOptional({ example: '2026-08-21T00:00:00+05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  startAt?: string;

  /**
   * When the schedule ends. Must be after `startAt` and within the frequency's
   * `maxScheduleDays`. Same offset/bare-value handling as `startAt`.
   */
  @ApiPropertyOptional({ example: '2026-09-20T23:59:59+05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  endAt?: string;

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
