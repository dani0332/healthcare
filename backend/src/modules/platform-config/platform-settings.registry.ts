/**
 * The platform settings catalog.
 *
 * Same split as admin permissions: **definitions live in code, values live in the database**.
 * A setting that has never been edited has no row at all — `defaultValue` below is the live
 * value until an admin overrides it. That keeps a fresh environment working with no seed
 * data, and makes "reset to default" a `DELETE` rather than a guess.
 *
 * Adding a setting means: add the definition here, then read it through
 * `PlatformSettingsService` at the point of use. Never read a setting at module construction
 * time unless it is marked `restartRequired` — the value can change while the process runs.
 */

export type SettingValueType = 'number' | 'boolean' | 'string';

export type SettingDefinition = {
  key: string;
  group: string;
  label: string;
  description: string;
  type: SettingValueType;
  defaultValue: number | boolean | string;
  /** Inclusive bounds for `number`. Enforced on write and again on read. */
  min?: number;
  max?: number;
  /** Rendering hint for the admin UI, e.g. 'MB', 'days', 'characters'. */
  unit?: string;
  /**
   * Gated behind `settings.clinical` rather than `settings.write`. These change what the app
   * tells a caregiver is normal or urgent, so they are not an ordinary config edit.
   */
  clinical?: boolean;
  /**
   * Read once at startup (timers, pool sizes). Editing takes effect on the next deploy or
   * restart, and the admin UI says so rather than implying an instant change.
   */
  restartRequired?: boolean;
};

