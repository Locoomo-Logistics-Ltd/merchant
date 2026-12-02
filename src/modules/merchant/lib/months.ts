import { lagosMonth } from "./format";

/** Lagos calendar months from `since` to now, newest first (at most five years). */
export function monthsSince(since: string | null | undefined, now = new Date()): string[] {
  const current = lagosMonth(now);
  const first = since ? lagosMonth(new Date(since)) : current;
  const months: string[] = [];
  let [year, month] = current.split("-").map(Number);
  for (let i = 0; i < 60; i++) {
    const value = `${year}-${String(month).padStart(2, "0")}`;
    months.push(value);
    if (value <= first) break;
    month -= 1;
    if (month === 0) { month = 12; year -= 1; }
  }
  return months;
}
