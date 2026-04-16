/** Best-effort display of "scheduled time" from free-text frequency. */
export function scheduledTimeLabel(frequency: string | null | undefined): string {
  const raw = frequency?.trim() ?? "";
  if (!raw) return "Daily";

  const time24 = raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (time24) {
    const h = Number(time24[1]);
    const m = time24[2];
    const d = new Date();
    d.setHours(h, Number(m), 0, 0);
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }

  const ampm = raw.match(/\b([01]?\d)(?::([0-5]\d))?\s*(am|pm)\b/i);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2] ?? "00";
    const ap = ampm[3]!.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    const d = new Date();
    d.setHours(h, Number(m), 0, 0);
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }

  const firstLine = raw.split(/[\n,;]/)[0]?.trim() ?? raw;
  if (firstLine.length > 48) return `${firstLine.slice(0, 45)}…`;
  return firstLine;
}
