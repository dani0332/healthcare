import { PartialType } from '@nestjs/swagger';
import { CreatePreventiveCareDto } from './create-preventive-care.dto';

export class UpdatePreventiveCareDto extends PartialType(CreatePreventiveCareDto) {}
