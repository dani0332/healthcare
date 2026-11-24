import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { isMissed } from '../medication-schedule/dose-state';
import { MedicationScheduleService } from '../medication-schedule/medication-schedule.service';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { CompleteDoseDto } from './dto/complete-dose.dto';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { DoseListQueryDto } from './dto/dose-list-query.dto';
import { DoseQueryDto } from './dto/dose-query.dto';
import { EditDoseLogDto } from './dto/edit-dose-log.dto';
import { ImportMedicationsDto } from './dto/import-medications.dto';
import { ListMedicationsQueryDto } from './dto/list-medications-query.dto';
import { RecordMedicationDoseDto } from './dto/record-medication-dose.dto';
import { SkipDoseDto } from './dto/skip-dose.dto';
import { TodayDoseQueryDto } from './dto/today-dose-query.dto';
import { UpcomingDosesQueryDto } from './dto/upcoming-doses-query.dto';
import { UpdateMedicationStatusDto } from './dto/update-medication-status.dto';
import { UpdateMedicationDto } from './dto/update-medication.dto';
import { MedicationDoseEntity } from './entities/medication-dose.entity';
import { MedicationEntity } from './entities/medication.entity';
import { getActiveFrequencies, MEDICATION_FREQUENCIES, resolveFrequency } from '../medication-schedule/medication-frequency.catalog';
import { UserEntity } from '../users/entities/user.entity';
import { mapDoseEntity } from './medication-doses.mapper';
import { parseZonedTimestamp } from './parse-zoned-timestamp';
import { mapMedicationEntity } from './medications.mapper';
import { resolveScheduleWindow } from './schedule-window';

type MedicationAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const MAX_MEDICATION_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const DEFAULT_UPCOMING_DOSE_COUNT = 10;
const DEFAULT_DOSE_PAGE_SIZE = 50;
const MAX_DOSE_PAGE_SIZE = 50;

/**
 * How far back `upcoming-doses` looks when `includeMissed` is on. Long enough to catch
 * yesterday and this morning; short enough that three-week-old misses do not crowd out
 * what is actually next under a small `count`.
 */
const MISSED_DOSE_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** A profile-wide range spans every medication at once, so it is capped harder than one medication's. */
const MAX_DOSE_LIST_RANGE_DAYS = 62;

/** A year of doses is already an unusual request; beyond that it is a mistake or a scrape. */
const MAX_DOSE_RANGE_DAYS = 366;

function sanitizeAttachmentFilename(name: string) {
  const safe = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return safe.slice(0, 180) || 'attachment';
}

function validateAttachmentFile(file: BufferedUploadFile | undefined) {
  if (!file) {
    throw new BadRequestException('Please choose a file to upload.');
  }
  if (file.size <= 0) {
    throw new BadRequestException('The selected file is empty.');
  }
  if (file.size > MAX_MEDICATION_ATTACHMENT_BYTES) {
    throw new BadRequestException('Attachment must be under 10MB.');
  }
  return file;
}

export type InteractionWarning = {
  medication1: string;
  medication2: string;
  medication1Id: string;
  medication2Id: string;
  severity: 'mild' | 'moderate' | 'severe';
  description: string;
  source: 'OpenFDA';
};

type OpenFdaNdcResult = {
  brand_name?: unknown;
  generic_name?: unknown;
};

type RxNormDrugsResponse = {
  drugGroup?: {
    conceptGroup?: Array<{
      conceptProperties?: Array<{
        name?: unknown;
      }>;
    }>;
  };
};

type OpenFdaLabelResult = {
  indications_and_usage?: unknown;
  warnings_and_cautions?: unknown;
  adverse_reactions?: unknown;
  /** The names the label is actually filed under. Used to confirm a match is the drug asked for. */
  openfda?: {
    brand_name?: unknown;
    generic_name?: unknown;
  };
};

/**
 * A medication name reduced to something comparable.
 *
 * Lowercase, punctuation to spaces, whitespace collapsed. "Vitamin-D" and "vitamin d" are
 * the same thing to a person and should be the same thing here.
 */
function comparableDrugName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Is this label actually for the drug that was asked for?
 *
 * OpenFDA's phrase search matches any label whose name *contains* the words, so asking for
 * "Magnesium" returns Esomeprazole magnesium, and "Vitamin D" returns a sunscreen whose
 * label mentions it. The names on the label have to be checked, not just the fact that a
 * search returned something.
 *
 * A trailing dosage-form word is ignored — labels are filed as "lisinopril tablets" and
 * nobody types that — but a *leading* difference is not, because that is where a different
 * drug hides: "esomeprazole magnesium" must not satisfy a search for "magnesium".
 */
function labelMatchesName(result: OpenFdaLabelResult, wanted: string) {
  const target = comparableDrugName(wanted);
  if (!target) return false;

  /*
    Brand and generic names only -- deliberately not `substance_name`.

    `substance_name` lists the active ingredients, so a combination product carries each one
    separately: the lisinopril-and-hydrochlorothiazide label has "LISINOPRIL" in that array,
    and matching on it answered a search for plain lisinopril with a two-drug product's
    indications. An ingredient match is the same mistake as the phrase search, one level
    down. Brand and generic names name the product somebody is actually holding.
  */
  const candidates = [result.openfda?.brand_name, result.openfda?.generic_name]
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value): value is string => typeof value === 'string');

  const FORM_WORDS = new Set([
    'tablet', 'tablets', 'capsule', 'capsules', 'injection', 'solution', 'suspension',
    'cream', 'ointment', 'gel', 'spray', 'syrup', 'oral', 'topical', 'delayed', 'release',
    'extended', 'er', 'xr', 'dr', 'chewable', 'film', 'coated', 'usp',
  ]);

  return candidates.some((candidate) => {
    const name = comparableDrugName(candidate);
    if (!name) return false;
    if (name === target) return true;

    // Allow only dosage-form words to trail the name we were asked about.
    if (!name.startsWith(`${target} `)) return false;
    return name
      .slice(target.length + 1)
      .split(' ')
      .every((word) => FORM_WORDS.has(word));
  });
}

function readFdaName(value: unknown) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean).join(', ');
  return '';
}

function cleanMedicationSuggestionName(value: unknown) {
  let text = readFdaName(value)
    .replace(/\s+/g, ' ')
    .replace(/\s+\(.*\)$/, (match) => (match.length > 48 ? '' : match))
    .trim();

  if (!text) return null;
  if (text.includes(',') || text.split(/\s+/).length > 8 || text.length > 90) return null;
  return text;
}

function formatMedicationSuggestion(result: OpenFdaNdcResult) {
  const brand = cleanMedicationSuggestionName(result.brand_name);
  const generic = cleanMedicationSuggestionName(result.generic_name);
  if (brand && generic && brand.toLowerCase() !== generic.toLowerCase()) {
    const combined = `${brand} (${generic})`;
    return combined.length <= 90 ? combined : brand;
  }
  return brand || generic || null;
}

