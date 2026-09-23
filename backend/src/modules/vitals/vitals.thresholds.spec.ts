import { VitalType } from '../shared/enums/domain.enums';
import {
  DEFAULT_VITAL_THRESHOLDS,
  classifyVital,
  getActiveVitalThresholds,
  setActiveVitalThresholds,
} from './vitals.classification';

function bp(systolic: number, diastolic: number) {
  return classifyVital({ vitalType: VitalType.BLOOD_PRESSURE, systolic, diastolic });
}

describe('configurable vital thresholds', () => {
  afterEach(() => setActiveVitalThresholds(null));

  it('starts from the clinical defaults', () => {
    expect(getActiveVitalThresholds()).toEqual(DEFAULT_VITAL_THRESHOLDS);
  });

  it('classifies blood pressure against the default categories', () => {
    expect(bp(110, 70)?.bucket).toBe('normal');
    expect(bp(125, 70)?.bucket).toBe('elevated');
    expect(bp(135, 85)?.bucket).toBe('stage1');
    expect(bp(145, 95)?.bucket).toBe('stage2');
    expect(bp(190, 130)?.bucket).toBe('crisis');
  });

  it('honours a configured stage 1 threshold', () => {
    setActiveVitalThresholds({ bpStage1Systolic: 150, bpStage1Diastolic: 95 });

    // 135/85 was stage 1 under the defaults; with the band moved it is merely elevated.
    expect(bp(135, 85)?.bucket).toBe('elevated');
  });

  it('fills unspecified fields from the defaults rather than leaving them undefined', () => {
    setActiveVitalThresholds({ bpCrisisSystolic: 200 });

    const active = getActiveVitalThresholds();
    expect(active.bpCrisisSystolic).toBe(200);
    expect(active.bpStage2Systolic).toBe(DEFAULT_VITAL_THRESHOLDS.bpStage2Systolic);
  });

  it('reverts to the clinical defaults when cleared, which is the safe failure direction', () => {
    setActiveVitalThresholds({ bpCrisisSystolic: 999 });
    setActiveVitalThresholds(null);

    expect(getActiveVitalThresholds()).toEqual(DEFAULT_VITAL_THRESHOLDS);
    expect(bp(190, 130)?.bucket).toBe('crisis');
  });

  it('honours configured glucose bands', () => {
    setActiveVitalThresholds({ glucoseLowMgDl: 80 });

    const reading = classifyVital({
      vitalType: VitalType.BLOOD_SUGAR,
      bloodSugarValue: 75,
      bloodSugarUnit: null,
      bloodSugarContext: null,
    });

    // 75 is normal under the default cut-off of 70, and low once it moves to 80.
    expect(reading?.bucket).toBe('low');
  });
});
