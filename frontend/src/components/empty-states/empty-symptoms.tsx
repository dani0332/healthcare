'use client';

export function EmptySymptoms() {
  return (
    <section className="rounded-2xl border border-dashed border-[#DCE8E0] bg-[#F1F8F3] p-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#108135]">Nothing logged yet</p>
      <h3 className="mt-2 font-display text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">Start the symptom journal</h3>
      <p className="mt-3 text-sm leading-7 text-[#5C6D5F]">
        Capture symptoms, severity, timing, notes, and photos so patterns are easier to share with the care circle or a doctor.
      </p>
    </section>
  );
}
