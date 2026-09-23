import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SaveContentDraftDto {
  @ApiProperty({ description: 'Markdown body. Saved as a draft; publishing is a separate call.' })
  @IsString()
  @MaxLength(200_000)
  draftBody!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}
