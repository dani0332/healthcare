import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ContactCategory } from '../../shared/enums/domain.enums';

export class ListContactsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @ApiPropertyOptional({ enum: ContactCategory })
  @IsOptional()
  @IsEnum(ContactCategory)
  category?: ContactCategory;
}
