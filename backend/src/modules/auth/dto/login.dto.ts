import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { AUTH_LOGIN_PORTALS } from '../auth.constants';

export class LoginDto {
  @ApiProperty({ example: 'fatima@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'VeryStrongPass!123' })
  @IsString()
  @MaxLength(128)
  password!: string;

  @ApiProperty({ enum: Object.values(AUTH_LOGIN_PORTALS), example: AUTH_LOGIN_PORTALS.user })
  @IsIn(Object.values(AUTH_LOGIN_PORTALS))
  portal!: (typeof AUTH_LOGIN_PORTALS)[keyof typeof AUTH_LOGIN_PORTALS];

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @IsString()
  @Length(6, 8)
  totpCode?: string;

  @ApiPropertyOptional({ example: 'ABCD-EFGH-IJKL-MNOP' })
  @IsOptional()
  @IsString()
  backupCode?: string;
}
