/** Inclusive day ranges as picked in `<input type="date">`; days are Lagos calendar days (UTC+1, no DST). */
export interface DayRange { from: string; to: string }

export const MAX_RANGE_DAYS = 93;
const DAY_MS = 86_400_000;

const lagosDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(date);

export function defaultRange(days: number, now = new Date()): DayRange {
  return { from: lagosDay(new Date(now.getTime() - (days - 1) * DAY_MS)), to: lagosDay(now) };
}

/** `from` is inclusive and `to` exclusive on the API, so `to` becomes the start of the following day. */
export function dayRangeToIso({ from, to }: DayRange): { from: string; to: string } {
  const start = new Date(`${from}T00:00:00+01:00`);
  const end = new Date(new Date(`${to}T00:00:00+01:00`).getTime() + DAY_MS);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function rangeProblem(range: DayRange): string | null {
  if (!range.from || !range.to) return "Choose both dates.";
  const { from, to } = dayRangeToIso(range);
  const days = (new Date(to).getTime() - new Date(from).getTime()) / DAY_MS;
  if (days < 1) return "The start must be on or before the end.";
  if (days > MAX_RANGE_DAYS) return `Choose at most ${MAX_RANGE_DAYS} days.`;
  return null;
}
