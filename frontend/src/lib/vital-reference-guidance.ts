import type { VitalClassificationTone, VitalType } from '@/types/vitals';

export type VitalReferenceGuidanceRow = {
  label: string;
  range: string;
  copy: string;
  tone: VitalClassificationTone;
};

export type VitalReferenceGuidance = {
  type: VitalType;
  label: string;
  value: string;
  unit: string;
  icon: string;
  source?: string;
  description?: string;
  rows?: VitalReferenceGuidanceRow[];
  note?: string;
};

export const vitalReferenceGuidance: VitalReferenceGuidance[] = [
  {
    type: 'blood_pressure',
    label: 'Blood Pressure',
    value: '< 120 / < 80',
    unit: 'mmHg',
    icon: '/images/dashboard/BloodPressure.svg',
    source: '2017 ACC/AHA Hypertension Guideline categories, as published by the American Heart Association.',
    rows: [
      { label: 'Low', range: 'Below 90 / 60', copy: 'Your blood pressure is lower than typical. If you feel dizzy, faint, or unusually tired, let your care team know.', tone: 'blue' },
      { label: 'Normal', range: 'Below 120 / 80', copy: 'Your blood pressure is in the healthy range. Keep up the habits that support it, like regular activity and a balanced diet.', tone: 'green' },
      { label: 'Elevated', range: '120-129 / below 80', copy: "Your blood pressure is slightly above normal. This is a good time to focus on lifestyle habits that can keep it from rising further.", tone: 'amber' },
      { label: 'High (Stage 1)', range: '130-139 / 80-89', copy: 'Your blood pressure is in the high range. Talk with your doctor about lifestyle changes and whether other steps make sense for you.', tone: 'red' },
      { label: 'High (Stage 2)', range: '140+ / 90+', copy: 'Your blood pressure is significantly high. Contact your doctor soon to discuss a treatment plan.', tone: 'red' },
      { label: 'Crisis', range: 'Above 180 / above 120', copy: 'This reading is dangerously high. Rest for 5 minutes and re-check. If it\'s still this high, contact your doctor right away. If you have chest pain, shortness of breath, vision changes, weakness, or trouble speaking, call 911.', tone: 'purple' },
    ],
  },
  {
    type: 'heart_rate',
    label: 'Heart Rate',
    value: '60 - 100',
    unit: 'bpm',
    icon: '/images/dashboard/HeartRate.svg',
    source: 'American Heart Association resting range, bradycardia, and tachycardia guidance.',
    description: 'These ranges apply to adults at rest.',
    rows: [
      { label: 'Low', range: 'Below 60', copy: 'Your resting heart rate is below the typical range. This is common and healthy in athletes, but if you also feel dizzy, faint, or short of breath, contact your care team.', tone: 'blue' },
      { label: 'Normal', range: '60-100', copy: 'Your resting heart rate is in the typical healthy range.', tone: 'green' },
      { label: 'High', range: 'Above 100', copy: 'Your resting heart rate is above the typical range. Stress, caffeine, fever, dehydration, and some medications can cause this. If it stays high, talk with your doctor.', tone: 'red' },
    ],
    note: 'If a high or low heart rate comes with chest pain, fainting, or trouble breathing, call 911.',
  },
  {
    type: 'blood_sugar',
    label: 'Blood Sugar',
    value: '70 - 140',
    unit: 'mg/dL',
    icon: '/images/dashboard/BloodSugar.svg',
    source: 'American Diabetes Association and CDC guidance.',
    rows: [
      { label: 'Very low', range: 'Below 54', copy: 'Your blood sugar is dangerously low. Treat it right away with fast-acting sugar, such as juice or glucose tablets, and contact your care team. If you feel confused or can\'t treat yourself, call 911.', tone: 'purple' },
      { label: 'Low', range: '54-69', copy: 'Your blood sugar is low. Have a fast-acting sugar source and re-check in 15 minutes.', tone: 'blue' },
      { label: 'Normal', range: '70-140', copy: 'Your blood sugar is in the typical range.', tone: 'green' },
      { label: 'Elevated', range: '141-199', copy: 'Your blood sugar is above the typical range. Occasional highs after meals happen, but if you see this often, mention it to your doctor.', tone: 'amber' },
      { label: 'High', range: '200+', copy: 'Your blood sugar is high. Contact your care team, especially if you have excessive thirst, frequent urination, or blurred vision.', tone: 'red' },
      { label: 'Very high', range: 'Above 250', copy: 'Your blood sugar is very high. Contact your care team promptly. If you feel nauseated, confused, or have trouble breathing, seek emergency care.', tone: 'purple' },
    ],
  },
  {
    type: 'temperature',
    label: 'Temperature',
    value: '97.0 - 99.5',
    unit: '°F',
    icon: '/images/dashboard/Temperature.svg',
    source: 'Mayo Clinic guidance.',
    rows: [
      { label: 'Dangerously low', range: 'Below 95.0', copy: 'Your temperature is in the hypothermia range, which is a medical emergency. Warm up gradually and call 911 or seek emergency care.', tone: 'purple' },
      { label: 'Low', range: '95.0-96.9', copy: 'Your temperature is lower than typical. Re-check in a few minutes. If it stays low or you feel unwell, contact your care team.', tone: 'blue' },
      { label: 'Normal', range: '97.0-99.5', copy: 'Your temperature is in the typical range.', tone: 'green' },
      { label: 'Slightly elevated', range: '99.6-100.3', copy: 'Your temperature is a bit above typical. Rest, drink fluids, and re-check later.', tone: 'amber' },
      { label: 'Fever', range: '100.4-102.9', copy: 'You have a fever. Rest and stay hydrated, and contact your physician if it lasts more than a few days or you feel worse.', tone: 'red' },
      { label: 'High fever', range: '103.0+', copy: 'You have a high fever. Contact your doctor, and seek emergency care if you have a stiff neck, confusion, trouble breathing, or a seizure.', tone: 'purple' },
    ],
  },
  {
    type: 'spo2',
    label: 'Oxygen',
    value: '95 - 100',
    unit: 'SpO₂',
    icon: '/images/dashboard/Oxygen.svg',
    source: 'NIH/MedlinePlus and WHO guidance.',
    rows: [
      { label: 'Normal', range: '95-100%', copy: 'Your oxygen level is in the healthy range.', tone: 'green' },
      { label: 'Below normal', range: '90-94%', copy: 'Your oxygen level is a little low. Sit upright, breathe slowly, and re-check in a few minutes. If it stays here or you have symptoms, contact your doctor.', tone: 'amber' },
      { label: 'Low', range: 'Below 90%', copy: 'Your oxygen level is low. Contact your doctor or seek urgent care right away. If you have shortness of breath, chest pain, confusion, or blue-tinted lips or fingertips, call 911.', tone: 'red' },
    ],
  },
  {
    type: 'weight',
    label: 'Weight',
    value: 'Personalized',
    unit: 'range',
    icon: '/images/dashboard/Weight.svg',
    description: 'A healthy weight depends on your height, age, body type, and health history.',
    note: 'Track your trend over time, and talk with your care team about a target that\'s right for you. Unexplained or rapid weight changes are worth mentioning.',
  },
];

export const vitalReferenceFooter = 'These ranges are general guidelines for adults and are not medical advice or a diagnosis. Your own targets may differ based on your health conditions, medications, and your doctor\'s guidance. Contact your care team with questions about a reading. If you think you\'re having a medical emergency, call 911.';
