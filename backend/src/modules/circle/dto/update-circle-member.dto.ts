import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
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

  @ApiPropertyOptional({ enum: CircleMemberStatus })
  @IsOptional()
  @IsEnum(CircleMemberStatus)
  status?: CircleMemberStatus;
}
