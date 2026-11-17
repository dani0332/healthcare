import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';
import { BillingPeriod } from './update-subscription.dto';

/**
 * Agreeing to a smaller plan, together with what should stay active when it arrives.
 *
 * The two halves belong in one request. A downgrade recorded without a selection would have
 * to pick for the customer on renewal morning — oldest first, or alphabetically, or
 * whatever the query happened to order by — and the first they would hear of it is a
 * parent's record gone read-only.
 *
 * What is *not* listed is archived or paused, never deleted. That is why the field is
 * `keep…` rather than `remove…`: the request says what survives, so an id dropped by a flaky
 * network parks a record instead of destroying one.
 */
export class ScheduleDowngradeDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.DUO })
  @IsEnum(UserPlan)
  plan!: UserPlan;

  @ApiProperty({ enum: BillingPeriod, example: BillingPeriod.MONTHLY })
  @IsEnum(BillingPeriod)
  billingPeriod!: BillingPeriod;

  /** The care profiles that stay active. Everything else is archived — read-only, intact. */
  @ApiPropertyOptional({ format: 'uuid', isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  keepProfileIds?: string[];

  /** The Care Circle members that stay active. Everything else is paused, not removed. */
  @ApiPropertyOptional({ format: 'uuid', isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  keepCircleMemberIds?: string[];
}
