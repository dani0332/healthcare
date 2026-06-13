import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ListCareFeedQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;
}
