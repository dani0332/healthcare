import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';
import { BillingPeriod } from './update-subscription.dto';

export class CreateCheckoutSessionDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.DUO })
  @IsEnum(UserPlan)
  plan!: UserPlan;

  @ApiProperty({ enum: BillingPeriod, example: BillingPeriod.ANNUAL })
  @IsEnum(BillingPeriod)
  billingPeriod!: BillingPeriod;
}
