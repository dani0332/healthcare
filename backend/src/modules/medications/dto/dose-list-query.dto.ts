import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';

/**
 * Query for `GET /medications/doses` — one profile, every medication.
 *
 * `start` and `end` are **required**, unlike the per-medication endpoint's optional dates.
 * This one spans a whole regimen, and without bounds it is an unbounded scan: eight
 * medications over a year is five figures of rows.
 *
 * Dates are bare and local, resolved in the profile owner's timezone — the same zone the
 * schedule was generated in, so filtering and display cannot disagree about which day a
 * dose falls on.
 */
export class DoseListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: '2026-08-01' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'start must be in YYYY-MM-DD format.' })
  start!: string;

  @ApiProperty({ example: '2026-08-31' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'end must be in YYYY-MM-DD format.' })
  end!: string;

  /** Page size for "show more". */
  @ApiPropertyOptional({ example: 50, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
