import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';

/** Which plan to measure the account against. */
export class DowngradePreviewQueryDto {
  @ApiProperty({ enum: UserPlan, example: UserPlan.DUO })
  @IsEnum(UserPlan)
  plan!: UserPlan;
}
