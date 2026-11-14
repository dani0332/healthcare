import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { CircleMemberRole, CircleMemberStatus } from '../../shared/enums/domain.enums';

export class UpdateCircleMemberDto {
  @ApiPropertyOptional({ enum: CircleMemberRole })
  @IsOptional()
  @IsEnum(CircleMemberRole)
  role?: CircleMemberRole;

  /** A role defined on this profile, built-in or custom. Takes precedence over `role`. */
  @ApiPropertyOptional({ example: 'weekend-carer' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  roleSlug?: string;

  /**
   * The statuses a person may set by hand.
   *
   * `paused` is not one of them. It means "over the allowance of the plan this account is
   * on", which is the billing system's answer and not an opinion anybody types in — letting
   * it be set here would produce members who look plan-limited and are not, and who would
   * then be silently reactivated by the next upgrade.
   *
   * Setting a paused member back to `active` *is* allowed, and is how an owner swaps who
   * holds a seat without changing plan. The limit is checked when they do.
   */
  @ApiPropertyOptional({ enum: [CircleMemberStatus.PENDING, CircleMemberStatus.ACTIVE, CircleMemberStatus.INACTIVE] })
  @IsOptional()
  @IsIn([CircleMemberStatus.PENDING, CircleMemberStatus.ACTIVE, CircleMemberStatus.INACTIVE])
  status?: CircleMemberStatus;
}
