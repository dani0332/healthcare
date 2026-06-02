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
  const response = {
    id: vital.id,
    profileId: vital.profileId,
    vitalType: vital.vitalType,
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
    }),
    createdAt: vital.createdAt.toISOString(),
    updatedAt: vital.updatedAt.toISOString(),
  };

  return response;
}
