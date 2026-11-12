import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RecordMedicationDoseDto } from './dto/record-medication-dose.dto';
import { MedicationsService } from './medications.service';

/**
 * Write-path behaviour, with the repositories mocked at the query-builder level.
 *
 * The concurrency guards are the point. Every one of them lives in a `WHERE` clause, and a
 * version with the guard missing — or, for undo, inverted the wrong way — passes every
 * happy-path test there is. These assert on the clauses actually built.
 */

type Captured = { sql: string[]; params: Record<string, unknown>; set?: Record<string, unknown> };

function buildService(options: { returning?: unknown[]; affected?: number; existingDose?: unknown } = {}) {
  const captured: Captured = { sql: [], params: {} };

  const builder: Record<string, unknown> = {};
  const chain = (key: string) => (arg?: unknown, params?: Record<string, unknown>) => {
    if (typeof arg === 'string') captured.sql.push(arg);
    if (key === 'set' && arg && typeof arg === 'object') captured.set = arg as Record<string, unknown>;
    if (params) Object.assign(captured.params, params);
    return builder;
  };

  for (const key of ['update', 'delete', 'from', 'set', 'where', 'andWhere', 'returning', 'insert', 'into', 'values', 'orIgnore']) {
    builder[key] = chain(key);
  }
  builder.execute = async () => ({
    raw: options.returning ?? [],
    affected: options.affected ?? (options.returning ?? []).length,
  });

  const doseRepository = {
    createQueryBuilder: () => builder,
    findOne: async () => options.existingDose ?? null,
    save: async (entity: unknown) => ({ id: 'new-dose', ...(entity as object) }),
    create: (entity: unknown) => entity,
  };

  const service = new MedicationsService(
    { createQueryBuilder: () => builder } as never,
    doseRepository as never,
    { save: async () => ({}), create: (v: unknown) => v } as never,
    // The users repository, which `mapWrittenDose` reads to put a name against the person
    // who logged the dose.
    { findOne: async () => ({ id: 'user-1', fullName: 'Casey Caregiver' }) } as never,
    {} as never,
    {} as never,
    { resolveOwnerTimezone: async () => 'Asia/Karachi' } as never,
    { assertCanAddMedication: async () => undefined } as never,
  );

  // Authorization is exercised elsewhere; these tests are about the claim clauses.
  const medication = { id: 'med-1', profileId: 'profile-1', name: 'Lisinopril' };
  jest.spyOn(service as never, 'requireWritableMedication').mockResolvedValue(medication as never);
  jest.spyOn(service as never, 'logAudit').mockResolvedValue(undefined as never);

  return { service, captured, medication };
}

const context = { userId: 'user-1', userEmail: 'a@b.c', ipAddress: null, userAgent: null };
const scheduledRow = {
  id: 'dose-1',
  medicationId: 'med-1',
  profileId: 'profile-1',
  scheduledAt: new Date('2026-08-25T04:00:00Z'),
  takenAt: null,
  skipped: false,
  skipReason: null,
  notes: null,
};

