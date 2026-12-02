import type { Mode } from "@/core/types";

/** `Locoomo-Mode` plus, for a POST, an `Idempotency-Key`: pass the action's own key, or `true` for a fresh one. */
export function merchantHeaders(mode: Mode, idempotency?: string | true) {
  const headers: Record<string, string> = { "Locoomo-Mode": mode };
  if (idempotency) {
    headers["Idempotency-Key"] = idempotency === true ? crypto.randomUUID() : idempotency;
  }
  return { headers };
}
