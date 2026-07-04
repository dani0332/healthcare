import { VitalEntity } from './entities/vital.entity';
import { classifyVital, formatVitalDisplayValue } from './vitals.classification';

function parseDecimal(value: string | null) {
  if (value == null) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function mapVitalEntity(vital: VitalEntity) {
  const mappedVitalType = vital.vitalType === 'oxygen' ? 'spo2' : vital.vitalType;
  const genericValue =
    mappedVitalType === 'weight'
      ? (parseDecimal(vital.weightValue) != null ? String(parseDecimal(vital.weightValue)) : null)
      : mappedVitalType === 'temperature'
        ? (parseDecimal(vital.temperatureValue) != null ? String(parseDecimal(vital.temperatureValue)) : null)
        : mappedVitalType === 'spo2'
          ? (vital.oxygenSaturation != null ? String(vital.oxygenSaturation) : null)
          : null;

  const response = {
    id: vital.id,
    profileId: vital.profileId,
    vitalType: mappedVitalType,
    measuredAt: vital.measuredAt.toISOString(),
    systolic: vital.systolic,
    diastolic: vital.diastolic,
    heartRate: vital.heartRate,
    bloodSugarValue: parseDecimal(vital.bloodSugarValue),
    bloodSugarUnit: vital.bloodSugarUnit,
    bloodSugarContext: vital.bloodSugarContext,
    weightValue: parseDecimal(vital.weightValue),
    weightUnit: vital.weightUnit,
    temperatureValue: parseDecimal(vital.temperatureValue),
    temperatureUnit: vital.temperatureUnit,
    oxygenSaturation: vital.oxygenSaturation,
    genericValue,
    notes: vital.notes,
    loggedById: vital.loggedById,
    loggedByName: vital.loggedByName,
    displayValue: formatVitalDisplayValue({
      vitalType: vital.vitalType,
      systolic: vital.systolic,
      diastolic: vital.diastolic,
      heartRate: vital.heartRate,
      bloodSugarValue: parseDecimal(vital.bloodSugarValue),
      bloodSugarUnit: vital.bloodSugarUnit,
      bloodSugarContext: vital.bloodSugarContext,
      weightValue: parseDecimal(vital.weightValue),
      weightUnit: vital.weightUnit,
      temperatureValue: parseDecimal(vital.temperatureValue),
      temperatureUnit: vital.temperatureUnit,
      oxygenSaturation: vital.oxygenSaturation,
      notes: vital.notes,
    }),
    classification: classifyVital({
      vitalType: vital.vitalType,
      systolic: vital.systolic,
      diastolic: vital.diastolic,
      heartRate: vital.heartRate,
      bloodSugarValue: parseDecimal(vital.bloodSugarValue),
      bloodSugarUnit: vital.bloodSugarUnit,
      bloodSugarContext: vital.bloodSugarContext,
      weightValue: parseDecimal(vital.weightValue),
      weightUnit: vital.weightUnit,
      temperatureValue: parseDecimal(vital.temperatureValue),
      temperatureUnit: vital.temperatureUnit,
      oxygenSaturation: vital.oxygenSaturation,
      notes: vital.notes,
    }),
    createdAt: vital.createdAt.toISOString(),
    updatedAt: vital.updatedAt.toISOString(),
  };

  return response;
}
