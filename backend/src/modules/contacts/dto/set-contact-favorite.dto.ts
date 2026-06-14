import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetContactFavoriteDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isFavorite!: boolean;
}
