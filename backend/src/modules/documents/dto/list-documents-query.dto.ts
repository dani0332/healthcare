import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ListDocumentsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;
}