const MB = 1024 * 1024;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const PLATFORM_SETTING_DEFINITIONS: SettingDefinition[] = [
  // --- Uploads ----------------------------------------------------------
  {
    key: 'uploads.document.max_bytes',
    group: 'Uploads',
    label: 'Document upload limit',
    description: 'Largest file accepted in the Documents section.',
    type: 'number',
    defaultValue: 10 * MB,
    min: MB,
    max: 100 * MB,
    unit: 'bytes',
  },
  {
    key: 'uploads.medication_attachment.max_bytes',
    group: 'Uploads',
    label: 'Medication attachment limit',
    description: 'Largest file attached to a medication record.',
    type: 'number',
    defaultValue: 10 * MB,
    min: MB,
    max: 100 * MB,
    unit: 'bytes',
  },
  {
    key: 'uploads.appointment_attachment.max_bytes',
    group: 'Uploads',
    label: 'Appointment attachment limit',
    description: 'Largest file attached to an appointment.',
    type: 'number',
    defaultValue: 10 * MB,
    min: MB,
    max: 100 * MB,
    unit: 'bytes',
  },
  {
    key: 'uploads.bill_receipt.max_bytes',
    group: 'Uploads',
    label: 'Bill receipt limit',
    description: 'Largest receipt image or PDF attached to a bill.',
    type: 'number',
    defaultValue: 10 * MB,
    min: MB,
    max: 100 * MB,
    unit: 'bytes',
  },
  {
    key: 'uploads.symptom_photo.max_bytes',
    group: 'Uploads',
    label: 'Symptom photo limit',
    description: 'Largest photo attached to a symptom journal entry.',
    type: 'number',
    defaultValue: 10 * MB,
    min: MB,
    max: 100 * MB,
    unit: 'bytes',
  },

  // --- Care feed --------------------------------------------------------
  {
    key: 'care_feed.note.max_length',
    group: 'Care feed',
    label: 'Care note length',
    description: 'Maximum characters in a care circle note.',
    type: 'number',
    defaultValue: 1000,
    min: 100,
    max: 10000,
    unit: 'characters',
  },
  {
    key: 'care_feed.note.max_depth',
    group: 'Care feed',
    label: 'Reply nesting depth',
    description: 'How deep a reply thread can nest before replies are refused.',
    type: 'number',
    defaultValue: 6,
    min: 1,
    max: 20,
    unit: 'levels',
  },
  {
    key: 'care_feed.well_wish.max_length',
    group: 'Care feed',
    label: 'Well wish length',
    description: 'Maximum characters in a public well wish.',
    type: 'number',
    defaultValue: 500,
    min: 50,
    max: 5000,
    unit: 'characters',
  },

  // --- Medications ------------------------------------------------------
  {
    key: 'medications.doses.max_generated',
    group: 'Medications',
    label: 'Dose generation ceiling',
    description:
      'Hard cap on scheduled dose rows produced in one generation pass. A safety net against a bad end date, not a product limit.',
    type: 'number',
    defaultValue: 500,
    min: 50,
    max: 5000,
    unit: 'doses',
  },
  {
    key: 'medications.doses.upcoming_count',
    group: 'Medications',
    label: 'Upcoming doses shown',
    description: 'How many upcoming doses the dashboard requests by default.',
    type: 'number',
    defaultValue: 10,
    min: 1,
    max: 100,
    unit: 'doses',
  },
  {
    key: 'medications.doses.max_page_size',
    group: 'Medications',
    label: 'Dose page size limit',
    description: 'Largest page of doses the API will return in one request.',
    type: 'number',
    defaultValue: 50,
    min: 10,
    max: 200,
    unit: 'doses',
  },
  {
    key: 'medications.doses.missed_lookback_ms',
    group: 'Medications',
    label: 'Missed dose window',
    description: 'How far back a dose can be marked missed before it is simply history.',
    type: 'number',
    defaultValue: 24 * HOUR,
    min: HOUR,
    max: 7 * 24 * HOUR,
    unit: 'ms',
  },
  {
    key: 'medications.doses.max_list_range_days',
    group: 'Medications',
    label: 'Dose list range',
    description: 'Widest date range accepted when listing doses.',
    type: 'number',
    defaultValue: 62,
    min: 7,
    max: 366,
    unit: 'days',
  },

  // --- Search -----------------------------------------------------------
  {
    key: 'search.result_limit',
    group: 'Search',
    label: 'Results per section',
    description: 'How many matches global search returns from each section.',
    type: 'number',
    defaultValue: 50,
    min: 5,
    max: 200,
    unit: 'results',
  },

  // --- AI assistant -----------------------------------------------------
  {
    key: 'ai.history.max_messages',
    group: 'AI assistant',
    label: 'Conversation history depth',
    description: 'How many prior messages are sent back to the model as context.',
    type: 'number',
    defaultValue: 40,
    min: 2,
    max: 200,
    unit: 'messages',
  },
  {
    key: 'ai.message.max_chars',
    group: 'AI assistant',
    label: 'Message length limit',
    description: 'Longest single message accepted by the assistant.',
    type: 'number',
    defaultValue: 12000,
    min: 500,
    max: 100000,
    unit: 'characters',
  },

  // --- Appointment reminders -------------------------------------------
  {
    key: 'reminders.lead_time_ms',
    group: 'Appointment reminders',
    label: 'Reminder lead time',
    description: 'How far ahead of an appointment the reminder email is sent.',
    type: 'number',
    defaultValue: 24 * HOUR,
    min: HOUR,
    max: 14 * 24 * HOUR,
    unit: 'ms',
  },
  {
    key: 'reminders.max_attempts',
    group: 'Appointment reminders',
    label: 'Delivery attempts',
    description: 'How many times a failing reminder is retried before it is abandoned.',
    type: 'number',
    defaultValue: 5,
    min: 1,
    max: 20,
    unit: 'attempts',
  },
  {
    key: 'reminders.poll_interval_ms',
    group: 'Appointment reminders',
    label: 'Queue poll interval',
    description: 'How often the reminder worker looks for due jobs.',
    type: 'number',
    defaultValue: MINUTE,
    min: 10_000,
    max: 30 * MINUTE,
    unit: 'ms',
    restartRequired: true,
  },

  // --- Sessions ---------------------------------------------------------
  {
    key: 'sessions.idle_timeout_ms',
    group: 'Sessions',
    label: 'Idle sign-out',
    description: 'How long a signed-in user can be inactive before the app signs them out.',
    type: 'number',
    defaultValue: 15 * MINUTE,
    min: 5 * MINUTE,
    max: 8 * HOUR,
    unit: 'ms',
  },
  {
    key: 'sessions.idle_warning_ms',
    group: 'Sessions',
    label: 'Idle warning lead',
    description: 'How long before the idle sign-out the warning appears.',
    type: 'number',
    defaultValue: 3 * MINUTE,
    min: 30_000,
    max: 30 * MINUTE,
    unit: 'ms',
  },

  // --- Config plumbing --------------------------------------------------
  {
    key: 'platform.settings_cache_ttl_ms',
    group: 'Platform',
    label: 'Settings cache lifetime',
    description:
      'How long a server instance may serve cached settings. Lower means edits reach other instances sooner, at the cost of more reads.',
    type: 'number',
    defaultValue: 30_000,
    min: 1000,
    max: 10 * MINUTE,
    unit: 'ms',
  },

  // --- Clinical thresholds ----------------------------------------------
  // These decide what a caregiver is told is normal, elevated, or urgent. Every one is
  // `clinical: true`, so editing them needs `settings.clinical` — held only by Super Admin
  // by default — rather than ordinary `settings.write`. Defaults follow the ACC/AHA blood
  // pressure categories and ADA glucose ranges the app already used.
  {
    key: 'clinical.bp.crisis_systolic',
    group: 'Clinical thresholds',
    label: 'BP crisis — systolic',
    description: 'At or above this, a blood pressure reading is flagged as a hypertensive crisis.',
    type: 'number',
    defaultValue: 180,
    min: 140,
    max: 260,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.crisis_diastolic',
    group: 'Clinical thresholds',
    label: 'BP crisis — diastolic',
    description: 'At or above this, a blood pressure reading is flagged as a hypertensive crisis.',
    type: 'number',
    defaultValue: 120,
    min: 90,
    max: 180,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.stage2_systolic',
    group: 'Clinical thresholds',
    label: 'BP stage 2 — systolic',
    description: 'At or above this, blood pressure is flagged as high (stage 2).',
    type: 'number',
    defaultValue: 140,
    min: 120,
    max: 200,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.stage2_diastolic',
    group: 'Clinical thresholds',
    label: 'BP stage 2 — diastolic',
    description: 'At or above this, blood pressure is flagged as high (stage 2).',
    type: 'number',
    defaultValue: 90,
    min: 70,
    max: 140,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.stage1_systolic',
    group: 'Clinical thresholds',
    label: 'BP stage 1 — systolic',
    description: 'At or above this, blood pressure is flagged as high (stage 1).',
    type: 'number',
    defaultValue: 130,
    min: 110,
    max: 180,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.stage1_diastolic',
    group: 'Clinical thresholds',
    label: 'BP stage 1 — diastolic',
    description: 'At or above this, blood pressure is flagged as high (stage 1).',
    type: 'number',
    defaultValue: 80,
    min: 60,
    max: 120,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.bp.elevated_systolic',
    group: 'Clinical thresholds',
    label: 'BP elevated — systolic',
    description: 'At or above this, blood pressure is flagged as elevated.',
    type: 'number',
    defaultValue: 120,
    min: 100,
    max: 160,
    unit: 'mmHg',
    clinical: true,
  },
  {
    key: 'clinical.glucose.low_mgdl',
    group: 'Clinical thresholds',
    label: 'Blood sugar — low',
    description: 'Below this, a reading is flagged as low. Compared after converting mmol/L to mg/dL.',
    type: 'number',
    defaultValue: 70,
    min: 40,
    max: 100,
    unit: 'mg/dL',
    clinical: true,
  },
  {
    key: 'clinical.glucose.fasting_normal_max_mgdl',
    group: 'Clinical thresholds',
    label: 'Fasting glucose — normal ceiling',
    description: 'Below this, a fasting reading is normal. At or above it, prediabetes range begins.',
    type: 'number',
    defaultValue: 100,
    min: 70,
    max: 140,
    unit: 'mg/dL',
    clinical: true,
  },
  {
    key: 'clinical.glucose.fasting_pre_max_mgdl',
    group: 'Clinical thresholds',
    label: 'Fasting glucose — prediabetes ceiling',
    description: 'At or above this, a fasting reading is flagged as high.',
    type: 'number',
    defaultValue: 126,
    min: 100,
    max: 200,
    unit: 'mg/dL',
    clinical: true,
  },
  {
    key: 'clinical.glucose.random_normal_max_mgdl',
    group: 'Clinical thresholds',
    label: 'Random glucose — normal ceiling',
    description: 'Below this, a non-fasting reading is normal.',
    type: 'number',
    defaultValue: 140,
    min: 100,
    max: 220,
    unit: 'mg/dL',
    clinical: true,
  },
  {
    key: 'clinical.glucose.random_pre_max_mgdl',
    group: 'Clinical thresholds',
    label: 'Random glucose — elevated ceiling',
    description: 'At or above this, a non-fasting reading is flagged as high.',
    type: 'number',
    defaultValue: 200,
    min: 140,
    max: 400,
    unit: 'mg/dL',
    clinical: true,
  },
];

