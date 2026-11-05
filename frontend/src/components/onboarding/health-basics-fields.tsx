'use client';

import { todayForDateInput } from '@/lib/date-of-birth';
import type { BloodType } from '@/types/profiles';

const bloodTypes: BloodType[] = ['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

type HealthBasicsFieldsProps = {
  dateOfBirth: string;
  bloodType: BloodType;
  onDateOfBirthChange: (value: string) => void;
  onBloodTypeChange: (value: BloodType) => void;
  /** Shown under the date field and used to outline it, when the date will not do. */
  dateOfBirthError?: string | null;
};

export function HealthBasicsFields({
  dateOfBirth,
  bloodType,
  onDateOfBirthChange,
  onBloodTypeChange,
  dateOfBirthError = null,
}: HealthBasicsFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor="onboarding-dob">
          Date of Birth
        </label>
        <input
          id="onboarding-dob"
          type="date"
          max={todayForDateInput()}
          min="1900-01-01"
          aria-invalid={Boolean(dateOfBirthError)}
          aria-describedby={dateOfBirthError ? 'onboarding-dob-error' : undefined}
          value={dateOfBirth}
          onChange={(event) => onDateOfBirthChange(event.target.value)}
          className={`w-full rounded-[8px] border bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:ring-2 ${dateOfBirthError ? 'border-[#c45c4a] ring-2 ring-[#c45c4a]/20' : 'border-[#dfe5e1] focus:border-[#108135]'}`}
        />
        {dateOfBirthError ? (
          <p id="onboarding-dob-error" role="alert" className="mt-1.5 text-xs font-medium text-[#9B4336]">
            {dateOfBirthError}
          </p>
        ) : null}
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
