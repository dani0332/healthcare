import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsEmail, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CircleMemberRole } from '../../shared/enums/domain.enums';

export class InviteCircleMemberDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ format: 'uuid', isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  profileIds?: string[];

  @ApiProperty()
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fullName!: string;

  @ApiProperty({ enum: CircleMemberRole })
  @IsEnum(CircleMemberRole)
  role!: CircleMemberRole;

  /**
   * A role defined on this profile, built-in or custom. Takes precedence over `role`, which
   * stays for clients that predate custom roles.
   */
  @ApiPropertyOptional({ example: 'weekend-carer' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  roleSlug?: string;
}
