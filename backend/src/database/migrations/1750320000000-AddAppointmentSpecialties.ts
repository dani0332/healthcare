import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentSpecialties1750320000000 implements MigrationInterface {
  name = 'AddAppointmentSpecialties1750320000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "appointment_specialties" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(120) NOT NULL,
        "normalized_name" varchar(120) NOT NULL,
        CONSTRAINT "PK_appointment_specialties" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_appointment_specialties_name" UNIQUE ("normalized_name")
      )
    `);
    await queryRunner.query(`
      INSERT INTO "appointment_specialties" ("name", "normalized_name") VALUES
        ('Allergy and Immunology', 'allergy and immunology'),
        ('Anesthesiology', 'anesthesiology'),
        ('Audiology', 'audiology'),
        ('Cardiology', 'cardiology'),
        ('Chiropractic', 'chiropractic'),
        ('Colorectal Surgery', 'colorectal surgery'),
        ('Dentistry', 'dentistry'),
        ('Dermatology', 'dermatology'),
        ('Emergency Medicine', 'emergency medicine'),
        ('Endocrinology', 'endocrinology'),
        ('ENT / Otolaryngology', 'ent / otolaryngology'),
        ('Family Medicine', 'family medicine'),
        ('Gastroenterology', 'gastroenterology'),
        ('General Surgery', 'general surgery'),
        ('Geriatric Medicine', 'geriatric medicine'),
        ('Gynecology', 'gynecology'),
        ('Hematology', 'hematology'),
        ('Infectious Disease', 'infectious disease'),
        ('Internal Medicine', 'internal medicine'),
        ('Nephrology', 'nephrology'),
        ('Neurology', 'neurology'),
        ('Neurosurgery', 'neurosurgery'),
        ('Nutrition and Dietetics', 'nutrition and dietetics'),
        ('Obstetrics and Gynecology', 'obstetrics and gynecology'),
        ('Occupational Therapy', 'occupational therapy'),
        ('Oncology', 'oncology'),
        ('Ophthalmology', 'ophthalmology'),
        ('Optometry', 'optometry'),
        ('Orthopedic Surgery', 'orthopedic surgery'),
        ('Pain Management', 'pain management'),
        ('Palliative Care', 'palliative care'),
        ('Pediatrics', 'pediatrics'),
        ('Physical Medicine and Rehabilitation', 'physical medicine and rehabilitation'),
        ('Physical Therapy', 'physical therapy'),
        ('Plastic Surgery', 'plastic surgery'),
        ('Podiatry', 'podiatry'),
        ('Primary Care', 'primary care'),
        ('Psychiatry', 'psychiatry'),
        ('Psychology', 'psychology'),
        ('Pulmonology', 'pulmonology'),
        ('Radiology', 'radiology'),
        ('Rheumatology', 'rheumatology'),
        ('Sleep Medicine', 'sleep medicine'),
        ('Speech Therapy', 'speech therapy'),
        ('Sports Medicine', 'sports medicine'),
        ('Urology', 'urology'),
        ('Vascular Surgery', 'vascular surgery')
      ON CONFLICT ("normalized_name") DO NOTHING
    `);
    await queryRunner.query(`ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "specialty_id" uuid NULL`);
    await queryRunner.query(`
      UPDATE "appointments" appointment
      SET "specialty_id" = specialty."id"
      FROM "appointment_specialties" specialty
      WHERE appointment."specialty_id" IS NULL
        AND lower(trim(appointment."specialty")) = specialty."normalized_name"
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "appointments"
          ADD CONSTRAINT "FK_appointments_specialty"
          FOREIGN KEY ("specialty_id") REFERENCES "appointment_specialties"("id") ON DELETE SET NULL;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_appointments_specialty" ON "appointments" ("specialty_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_appointments_specialty"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "FK_appointments_specialty"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP COLUMN IF EXISTS "specialty_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "appointment_specialties"`);
  }
}
