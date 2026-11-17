import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateProfileRoleDto {
  @ApiProperty({ example: 'Weekend carer' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  /**
   * Permission keys from the code-owned vocabulary. Unknown keys are dropped rather than
   * rejected, so a client built against an older build of the matrix still saves cleanly.
   */
  @ApiProperty({ isArray: true, type: String, example: ['medications.view', 'medications.add'] })
  @IsArray()
  @ArrayMaxSize(400)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  permissions!: string[];
}
