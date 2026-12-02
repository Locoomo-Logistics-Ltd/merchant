"use client";

import { useState } from "react";

/**
 * One `Idempotency-Key` per user action (guide §3.4). Submitting the same
 * body again — after a timeout or an error — reuses the key, so it can't
 * create twice; a changed body gets a new key (reusing one would be
 * `422 IDEMPOTENCY_KEY_REUSED`). Call `done()` after success.
 */
export function createIdempotencyKeeper() {
  let current: { fingerprint: string; key: string } | null = null;
  return {
    keyFor(payload: unknown): string {
      const fingerprint = JSON.stringify(payload);
      if (current?.fingerprint !== fingerprint) current = { fingerprint, key: crypto.randomUUID() };
      return current.key;
    },
    done() {
      current = null;
    },
  };
}

export function useIdempotencyKey() {
  const [keeper] = useState(createIdempotencyKeeper);
  return keeper;
}
