import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CatalogSearchQueryDto } from './dto/catalog-search-query.dto';
import { CreateCatalogEntryDto } from './dto/create-catalog-entry.dto';
import { HealthCatalogService } from './health-catalog.service';

@ApiTags('health-catalog')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('health-catalog')
export class HealthCatalogController {
  constructor(private readonly service: HealthCatalogService) {}

  @Post('medical-conditions/search')
  searchConditions(@CurrentUser() user: AuthSessionUser, @Body() query: CatalogSearchQueryDto) {
    return this.service.searchMedicalConditions(user.id, query.q);
  }

  @Post('medical-conditions')
  createCondition(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateCatalogEntryDto) {
    return this.service.createMedicalCondition(user.id, dto.name);
  }

  @Post('allergies/search')
  searchAllergies(@CurrentUser() user: AuthSessionUser, @Body() query: CatalogSearchQueryDto) {
    return this.service.searchAllergies(user.id, query.q);
  }

  @Post('allergies')
  createAllergy(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateCatalogEntryDto) {
    return this.service.createAllergy(user.id, dto.name);
  }
}
