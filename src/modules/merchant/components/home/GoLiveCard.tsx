"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircleIcon } from "@/components/icons";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { Loading, MerchantError, Section } from "@/modules/merchant/components/shared/ui";

const LINKS: Record<string, string> = {
  approved: ROUTES.merchantOnboarding, two_factor: ROUTES.merchantSecurity, live_secret_key: ROUTES.merchantApiKeys,
  live_webhook: ROUTES.merchantWebhooks, wallet_funded: ROUTES.merchantWallet, low_balance_alert: ROUTES.merchantWallet,
  test_collected: ROUTES.merchantShipments, test_returned: ROUTES.merchantShipments,
};

function readTicks(key: string): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** `GET /merchant/go-live-checklist` (guide §15e). Manual reminders are ticked on this device only. */
export function GoLiveCard() {
  const { overview, mode } = useMerchant();
  const storageKey = `locoomo_merchant_golive_${overview.merchant.id}`;
  const [ticks, setTicks] = useState<string[]>(() => (typeof window === "undefined" ? [] : readTicks(storageKey)));
  const query = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "go-live"),
    queryFn: () => merchantMoneyService.getGoLiveChecklist(mode),
    retry: false,
    // Re-checked each time the user comes back to Home.
    refetchOnMount: "always",
  });

  const tick = (key: string) => {
    const next = ticks.includes(key) ? ticks.filter((k) => k !== key) : [...ticks, key];
    setTicks(next);
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* this device only */ }
  };

  return (
    <Section title="Go-live checklist">
      {query.isLoading && <Loading />}
      <MerchantError error={query.error} />
      {query.data?.ready && <p className="text-[13px] text-status-success font-semibold">You&apos;re ready for live ✓</p>}
      {query.data && !query.data.ready && (
        <ul className="flex flex-col gap-2.5">
          {query.data.items.map((item) => {
            const done = item.kind === "manual" ? ticks.includes(item.key) : !!item.done;
            const href = LINKS[item.key];
            return (
              <li key={item.key} className="flex items-start gap-2.5 text-[13px]">
                {item.kind === "manual" ? (
                  <input type="checkbox" className="mt-1" checked={done} onChange={() => tick(item.key)} aria-label={item.label} />
                ) : done ? (
                  <CheckCircleIcon size={16} className="text-status-success shrink-0 mt-0.5" />
                ) : (
                  <span className="w-4 h-4 rounded-full border-2 border-border-strong shrink-0 mt-0.5" aria-label="Not done" />
                )}
                <span className="min-w-0">
                  <span className="text-text-primary font-medium">{item.label}{item.required ? "" : " (optional)"}</span>
                  {!done && <span className="block text-[12px] text-text-muted">{item.hint}{href && <> <Link href={href} className="text-brand-blue font-semibold">Open</Link></>}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
