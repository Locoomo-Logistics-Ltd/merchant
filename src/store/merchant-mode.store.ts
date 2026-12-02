import { create } from "zustand";
import { STORAGE_KEYS } from "@/core/config/constants";
import type { Mode } from "@/core/types";

interface MerchantModeState {
  /** The Test/Live choice. What's actually in effect is resolved against the account's status (`MerchantShell`). */
  mode: Mode;
  hasHydrated: boolean;
  hydrate: () => void;
  setMode: (mode: Mode) => void;
}

/** Test unless the user chose Live (guide §11). Manual localStorage, like `active-node.store`. */
export const useMerchantModeStore = create<MerchantModeState>((set, get) => ({
  mode: "test",
  hasHydrated: false,
  hydrate: () => {
    if (get().hasHydrated || typeof window === "undefined") return;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(STORAGE_KEYS.merchantMode);
    } catch {
      stored = null;
    }
    set({ mode: stored === "live" ? "live" : "test", hasHydrated: true });
  },
  setMode: (mode) => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.merchantMode, mode);
    } catch {
      // Non-fatal: the choice just won't survive a reload.
    }
    set({ mode });
  },
}));
