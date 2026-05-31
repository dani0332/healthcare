import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ example: '123456', required: false })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty({ example: 'email-verification-token', required: false })
  @IsOptional()
  @IsString()
  token?: string;
}
