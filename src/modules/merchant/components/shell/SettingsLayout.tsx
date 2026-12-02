"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavActive } from "@/components/layout/nav-config";
import { cn } from "@/lib/utils";
import type { SettingsGroup } from "./navigation";

/** The second menu on settings pages: a column on wide screens, a scrolling row on narrow ones. */
export function SettingsLayout({ groups, children }: { groups: SettingsGroup[]; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="lg:flex lg:items-start">
      <nav
        aria-label="Settings"
        className="flex gap-1 overflow-x-auto px-4 md:px-6 py-2 border-b border-border-default bg-bg-card lg:flex-col lg:gap-4 lg:w-[208px] lg:shrink-0 lg:overflow-visible lg:px-3 lg:py-5 lg:border-b-0 lg:bg-transparent lg:sticky lg:top-0"
      >
        <p className="hidden lg:block px-3 font-display text-[16px] font-bold text-text-primary">Settings</p>
        {groups.map((group) => (
          <div key={group.title} className="flex gap-1 lg:flex-col lg:gap-0.5">
            <p className="hidden lg:block px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-text-muted">{group.title}</p>
            {group.items.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  // In the scrolling row, keep the current page's link in view.
                  ref={active ? (element) => element?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
                  className={cn(
                    "shrink-0 flex items-center h-9 px-3 rounded-[8px] text-[13px] font-medium whitespace-nowrap",
                    active ? "bg-status-info-bg text-brand-blue font-semibold" : "text-text-secondary hover:bg-bg-subtle"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
