import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ResendVerificationDto {
  @ApiProperty({ example: 'caregiver@example.com' })
  @IsEmail()
  email!: string;
}
