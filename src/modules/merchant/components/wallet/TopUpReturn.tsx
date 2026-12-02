"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { formatKobo } from "@/modules/merchant/lib/format";
import { MerchantError, Section } from "@/modules/merchant/components/shared/ui";

const POLL_MS = 2_000;
const WINDOW_MS = 60_000;

/** Back from Paystack (`/wallet?topUp=…`). The redirect proves nothing: poll until the top-up settles. */
export function TopUpReturn({ id, onRetry }: { id: string; onRetry: () => void }) {
  const { mode } = useMerchant();
  const queryClient = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), WINDOW_MS);
    return () => clearTimeout(timer);
  }, []);

  const topUp = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "top-up", id),
    queryFn: () => merchantMoneyService.getTopUp(mode, id),
    refetchInterval: (q) => (timedOut || (q.state.data && q.state.data.status !== "pending") ? false : POLL_MS),
    retry: false,
  });
  const status = topUp.data?.status;

  useEffect(() => {
    if (status !== "succeeded") return;
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.merchantScoped(mode, "wallet") });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.merchantScoped(mode, "wallet-entries") });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.merchantScoped(mode, "top-ups") });
  }, [status, mode, queryClient]);

  return (
    <Section title="Your card payment">
      <div role="status" className="text-[13px] text-text-primary flex flex-col gap-2">
        {status === "succeeded" && (
          <p>{formatKobo(topUp.data!.creditedKobo)} added to your wallet{topUp.data!.feeKobo > 0 ? ` (card fee ${formatKobo(topUp.data!.feeKobo)})` : ""}.</p>
        )}
        {(status === "failed" || status === "abandoned") && (
          <>
            <p>The payment didn&apos;t go through. You haven&apos;t been charged.</p>
            <Button size="sm" variant="outline" className="self-start" onClick={onRetry}>Try again</Button>
          </>
        )}
        {(topUp.isLoading || status === "pending") && (
          <p>{timedOut ? "Still confirming. We'll email you when it lands." : "Confirming your payment…"}</p>
        )}
      </div>
      <MerchantError error={topUp.error} title="We couldn't check that payment" />
    </Section>
  );
}
