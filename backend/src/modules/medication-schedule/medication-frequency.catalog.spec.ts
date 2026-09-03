import { MEDICATION_FREQUENCIES, resolveFrequency } from './medication-frequency.catalog';

describe('medication frequency catalog', () => {
  describe('structure', () => {
    it('has unique keys', () => {
      const keys = MEDICATION_FREQUENCIES.map((frequency) => frequency.key);
      expect(new Set(keys).size).toBe(keys.length);
    });

    it('has no lookup term claimed by two entries', () => {
      const seen = new Map<string, string>();
      for (const frequency of MEDICATION_FREQUENCIES) {
        for (const term of [frequency.key, frequency.label, ...frequency.aliases]) {
          const normalized = term.toLowerCase().trim();
          const owner = seen.get(normalized);
          expect(owner ?? frequency.key).toBe(frequency.key);
          seen.set(normalized, frequency.key);
        }
      }
    });

    it('keeps every alias lowercase and trimmed so lookups cannot miss', () => {
      for (const frequency of MEDICATION_FREQUENCIES) {
        for (const alias of frequency.aliases) {
          expect(alias).toBe(alias.toLowerCase().trim());
        }
      }
    });

    it('uses valid HH:mm slots in ascending order', () => {
      for (const frequency of MEDICATION_FREQUENCIES) {
        for (const time of frequency.times) {
          expect(time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
        }
        expect(frequency.times).toEqual([...frequency.times].sort());
      }
    });

    it('gives every schedulable entry a usable interval and cap', () => {
      for (const frequency of MEDICATION_FREQUENCIES.filter((entry) => entry.schedulable)) {
        expect(frequency.times.length).toBeGreaterThan(0);
        expect(['day', 'week', 'month']).toContain(frequency.intervalUnit);
        expect(frequency.intervalCount).toBeGreaterThan(0);
        expect(frequency.maxScheduleDays).toBeGreaterThan(0);
      }
    });

    it('nulls the interval on unschedulable entries rather than zeroing it', () => {
      for (const frequency of MEDICATION_FREQUENCIES.filter((entry) => !entry.schedulable)) {
        expect(frequency.times).toEqual([]);
        expect(frequency.intervalUnit).toBeNull();
        expect(frequency.intervalCount).toBeNull();
        expect(frequency.maxScheduleDays).toBeNull();
      }
    });

    it('keeps every schedule under roughly 150 generated doses', () => {
      const daysPerInterval = { day: 1, week: 7, month: 30 };
      for (const frequency of MEDICATION_FREQUENCIES.filter((entry) => entry.schedulable)) {
        const intervalDays = daysPerInterval[frequency.intervalUnit!] * frequency.intervalCount!;
        const doses = (frequency.maxScheduleDays! / intervalDays) * frequency.times.length;
        expect(doses).toBeLessThanOrEqual(150);
      }
    });
  });

  describe('resolveFrequency', () => {
    it('resolves every label offered by the web client', () => {
      const webOptions = [
        'Once daily',
        'Twice daily',
        'Three times daily',
        'Four times daily',
        'Every morning',
        'Every evening',
        'Every night',
        'Every 8 hours',
        'Every 6 hours',
        'As needed',
        'Weekly',
        'Monthly',
        'Other',
      ];

      for (const option of webOptions) {
        expect(resolveFrequency(option)?.label).toBe(option);
      }
    });

    it('resolves every label offered by the onboarding step form', () => {
      const onboardingOptions = ['Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'As needed', 'Weekly'];

      for (const option of onboardingOptions) {
        expect(resolveFrequency(option)?.label).toBe(option);
      }
    });

    it('resolves the prescription shorthand the dose tracker handled locally', () => {
      expect(resolveFrequency('bid')?.key).toBe('twice_daily');
      expect(resolveFrequency('tid')?.key).toBe('three_times_daily');
      expect(resolveFrequency('qid')?.key).toBe('four_times_daily');
      expect(resolveFrequency('prn')?.key).toBe('as_needed');
      expect(resolveFrequency('qd')?.key).toBe('once_daily');
      expect(resolveFrequency('qhs')?.key).toBe('every_night');
    });

    it('resolves the non-canonical strings already sitting in user data', () => {
      expect(resolveFrequency('Twice daily with meals')?.key).toBe('twice_daily');
      expect(resolveFrequency('Once nightly')?.key).toBe('every_night');
      expect(resolveFrequency('Once daily before breakfast')?.key).toBe('every_morning');
    });

    it('ignores case and surrounding whitespace', () => {
      expect(resolveFrequency('  ONCE DAILY  ')?.key).toBe('once_daily');
      expect(resolveFrequency('B.I.D.')?.key).toBe('twice_daily');
    });

    it('resolves by key as well as by label', () => {
      for (const frequency of MEDICATION_FREQUENCIES) {
        expect(resolveFrequency(frequency.key)?.key).toBe(frequency.key);
      }
    });

    it('returns null for unrecognised text rather than guessing', () => {
      expect(resolveFrequency('take when your knee hurts')).toBeNull();
      expect(resolveFrequency('five times daily')).toBeNull();
      expect(resolveFrequency('')).toBeNull();
      expect(resolveFrequency('   ')).toBeNull();
      expect(resolveFrequency(null)).toBeNull();
      expect(resolveFrequency(undefined)).toBeNull();
    });
  });

  describe('write normalisation', () => {
    it('turns the key the client sends into the label we store', () => {
      expect(resolveFrequency('twice_daily')?.label).toBe('Twice daily');
      expect(resolveFrequency('every_8_hours')?.label).toBe('Every 8 hours');
      expect(resolveFrequency('as_needed')?.label).toBe('As needed');
    });

    it('is idempotent — storing a label and resending it resolves to the same label', () => {
      for (const frequency of MEDICATION_FREQUENCIES) {
        const stored = resolveFrequency(frequency.key)!.label;
        expect(resolveFrequency(stored)?.label).toBe(stored);
      }
    });
  });

  describe('interval semantics', () => {
    it('expresses multiple daily doses as slots, never as a larger interval count', () => {
      const fourTimesDaily = resolveFrequency('Four times daily')!;
      expect(fourTimesDaily.times).toHaveLength(4);
      expect(fourTimesDaily.intervalCount).toBe(1);
    });

    it('keeps weekly and monthly on calendar units so the anchor holds', () => {
      expect(resolveFrequency('Weekly')?.intervalUnit).toBe('week');
      expect(resolveFrequency('Monthly')?.intervalUnit).toBe('month');
    });
  });
});
