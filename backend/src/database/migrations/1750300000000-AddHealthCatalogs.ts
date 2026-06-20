import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHealthCatalogs1750300000000 implements MigrationInterface {
  name = 'AddHealthCatalogs1750300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medical_condition_catalog" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(120) NOT NULL,
        "normalized_name" varchar(120) NOT NULL,
        "owner_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_medical_condition_catalog" PRIMARY KEY ("id"),
        CONSTRAINT "FK_medical_condition_catalog_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "allergy_catalog" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(120) NOT NULL,
        "normalized_name" varchar(120) NOT NULL,
        "owner_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_allergy_catalog" PRIMARY KEY ("id"),
        CONSTRAINT "FK_allergy_catalog_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UQ_medical_condition_catalog_system" ON "medical_condition_catalog" ("normalized_name") WHERE "owner_id" IS NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UQ_medical_condition_catalog_owner" ON "medical_condition_catalog" ("owner_id", "normalized_name") WHERE "owner_id" IS NOT NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UQ_allergy_catalog_system" ON "allergy_catalog" ("normalized_name") WHERE "owner_id" IS NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UQ_allergy_catalog_owner" ON "allergy_catalog" ("owner_id", "normalized_name") WHERE "owner_id" IS NOT NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_medical_condition_catalog_search" ON "medical_condition_catalog" ("normalized_name")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_allergy_catalog_search" ON "allergy_catalog" ("normalized_name")`);

    await queryRunner.query(`
      INSERT INTO "medical_condition_catalog" ("name", "normalized_name") VALUES
        ('Alzheimer''s disease', 'alzheimer''s disease'),
        ('Anxiety', 'anxiety'),
        ('Arthritis', 'arthritis'),
        ('Asthma', 'asthma'),
        ('Atrial fibrillation', 'atrial fibrillation'),
        ('Cancer', 'cancer'),
        ('Chronic kidney disease', 'chronic kidney disease'),
        ('COPD', 'copd'),
        ('Coronary artery disease', 'coronary artery disease'),
        ('Dementia', 'dementia'),
        ('Depression', 'depression'),
        ('Type 1 diabetes', 'type 1 diabetes'),
        ('Type 2 diabetes', 'type 2 diabetes'),
        ('Epilepsy', 'epilepsy'),
        ('Heart failure', 'heart failure'),
        ('High cholesterol', 'high cholesterol'),
        ('Hypertension', 'hypertension'),
        ('Hypothyroidism', 'hypothyroidism'),
        ('Osteoporosis', 'osteoporosis'),
        ('Parkinson''s disease', 'parkinson''s disease'),
        ('Stroke', 'stroke')
      ON CONFLICT DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO "allergy_catalog" ("name", "normalized_name") VALUES
        ('Aspirin', 'aspirin'),
        ('Bee venom', 'bee venom'),
        ('Dairy', 'dairy'),
        ('Dust mites', 'dust mites'),
        ('Eggs', 'eggs'),
        ('Fish', 'fish'),
        ('Latex', 'latex'),
        ('Mold', 'mold'),
        ('Peanuts', 'peanuts'),
        ('Penicillin', 'penicillin'),
        ('Pollen', 'pollen'),
        ('Shellfish', 'shellfish'),
        ('Soy', 'soy'),
        ('Sulfa drugs', 'sulfa drugs'),
        ('Tree nuts', 'tree nuts'),
        ('Wheat', 'wheat')
      ON CONFLICT DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "allergy_catalog"');
    await queryRunner.query('DROP TABLE IF EXISTS "medical_condition_catalog"');
  }
}
