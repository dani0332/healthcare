import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, MaxLength } from 'class-validator';
import { AUTH_LOGIN_PORTALS } from '../auth.constants';

export class LoginDto {
  @ApiProperty({ example: 'caregiver@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'VeryStrongPass!123' })
  @IsString()
  @MaxLength(128)
  password!: string;

  @ApiProperty({ enum: Object.values(AUTH_LOGIN_PORTALS), example: AUTH_LOGIN_PORTALS.user })
  @IsIn(Object.values(AUTH_LOGIN_PORTALS))
  portal!: (typeof AUTH_LOGIN_PORTALS)[keyof typeof AUTH_LOGIN_PORTALS];
}
