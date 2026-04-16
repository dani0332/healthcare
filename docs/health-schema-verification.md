## Schema Verification Checklist

Mapping below is for the four health-tracking tables and shows where each column is written (or intentionally not written) in current code.

---

### `medication_doses`

| Column | Write Path | Status |
|---|---|---|
| `id` | DB-generated | ✅ expected |
| `created_at` | DB-generated | ✅ expected |
| `medication_id` | `app/actions/dose.ts` -> `logDose()` `row.medication_id`; `markAllDosesTakenForToday()` `rows[].medication_id` | ✅ |
| `profile_id` | `app/actions/dose.ts` -> `logDose()` `row.profile_id`; `markAllDosesTakenForToday()` `rows[].profile_id` | ✅ |
| `scheduled_date` | `app/actions/dose.ts` -> `logDose()` `row.scheduled_date`; `markAllDosesTakenForToday()` `rows[].scheduled_date` | ✅ |
| `taken` | `app/actions/dose.ts` -> `logDose()` `row.taken`; `markAllDosesTakenForToday()` `rows[].taken = true` | ✅ |
| `taken_at` | `app/actions/dose.ts` -> `logDose()` `row.taken_at`; `markAllDosesTakenForToday()` `rows[].taken_at` | ✅ |
| `skipped` | `app/actions/dose.ts` -> `logDose()` `row.skipped`; `markAllDosesTakenForToday()` `rows[].skipped = false` | ✅ |
| `skip_reason` | `app/actions/dose.ts` -> `logDose()` `row.skip_reason`; `markAllDosesTakenForToday()` `rows[].skip_reason = null` | ✅ |
| `logged_by` | `app/actions/dose.ts` -> `logDose()` `row.logged_by = user.id`; `markAllDosesTakenForToday()` `rows[].logged_by = user.id` | ✅ |
| `notes` | `app/actions/dose.ts` -> `logDose()` `row.notes`; `markAllDosesTakenForToday()` `rows[].notes = null` | ✅ |

**Constraint check**
- Unique `(medication_id, scheduled_date)` used in upsert:
  - `app/actions/dose.ts` -> `upsert(..., { onConflict: "medication_id,scheduled_date" })` ✅

---

### `health_vitals`

| Column | Write Path | Status |
|---|---|---|
| `id` | DB-generated | ✅ expected |
| `created_at` | DB-generated | ✅ expected |
| `profile_id` | `app/actions/vitals.ts` -> `logVital()` `payload.profile_id` | ✅ |
| `logged_by` | `app/actions/vitals.ts` -> `logVital()` `payload.logged_by = user.id` | ✅ |
| `logged_by_name` | `app/actions/vitals.ts` -> `logVital()` `payload.logged_by_name = loggedByNameFromUser(user)` | ✅ |
| `vital_type` | `app/actions/vitals.ts` -> `logVital()` `payload.vital_type` | ✅ |
| `systolic` | `app/actions/vitals.ts` -> `if vitalType === "blood_pressure"` set `payload.systolic` | ✅ |
| `diastolic` | `app/actions/vitals.ts` -> `if vitalType === "blood_pressure"` set `payload.diastolic` | ✅ |
| `blood_sugar_value` | `app/actions/vitals.ts` -> `if vitalType === "blood_sugar"` set `payload.blood_sugar_value` | ✅ |
| `blood_sugar_unit` | `app/actions/vitals.ts` -> `if vitalType === "blood_sugar"` set `payload.blood_sugar_unit` | ✅ |
| `blood_sugar_context` | `app/actions/vitals.ts` -> `if vitalType === "blood_sugar"` set `payload.blood_sugar_context` | ✅ |
| `heart_rate` | `app/actions/vitals.ts` -> `if vitalType === "blood_pressure"` set `payload.heart_rate` | ✅ |
| `weight_value` | `app/actions/vitals.ts` -> `if vitalType === "weight"` set `payload.weight_value` | ✅ |
| `weight_unit` | `app/actions/vitals.ts` -> `if vitalType === "weight"` set `payload.weight_unit = "lb"` | ✅ |
| `temperature_value` | `app/actions/vitals.ts` -> `if vitalType === "temperature"` set `payload.temperature_value` | ✅ |
| `temperature_unit` | `app/actions/vitals.ts` -> `if vitalType === "temperature"` set `payload.temperature_unit = "F"` | ✅ |
| `oxygen_saturation` | `app/actions/vitals.ts` -> `if vitalType === "spo2"` set `payload.oxygen_saturation` | ✅ |
| `notes` | `app/actions/vitals.ts` -> `logVital()` `payload.notes` | ✅ |
| `measured_at` | `app/actions/vitals.ts` -> `logVital()` `payload.measured_at` | ✅ |

