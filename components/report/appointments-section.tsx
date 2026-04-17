export type ApptRow = {
  id: string;
  title: string;
  doctor_name: string | null;
  specialty: string | null;
  location: string | null;
  appointment_date: string;
  notes: string | null;
};

function formatApptWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

type Props = {
  appointments: ApptRow[];
};

export function AppointmentsSection({ appointments }: Props) {
  return (
    <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
      <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
        Upcoming appointments
      </h2>

      {appointments.length === 0 ? (
        <p className="mt-4 text-sm text-[#8A9A8D] print:text-black">No upcoming appointments scheduled.</p>
      ) : (
        <div className="mt-4 space-y-4">
          <ul className="space-y-3">
            {appointments.map((a) => (
              <li key={a.id} className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-4 print:border-black print:bg-white">
                <p className="font-medium text-[#1A2E22] print:text-black">{formatApptWhen(a.appointment_date)}</p>
                <p className="mt-1 text-sm text-[#5C6D5F] print:text-black">
                  <span className="font-semibold text-[#1A2E22] print:text-black">{a.doctor_name?.trim() || a.title}</span>
                  {a.specialty?.trim() ? ` · ${a.specialty.trim()}` : ""}
                </p>
                {a.location?.trim() ? <p className="mt-1 text-sm text-[#5C6D5F] print:text-black">{a.location.trim()}</p> : null}
                {a.notes?.trim() ? (
                  <div className="mt-3 border-t border-[#E8E0D8] pt-3 print:border-black">
                    <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Questions to ask / prep</p>
                    <p className="mt-1 text-sm text-[#1A2E22] print:text-black">{a.notes.trim()}</p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
