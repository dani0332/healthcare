import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsDefined } from 'class-validator';

export class UpdateSettingDto {
  /**
   * Deliberately untyped: the registry decides whether this key is a number, boolean, or
   * string, and `validateSettingValue` coerces and range-checks it. Typing it here would
   * duplicate that contract in a place that cannot see the definition.
   */
  @ApiProperty({ description: 'The new value. Coerced and range-checked against the setting definition.' })
  @IsDefined()
  value!: unknown;
}

export class UpdateFeatureFlagDto {
  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}
