"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/icons";
import { isNavActive, type NavItem } from "./nav-config";
import { useCurrentUser } from "@/store/auth.store";
import { SIDEBAR_MODES, useSidebarStore, type SidebarMode } from "@/store/sidebar.store";

interface SidebarProps {
  items?: NavItem[];
  /** Pinned to the bottom, apart from the day-to-day links. */
  footerItems?: NavItem[];
}

const MODE_LABELS: Record<SidebarMode, string> = {
  expanded: "Expanded",
  collapsed: "Collapsed",
  hover: "Expand on hover",
};

/**
 * Desktop sidebar (`md` and up). It can stay expanded, stay as an icon
 * rail, or be a rail that opens over the page on hover or keyboard focus.
 */
export function Sidebar({ items = [], footerItems = [] }: SidebarProps) {
  const pathname = usePathname();
  const user = useCurrentUser();
  const { mode, hydrate, setMode } = useSidebarStore();
  useEffect(() => hydrate(), [hydrate]);

  const [hovered, setHovered] = useState(false);
  const [keyboardInside, setKeyboardInside] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const open = mode === "expanded" || (mode === "hover" && (hovered || keyboardInside || menuOpen));

  const row = "relative flex items-center gap-3 h-10 px-[11px] rounded-[10px] text-[14px] font-medium transition-colors whitespace-nowrap overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue";
  const label = cn("transition-opacity duration-150", open ? "opacity-100" : "opacity-0");

  const link = (item: NavItem) => {
    const active = isNavActive(pathname, item);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        data-tour={item.href}
        className={cn(row, active ? "bg-status-info-bg text-brand-blue" : "text-text-secondary hover:bg-bg-subtle")}
        aria-current={active ? "page" : undefined}
        title={open ? undefined : item.label}
      >
        <Icon size={18} filled={active} className="shrink-0" />
        <span className={label}>{item.label}</span>
      </Link>
    );
  };

  return (
    // The outer box reserves the width; in hover mode the panel opens over the page instead of pushing it.
    <div className={cn("hidden md:block shrink-0 h-screen sticky top-0 z-30 transition-[width] duration-150", mode === "expanded" ? "w-[232px]" : "w-16")}>
      <aside
        data-state={open ? "open" : "rail"}
        className={cn(
          "absolute inset-y-0 left-0 flex flex-col border-r border-border-default bg-bg-card transition-[width] duration-150",
          open ? "w-[232px]" : "w-16",
          mode === "hover" && open && "shadow-[var(--shadow-raised)]"
        )}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(e) => { if (e.target.matches(":focus-visible")) setKeyboardInside(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setKeyboardInside(false); }}
      >
        <div className="flex items-center gap-2.5 px-[19px] h-[var(--top-bar-height)] shrink-0 border-b border-border-default overflow-hidden whitespace-nowrap">
          <span className="shrink-0"><LogoMark size={26} /></span>
          <span className={cn("font-display font-bold text-[16px] text-text-primary tracking-tight", label)}>LOCOOMO</span>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-3 flex flex-col gap-0.5 *:shrink-0" aria-label="Primary navigation">
          {items.map((item) => (
            <div key={item.href} className="flex flex-col">
              {item.startsGroup && <hr className="my-2 border-border-default" />}
              {link(item)}
            </div>
          ))}
        </nav>

        <div className="shrink-0 px-3 py-2 flex flex-col gap-0.5 border-t border-border-default">
          {footerItems.map(link)}
          <SidebarControl mode={mode} onChange={setMode} open={menuOpen} setOpen={setMenuOpen} rowClass={row} labelClass={label} showTitle={!open} />
        </div>

        {user && (
          <div className="shrink-0 px-[14px] py-3 border-t border-border-default flex items-center gap-3 overflow-hidden whitespace-nowrap">
            <div className="w-9 h-9 rounded-full bg-status-info-bg text-brand-blue flex items-center justify-center font-semibold text-[13px] shrink-0" title={open ? undefined : `${user.firstName} ${user.lastName}`}>
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <div className={cn("min-w-0", label)}>
              <p className="text-[13px] font-semibold text-text-primary truncate">{user.firstName} {user.lastName}</p>
              <p className="text-[12px] text-text-muted truncate">{user.email}</p>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function SidebarControl({
  mode, onChange, open, setOpen, rowClass, labelClass, showTitle,
}: {
  mode: SidebarMode;
  onChange: (mode: SidebarMode) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  rowClass: string;
  labelClass: string;
  showTitle: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative">
      {open && (
        <div className="absolute bottom-full left-0 mb-1 w-[200px] rounded-[12px] border border-border-default bg-bg-card p-1.5 shadow-[var(--shadow-raised)] z-40" role="group" aria-label="Sidebar control">
          <p className="px-2.5 py-1.5 text-[11.5px] font-bold uppercase tracking-wide text-text-muted">Sidebar control</p>
          {SIDEBAR_MODES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              className="w-full flex items-center gap-2.5 px-2.5 h-9 rounded-[8px] text-[13px] text-text-primary text-left hover:bg-bg-subtle"
              onClick={() => { onChange(option); setOpen(false); }}
            >
              <span aria-hidden="true" className={cn("w-2 h-2 rounded-full", mode === option ? "bg-brand-blue" : "bg-transparent")} />
              {MODE_LABELS[option]}
            </button>
          ))}
        </div>
      )}
      <button
        ref={button}
        type="button"
        className={cn(rowClass, "w-full text-text-muted hover:bg-bg-subtle")}
        aria-label="Sidebar control"
        aria-expanded={open}
        title={showTitle ? "Sidebar control" : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
        </svg>
        <span className={labelClass}>Sidebar</span>
      </button>
    </div>
  );
}
