"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui";
import { isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useAuth } from "@/modules/auth/hooks/use-auth";
import { consumerAppLink } from "@/lib/consumer-app";
import { MerchantContext, useMerchantOverview } from "@/modules/merchant/hooks/use-merchant";
import { useFreshUser } from "@/modules/merchant/hooks/use-fresh-user";
import { useMerchantModeStore } from "@/store/merchant-mode.store";
import { useCurrentUser } from "@/store/auth.store";
import { cn } from "@/lib/utils";
import { Loading, MerchantError } from "@/modules/merchant/components/shared/ui";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { SettingsLayout } from "./SettingsLayout";
import { mainNavItems, settingsGroups, settingsNavItem } from "./navigation";
import { Tour } from "../tour/Tour";
import { tourSteps } from "../tour/tour-steps";
import { hasSeenTour, markTourSeen } from "../tour/tour-storage";
import { isNavActive } from "@/components/layout/nav-config";
import type { Merchant, MerchantOverview, MerchantPermission, Mode } from "@/core/types";

const PLATFORM_RETRY_MS = 60_000;

/** Loads the account, decides where a non-member goes (guide §5.2), then renders the dashboard frame. */
export function MerchantShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  useFreshUser();
  const overview = useMerchantOverview();
  const code = isApiError(overview.error) ? overview.error.code : null;

  useEffect(() => {
    if (code === "NOT_A_MERCHANT_MEMBER") router.replace(ROUTES.merchantCreate);
  }, [code, router]);

  const { refetch } = overview;
  useEffect(() => {
    if (code !== "MERCHANT_PLATFORM_DISABLED") return;
    const timer = setInterval(() => refetch(), PLATFORM_RETRY_MS);
    return () => clearInterval(timer);
  }, [code, refetch]);

  if (code === "MERCHANT_PLATFORM_DISABLED") {
    return <FullPage title="We'll be right back">Merchant services are temporarily unavailable. We&apos;ll keep checking.</FullPage>;
  }
  if (code === "NOT_A_MERCHANT_MEMBER" || overview.isLoading) return <Loading />;
  // A failed background refetch keeps showing the account we already have.
  if (!overview.data) {
    return (
      <FullPage title="We couldn't open your merchant account">
        {code === "EMAIL_NOT_VERIFIED" ? <VerifyEmailBanner /> : <MerchantError error={overview.error} />}
        <Button variant="outline" onClick={() => refetch()}>Try again</Button>
      </FullPage>
    );
  }

  return <Dashboard overview={overview.data}>{children}</Dashboard>;
}

function FullPage({ title, children }: { title: string; children: React.ReactNode }) {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg-canvas px-6">
      <div className="w-full max-w-[420px] flex flex-col gap-4 text-center">
        <h1 className="font-display text-[20px] font-bold text-text-primary">{title}</h1>
        <div className="text-[14px] text-text-secondary flex flex-col gap-3 text-left">{children}</div>
        <button type="button" className="text-[13px] text-text-muted" onClick={() => logout()}>Log out</button>
      </div>
    </div>
  );
}

function statusBanner(merchant: Merchant): { text: string; tone: string } | null {
  switch (merchant.status) {
    case "draft":
      return { text: "Finish setting up to go live. You can use test mode meanwhile.", tone: "bg-status-info-bg border-brand-blue" };
    case "submitted":
    case "in_review":
      return { text: "We're reviewing your details, usually within one working day. Your details can't be changed until we're done.", tone: "bg-status-info-bg border-brand-blue" };
    case "changes_requested":
      return { text: `We need a few changes before we can approve you.${merchant.decisionNote ? ` ${merchant.decisionNote}` : ""}`, tone: "bg-status-warning-bg border-status-warning" };
    case "rejected":
      return { text: `We couldn't approve this account.${merchant.decisionNote ? ` ${merchant.decisionNote}` : ""}`, tone: "bg-status-danger-bg border-status-danger" };
    case "suspended":
      return { text: `Your account is suspended${merchant.suspensionReason ? `: ${merchant.suspensionReason}` : ""}. Contact your account manager.`, tone: "bg-status-danger-bg border-status-danger" };
    default:
      return null;
  }
}

