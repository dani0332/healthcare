import { PartialType } from '@nestjs/swagger';
import { CreateCareProfileDto } from './create-care-profile.dto';

export class UpdateCareProfileDto extends PartialType(CreateCareProfileDto) {}
