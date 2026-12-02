/** Splits CSV text into raw records, keeping quoted line breaks inside their record. */
export function splitCsvRecords(text: string): string[] {
  const records: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') quoted = !quoted;
    if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      records.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  if (current) records.push(current);
  return records.filter((record) => record.trim() !== "");
}

/**
 * The original header plus the rows that failed, so they can be fixed and
 * re-imported. `indexes` are the API's 0-based row indexes (row 0 is the
 * first record after the header). Cells are copied untouched.
 */
export function buildFailedRowsCsv(original: string, indexes: number[]): string {
  const [header = "", ...rows] = splitCsvRecords(original.replace(/^﻿/, ""));
  const picked = [...indexes].sort((a, b) => a - b).map((i) => rows[i]).filter((row): row is string => !!row);
  return [header, ...picked].join("\r\n") + "\r\n";
}