const DEFINITIONS_BY_KEY = new Map(PLATFORM_SETTING_DEFINITIONS.map((definition) => [definition.key, definition]));

export function getSettingDefinition(key: string) {
  return DEFINITIONS_BY_KEY.get(key);
}

export function isKnownSettingKey(key: string) {
  return DEFINITIONS_BY_KEY.has(key);
}

export const PLATFORM_SETTING_KEYS = PLATFORM_SETTING_DEFINITIONS.map((definition) => definition.key);

export type SettingValidationResult =
  | { ok: true; value: number | boolean | string }
  | { ok: false; reason: string };

/**
 * Validates and coerces a candidate value against its definition. Used on write, and again
 * on read — a stored row can predate a tightened bound, and serving an out-of-range value
 * is worse than serving the default.
 */
export function validateSettingValue(definition: SettingDefinition, raw: unknown): SettingValidationResult {
  if (definition.type === 'boolean') {
    if (typeof raw === 'boolean') return { ok: true, value: raw };
    if (raw === 'true') return { ok: true, value: true };
    if (raw === 'false') return { ok: true, value: false };
    return { ok: false, reason: `${definition.key} must be true or false.` };
  }

  if (definition.type === 'number') {
    const value = typeof raw === 'number' ? raw : Number(raw);

    if (!Number.isFinite(value)) {
      return { ok: false, reason: `${definition.key} must be a number.` };
    }

    if (definition.min !== undefined && value < definition.min) {
      return { ok: false, reason: `${definition.key} must be at least ${definition.min}.` };
    }

    if (definition.max !== undefined && value > definition.max) {
      return { ok: false, reason: `${definition.key} must be at most ${definition.max}.` };
    }

    return { ok: true, value };
  }

  if (typeof raw !== 'string') {
    return { ok: false, reason: `${definition.key} must be text.` };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: `${definition.key} cannot be empty.` };
  }

  return { ok: true, value: trimmed };
}
