import { STORAGE_KEYS } from "@/core/config/constants";

/**
 * Whether this person has finished or skipped the tutorial. Kept on this
 * device only: the backend has no field for it.
 */
const key = (userId: string) => `${STORAGE_KEYS.tourSeen}:${userId}`;

export function hasSeenTour(userId: string): boolean {
  try {
    return window.localStorage.getItem(key(userId)) !== null;
  } catch {
    return false;
  }
}

export function markTourSeen(userId: string): void {
  try {
    window.localStorage.setItem(key(userId), "1");
  } catch {
    // Non-fatal: the tutorial will be offered again.
  }
}