function collectMedicationSuggestions(values: Array<string | null>) {
  const seen = new Set<string>();
  return values
    .filter((name): name is string => Boolean(name))
    .sort((first, second) => first.localeCompare(second, undefined, { sensitivity: 'base' }))
    .filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

function readFdaLabelText(value: unknown) {
  const text = Array.isArray(value) ? value.map((item) => String(item)).join(' ') : typeof value === 'string' ? value : '';
  return stripFdaSectionNumber(text.replace(/\s+/g, ' ').trim()).slice(0, 1000);
}

function stripFdaSectionNumber(value: string | null | undefined) {
  if (!value) return '';
  return value
    .trim()
    .replace(/^\d+\s+[A-Z][A-Z\s&,/-]+(?=\s+[A-Z][a-z]|\s+[a-z])/g, '')
    .replace(/^\d+\s+/g, '')
    .replace(/\(\s*\d+(\.\d+)?\s*\)/g, '.')
    .replace(/\d+\.\d+\s+[A-Z][a-z]+.*$/g, '')
    .replace(/\s+\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

/**
 * Clients send a catalog `key` (`twice_daily`); we store the canonical `label`
 * (`Twice daily`), so the column stays human-readable everywhere it is displayed.
 * Labels are accepted too, which keeps existing rows and older clients working.
 */
function normalizeFrequency(value: string | undefined | null) {
  const trimmed = normalizeText(value);
  if (!trimmed) {
    return null;
  }

  const frequency = resolveFrequency(trimmed);
  if (!frequency) {
    throw new BadRequestException('Please choose a frequency from the list.');
  }

  return frequency.label;
}

/**
 * Import is deliberately more forgiving than create/update: a CSV carries whatever
 * a pharmacy printed, and rejecting the row would lose the medication entirely.
 * Canonicalise when we recognise the text, keep it verbatim when we do not.
 */
function normalizeImportedFrequency(value: string | undefined | null) {
  const trimmed = normalizeText(value);
  if (!trimmed) {
    return null;
  }

  return resolveFrequency(trimmed)?.label ?? trimmed;
}

function normalizeImportField(value: string | undefined | null) {
  return value?.replace(/^[=+\-@\t\r]/, '').trim() ?? '';
}

function resolveDoseDate(value?: string | null) {
  const parsed = value ? new Date(value) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Dose time is invalid.');
  }

  return parsed;
}

function resolveDoseDay(value?: string | null) {
  return resolveDoseDate(value).toISOString().slice(0, 10);
}

/**
 * `scheduled_at` is nullable — a null marks an ad-hoc dose, and every pre-migration row
 * is one. Filtering or ordering on it alone drops all of them, so any read spanning
 * history goes through this expression instead.
 */
const DOSE_DAY_EXPRESSION = `COALESCE(dose.scheduled_at, dose.taken_at)`;

/**
 * The instant a local calendar day begins, as a `timestamptz`.
 *
 * `CAST(:day AS timestamp)` rather than `CAST(:day AS date)`, and the difference is not
 * cosmetic. Given a `date`, Postgres resolves `AT TIME ZONE` by promoting it to
 * `timestamptz` at midnight **UTC** and then *rendering* that instant in the named zone,
 * which yields a `timestamp without time zone` — for `America/New_York` that is 19:00 the
 * previous day, and comparing it against a `timestamptz` column reads it back as 19:00 UTC.
 * So the lower bound sat five hours before the day it named while the upper bound, which
 * went through `date + interval` and so was already a plain `timestamp`, landed correctly.
 * A day's window ran from 19:00 the night before to midnight local: "Today's Medications"
 * listed yesterday evening's doses, and a reader in a US zone saw a row labelled
 * "Yesterday 9:00 PM" on a list that promised today.
 *
 * With `timestamp` both bounds are wall-clock readings interpreted *in* the zone, which is
 * what a calendar day means.
 */
const dayStart = (param: string) => `CAST(:${param} AS timestamp) AT TIME ZONE :zone`;
const dayAfter = (param: string) => `(CAST(:${param} AS timestamp) + INTERVAL '1 day') AT TIME ZONE :zone`;

/**
 * Resolve the day or range a dose query asks for, in the **owner's** timezone.
 *
 * Defaulting to "today" has to happen in that zone too. Using the server's clock would put
 * a caregiver in Karachi on the wrong day for five hours either side of midnight — the
 * exact class of bug this feature exists to remove.
 */
function resolveDoseRange(query: DoseQueryDto, zone: string) {
  if (query.date && (query.startDate || query.endDate)) {
    throw new BadRequestException('Use either date, or startDate and endDate — not both.');
  }

  if (query.date) {
    return { startDate: query.date, endDate: query.date };
  }

  if (query.startDate || query.endDate) {
    if (!query.startDate || !query.endDate) {
      throw new BadRequestException('A date range needs both startDate and endDate.');
    }

    if (query.startDate > query.endDate) {
      throw new BadRequestException('startDate must not be after endDate.');
    }

    const spanDays = (Date.parse(`${query.endDate}T00:00:00Z`) - Date.parse(`${query.startDate}T00:00:00Z`)) / 86_400_000;
    if (spanDays > MAX_DOSE_RANGE_DAYS) {
      throw new BadRequestException(`A dose range can cover at most ${MAX_DOSE_RANGE_DAYS} days.`);
    }

    return { startDate: query.startDate, endDate: query.endDate };
  }

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return { startDate: today, endDate: today };
}

/** Page bounds shared by both paged reads. */
function resolvePage(query: { limit?: number; offset?: number }) {
  return {
    limit: Math.min(query.limit ?? DEFAULT_DOSE_PAGE_SIZE, MAX_DOSE_PAGE_SIZE),
    offset: query.offset ?? 0,
  };
}

/**
 * `start` and `end` are required here, unlike the per-medication endpoint's optional dates:
 * this one spans every medication on a profile, and unbounded it is a full scan.
 */
function resolveDoseListRange(query: DoseListQueryDto) {
  if (query.start > query.end) {
    throw new BadRequestException('start must not be after end.');
  }

  const spanDays = (Date.parse(`${query.end}T00:00:00Z`) - Date.parse(`${query.start}T00:00:00Z`)) / 86_400_000;
  if (spanDays > MAX_DOSE_LIST_RANGE_DAYS) {
    throw new BadRequestException(`A dose range can cover at most ${MAX_DOSE_LIST_RANGE_DAYS} days.`);
  }

  return { start: query.start, end: query.end };
}

/**
 * Turn a `RETURNING *` row back into something shaped like the entity.
 *
 * `QueryBuilder.update().returning('*')` hands back **driver rows**, keyed by column name —
 * `taken_at`, `scheduled_at`, `logged_by` — not by entity property. TypeORM does not map
 * them, so casting the result to `MedicationDoseEntity` compiled cleanly and produced an
 * object whose every camelCase field was `undefined`. Recording a dose answered with
 * `scheduledAt: null, takenAt: null`: a dose that had just been marked taken, described
 * back to the caller as neither scheduled nor taken.
 *
 * Nothing rendered that response directly, which is why it went unnoticed — but it is the
 * documented shape of the endpoint, and the next client to trust it would have shown the
 * dose as still outstanding the instant somebody took it.
 */
function hydrateDoseRow(row: Record<string, unknown>): MedicationDoseEntity {
  const instant = (value: unknown) => (value ? new Date(value as string) : null);

  return {
    ...(row as unknown as MedicationDoseEntity),
    id: row.id as string,
    medicationId: row.medication_id as string,
    profileId: row.profile_id as string,
    scheduledAt: instant(row.scheduled_at),
    takenAt: instant(row.taken_at),
    taken: Boolean(row.taken),
    skipped: Boolean(row.skipped),
    skipReason: (row.skip_reason as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    loggedById: (row.logged_by as string | null) ?? null,
    createdAt: instant(row.created_at) as Date,
    updatedAt: instant(row.updated_at) as Date,
  };
}

/** Comparable form of a nullable instant, so `Date` identity never stands in for equality. */
function instantOf(value: Date | null) {
  return value?.getTime() ?? null;
}

function extractInteractionText(result: { drug_interactions?: string[] | string } | undefined): string {
  const raw = result?.drug_interactions;
  if (raw == null) return '';
  if (Array.isArray(raw)) return raw.map((item) => String(item).trim()).filter(Boolean).join('\n\n');
  return String(raw).trim();
}

function classifySeverity(text: string): InteractionWarning['severity'] {
  const severe = /\b(serious|severe|fatal|contraindicated|avoid|death)\b/i;
  const moderate = /\b(caution|monitor|increase|decrease|reduce|adjust)\b/i;
  if (severe.test(text)) return 'severe';
  if (moderate.test(text)) return 'moderate';
  return 'mild';
}

/**
 * The words worth searching a drug label for, given what somebody typed.
 *
 * People enter medications the way the bottle reads — "Aspirin 81mg", "Warfarin Sodium 5 mg
 * tablet". A label's interactions section names the ingredient, so searching it for the whole
 * string finds nothing and the warning never fires. That is exactly why warfarin and aspirin
 * produced no alert: the FDA label for warfarin does name aspirin, but not as "Aspirin 81mg".
 *
 * So the strength, the unit and the dose form are stripped and what remains is the
 * ingredient. Matching stays on word boundaries, so "ace" cannot match inside
 * "acetaminophen".
 */
const DOSE_FORM_WORDS = new Set([
  'tablet', 'tablets', 'capsule', 'capsules', 'caplet', 'caplets', 'pill', 'pills',
  'injection', 'solution', 'suspension', 'syrup', 'cream', 'ointment', 'gel', 'patch',
  'patches', 'drops', 'spray', 'inhaler', 'suppository', 'powder', 'liquid',
  'er', 'xr', 'sr', 'cr', 'dr', 'la', 'odt',
  'hcl', 'hydrochloride', 'sodium', 'potassium', 'calcium', 'sulfate', 'succinate',
  'tartrate', 'maleate', 'citrate', 'besylate', 'mesylate',
  'oral', 'daily', 'mg', 'mcg', 'ml', 'iu', 'unit', 'units',
]);

export function medicationSearchTerms(drugName: string): string[] {
  const words = drugName
    .toLowerCase()
    // Strength and unit arrive as one token as often as two — "81mg" and "81 mg" both.
    .replace(/\d+(?:[.,]\d+)?\s*(?:mg|mcg|ml|g|iu|%)?/g, ' ')
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((word) => word.trim())
    .filter((word) => word.length >= 3 && !DOSE_FORM_WORDS.has(word));

  return Array.from(new Set(words));
}

function nameAppearsInText(haystackLower: string, drugName: string) {
  const terms = medicationSearchTerms(drugName);
  if (terms.length === 0) return false;

  // Any ingredient word is enough: a combination product entered as "Aspirin Dipyridamole"
  // should still match a label that only discusses aspirin.
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(haystackLower);
  });
}

function pairKey(first: string, second: string) {
  return first < second ? `${first}::${second}` : `${second}::${first}`;
}

@Injectable()
export class MedicationsService {
  constructor(
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(MedicationDoseEntity)
    private readonly medicationDoseRepository: Repository<MedicationDoseEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    // Only to put a name beside a dose somebody logged. The read paths join the relation;
    // a write holds the id alone, and `loggedBy` would otherwise be the one field missing
    // from the response to the very action that set it.
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly profilesService: ProfilesService,
    private readonly storageService: S3StorageService,
    private readonly medicationScheduleService: MedicationScheduleService,
    private readonly entitlementsService: EntitlementsService,
  ) {}

  async listMedications(ownerId: string, query: ListMedicationsQueryDto, context: MedicationAuditContext) {
    const accessibleProfile = query.profileId ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'medications.view') : null;
    const builder = this.medicationRepository
      .createQueryBuilder('medication')
      .leftJoinAndSelect('medication.profile', 'profile')
      .where(accessibleProfile ? 'medication.profileId = :profileId' : 'profile.ownerId = :ownerId', accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId })
      .andWhere('medication.deletedAt IS NULL');

    if (typeof query.isActive === 'boolean') {
      builder.andWhere('medication.isActive = :isActive', { isActive: query.isActive });
    }

    const medications = await builder
      .orderBy('medication.isActive', 'DESC')
      .addOrderBy('medication.refillDate', 'ASC', 'NULLS LAST')
      .addOrderBy('medication.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'list_medications',
      resourceType: 'medication',
      profileId: query.profileId ?? null,
      metadata: {
        count: medications.length,
        filteredByActive: typeof query.isActive === 'boolean' ? query.isActive : 'all',
      },
    });

    return medications.map((medication) => mapMedicationEntity(medication, this.storageService));
  }

  async getMedication(ownerId: string, medicationId: string, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);

    await this.logAudit(context, {
      action: 'view_medication',
      resourceType: 'medication',
      resourceId: medication.id,
      profileId: medication.profileId,
    });

    const zone = await this.medicationScheduleService.resolveOwnerTimezone(medication);
    const doseRows = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .leftJoin('dose.medication', 'medication')
      .addSelect(['medication.name', 'medication.frequency', 'medication.dosage'])
      .leftJoin('dose.loggedBy', 'loggedBy')
      .addSelect(['loggedBy.id', 'loggedBy.fullName'])
      .where('dose.medicationId = :medicationId', { medicationId: medication.id })
      // From the start of yesterday in the owner's zone, onwards.
      .andWhere(
        `${DOSE_DAY_EXPRESSION} >= (CAST((now() AT TIME ZONE :zone) AS date) - INTERVAL '1 day') AT TIME ZONE :zone`,
        { zone },
      )
      .orderBy('dose.scheduled_at', 'DESC')
      .addOrderBy('dose.id', 'DESC')
      .take(10)
      .getMany();

    const now = new Date();
    return {
      ...mapMedicationEntity(medication, this.storageService),
      doses: doseRows.map((dose) => mapDoseEntity(dose, zone, now)),
    };
  }

  async createMedication(ownerId: string, dto: CreateMedicationDto, context: MedicationAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'medications.add');
    await this.entitlementsService.assertCanAddMedication(dto.profileId);

    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Please enter a medication name.');
    }

    const medication = this.medicationRepository.create({
      profileId: dto.profileId,
      name,
      dosage: normalizeText(dto.dosage),
      frequency: normalizeFrequency(dto.frequency),
      prescribingDoctor: normalizeText(dto.prescribingDoctor),
      pharmacy: normalizeText(dto.pharmacy),
      refillDate: normalizeText(dto.refillDate),
      refillsRemaining: dto.refillsRemaining ?? null,
      prescriptionNumber: normalizeText(dto.prescriptionNumber),
      uses: normalizeText(dto.uses),
      sideEffects: normalizeText(dto.sideEffects),
      notes: normalizeText(dto.notes),
      isActive: dto.isActive ?? true,
      needsReview: dto.needsReview ?? false,
    });

    // A bare (offsetless) startAt/endAt is interpreted in the caller's own zone, same as
    // upcoming-doses — falling back to UTC when they haven't set `users.timezone`.
    const callerZone = await this.medicationScheduleService.resolveUserTimezone(ownerId);
    const window = resolveScheduleWindow(dto, { startAt: null, endAt: null }, medication.frequency, callerZone);
    medication.startAt = window.startAt;
    medication.endAt = window.endAt;

    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    const dosesScheduled = await this.medicationScheduleService.generateSchedule(hydrated);

    await this.logAudit(context, {
      action: 'create_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        isActive: hydrated.isActive,
        dosesScheduled,
      },
    });

    return mapMedicationEntity(hydrated, this.storageService);
  }

  async updateMedication(ownerId: string, medicationId: string, dto: UpdateMedicationDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const originalFrequency = medication.frequency;
    const originalIsActive = medication.isActive;
    const originalStartAt = medication.startAt;
    const originalEndAt = medication.endAt;

    if (dto.profileId && dto.profileId !== medication.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'medications.edit');
      medication.profileId = dto.profileId;
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Please enter a medication name.');
      }
      medication.name = name;
      const details = await this.getMedicationDetails(name);
      if (details) {
        medication.uses = normalizeText(details.uses);
        medication.sideEffects = normalizeText(details.sideEffects);
      }
    }

    if (dto.dosage !== undefined) {
      medication.dosage = normalizeText(dto.dosage);
    }

    if (dto.frequency !== undefined) {
      medication.frequency = normalizeFrequency(dto.frequency);
    }

    if (dto.prescribingDoctor !== undefined) {
      medication.prescribingDoctor = normalizeText(dto.prescribingDoctor);
    }

    if (dto.pharmacy !== undefined) {
      medication.pharmacy = normalizeText(dto.pharmacy);
    }

    if (dto.refillDate !== undefined) {
      medication.refillDate = normalizeText(dto.refillDate);
    }

    if (dto.refillsRemaining !== undefined) {
      medication.refillsRemaining = dto.refillsRemaining;
    }

    if (dto.prescriptionNumber !== undefined) {
      medication.prescriptionNumber = normalizeText(dto.prescriptionNumber);
    }

    if (dto.notes !== undefined) {
      medication.notes = normalizeText(dto.notes);
    }

    if (dto.isActive !== undefined) {
      medication.isActive = dto.isActive;
    }

    if (dto.needsReview !== undefined) {
      medication.needsReview = dto.needsReview;
    }

    // Captured before the save, because deciding which schedule operation to run means
    // comparing what changed — and after `save()` there is nothing left to compare against.
    const previous = {
      frequency: originalFrequency,
      isActive: originalIsActive,
      startAt: originalStartAt,
      endAt: originalEndAt,
    };

    // Same bare-timestamp handling as create: resolved against the caller's own zone.
    const callerZone = await this.medicationScheduleService.resolveUserTimezone(ownerId);
    const window = resolveScheduleWindow(dto, { startAt: medication.startAt, endAt: medication.endAt }, medication.frequency, callerZone);
    medication.startAt = window.startAt;
    medication.endAt = window.endAt;

    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    const dosesScheduled = await this.applyScheduleChange(hydrated, previous);

    await this.logAudit(context, {
      action: 'update_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        isActive: hydrated.isActive,
      },
    });

    return mapMedicationEntity(hydrated, this.storageService);
  }

  async uploadMedicationAttachment(ownerId: string, medicationId: string, file: BufferedUploadFile | undefined, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const uploadFile = validateAttachmentFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Medication attachment storage is not configured.');
    }

    if (medication.attachmentKey) {
      await this.storageService.destroyRawFile(medication.attachmentKey);
    }

    const originalname = sanitizeAttachmentFilename(uploadFile.originalname);
    const upload = await this.storageService.uploadPrivateRawFile(
      { ...uploadFile, originalname },
      `${ownerId}/${medication.profileId}/medications`,
      `medication-${medication.id}`,
    );

    medication.attachmentKey = upload.publicId;
    medication.attachmentFilename = originalname;
    medication.attachmentMimeType = uploadFile.mimetype || 'application/octet-stream';
    medication.attachmentSize = String(upload.bytes ?? uploadFile.size);

    const saved = await this.medicationRepository.save(medication);

    await this.logAudit(context, {
      action: 'upload_medication_attachment',
      resourceType: 'medication',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { filename: originalname, bytes: upload.bytes ?? uploadFile.size },
    });

    return mapMedicationEntity(saved, this.storageService);
  }

  async importMedications(ownerId: string, dto: ImportMedicationsDto, context: MedicationAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'medications.add');

    const rows = dto.medications
      .map((item) => ({
        profileId: dto.profileId,
        name: normalizeImportField(item.name),
        dosage: normalizeImportField(item.dosage),
        frequency: normalizeImportField(item.frequency),
        prescribingDoctor: normalizeImportField(item.prescribingDoctor),
        pharmacy: normalizeImportField(item.pharmacy),
        refillDate: normalizeImportField(item.refillDate),
        refillsRemaining: item.refillsRemaining ?? null,
        prescriptionNumber: normalizeImportField(item.prescriptionNumber),
        uses: normalizeImportField(item.uses),
        sideEffects: normalizeImportField(item.sideEffects),
        notes: normalizeImportField(item.notes),
        needsReview: item.needsReview ?? false,
        isActive: item.isActive ?? true,
      }))
      .filter((item) => item.name);

    if (rows.length === 0) {
      throw new BadRequestException('No valid medications were supplied for import.');
    }

    const existing = await this.medicationRepository.find({
      where: {
        profileId: dto.profileId,
        deletedAt: IsNull(),
      },
      select: {
        id: true,
        name: true,
      },
    });

    const existingNames = new Set(existing.map((item) => item.name.trim().toLowerCase()));
    const seenNames = new Set(existingNames);
    const importable = rows.filter((item) => {
      const normalizedName = item.name.toLowerCase();
      if (seenNames.has(normalizedName)) {
        return false;
      }
      seenNames.add(normalizedName);
      return true;
    });

    if (importable.length === 0) {
      return { imported: 0, skippedDuplicates: rows.length, firstNeedsReviewMedicationId: null };
    }

    const created = await this.medicationRepository.save(
      importable.map((item) =>
        this.medicationRepository.create({
          profileId: dto.profileId,
          name: item.name,
          dosage: normalizeText(item.dosage),
          frequency: normalizeImportedFrequency(item.frequency),
          prescribingDoctor: normalizeText(item.prescribingDoctor),
          pharmacy: normalizeText(item.pharmacy),
          refillDate: normalizeText(item.refillDate),
          refillsRemaining: item.refillsRemaining,
          prescriptionNumber: normalizeText(item.prescriptionNumber),
          uses: normalizeText(item.uses),
          sideEffects: normalizeText(item.sideEffects),
          notes: item.needsReview ? `[Needs review] ${item.notes}`.trim() : normalizeText(item.notes),
          isActive: item.isActive,
          needsReview: item.needsReview,
        }),
      ),
    );

    const firstNeedsReviewMedicationId =
      created.find((item) => item.needsReview)?.id ?? null;

    await this.logAudit(context, {
      action: 'import_medications',
      resourceType: 'medication',
      profileId: dto.profileId,
      metadata: {
        imported: created.length,
        skippedDuplicates: rows.length - created.length,
      },
    });

    return {
      imported: created.length,
      skippedDuplicates: rows.length - created.length,
      firstNeedsReviewMedicationId,
    };
  }

  async updateMedicationStatus(ownerId: string, medicationId: string, dto: UpdateMedicationStatusDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const wasActive = medication.isActive;
    medication.isActive = dto.isActive;
    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    // Deactivating clears what has not happened yet; reactivating rebuilds it. Taken,
    // skipped, and past doses are untouched either way — the history of a paused
    // medication is still the history.
    if (wasActive && !dto.isActive) {
      await this.medicationScheduleService.clearFutureSchedule(hydrated.id, 'medication_deactivated');
    } else if (!wasActive && dto.isActive) {
      await this.medicationScheduleService.generateSchedule(hydrated, new Date());
    }

    await this.logAudit(context, {
      action: dto.isActive ? 'activate_medication' : 'deactivate_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
      },
    });

    return mapMedicationEntity(hydrated);
  }

  /**
   * Picks the schedule operation an edit implies. The distinction that matters is whether
   * the slot *times* moved or only the window's edges did:
   *
   * - times moved (frequency, start, or a reactivation) → destructive rebuild
   * - end pushed out → append only, so ids on still-valid future rows are not churned
   * - end pulled in → rebuild the future window, since rows now fall outside it
   *
   * Churning ids matters because the frontend holds `medicationDoseId` to action a slot;
   * regenerating rows the caregiver is currently looking at invalidates them underneath.
   */
  private async applyScheduleChange(
    medication: MedicationEntity,
    previous: { frequency: string | null; isActive: boolean; startAt: Date | null; endAt: Date | null },
  ): Promise<number> {
    const timesMoved =
      medication.frequency !== previous.frequency ||
      instantOf(medication.startAt) !== instantOf(previous.startAt) ||
      (medication.isActive && !previous.isActive);

    if (!medication.isActive) {
      if (previous.isActive) {
        await this.medicationScheduleService.clearFutureSchedule(medication.id, 'medication_deactivated');
      }
      return 0;
    }

    if (timesMoved) {
      return this.medicationScheduleService.regenerateSchedule(medication);
    }

    const endMoved = instantOf(medication.endAt) !== instantOf(previous.endAt);
    if (!endMoved) {
      return 0;
    }

    if (medication.endAt === null) {
      return this.medicationScheduleService.clearFutureSchedule(medication.id, 'schedule_cleared');
    }

    if (previous.endAt !== null && medication.endAt.getTime() < previous.endAt.getTime()) {
      await this.medicationScheduleService.clearFutureSchedule(medication.id, 'schedule_shortened');
    }

    return this.medicationScheduleService.extendSchedule(medication, medication.endAt);
  }

  async deleteMedication(ownerId: string, medicationId: string, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId, 'medications.delete');
    await this.medicationScheduleService.clearFutureSchedule(medication.id, 'medication_deleted');
    await this.medicationRepository.softDelete(medication.id);

    await this.logAudit(context, {
      action: 'delete_medication',
      resourceType: 'medication',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: {
        name: medication.name,
      },
    });

    return { message: 'Medication deleted successfully.' };
  }

  async getTodayDoseCount(ownerId: string, medicationId: string, query: TodayDoseQueryDto, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    const scheduledDate = resolveDoseDay(query.date);

    const count = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .where('dose.medicationId = :medicationId', { medicationId: medication.id })
      .andWhere('dose.takenAt IS NOT NULL')
      .andWhere(`(${DOSE_DAY_EXPRESSION} AT TIME ZONE 'UTC')::date = :scheduledDate`, { scheduledDate })
      .getCount();

    await this.logAudit(context, {
      action: 'view_today_dose_count',
      // Deliberately left on UTC days. The endpoint is deprecated and its only purpose was
      // feeding a client-side daily cap that no longer exists now doses are pre-scheduled;
      // giving it timezone-correct boundaries would be work spent on something being removed.
      resourceType: 'dose',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: { count, scheduledDate },
    });

    return { count };
  }

  /**
   * One medication's doses for a day or a range — **every state**, not just taken ones,
   * which is what makes it usable as the slot picker for recording a dose.
   *
   * Renamed from `getTodayDoses`; it is no longer limited to today.
   */
  async getDoses(ownerId: string, medicationId: string, query: DoseQueryDto, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    const zone = await this.medicationScheduleService.resolveOwnerTimezone(medication);
    const { startDate, endDate } = resolveDoseRange(query, zone);
    const { limit, offset } = resolvePage(query);

    const rows = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .leftJoin('dose.medication', 'medication')
      .addSelect(['medication.name', 'medication.frequency', 'medication.dosage'])
      .leftJoin('dose.loggedBy', 'loggedBy')
      .addSelect(['loggedBy.id', 'loggedBy.fullName'])
      .where('dose.medicationId = :medicationId', { medicationId: medication.id })
      // The COALESCE is load-bearing: filtering on `scheduled_at` alone drops every legacy
      // and ad-hoc row, and the endpoint silently appears to have lost history.
      .andWhere(`${DOSE_DAY_EXPRESSION} >= ${dayStart('startDate')}`, { startDate, zone })
      .andWhere(`${DOSE_DAY_EXPRESSION} < ${dayAfter('endDate')}`, { endDate, zone })
      .orderBy(DOSE_DAY_EXPRESSION, 'ASC')
      // Two medications dosing at 09:00 produce identical timestamps, so the day expression
      // alone is a non-deterministic order — and offset paging over one repeats or drops
      // rows at the page boundary.
      .addOrderBy('dose.id', 'ASC')
      // `offset`/`limit`, not `skip`/`take`: with a join those switch TypeORM to its
      // distinct-ids path, which re-parses every ORDER BY term as `alias.property` and chokes
      // on the COALESCE above. Safe here — the join is many-to-one, so there are no duplicate
      // rows for a distinct pass to collapse.
      .offset(offset)
      .limit(limit + 1)
      .getMany();

    await this.logAudit(context, {
      action: 'view_medication_doses',
      resourceType: 'dose',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: { count: Math.min(rows.length, limit), startDate, endDate, zone, offset },
    });

    return this.buildDosePage(rows, limit, zone);
  }

  /**
   * One profile's doses across every medication. Replaces `dose-history`.
   *
   * **Inactive medications are excluded here but not from `getDoses`.** This is a working
   * list of current medications and discontinued ones crowd it; the per-medication view is
   * a history the caregiver navigated to deliberately. The cost is that adherence computed
   * from this endpoint omits discontinued medications, so a past month's number can shift
   * when someone stops a drug today.
   */
  async listProfileDoses(ownerId: string, query: DoseListQueryDto, context: MedicationAuditContext) {
    const profile = await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'medications.view');
    const zone = await this.medicationScheduleService.resolveProfileTimezone(profile.id);
    const { start, end } = resolveDoseListRange(query);
    const { limit, offset } = resolvePage(query);

    const rows = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .innerJoin('dose.medication', 'medication')
      .addSelect(['medication.name', 'medication.frequency', 'medication.dosage'])
      .leftJoin('dose.loggedBy', 'loggedBy')
      .addSelect(['loggedBy.id', 'loggedBy.fullName'])
      .where('dose.profileId = :profileId', { profileId: profile.id })
      .andWhere('medication.deletedAt IS NULL')
      .andWhere('medication.isActive = true')
      .andWhere(`${DOSE_DAY_EXPRESSION} >= ${dayStart('start')}`, { start, zone })
      .andWhere(`${DOSE_DAY_EXPRESSION} < ${dayAfter('end')}`, { end, zone })
      // Newest first, so "show more" appends older rows.
      .orderBy(DOSE_DAY_EXPRESSION, 'DESC')
      .addOrderBy('dose.id', 'DESC')
      // `offset`/`limit`, not `skip`/`take`: with a join those switch TypeORM to its
      // distinct-ids path, which re-parses every ORDER BY term as `alias.property` and chokes
      // on the COALESCE above. Safe here — the join is many-to-one, so there are no duplicate
      // rows for a distinct pass to collapse.
      .offset(offset)
      .limit(limit + 1)
      .getMany();

    await this.logAudit(context, {
      action: 'view_profile_doses',
      resourceType: 'dose',
      profileId: profile.id,
      metadata: { count: Math.min(rows.length, limit), start, end, zone, offset },
    });

    return this.buildDosePage(rows, limit, zone);
  }

  /**
   * Trim the sentinel row and report whether it existed.
   *
   * Every paged read fetches `limit + 1` and returns `limit`. A total count would need a
   * second `COUNT` on every page, and a "show more" button does not need one.
   */
  private buildDosePage(rows: MedicationDoseEntity[], limit: number, zone: string) {
    const hasMore = rows.length > limit;
    const now = new Date();

    return {
      doses: rows.slice(0, limit).map((dose) => mapDoseEntity(dose, zone, now)),
      hasMore,
      /**
       * The zone the day boundaries were resolved in — the care profile owner's.
       *
       * The dashboard has to decide which of these rows belong to "today", and it was doing
       * it against the *reader's* browser zone. Two caregivers in different countries then
       * disagreed about which doses were today's, on the same profile, looking at the same
       * data. Naming the zone here is what lets every client answer that question the way
       * the server just did.
       */
      timezone: zone,
    };
  }

  /**
   * The next N doses for the selected profile, across its medications.
   *
   * Access follows `listMedications` exactly ([:441]): an explicit `profileId` is checked
   * with `requireAccessibleProfileEntity`, and omitting it falls back to every profile the
   * caller owns. That two-branch `where` is why no bulk profile-access primitive is needed.
   */
  async getUpcomingDoses(ownerId: string, query: UpcomingDosesQueryDto, context: MedicationAuditContext) {
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'medications.view')
      : null;

    const includeMissed = query.includeMissed ?? true;

    // A bare (offsetless) `from`/`until` is interpreted as wall-clock time in the caller's
    // own zone — not the profile's — falling back to UTC when they haven't set one.
    const callerZone = await this.medicationScheduleService.resolveUserTimezone(ownerId);

    // The lower bound is *always* applied. Applying it only when missed doses were excluded
    // left the default path unbounded below — and with `ORDER BY scheduled_at ASC LIMIT n`,
    // asking for 6 upcoming doses returned the 6 oldest unactioned doses in the medication's
    // history. The further behind a caregiver fell, the less the tile said about what was next.
    //
    // `includeMissed` decides *where* the bound sits, not whether there is one.
    const from = query.from
      ? parseZonedTimestamp(query.from, callerZone, 'from')
      : new Date(Date.now() - (includeMissed ? MISSED_DOSE_LOOKBACK_MS : 0));

    const builder = this.medicationDoseRepository
      .createQueryBuilder('dose')
      .innerJoin('dose.medication', 'medication')
      .addSelect(['medication.name', 'medication.frequency', 'medication.dosage'])
      .innerJoin('medication.profile', 'profile')
      .where(accessibleProfile ? 'dose.profileId = :profileId' : 'profile.ownerId = :ownerId', accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId })
      .andWhere('medication.deletedAt IS NULL')
      .andWhere('medication.isActive = true')
      // Unactioned only. An ad-hoc row has a null `scheduled_at` and is excluded for free.
      .andWhere('dose.scheduledAt IS NOT NULL')
      .andWhere('dose.takenAt IS NULL')
      .andWhere('dose.skipped = false');

    builder.andWhere('dose.scheduledAt >= :from', { from });

    if (query.until) {
      builder.andWhere('dose.scheduledAt <= :until', { until: parseZonedTimestamp(query.until, callerZone, 'until') });
    }

    const doses = await builder
      .orderBy('dose.scheduledAt', 'ASC')
      // Identical timestamps across medications make the sort non-deterministic without it.
      .addOrderBy('dose.id', 'ASC')
      .take(query.count ?? DEFAULT_UPCOMING_DOSE_COUNT)
      .getMany();

    // One zone per request: an explicit profile resolves its owner's, and the fallback
    // branch returns only profiles this caller owns, so their own zone is the owner's.
    const zone = accessibleProfile
      ? await this.medicationScheduleService.resolveProfileTimezone(accessibleProfile.id)
      : await this.medicationScheduleService.resolveUserTimezone(ownerId);

    await this.logAudit(context, {
      action: 'view_upcoming_doses',
      resourceType: 'dose',
      profileId: query.profileId ?? null,
      metadata: { count: doses.length, includeMissed },
    });

    const now = new Date();
    return { doses: doses.map((dose) => mapDoseEntity(dose, zone, now)) };
  }

  listFrequencies() {
    // The live catalog, so an admin edit shows up in the picker immediately.
    return { frequencies: getActiveFrequencies() };
  }

  async searchMedicationNames(rawQuery: string) {
    const query = rawQuery.trim().replace(/\s+/g, ' ');
    if (query.length < 1) return { suggestions: [] };

    try {
      const rxNormUrl = `https://rxnav.nlm.nih.gov/REST/drugs.json?name=${encodeURIComponent(query)}`;
      const rxNormResponse = await fetch(rxNormUrl, {
        headers: { 'User-Agent': 'Welluna/1.0' },
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      });
      if (rxNormResponse.ok) {
        const body = (await rxNormResponse.json()) as RxNormDrugsResponse;
        const rxNormSuggestions = collectMedicationSuggestions(
          (body.drugGroup?.conceptGroup ?? []).flatMap((group) =>
            (group.conceptProperties ?? []).map((item) => cleanMedicationSuggestionName(item.name)),
          ),
        );
        if (rxNormSuggestions.length > 0) {
          return { suggestions: rxNormSuggestions };
        }
      }
    } catch {
      // Fall back to OpenFDA below. Local entry still works if both services are unavailable.
    }

    const fetchResults = async (field: 'brand_name' | 'generic_name') => {
      try {
        const search = `${field}:${query}*`;
        const url = `https://api.fda.gov/drug/ndc.json?search=${encodeURIComponent(search)}&limit=8`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Welluna/1.0' },
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (!response.ok) return [];
        const body = (await response.json()) as { results?: OpenFdaNdcResult[] };
        return Array.isArray(body.results) ? body.results : [];
      } catch {
        return [];
      }
    };

    const [brandResults, genericResults] = await Promise.all([
      fetchResults('brand_name'),
      fetchResults('generic_name'),
    ]);
    const suggestions = collectMedicationSuggestions([...brandResults, ...genericResults].map(formatMedicationSuggestion));

    return { suggestions };
  }

  async getMedicationDetails(rawName: string): Promise<{ uses: string; sideEffects: string } | null> {
    const name = rawName.trim().replace(/\s*\([^)]*\)\s*$/, '').replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) return null;

    const exactName = name.replace(/:/g, ' ');
    const searches = [
      `openfda.brand_name:"${exactName}"`,
      `openfda.generic_name:"${exactName}"`,
    ];

    for (const search of searches) {
      try {
        /*
          Several results, not one, and then check the names on each.

          A phrase search is not an exact match: OpenFDA returns any label whose brand or
          generic name contains those words. Taking the first result meant "Magnesium"
          answered with Esomeprazole magnesium's indications, "Calcium" with a phosphate
          binder prescribed in end-stage renal disease, "Vitamin D" with a sunscreen, and
          plain "Lisinopril" with the lisinopril-and-hydrochlorothiazide combination. In a
          medication app that is not a cosmetic mismatch -- it is the wrong drug's uses and
          warnings shown against the one somebody is actually taking.

          Asking for a handful and keeping the first whose own name matches turns that into
          "no information", which is the honest answer and is what the form already handles.
        */
        const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(search)}&limit=10`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Welluna/1.0' },
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (!response.ok) continue;

        const body = (await response.json()) as { results?: OpenFdaLabelResult[] };
        const results = body.results ?? [];

        for (const result of results) {
          if (!labelMatchesName(result, name)) continue;

          const uses = readFdaLabelText(result.indications_and_usage);
          const sideEffects = readFdaLabelText(result.warnings_and_cautions) || readFdaLabelText(result.adverse_reactions);
          if (uses || sideEffects) return { uses, sideEffects };
        }
      } catch {
        // OpenFDA is optional; callers retain manual entry when it is unavailable.
      }
    }

    return null;
  }

  async checkInteractions(
    ownerId: string,
    medications: Array<{ id?: string; name?: string }>,
    context: MedicationAuditContext,
  ): Promise<{ interactions: InteractionWarning[] }> {
    const requested = medications
      .slice(0, 8)
      .map((medication) => ({
        id: medication.id?.trim() ?? '',
        name: medication.name?.trim() ?? '',
      }))
      .filter((medication) => medication.id && medication.name);

    if (requested.length < 2) {
      return { interactions: [] };
    }

    const owned = await this.medicationRepository.find({
      where: requested.map((medication) => ({ id: medication.id, deletedAt: IsNull(), profile: { ownerId } })),
      relations: { profile: true },
      select: { id: true, name: true, profileId: true },
    });
    const ownedById = new Map(owned.map((medication) => [medication.id, medication]));
    const list = requested.filter((medication) => ownedById.has(medication.id));
    const warnings: InteractionWarning[] = [];
    const seenPairs = new Set<string>();

    for (const medication of list) {
      const interactionText = await this.fetchOpenFdaInteractionText(medication.name);
      if (!interactionText) continue;

      const lower = interactionText.toLowerCase();
      for (const other of list) {
        if (other.id === medication.id || !nameAppearsInText(lower, other.name)) continue;
        const key = pairKey(medication.id, other.id);
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);

        const [first, second] =
          medication.name.localeCompare(other.name, undefined, { sensitivity: 'base' }) <= 0
            ? [medication, other]
            : [other, medication];

        warnings.push({
          medication1: first.name,
          medication2: second.name,
          medication1Id: first.id,
          medication2Id: second.id,
          severity: classifySeverity(interactionText),
          description: interactionText,
          source: 'OpenFDA',
        });
      }
    }

    await this.logAudit(context, {
      action: 'check_medication_interactions',
      resourceType: 'medication',
      metadata: { checkedCount: list.length, warningCount: warnings.length },
    });

    return { interactions: warnings };
  }

  /**
   * Record a dose. Two branches, chosen by the caller rather than inferred:
   *
   * - `medicationDoseId` → **update** that slot, taken or skipped
   * - `isAdhoc: true` → **insert** a row with `scheduled_at = NULL`
   *
   * Exactly one, enforced by the DTO. There is no timestamp matching and no nearest-slot
   * guessing: if the caller does not say which dose they mean, the server does not choose
   * for them.
   */
  async recordDose(ownerId: string, medicationId: string, dto: RecordMedicationDoseDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId, 'medications.add');

    if (dto.isAdhoc) {
      return this.insertAdhocDose(medication, dto, context);
    }

    return dto.skipped
      ? this.skipDose(ownerId, medicationId, dto.medicationDoseId!, { skipReason: dto.skipReason }, context, medication)
      : this.completeDose(
          ownerId,
          medicationId,
          dto.medicationDoseId!,
          { takenAt: dto.takenAt, notes: dto.notes },
          context,
          medication,
        );
  }

  /**
   * Mark a scheduled dose taken.
   *
   * `medication` is passed in when the caller has already authorized — `recordDose` routes
   * here after its own `requireWritableMedication`, and re-running it would be a second
   * round trip for the same answer.
   */
  async completeDose(
    ownerId: string,
    medicationId: string,
    doseId: string,
    dto: CompleteDoseDto,
    context: MedicationAuditContext,
    authorized?: MedicationEntity,
  ) {
    const medication = authorized ?? (await this.requireWritableMedication(ownerId, medicationId, 'medications.add'));
    const takenAt = resolveDoseDate(dto.takenAt);

    const claimed = await this.claimUnactionedSlot(doseId, medication, {
      takenAt,
      taken: true,
      notes: normalizeText(dto.notes),
      loggedById: context.userId,
    });

    await this.logAudit(context, {
      action: 'complete_dose',
      resourceType: 'dose',
      resourceId: claimed.id,
      profileId: medication.profileId,
      metadata: { medicationId: medication.id, takenAt: takenAt.toISOString() },
    });

    return this.mapWrittenDose(claimed, medication);
  }

  /**
   * Decline a scheduled dose, with a reason.
   *
   * `taken_at` stays null — a skipped dose was never taken, and conflating the two would
   * make declining on doctor's orders read exactly like forgetting.
   */
  async skipDose(
    ownerId: string,
    medicationId: string,
    doseId: string,
    dto: SkipDoseDto,
    context: MedicationAuditContext,
    authorized?: MedicationEntity,
  ) {
    const medication = authorized ?? (await this.requireWritableMedication(ownerId, medicationId, 'medications.add'));

    const claimed = await this.claimUnactionedSlot(doseId, medication, {
      skipped: true,
      skipReason: normalizeText(dto.skipReason),
      taken: false,
      takenAt: null,
      loggedById: context.userId,
    });

    await this.logAudit(context, {
      action: 'skip_dose',
      resourceType: 'dose',
      resourceId: claimed.id,
      profileId: medication.profileId,
      metadata: { medicationId: medication.id, skipReason: claimed.skipReason },
    });

    return this.mapWrittenDose(claimed, medication);
  }

  /**
   * Claim an unactioned slot with a conditional `UPDATE`.
   *
   * The guard lives in the `WHERE`, not in a preceding `SELECT`: two caregivers on one
   * profile can action the same slot in the same moment, and a read-then-write lets the
   * second silently overwrite the first. Zero affected rows means someone else got there —
   * a **409**, not a 404, because the row exists and only its state moved. A 404 would send
   * the client hunting for a dose sitting right in front of them.
   *
   * Same claim pattern as [appointment-reminder.service.ts:148-162].
   */
  private async claimUnactionedSlot(doseId: string, medication: MedicationEntity, changes: QueryDeepPartialEntity<MedicationDoseEntity>) {
    const result = await this.medicationDoseRepository
      .createQueryBuilder()
      .update(MedicationDoseEntity)
      .set(changes)
      .where('id = :doseId', { doseId })
      // Redundant after `requireWritableMedication`, but it keeps the claim atomic and a
      // stale client cannot action another medication's slot through this path.
      .andWhere('medication_id = :medicationId', { medicationId: medication.id })
      .andWhere('scheduled_at IS NOT NULL') // a real slot, not an ad-hoc row
      .andWhere('taken_at IS NULL') // not already taken
      .andWhere('skipped = false') // not already skipped
      .returning('*')
      .execute();

    const [row] = result.raw as Array<Record<string, unknown>>;
    if (!row) {
      await this.explainFailedDoseClaim(doseId, medication);
    }

    return hydrateDoseRow(row);
  }

  /**
   * Work out *why* a claim matched nothing, so the caller gets a status they can act on.
   *
   * Runs only on the failure path, so the extra read costs nothing in the normal case.
   */
  private async explainFailedDoseClaim(doseId: string, medication: MedicationEntity): Promise<never> {
    const dose = await this.medicationDoseRepository.findOne({ where: { id: doseId } });

    if (!dose || dose.medicationId !== medication.id) {
      throw new NotFoundException('Dose not found for this medication.');
    }

    if (dose.scheduledAt === null) {
      throw new BadRequestException('That dose was logged without a schedule, so there is no slot to action.');
    }

    throw new ConflictException('That dose has already been recorded. Refresh to see its current state.');
  }

  /** Insert an unscheduled dose. `scheduled_at` stays null — that *is* the ad-hoc marker. */
  private async insertAdhocDose(medication: MedicationEntity, dto: RecordMedicationDoseDto, context: MedicationAuditContext) {
    // An ad-hoc dose only ever comes into existence already taken: there is no slot to
    // decline, which the table also enforces with a CHECK constraint.
    if (dto.skipped) {
      throw new BadRequestException('An unscheduled dose cannot be skipped — there is no scheduled dose to decline.');
    }

    const takenAt = resolveDoseDate(dto.takenAt);
    const dose = await this.medicationDoseRepository.save(
      this.medicationDoseRepository.create({
        medicationId: medication.id,
        profileId: medication.profileId,
        scheduledAt: null,
        taken: true,
        skipped: false,
        notes: normalizeText(dto.notes),
        takenAt,
        loggedById: context.userId,
      }),
    );

    await this.logAudit(context, {
      action: 'log_dose',
      resourceType: 'dose',
      resourceId: dose.id,
      profileId: medication.profileId,
      metadata: { medicationId: medication.id, takenAt: takenAt.toISOString(), isAdhoc: true },
    });

    return this.mapWrittenDose(dose, medication);
  }

  /** Writes return the same dose shape the reads do, in the owner's timezone. */
  private async mapWrittenDose(dose: MedicationDoseEntity, medication: MedicationEntity) {
    const zone = await this.medicationScheduleService.resolveOwnerTimezone(medication);
    // The reads join this; a write holds only the id, so it is looked up once. Without it
    // the response would be the one dose shape in the system missing its `loggedBy`, and
    // a client rendering the write result would show a blank "marked by" beside every dose
    // the person had just recorded themselves.
    const loggedBy = dose.loggedById
      ? await this.userRepository.findOne({
          where: { id: dose.loggedById },
          select: { id: true, fullName: true },
        })
      : null;

    return mapDoseEntity(
      {
        ...dose,
        medication: { name: medication.name, frequency: medication.frequency, dosage: medication.dosage },
        loggedBy: loggedBy ?? null,
      },
      zone,
    );
  }

  /**
   * Correct a log entry that has already been written.
   *
   * The dashboard and the log answer two different questions. The dashboard asks "what does
   * somebody still need to do today"; the log asks "what happened". So this endpoint writes
   * only to the record and never puts a dose back in front of a caregiver: marking a missed
   * entry as taken settles it, and marking a taken entry back to missed leaves it settled
   * too, because by then its scheduled time is long past and the dashboard's window has
   * moved on. The one case where a change *is* visible on the dashboard is correcting a
   * dose still inside today's window, which is right — it has not happened yet.
   *
   * No optimistic-claim guard here, unlike {@link completeDose}. That guard exists to stop
   * two people recording the same dose twice in the same moment; this is a deliberate
   * correction of an entry somebody is looking at, and refusing it because the entry already
   * has a value would refuse every edit there is.
   */
  async editDoseLog(
    ownerId: string,
    medicationId: string,
    doseId: string,
    dto: EditDoseLogDto,
    context: MedicationAuditContext,
  ) {
    const medication = await this.requireWritableMedication(ownerId, medicationId, 'medications.edit');
    const dose = await this.medicationDoseRepository.findOne({
      where: { id: doseId, medicationId: medication.id, profileId: medication.profileId },
    });

    if (!dose) {
      throw new NotFoundException('Dose not found for this medication.');
    }

    // `CHK_medication_doses_scheduled_or_taken`: a row with no slot exists only because
    // somebody logged it as taken. Clearing that would leave a row describing nothing, and
    // the database refuses it — better to say why than to surface a constraint violation.
    if (dose.scheduledAt === null && dto.status !== 'taken') {
      throw new BadRequestException(
        'This dose was logged without a scheduled time, so it can only be recorded as taken. Delete it instead.',
      );
    }

    const previous = dose.takenAt ? 'taken' : dose.skipped ? 'skipped' : isMissed(dose) ? 'missed' : 'pending';

    if (dto.status === 'taken') {
      dose.takenAt = resolveDoseDate(dto.takenAt);
      dose.taken = true;
      dose.skipped = false;
      dose.skipReason = null;
    } else if (dto.status === 'skipped') {
      dose.takenAt = null;
      dose.taken = false;
      dose.skipped = true;
      dose.skipReason = normalizeText(dto.skipReason);
    } else {
      // "Missed" is not a stored state — it is an unactioned slot whose time has gone. So
      // correcting an entry back to missed means clearing the action, not writing a flag.
      dose.takenAt = null;
      dose.taken = false;
      dose.skipped = false;
      dose.skipReason = null;
    }

    if (dto.notes !== undefined) {
      dose.notes = normalizeText(dto.notes);
    }

    // Who changed it, and — through `updated_at` — when. The log keeps both.
    dose.loggedById = context.userId;
    const saved = await this.medicationDoseRepository.save(dose);

    await this.logAudit(context, {
      action: 'edit_dose_log',
      resourceType: 'dose',
      resourceId: saved.id,
      profileId: medication.profileId,
      metadata: {
        medicationId: medication.id,
        from: previous,
        to: dto.status,
        takenAt: saved.takenAt?.toISOString() ?? null,
      },
    });

    return this.mapWrittenDose(saved, medication);
  }

  /**
   * Undo a recorded dose. Branches on `scheduled_at`, and the branch matters:
   *
   * - **ad-hoc** (`scheduled_at IS NULL`) → delete the row. It only existed because someone
   *   logged it, so undoing it means it never happened. Matches the old behaviour exactly.
   * - **scheduled** → revert to pending. Never delete: the slot is part of the schedule, and
   *   deleting it would silently remove a dose the caregiver still owes.
   *
   * The guard **inverts** here. Taking and skipping claim a row that is *not yet* actioned;
   * undo claims one that *is*. Without that inversion two concurrent undos both report
   * success, and undoing an already-pending dose quietly "works".
   *
   * This is the single easiest thing in the chunk to get wrong, because the wrong version
   * passes every happy-path test.
   */
  async undoDose(ownerId: string, medicationId: string, doseId: string, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId, 'medications.add');
    const dose = await this.medicationDoseRepository.findOne({
      where: { id: doseId, medicationId: medication.id, profileId: medication.profileId },
    });

    if (!dose) {
      throw new NotFoundException('Dose not found.');
    }

    if (dose.scheduledAt === null) {
      const removed = await this.medicationDoseRepository
        .createQueryBuilder()
        .delete()
        .from(MedicationDoseEntity)
        .where('id = :doseId', { doseId })
        .andWhere('medication_id = :medicationId', { medicationId: medication.id })
        .andWhere('scheduled_at IS NULL')
        .execute();

      if (!removed.affected) {
        throw new ConflictException('That dose has already been removed.');
      }

      await this.logAudit(context, {
        action: 'undo_dose',
        resourceType: 'dose',
        resourceId: doseId,
        profileId: medication.profileId,
        metadata: { medicationId: medication.id, isAdhoc: true, outcome: 'deleted' },
      });

      return { message: 'Dose removed successfully.' };
    }

    const reverted = await this.medicationDoseRepository
      .createQueryBuilder()
      .update(MedicationDoseEntity)
      .set({ takenAt: null, taken: false, skipped: false, skipReason: null })
      .where('id = :doseId', { doseId })
      .andWhere('medication_id = :medicationId', { medicationId: medication.id })
      .andWhere('scheduled_at IS NOT NULL')
      // The inversion: the row must BE actioned for an undo to claim it.
      .andWhere('(taken_at IS NOT NULL OR skipped = true)')
      .returning('*')
      .execute();

    const [row] = reverted.raw as MedicationDoseEntity[];
    if (!row) {
      throw new ConflictException('That dose is already pending — nothing to undo.');
    }

    await this.logAudit(context, {
      action: 'undo_dose',
      resourceType: 'dose',
      resourceId: row.id,
      profileId: medication.profileId,
      metadata: { medicationId: medication.id, isAdhoc: false, outcome: 'reverted_to_scheduled' },
    });

    return this.mapWrittenDose(row, medication);
  }

  private async requireAccessibleMedication(ownerId: string, medicationId: string) {
    const medication = await this.medicationRepository.findOne({
      where: {
        id: medicationId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!medication) {
      throw new NotFoundException('Medication not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, medication.profileId, 'medications.view');
    return medication;
  }

  private async requireWritableMedication(ownerId: string, medicationId: string, permission = 'medications.edit') {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    await this.profilesService.requireProfilePermission(ownerId, medication.profileId, permission);
    return medication;
  }

  private async fetchOpenFdaInteractionText(drugName: string) {
    const clean = drugName.trim();
    if (!clean) return '';

    const candidates = [
      `openfda.brand_name:${clean}*`,
      `openfda.generic_name:${clean}*`,
    ];
    const firstWord = clean.split(/\s+/)[0];
    if (firstWord && firstWord !== clean && firstWord.length > 2) {
      candidates.push(`openfda.brand_name:${firstWord}*`, `openfda.generic_name:${firstWord}*`);
    }

    for (const query of candidates) {
      try {
        const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(query)}&limit=1`;
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) continue;
        const data = (await response.json()) as { results?: Array<{ drug_interactions?: string[] | string }> };
        const text = extractInteractionText(data.results?.[0]);
        if (text) return text;
      } catch {
        return '';
      }
    }

    return '';
  }

  private async logAudit(
    context: MedicationAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      profileId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: payload.profileId ?? null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
