/** Parse YYYY-MM-DD as local noon to avoid timezone drift. */
export function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
