import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { CircleMemberRole, CircleMemberStatus } from '../../shared/enums/domain.enums';

export class UpdateCircleMemberDto {
  @ApiPropertyOptional({ enum: CircleMemberRole })
  @IsOptional()
  @IsEnum(CircleMemberRole)
  role?: CircleMemberRole;

  @ApiPropertyOptional({ enum: CircleMemberStatus })
  @IsOptional()
  @IsEnum(CircleMemberStatus)
  status?: CircleMemberStatus;
}
