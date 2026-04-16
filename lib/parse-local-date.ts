/** Parse YYYY-MM-DD as local noon to avoid timezone drift. */
export function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Local calendar date as YYYY-MM-DD (for dose / check-in keys). */
export function formatLocalYmd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysYmd(ymd: string, deltaDays: number) {
  const base = parseLocalDate(ymd);
  if (Number.isNaN(base.getTime())) return ymd;
  base.setDate(base.getDate() + deltaDays);
  return formatLocalYmd(base);
}
