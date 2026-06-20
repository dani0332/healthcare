import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, Repository } from 'typeorm';
import { AllergyCatalogEntity } from './entities/allergy-catalog.entity';
import { MedicalConditionCatalogEntity } from './entities/medical-condition-catalog.entity';

type CatalogEntity = AllergyCatalogEntity | MedicalConditionCatalogEntity;

@Injectable()
export class HealthCatalogService {
  constructor(
    @InjectRepository(MedicalConditionCatalogEntity)
    private readonly conditionRepository: Repository<MedicalConditionCatalogEntity>,
    @InjectRepository(AllergyCatalogEntity)
    private readonly allergyRepository: Repository<AllergyCatalogEntity>,
  ) {}

  searchMedicalConditions(userId: string, query?: string) {
    return this.search(this.conditionRepository, userId, query);
  }

  searchAllergies(userId: string, query?: string) {
    return this.search(this.allergyRepository, userId, query);
  }

  createMedicalCondition(userId: string, name: string) {
    return this.create(this.conditionRepository, userId, name);
  }

  createAllergy(userId: string, name: string) {
    return this.create(this.allergyRepository, userId, name);
  }

  private normalizeName(name: string) {
    return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
  }

  private escapeLike(value: string) {
    return value.replace(/[\\%_]/g, (character) => `\\${character}`);
  }

  private async search<T extends CatalogEntity>(repository: Repository<T>, userId: string, query?: string) {
    const normalizedQuery = this.normalizeName(query ?? '');
    const builder = repository
      .createQueryBuilder('entry')
      .where('(entry.owner_id IS NULL OR entry.owner_id = :userId)', { userId });

    if (normalizedQuery) {
      builder.andWhere("entry.normalized_name ILIKE :query ESCAPE '\\\\'", {
        query: `%${this.escapeLike(normalizedQuery)}%`,
      });
    }

    const entries = await builder
      .orderBy('CASE WHEN entry.owner_id IS NULL THEN 0 ELSE 1 END', 'ASC')
      .addOrderBy('entry.name', 'ASC')
      .limit(20)
      .getMany();

    return {
      items: entries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        isCustom: entry.ownerId !== null,
      })),
    };
  }

  private async create<T extends CatalogEntity>(repository: Repository<T>, userId: string, rawName: string) {
    const name = rawName.trim().replace(/\s+/g, ' ');
    const normalizedName = this.normalizeName(name);
    const existing = await repository
      .createQueryBuilder('entry')
      .where('entry.normalized_name = :normalizedName', { normalizedName })
      .andWhere('(entry.owner_id IS NULL OR entry.owner_id = :userId)', { userId })
      .getOne();

    if (existing) {
      return { id: existing.id, name: existing.name, isCustom: existing.ownerId !== null };
    }

    const entity = repository.create({ name, normalizedName, ownerId: userId } as DeepPartial<T>);
    const saved = await repository.save(entity);
    return { id: saved.id, name: saved.name, isCustom: true };
  }
}