---

### `daily_checkins`

| Column | Write Path | Status |
|---|---|---|
| `id` | DB-generated | ✅ expected |
| `created_at` | DB-generated | ✅ expected |
| `profile_id` | `app/actions/checkin.ts` -> `logCheckin()` `row.profile_id` | ✅ |
| `logged_by` | `app/actions/checkin.ts` -> `logCheckin()` `row.logged_by = user.id` | ✅ |
| `logged_by_name` | `app/actions/checkin.ts` -> `logCheckin()` `row.logged_by_name = loggedByNameFromUser(user)` | ✅ |
| `checkin_date` | `app/actions/checkin.ts` -> `logCheckin()` `row.checkin_date` | ✅ |
| `feeling_score` | `app/actions/checkin.ts` -> `logCheckin()` `row.feeling_score` | ✅ |
| `medications_taken` (boolean) | `app/actions/checkin.ts` -> `logCheckin()` `row.medications_taken = input.medicationsTaken` | ✅ |
| `appetite` | `app/actions/checkin.ts` -> `logCheckin()` `row.appetite` | ✅ |
| `sleep_quality` | `app/actions/checkin.ts` -> `logCheckin()` `row.sleep_quality` | ✅ |
| `mood` | `app/actions/checkin.ts` -> `logCheckin()` `row.mood` | ✅ |
| `notes` | `app/actions/checkin.ts` -> `logCheckin()` `row.notes` | ✅ |

**Constraint check**
- Unique `(profile_id, checkin_date)` used in upsert:
  - `app/actions/checkin.ts` -> `upsert(..., { onConflict: "profile_id,checkin_date" })` ✅

**Component input alignment**
- `components/checkin/checkin-form.tsx` now sends boolean:
  - `medicationsTaken: meds === "Yes"` ✅

---

### `symptom_journal`

| Column | Write Path | Status |
|---|---|---|
| `id` | DB-generated | ✅ expected |
| `created_at` | DB-generated | ✅ expected |
| `profile_id` | `app/actions/symptom.ts` -> `logSymptom()` insert `profile_id` | ✅ |
| `logged_by` | `app/actions/symptom.ts` -> `logSymptom()` insert `logged_by = user.id` | ✅ |
| `logged_by_name` | `app/actions/symptom.ts` -> `logSymptom()` insert `logged_by_name = loggedByNameFromUser(user)` | ✅ |
| `symptom` | `app/actions/symptom.ts` -> `logSymptom()` insert `symptom` | ✅ |
| `severity` | `app/actions/symptom.ts` -> `logSymptom()` insert `severity` | ✅ |
| `duration` | `app/actions/symptom.ts` -> `logSymptom()` insert `duration` | ✅ |
| `notes` | `app/actions/symptom.ts` -> `logSymptom()` insert `notes` | ✅ |
| `occurred_at` | `app/actions/symptom.ts` -> `logSymptom()` insert `occurred_at` | ✅ |

---

## Explicit Rule Checks

1. Replace every `user_id` with `logged_by` -> ✅ done in all four action files.
2. Replace `skipped_reason` with `skip_reason` for doses -> ✅ done.
3. Remove `logged_by_name` from `medication_doses` inserts -> ✅ not written there.
4. Upsert constraints correct -> ✅ `medication_doses` and `daily_checkins` match requested keys.
5. `logged_by` from `supabase.auth.getUser()` -> ✅ all relevant actions use `user.id`.
6. `logged_by_name` from email/full_name where column exists -> ✅ in `health_vitals`, `daily_checkins`, `symptom_journal`.
