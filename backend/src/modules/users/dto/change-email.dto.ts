import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator';
import { NotDisposableEmail } from '../../../common/validators/not-disposable-email';

export class RequestEmailChangeDto {
  @ApiProperty({ example: 'alex@example.com' })
  @IsEmail()
  @NotDisposableEmail()
  email!: string;

  /**
   * The account's current password.
   *
   * The login email is the account's recovery path, so changing it is as sensitive as
   * changing the password. Without this, anyone who found an unlocked machine could point
   * the account at their own address and lock the owner out through "forgot password".
   */
  @ApiProperty({ example: 'VeryStrongPass!123' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class ConfirmEmailChangeDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  code!: string;
}
