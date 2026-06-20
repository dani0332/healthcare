import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllergyCatalogEntity } from './entities/allergy-catalog.entity';
import { MedicalConditionCatalogEntity } from './entities/medical-condition-catalog.entity';
import { HealthCatalogController } from './health-catalog.controller';
import { HealthCatalogService } from './health-catalog.service';

@Module({
  imports: [TypeOrmModule.forFeature([MedicalConditionCatalogEntity, AllergyCatalogEntity])],
  controllers: [HealthCatalogController],
  providers: [HealthCatalogService],
})
export class HealthCatalogModule {}
