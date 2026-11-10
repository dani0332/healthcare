import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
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

  @ApiPropertyOptional({ description: 'Cloudflare Turnstile token from the sign-in form.' })
  @IsOptional()
  @IsString()
  turnstileToken?: string;

  /**
   * "Keep me signed in on this device".
   *
   * Lengthens the refresh window to 30 days on this device alone. It does not weaken
   * anything else: the access token expires on its usual schedule, and signing out or
   * changing the password still ends the session immediately.
   */
  @ApiPropertyOptional({ description: 'Keep this device signed in for up to 30 days.' })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
