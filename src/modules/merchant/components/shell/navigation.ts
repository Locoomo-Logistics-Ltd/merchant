import {
  AlertTriangleIcon, BarChartIcon, BellRingIcon, HomeIcon, PackageIcon, RefreshCcwIcon, SettingsIcon, TruckIcon, WalletIcon,
} from "@/components/icons";
import type { NavItem } from "@/components/layout/nav-config";
import { ROUTES } from "@/core/config/constants";
import type { MerchantOverview, MerchantPermission } from "@/core/types";

export interface SettingsGroup {
  title: string;
  items: NavItem[];
}

const present = <T,>(items: (T | false)[]): T[] => items.filter((item): item is T => item !== false);

const allowed = (overview: MerchantOverview) => (permission: MerchantPermission) => overview.me.permissions.includes(permission);

/** The day-to-day links. The first three are also the phone's bottom tabs. */
export function mainNavItems(overview: MerchantOverview): NavItem[] {
  const reads = allowed(overview)("shipments.read");
  const items = present<NavItem>([
    { label: "Home", href: ROUTES.merchantHome, icon: HomeIcon, exact: true },
    reads && { label: "Shipments", href: ROUTES.merchantShipments, icon: PackageIcon },
    { label: "Wallet", href: ROUTES.merchantWallet, icon: WalletIcon },
    reads && { label: "Pick links", href: ROUTES.merchantPickLinks, icon: BellRingIcon },
    reads && !!overview.merchant.hubNodeId && { label: "Manifests", href: ROUTES.merchantManifests, icon: TruckIcon },
    reads && { label: "Returns", href: ROUTES.merchantReturns, icon: RefreshCcwIcon },
    reads && { label: "Claims", href: ROUTES.merchantClaims, icon: AlertTriangleIcon },
    reads && { label: "Reports", href: ROUTES.merchantReports, icon: BarChartIcon },
  ]);
  return items.map((item) => (item.href === ROUTES.merchantPickLinks ? { ...item, startsGroup: true } : item));
}

/** Setup and administration, shown in the Settings menu. Same permission rules as before the move. */
export function settingsGroups(overview: MerchantOverview): SettingsGroup[] {
  const can = allowed(overview);
  const item = (label: string, href: string): NavItem => ({ label, href, icon: SettingsIcon });
  const groups: SettingsGroup[] = [
    {
      title: "Business",
      items: present<NavItem>([
        item("General", ROUTES.merchantSettings),
        can("account.manage") && item("Business details", ROUTES.merchantOnboarding),
        item("Team", ROUTES.merchantTeam),
      ]),
    },
    {
      title: "Developers",
      items: can("developers.manage")
        ? [item("API keys", ROUTES.merchantApiKeys), item("Webhooks", ROUTES.merchantWebhooks), item("API logs", ROUTES.merchantApiLogs)]
        : [],
    },
    { title: "Your account", items: [item("Security", ROUTES.merchantSecurity)] },
  ];
  return groups.filter((group) => group.items.length > 0);
}

/** The one Settings entry in the main navigation; it stays highlighted on every settings page. */
export function settingsNavItem(groups: SettingsGroup[]): NavItem {
  return {
    label: "Settings",
    href: ROUTES.merchantSettings,
    icon: SettingsIcon,
    activePaths: groups.flatMap((group) => group.items.map((entry) => entry.href)),
  };
}
