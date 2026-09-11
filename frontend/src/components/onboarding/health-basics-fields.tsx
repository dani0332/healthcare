'use client';

import type { BloodType } from '@/types/profiles';

const bloodTypes: BloodType[] = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

type HealthBasicsFieldsProps = {
  dateOfBirth: string;
  bloodType: BloodType;
  onDateOfBirthChange: (value: string) => void;
  onBloodTypeChange: (value: BloodType) => void;
};

export function HealthBasicsFields({
  dateOfBirth,
  bloodType,
  onDateOfBirthChange,
  onBloodTypeChange,
}: HealthBasicsFieldsProps) {
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-dob">
          Date of Birth
        </label>
        <input
          id="onboarding-dob"
          type="date"
          max={today}
          value={dateOfBirth}
          onChange={(event) => onDateOfBirthChange(event.target.value)}
          className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-blood-type">
          Blood Type
        </label>
        <div className="relative">
          <select
            id="onboarding-blood-type"
            value={bloodType}
            onChange={(event) => onBloodTypeChange(event.target.value as BloodType)}
            className="w-full appearance-none rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 pr-12 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
          >
            {bloodTypes.map((option) => (
              <option key={option} value={option}>
                {option === 'unknown' ? 'Unknown' : option}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1A2E22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>
    </div>
  );
}