function Dashboard({ overview, children }: { overview: MerchantOverview; children: React.ReactNode }) {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const { mode: chosen, setMode, hydrate, hasHydrated } = useMerchantModeStore();
  useEffect(() => hydrate(), [hydrate]);

  // Live is for approved accounts; a suspended one can still read it.
  const canUseLive = overview.merchant.status === "approved" || overview.merchant.status === "suspended";
  const mode: Mode = canUseLive ? chosen : "test";

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    // Drop the other mode's shipping and webhook data rather than keep it around.
    queryClient.removeQueries({ queryKey: QUERY_KEYS.merchantScoped(mode) });
  };

  const value = useMemo(
    () => ({ overview, mode, can: (permission: MerchantPermission) => overview.me.permissions.includes(permission) }),
    [overview, mode]
  );
  const banner = statusBanner(overview.merchant);
  const router = useRouter();
  const pathname = usePathname();
  const groups = settingsGroups(overview);
  const settings = settingsNavItem(groups);
  const inSettings = isNavActive(pathname, settings);
  // Business details sits inside Settings, so while setup is unfinished the banner links straight to it.
  const needsSetup =
    ["draft", "changes_requested"].includes(overview.merchant.status) &&
    overview.me.permissions.includes("account.manage") &&
    pathname !== ROUTES.merchantOnboarding;

  // The tutorial is offered once, on Home or on setup (where a new business lands), never over another task.
  // "auto" means not yet decided by the person; "open" and "closed" follow their clicks.
  const [tour, setTour] = useState<"auto" | "open" | "closed">("auto");
  const offerHere = pathname === ROUTES.merchantHome || pathname === ROUTES.merchantOnboarding;
  const userId = user?.id;
  const showTour = hasHydrated && !!userId && (tour === "open" || (tour === "auto" && offerHere && !hasSeenTour(userId)));
  // Once offered, it stays up until closed, whatever happens to the address behind it.
  if (tour === "auto" && showTour) setTour("open");
  const closeTour = () => {
    if (userId) markTourSeen(userId);
    setTour("closed");
  };
  const canSetUp = ["draft", "changes_requested"].includes(overview.merchant.status) && value.can("account.manage");
  const finishAction = canSetUp
    ? { label: "Continue setting up your business", onSelect: () => router.push(ROUTES.merchantOnboarding) }
    : value.can("shipments.write")
      ? { label: mode === "test" ? "Try a test shipment" : "Create a shipment", onSelect: () => router.push(ROUTES.merchantShipmentNew) }
      : undefined;

  if (!hasHydrated) return <Loading />;

  return (
    <MerchantContext.Provider value={value}>
      <AppShell navItems={mainNavItems(overview)} footerItems={[settings]}>
        {mode === "test" && (
          <p className="bg-admin-accent text-white text-center text-[11.5px] font-bold tracking-wide py-1.5" role="status">
            TEST MODE — nothing reaches real Nodes, buyers or money
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-3 border-b border-border-default bg-bg-card">
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-text-primary truncate">{overview.merchant.tradingName}</p>
            {consumerAppLink("/login") && (
              <a href={consumerAppLink("/login")!} className="text-[12px] text-brand-blue font-semibold">
                Switch to my personal account
              </a>
            )}
          </div>
          <div className="flex items-center gap-2">
          <button
            type="button"
            data-tour="tutorial"
            onClick={() => setTour("open")}
            className="h-9 px-3 rounded-full border border-border-default text-[12px] font-bold text-text-secondary hover:bg-bg-subtle"
          >
            <span aria-hidden="true">? </span>Tutorial
          </button>
          <div data-tour="mode" className="flex rounded-full border border-border-default p-0.5" role="group" aria-label="Test or live data">
            {(["test", "live"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                disabled={option === "live" && !canUseLive}
                title={option === "live" && !canUseLive ? "Live mode unlocks when your account is approved" : undefined}
                onClick={() => switchMode(option)}
                className={cn(
                  "px-3.5 h-8 rounded-full text-[12px] font-bold capitalize disabled:opacity-40",
                  mode === option ? (option === "test" ? "bg-admin-accent text-white" : "bg-brand-blue text-white") : "text-text-secondary"
                )}
              >
                {option}
              </button>
            ))}
          </div>
          </div>
        </div>
        {(banner || user?.emailVerifiedAt === null) && (
          <div className="px-4 md:px-6 pt-3 flex flex-col gap-2">
            {user?.emailVerifiedAt === null && <VerifyEmailBanner />}
            {banner && (
              <p className={cn("rounded-[12px] border p-3 text-[13px] text-text-primary", banner.tone)} role="status">
                {banner.text}
                {needsSetup && <> <Link href={ROUTES.merchantOnboarding} className="font-bold text-brand-blue underline">Continue setup</Link></>}
              </p>
            )}
          </div>
        )}
        {/* Remounting on a mode switch clears forms, filters and pagination from the other mode. */}
        {inSettings ? (
          <SettingsLayout groups={groups}><div key={mode} className="pb-4">{children}</div></SettingsLayout>
        ) : (
          <div key={mode} className="pb-4">{children}</div>
        )}
      </AppShell>
      {showTour && (
        <Tour steps={tourSteps({ firstName: user?.firstName ?? "", can: value.can, mode })} finishAction={finishAction} onClose={closeTour} />
      )}
    </MerchantContext.Provider>
  );
}
