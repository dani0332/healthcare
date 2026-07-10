import { BloodSugarContext, BloodSugarUnit, VitalType } from '../shared/enums/domain.enums';
import { classifyVital, formatVitalDisplayValue } from './vitals.classification';

describe('vitals classification', () => {
  describe('blood pressure', () => {
    it('classifies normal, elevated, high, and crisis readings', () => {
      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_PRESSURE,
          systolic: 118,
          diastolic: 78,
        }),
      ).toEqual({ bucket: 'normal', label: 'Normal', tone: 'green' });

      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_PRESSURE,
          systolic: 125,
          diastolic: 78,
        }),
      ).toEqual({ bucket: 'elevated', label: 'Elevated', tone: 'amber' });

      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_PRESSURE,
          systolic: 145,
          diastolic: 91,
        }),
      ).toEqual({ bucket: 'stage2', label: 'High (Stage 2)', tone: 'red' });

      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_PRESSURE,
          systolic: 198,
          diastolic: 48,
          notes: '[expected] Doctor-approved exception',
        }),
      ).toEqual({ bucket: 'crisis', label: 'Crisis', tone: 'purple' });
    });

    it('honors doctor-expected readings when the reading is not crisis-level', () => {
      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_PRESSURE,
          systolic: 150,
          diastolic: 88,
          notes: '[expected] Personal target set by physician',
        }),
      ).toEqual({ bucket: 'expected', label: 'Within expected range', tone: 'green' });
    });
  });

  describe('blood sugar', () => {
    it('classifies fasting blood sugar ranges', () => {
      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 68,
          bloodSugarUnit: BloodSugarUnit.MG_DL,
          bloodSugarContext: BloodSugarContext.FASTING,
        }),
      ).toEqual({ bucket: 'low', label: 'Low', tone: 'blue' });

      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 95,
          bloodSugarUnit: BloodSugarUnit.MG_DL,
          bloodSugarContext: BloodSugarContext.FASTING,
        }),
      ).toEqual({ bucket: 'normal', label: 'Normal (fasting)', tone: 'green' });

      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 130,
          bloodSugarUnit: BloodSugarUnit.MG_DL,
          bloodSugarContext: BloodSugarContext.FASTING,
        }),
      ).toEqual({ bucket: 'high', label: 'High (fasting)', tone: 'red' });
    });

    it('converts mmol/L values before classification', () => {
      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 7,
          bloodSugarUnit: BloodSugarUnit.MMOL_L,
          bloodSugarContext: BloodSugarContext.FASTING,
        }),
      ).toEqual({ bucket: 'high', label: 'High (fasting)', tone: 'red' });
    });

    it('honors doctor-expected blood sugar readings', () => {
      expect(
        classifyVital({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 230,
          bloodSugarUnit: BloodSugarUnit.MG_DL,
          bloodSugarContext: BloodSugarContext.RANDOM,
          notes: '[expected] Physician target',
        }),
      ).toEqual({ bucket: 'expected', label: 'Within expected range', tone: 'green' });
    });
  });

  describe('other vital types', () => {
    it('classifies oxygen, temperature, heart rate, and weight readings', () => {
      expect(classifyVital({ vitalType: VitalType.OXYGEN, oxygenSaturation: 89 })).toEqual({
        bucket: 'critical',
        label: 'Very low oxygen',
        tone: 'red',
      });

      expect(classifyVital({ vitalType: VitalType.TEMPERATURE, temperatureValue: 39.5, temperatureUnit: 'C' })).toEqual({
        bucket: 'critical',
        label: 'High fever',
        tone: 'red',
      });

      expect(classifyVital({ vitalType: VitalType.HEART_RATE, heartRate: 72 })).toEqual({
        bucket: 'normal',
        label: 'Expected resting range',
        tone: 'green',
      });

      expect(classifyVital({ vitalType: VitalType.WEIGHT, weightValue: 172, weightUnit: 'lbs' })).toEqual({
        bucket: 'tracked',
        label: 'Tracked',
        tone: 'slate',
      });
    });
  });

  describe('display values', () => {
    it('formats common vitals for charts and tables', () => {
      expect(formatVitalDisplayValue({ vitalType: VitalType.BLOOD_PRESSURE, systolic: 120, diastolic: 80 })).toBe(
        '120/80 mmHg',
      );
      expect(
        formatVitalDisplayValue({
          vitalType: VitalType.BLOOD_SUGAR,
          bloodSugarValue: 110,
          bloodSugarUnit: BloodSugarUnit.MG_DL,
        }),
      ).toBe('110 mg/dL');
      expect(formatVitalDisplayValue({ vitalType: VitalType.OXYGEN, oxygenSaturation: 97 })).toBe('97% SpO2');
    });
  });
});
