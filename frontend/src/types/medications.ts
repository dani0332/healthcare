export type Medication = {
  id: string;
  profileId: string;
  profileName: string | null;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribingDoctor: string | null;
  pharmacy: string | null;
  refillDate: string | null;
  startDate: string | null;
  endDate: string | null;
  refillsRemaining: number | null;
  prescriptionNumber: string | null;
  uses: string | null;
  sideEffects: string | null;
  notes: string | null;
  attachmentName: string | null;
  attachmentMimeType: string | null;
  attachmentSize: number | null;
  attachmentUrl: string | null;
  /** ISO-8601 with offset. Null when the medication has no schedule. */
  startAt: string | null;
  endAt: string | null;
  /** Active, but `endAt` has passed. Surface this — nothing auto-deactivates. */
  scheduleEnded: boolean;
  isActive: boolean;
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MedicationCreateInput = {
  profileId: string;
  name: string;
  dosage?: string;
  frequency?: string;
  prescribingDoctor?: string;
  pharmacy?: string;
  refillDate?: string;
  startAt?: string;
  endAt?: string;
  refillsRemaining?: number | null;
  prescriptionNumber?: string;
  uses?: string;
  sideEffects?: string;
  notes?: string;
  isActive?: boolean;
  needsReview?: boolean;
};

export type MedicationUpdateInput = Partial<MedicationCreateInput>;

export type MedicationStatusInput = {
  isActive: boolean;
};

export type MedicationQuery = {
  profileId?: string;
  isActive?: boolean;
};

export type MedicationImportItem = {
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribingDoctor: string | null;
  pharmacy: string | null;
  refillDate: string | null;
  refillsRemaining: number | null;
  prescriptionNumber: string | null;
  uses: string | null;
  sideEffects: string | null;
  notes: string | null;
  needsReview: boolean;
  isActive: boolean;
};

export type MedicationImportInput = {
  profileId: string;
  medications: MedicationImportItem[];
  csvSizeBytes?: number;
};

export type MedicationImportResponse = {
  imported: number;
  skippedDuplicates: number;
  firstNeedsReviewMedicationId: string | null;
};

/**
 * A dose row. There is no `status` field — derive state the way the server does:
 *
 * - `takenAt !== null` → taken
 * - `skipped` → skipped
 * - `scheduledAt === null` → ad-hoc (an extra dose, an as-needed dose, or a legacy row);
 *   never missed, never pending
 * - otherwise `isMissed` → missed, else pending
 *
 * `isMissed` is computed server-side on every read. Do not recompute it from the clock.
 */
export type MedicationDose = {
  id: string;
  medicationId: string;
  medicationName: string | null;
  medicationDosage?: string | null;
  profileId: string;
  /**
   * ISO-8601 **with the profile owner's offset** — `2026-08-24T21:00:00+05:00`. Null marks
   * an ad-hoc dose. Format it with `new Date(scheduledAt)`; there is no server-side date
   * string, deliberately.
   */
  scheduledAt: string | null;
  takenAt: string | null;
  skipped: boolean;
  skipReason: string | null;
  isMissed: boolean;
  notes: string | null;
  /**
   * Who last wrote this entry. Null for a dose nobody has actioned, and for rows written
   * before the column was populated.
   */
  loggedBy: { id: string; fullName: string | null } | null;
  /**
   * When the entry was written or last corrected, in the profile owner's zone. Null while
   * the dose is still outstanding — nothing has been recorded about it yet.
   */
  recordedAt: string | null;
};


export type MedicationTodayDoseCountResponse = {
  count: number;
};

export type MedicationDosesResponse = {
  doses: MedicationDose[];
  /** Present on the paged reads. Fetch the next page with `offset += limit`. */
  hasMore?: boolean;
  /**
   * The IANA zone the server resolved the day boundaries in — the care profile owner's.
   *
   * Read this rather than assuming the reader's browser zone. "Today" on a care profile is
   * today where the person being cared for lives, not where the caregiver is sitting, and
   * the two are routinely different: this is a product for families who are not in the same
   * place. Present on both paged reads.
   */
  timezone?: string;
};

export type MedicationDoseListQuery = {
  profileId: string;
  /** `YYYY-MM-DD`, required, at most 62 days apart. */
  start: string;
  end: string;
  limit?: number;
  offset?: number;
};


export type MedicationUpcomingDosesQuery = {
  profileId?: string;
  /** Cap on rows, not a page size — there is no offset on this endpoint. */
  count?: number;
  from?: string;
  until?: string;
  /** Defaults to true server-side. An overdue dose matters more than the next one. */
  includeMissed?: boolean;
};

/**
 * `POST /medications/:id/doses`.
 *
 * Send **exactly one** of `medicationDoseId` or `isAdhoc: true` — both, or neither, is a
 * 400. The server does no timestamp matching and will not guess which slot you meant.
 *
 * `isAdhoc` covers medications with no slots at all (`As needed`) and extra doses beyond
 * the day's schedule. It is a statement of intent, not a stored field.
 */
export type MedicationDoseInput = {
  medicationDoseId?: string;
  isAdhoc?: boolean;
  /** Required unless skipping. */
  takenAt?: string;
  skipped?: boolean;
  skipReason?: string;
  notes?: string;
};

export type MedicationCompleteDoseInput = {
  takenAt?: string;
  notes?: string;
};

export type MedicationSkipDoseInput = {
  skipReason?: string;
};

/**
 * `PATCH /medications/:id/doses/:doseId` — correcting an entry in the log.
 *
 * Unlike `complete` and `skip`, this is allowed to overwrite an entry that has already been
 * actioned. That is the whole point: "I did give her that tablet, I just forgot to say so."
 */
export type MedicationDoseLogEditInput = {
  status: 'taken' | 'missed' | 'skipped';
  /** Only read when `status` is `taken`. Defaults to now. */
  takenAt?: string;
  notes?: string;
  /** Only read when `status` is `skipped`. */
  skipReason?: string;
};

export type MedicationInteractionWarning = {
  medication1: string;
  medication2: string;
  medication1Id: string;
  medication2Id: string;
  severity: 'mild' | 'moderate' | 'severe';
  description: string;
  source: 'OpenFDA';
};

export type MedicationInteractionResponse = {
  interactions: MedicationInteractionWarning[];
};

export type MedicationDetailsResponse = {
  uses: string;
  sideEffects: string;
};
