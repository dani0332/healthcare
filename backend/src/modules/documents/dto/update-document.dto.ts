import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DocumentCategory } from '../../shared/enums/domain.enums';

function trimValue({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Metadata-only edits. The file itself is replaced through its own endpoint, because
 * swapping stored bytes has to check the storage allowance and clean up the old object —
 * nothing a field edit should ever do.
 *
 * `profileId` is deliberately absent: moving a document between care profiles would move
 * a record out of one patient's chart and into another's, and would need both profiles
 * authorised. If that is ever wanted it should be its own endpoint, named for what it does.
 */
export class UpdateDocumentDto {
  @ApiPropertyOptional({ maxLength: 300 })
  @Transform(trimValue)
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'A document needs a name.' })
  @MaxLength(300)
  name?: string;

  @ApiPropertyOptional({ enum: DocumentCategory })
  @IsOptional()
  @IsEnum(DocumentCategory)
  category?: DocumentCategory;

  /** An explicit `null` clears the description; omitting the field leaves it as it is. */
  @ApiPropertyOptional({ nullable: true, maxLength: 4000 })
  @Transform(trimValue)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;
}
