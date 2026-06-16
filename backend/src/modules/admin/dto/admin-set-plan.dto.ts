import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';

export class AdminSetPlanDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.DUO })
  @IsEnum(UserPlan)
  plan!: UserPlan;
}
