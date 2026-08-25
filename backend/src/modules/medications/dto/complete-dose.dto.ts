import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * `PATCH /:id/doses/:doseId/complete` — mark a scheduled dose taken.
 *
 * The dose is named in the path, so there is no `medicationDoseId` and no ad-hoc branch:
 * this endpoint only ever actions an existing slot. `POST /:id/doses` remains the route for
 * logging something unscheduled.
 */
export class CompleteDoseDto {
  /** Defaults to now. Send it explicitly when recording a dose taken earlier. */
  @ApiPropertyOptional({ example: '2026-08-25T09:04:00+05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  takenAt?: string;

  @ApiPropertyOptional({ example: 'Taken with breakfast' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
