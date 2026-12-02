import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import type { NavItem } from "./nav-config";

interface AppShellProps {
  children: React.ReactNode;
  navItems?: NavItem[];
  /** Pinned to the bottom of the sidebar; in the "More" sheet on phones. */
  footerItems?: NavItem[];
}

/**
 * Top-level responsive shell for all authenticated screens, shared
 * dashboard screen.
 * Desktop: Sidebar (left) + content.
 * Mobile: full-width content + BottomNav (bottom).
 * Each child screen supplies its own TopBar/header as needed.
 * Pass `navItems` to switch the nav set per role; defaults to the
 * User module's items if omitted.
 */
export function AppShell({ children, navItems, footerItems }: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-bg-canvas">
      <Sidebar items={navItems} footerItems={footerItems} />
      <div className="flex-1 min-w-0 pb-[var(--bottom-nav-height)] md:pb-0">
        <div className="mx-auto w-full `max-w-(--app-max-width)`]">{children}</div>
      </div>
      <BottomNav items={navItems} moreItems={footerItems} />
    </div>
  );
}
