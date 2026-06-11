import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateCareFeedSettingsDto {
  @ApiProperty()
  @IsBoolean()
  wellWishesEnabled!: boolean;
}
