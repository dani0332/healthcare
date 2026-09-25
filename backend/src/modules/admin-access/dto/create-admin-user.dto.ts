import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAdminUserDto {
  @ApiProperty({ example: 'ops@getwelluna.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Jordan Okafor' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  fullName!: string;

  /**
   * Optional. When omitted the API generates a strong temporary password and returns it
   * once, which is the safer default — it never travels through the creating admin's
   * keyboard, clipboard history, or the request body they typed.
   */
  @ApiPropertyOptional({ description: 'Leave blank to have a temporary password generated.' })
  @IsOptional()
  @IsString()
  @MinLength(12)
  @MaxLength(200)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message: 'Password must include upper case, lower case, a number, and a symbol.',
  })
  temporaryPassword?: string;

  @ApiProperty({ type: [String], description: 'Role ids to assign. At least one is required.' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  roleIds!: string[];
}
