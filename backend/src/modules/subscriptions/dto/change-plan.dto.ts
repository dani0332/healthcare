import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';
import { BillingPeriod } from './update-subscription.dto';

/**
 * Moving an existing subscription to another plan.
 *
 * Shaped like `CreateCheckoutSessionDto` because it asks for the same thing — a plan and a
 * billing period — but it is a different operation and deliberately a different type. One
 * creates a subscription; this one replaces the price on the subscription already there.
 * Sharing a DTO between the two would invite sharing a handler, which is the mistake that
 * left customers with two live subscriptions.
 */
export class ChangePlanDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.SOLO })
  @IsEnum(UserPlan)
  plan!: UserPlan;

  @ApiProperty({ enum: BillingPeriod, example: BillingPeriod.MONTHLY })
  @IsEnum(BillingPeriod)
  billingPeriod!: BillingPeriod;
}
