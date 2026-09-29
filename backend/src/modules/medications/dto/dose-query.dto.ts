import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

/**
 * Query for `GET /medications/:id/doses` — one day, or a range.
 *
 * These are **bare local dates**, unlike the medication's `startAt` / `endAt`, which are
 * offset-bearing instants. The difference is deliberate: these filter a read against a
 * calendar day, which is a genuinely different question from where a schedule begins. The
 * server resolves them in the profile owner's timezone, so a 21:00 slot comes back under
 * its own local date rather than tomorrow's.
 */
export class DoseQueryDto {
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

  /** A single day. Mutually exclusive with `startDate` / `endDate`. */
  @ApiPropertyOptional({ example: '2026-08-22' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in YYYY-MM-DD format.' })
  date?: string;

  @ApiPropertyOptional({ example: '2026-08-22' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be in YYYY-MM-DD format.' })
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-08-29' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endDate must be in YYYY-MM-DD format.' })
  endDate?: string;
}
