import type { HomeIcon } from "@/components/icons";

export interface NavItem {
  label: string;
  href: string;
  icon: typeof HomeIcon;
  /** Active only on this exact path, for a section root whose siblings sit beneath it (`/`). */
  exact?: boolean;
  /** Other sections this item stands for, e.g. Settings and the pages in its menu. */
  activePaths?: string[];
  /** Draw a divider above this item in the sidebar. */
  startsGroup?: boolean;
}

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.activePaths?.some((href) => within(pathname, href))) return true;
  return item.exact ? pathname === item.href : within(pathname, item.href);
}
