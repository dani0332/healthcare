import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';

export enum BillingPeriod {
  MONTHLY = 'monthly',
  ANNUAL = 'annual',
}

export class UpdateSubscriptionDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.DUO })
  @IsEnum(UserPlan)
  plan!: UserPlan;

  @ApiPropertyOptional({ enum: BillingPeriod, example: BillingPeriod.ANNUAL })
  @IsOptional()
  @IsEnum(BillingPeriod)
  billingPeriod?: BillingPeriod;
}
