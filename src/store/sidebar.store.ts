import { create } from "zustand";
import { STORAGE_KEYS } from "@/core/config/constants";

export const SIDEBAR_MODES = ["expanded", "collapsed", "hover"] as const;
export type SidebarMode = (typeof SIDEBAR_MODES)[number];

interface SidebarState {
  mode: SidebarMode;
  hydrate: () => void;
  setMode: (mode: SidebarMode) => void;
}

/** The desktop sidebar choice, kept on this device. Expanded until the user picks otherwise, so labels are visible. */
export const useSidebarStore = create<SidebarState>((set) => ({
  mode: "expanded",
  hydrate: () => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.sidebarMode);
      const mode = SIDEBAR_MODES.find((option) => option === stored);
      if (mode) set({ mode });
    } catch {
      // Non-fatal: the default stays.
    }
  },
  setMode: (mode) => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sidebarMode, mode);
    } catch {
      // Non-fatal: the choice just won't survive a reload.
    }
    set({ mode });
  },
}));
