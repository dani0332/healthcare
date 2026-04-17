export type NoteRow = {
  id: string;
  author_name: string | null;
  content: string;
  created_at: string;
};

function formatNoteWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function trunc(s: string, max: number) {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max).trim()}…`;
}

type Props = {
  notes: NoteRow[];
};

export function NotesSection({ notes }: Props) {
  return (
    <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
      <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
        Care notes
      </h2>

      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-[#8A9A8D] print:text-black">No recent notes.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-4 print:border-black print:bg-white">
              <p className="text-xs text-[#8A9A8D] print:text-black">
                {formatNoteWhen(n.created_at)} · {n.author_name?.trim() || "Someone"}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#1A2E22] print:text-black">{trunc(n.content, 200)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
