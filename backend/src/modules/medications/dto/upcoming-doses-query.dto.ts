import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsISO8601, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * `@Type(() => Boolean)` runs plain `Boolean(value)`, and `Boolean("false")` is `true` —
 * any non-empty query string is truthy. A caller sending `includeMissed=false` would
 * silently get `true` back. Parse the string instead of coercing it.
 */
function parseBooleanQueryParam({ value }: { value: unknown }) {
  if (typeof value !== 'string') return value;
  if (value.toLowerCase() === 'false') return false;
  if (value.toLowerCase() === 'true') return true;
  return value;
}

export class UpcomingDosesQueryDto {
  /** The active profile. Omitted falls back to every profile the caller owns. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @ApiPropertyOptional({ example: 10, default: 10, description: "Cap on rows. Not a page size — there is no offset." })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  count?: number;

  /**
   * Lower bound on `scheduledAt`. Defaults to now. ISO-8601, with or without an offset —
   * offset-bearing values (`+05:00`, `Z`) are used as-is; a bare value (`2026-08-22T00:00:00`
   * or just `2026-08-22`) is interpreted as wall-clock time in the caller's own
   * `users.timezone`, falling back to UTC when unset. See `parseZonedTimestamp`.
   */
  @ApiPropertyOptional({ example: '2026-08-22T00:00:00+05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  /** Upper bound, for "rest of today" style views. Same offset/bare-value handling as `from`. */
  @ApiPropertyOptional({ example: '2026-08-22T23:59:00+05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  until?: string;

  /**
   * Include past-but-unactioned doses. **Defaults to true**, and should usually stay that
   * way: an overdue dose is more urgent than the next one, so filtering to
   * `scheduledAt >= now` hides exactly what a dashboard exists to surface.
   */
  @ApiPropertyOptional({ example: true, default: true, type: Boolean })
  @IsOptional()
  @Transform(parseBooleanQueryParam)
  @IsBoolean()
  // Typed `boolean | string`, not plain `boolean`: with the global pipe's
  // `enableImplicitConversion: true`, a `boolean`-typed field gets its own `Boolean(value)`
  // coercion layered on top of `@Transform` — undoing the string parse above, since
  // `Boolean("false")` is `true`. The union reflects as a non-boolean design type, so that
  // pass is skipped; `@IsBoolean` still validates the transformed value, and Swagger's shape
  // comes from `type: Boolean` above.
  includeMissed?: boolean | string;
}