describe('dose writes', () => {
  describe('RecordMedicationDoseDto validation', () => {
    const errorsFor = async (payload: Record<string, unknown>) =>
      (await validate(plainToInstance(RecordMedicationDoseDto, payload))).flatMap((e) => Object.values(e.constraints ?? {}));

    it('rejects a payload with neither medicationDoseId nor isAdhoc', async () => {
      expect(await errorsFor({ takenAt: '2026-08-25T09:00:00+05:00' })).toEqual(
        expect.arrayContaining([expect.stringContaining('either medicationDoseId')]),
      );
    });

    it('rejects a payload with both', async () => {
      const errors = await errorsFor({
        medicationDoseId: '3f1e6b8a-6d3f-4c1f-9a2b-9f0d1e2c3b4a',
        isAdhoc: true,
        takenAt: '2026-08-25T09:00:00+05:00',
      });
      expect(errors).toEqual(expect.arrayContaining([expect.stringContaining('either medicationDoseId')]));
    });

    it('rejects skipped alongside a takenAt', async () => {
      const errors = await errorsFor({
        medicationDoseId: '3f1e6b8a-6d3f-4c1f-9a2b-9f0d1e2c3b4a',
        skipped: true,
        takenAt: '2026-08-25T09:00:00+05:00',
      });
      expect(errors).toEqual(expect.arrayContaining([expect.stringContaining('skipped dose cannot have a takenAt')]));
    });

    it('accepts a skip with no takenAt', async () => {
      expect(
        await errorsFor({ medicationDoseId: '3f1e6b8a-6d3f-4c1f-9a2b-9f0d1e2c3b4a', skipped: true, skipReason: 'held' }),
      ).toEqual([]);
    });

    it('accepts an ad-hoc dose', async () => {
      expect(await errorsFor({ isAdhoc: true, takenAt: '2026-08-25T09:00:00+05:00' })).toEqual([]);
    });
  });

  describe('completeDose', () => {
    it('claims only an unactioned real slot', async () => {
      const { service, captured } = buildService({ returning: [{ ...scheduledRow, takenAt: new Date() }] });

      await service.completeDose('user-1', 'med-1', 'dose-1', { takenAt: '2026-08-25T09:04:00+05:00' }, context);

      expect(captured.sql).toEqual(
        expect.arrayContaining([
          'id = :doseId',
          'medication_id = :medicationId',
          'scheduled_at IS NOT NULL',
          'taken_at IS NULL',
          'skipped = false',
        ]),
      );
    });

    it('returns 409 when the slot was already actioned', async () => {
      const { service } = buildService({ returning: [], existingDose: { ...scheduledRow, takenAt: new Date() } });

      await expect(
        service.completeDose('user-1', 'med-1', 'dose-1', { takenAt: '2026-08-25T09:04:00+05:00' }, context),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('returns 404 when the dose belongs to another medication', async () => {
      const { service } = buildService({ returning: [], existingDose: { ...scheduledRow, medicationId: 'other-med' } });

      await expect(service.completeDose('user-1', 'med-1', 'dose-1', {}, context)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects actioning an ad-hoc row — it is not a slot', async () => {
      const { service } = buildService({ returning: [], existingDose: { ...scheduledRow, scheduledAt: null } });

      await expect(service.completeDose('user-1', 'med-1', 'dose-1', {}, context)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('skipDose', () => {
    it('uses the same guard as taking — both claim an unactioned slot', async () => {
      const { service, captured } = buildService({ returning: [{ ...scheduledRow, skipped: true }] });

      await service.skipDose('user-1', 'med-1', 'dose-1', { skipReason: 'held' }, context);

      expect(captured.sql).toEqual(
        expect.arrayContaining(['scheduled_at IS NOT NULL', 'taken_at IS NULL', 'skipped = false']),
      );
    });

    it('leaves takenAt null', async () => {
      const { service, captured } = buildService({ returning: [{ ...scheduledRow, skipped: true }] });

      await service.skipDose('user-1', 'med-1', 'dose-1', { skipReason: 'held' }, context);

      expect(captured.set).toMatchObject({ skipped: true, takenAt: null, taken: false });
    });
  });

  describe('recordDose routing', () => {
    it('inserts a row with a null scheduledAt for an ad-hoc dose', async () => {
      const { service } = buildService();

      const result = await service.recordDose(
        'user-1',
        'med-1',
        { isAdhoc: true, takenAt: '2026-08-25T09:04:00+05:00' },
        context,
      );

      expect(result.scheduledAt).toBeNull();
      expect(result.takenAt).not.toBeNull();
    });

    it('refuses to skip an ad-hoc dose — there is no slot to decline', async () => {
      const { service } = buildService();

      await expect(
        service.recordDose('user-1', 'med-1', { isAdhoc: true, skipped: true, skipReason: 'held' }, context),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('undoDose', () => {
    it('deletes an ad-hoc row outright', async () => {
      const { service, captured } = buildService({ existingDose: { ...scheduledRow, scheduledAt: null }, affected: 1 });

      await service.undoDose('user-1', 'med-1', 'dose-1', context);

      expect(captured.sql).toEqual(expect.arrayContaining(['scheduled_at IS NULL']));
    });

    it('reverts a scheduled dose rather than deleting it', async () => {
      const { service, captured } = buildService({
        existingDose: { ...scheduledRow, takenAt: new Date() },
        returning: [scheduledRow],
      });

      await service.undoDose('user-1', 'med-1', 'dose-1', context);

      expect(captured.set).toMatchObject({ takenAt: null, skipped: false, skipReason: null });
      expect(captured.sql).not.toContain('scheduled_at IS NULL');
    });

    it('inverts the guard: undo requires the row to BE actioned', async () => {
      const { service, captured } = buildService({
        existingDose: { ...scheduledRow, takenAt: new Date() },
        returning: [scheduledRow],
      });

      await service.undoDose('user-1', 'med-1', 'dose-1', context);

      // Without this, two concurrent undos both report success and undoing an
      // already-pending dose silently "works".
      expect(captured.sql).toEqual(expect.arrayContaining(['(taken_at IS NOT NULL OR skipped = true)']));
      expect(captured.sql).not.toContain('taken_at IS NULL');
    });

    it('returns 409 when the dose is already pending', async () => {
      const { service } = buildService({ existingDose: { ...scheduledRow, takenAt: new Date() }, returning: [] });

      await expect(service.undoDose('user-1', 'med-1', 'dose-1', context)).rejects.toBeInstanceOf(ConflictException);
    });

    it('returns 404 for a dose that does not exist', async () => {
      const { service } = buildService({ existingDose: null });

      await expect(service.undoDose('user-1', 'med-1', 'dose-1', context)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
