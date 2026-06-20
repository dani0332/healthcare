import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateCatalogEntryDto {
  @ApiProperty({ example: 'Type 2 diabetes' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Matches(/^[^<>\r\n]+$/, { message: 'Name contains unsupported characters.' })
  name!: string;
}
