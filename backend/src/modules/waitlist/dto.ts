import { IsBoolean, IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class CreateWaitlistDto {
  @IsString() @IsNotEmpty() firstName!: string;
  @IsString() @IsNotEmpty() lastName!: string;
  @IsEmail() email!: string;
  @IsBoolean() consent!: boolean;
  @IsString() @IsNotEmpty() turnstileToken!: string;
}
