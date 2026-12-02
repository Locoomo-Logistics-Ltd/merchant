/** Money from the merchant API is integer kobo. */
export function formatKobo(kobo: number | null | undefined): string {
  if (kobo === null || kobo === undefined) return "–";
  return (kobo / 100).toLocaleString("en-NG", { style: "currency", currency: "NGN" });
}

/** Naira typed by a person → integer kobo, or `null` if it isn't a non-negative amount with ≤ 2 decimals. */
export function nairaToKobo(input: string): number | null {
  const text = input.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [naira, fraction = ""] = text.split(".");
  const kobo = Number(naira) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(kobo) ? kobo : null;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
}

/** Deadlines are end of day **Lagos** time, so show the Lagos date whatever the device's zone. */
export function formatLagosDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });
}

/** The current Lagos calendar month, `YYYY-MM`. */
export function lagosMonth(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" })
    .format(date)
    .slice(0, 7);
}

export function formatHours(hours: number | null): string {
  if (hours === null || hours === undefined) return "–";
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours - days * 24);
  if (!days) return `${Math.round(hours * 10) / 10} h`;
  return `${days} day${days === 1 ? "" : "s"}${rest ? ` ${rest} h` : ""}`;
}

/** `snake_case` → "Snake case", for values the API may add later. */
export function humanize(value: string): string {
  const text = value.replace(/[_.]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
