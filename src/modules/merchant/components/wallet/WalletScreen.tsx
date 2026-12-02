"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Input } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { isSafePaymentUrl } from "@/lib/safe-url";
import { cn } from "@/lib/utils";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatKobo, nairaToKobo } from "@/modules/merchant/lib/format";
import { ExportDialog } from "@/modules/merchant/components/shared/ExportDialog";
import { ConfirmDialog, Loading, MerchantError, Page, Section, Tabs } from "@/modules/merchant/components/shared/ui";
import { Documents, Holds, Statement, TopUps } from "./WalletTabs";
import { TopUpReturn } from "./TopUpReturn";
import { FundingAccountCard } from "./FundingAccountCard";

const MIN_TOP_UP_KOBO = 1_000 * 100;
const MAX_TOP_UP_KOBO = 10_000_000 * 100;
type Tab = "statement" | "holds" | "topups" | "documents";

export function WalletScreen() {
  const { mode, can } = useMerchant();
  const manage = can("wallet.manage");
  const returnedTopUp = useSearchParams().get("topUp");
  const [tab, setTab] = useState<Tab>("statement");
  const [dialog, setDialog] = useState<"topup" | "reset" | "export" | null>(null);

  const wallet = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "wallet"),
    queryFn: () => merchantMoneyService.getWallet(mode),
    retry: false,
  });
  const reset = useMerchantAction({
    mutationFn: merchantMoneyService.resetTestWallet,
    invalidate: [QUERY_KEYS.merchantScoped("test")],
    success: "Your test balance is ₦1,000,000 again.",
    onSuccess: () => setDialog(null),
  });
  const w = wallet.data;
  const negative = !!w && w.balanceKobo < 0;

  return (
    <Page title={`Wallet · ${mode === "test" ? "Test" : "Live"}`} wide
      actions={
        <>
          {manage && <Button size="sm" onClick={() => setDialog("topup")}>Top up</Button>}
          {mode === "test" && can("shipments.write") && <Button size="sm" variant="outline" onClick={() => { reset.reset(); setDialog("reset"); }}>Reset test wallet</Button>}
          {manage && <Button size="sm" variant="ghost" onClick={() => setDialog("export")}>Download CSV</Button>}
        </>
      }>
      {returnedTopUp && <TopUpReturn id={returnedTopUp} onRetry={() => setDialog("topup")} />}
      {wallet.isLoading && <Loading />}
      <MerchantError error={wallet.error}>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => wallet.refetch()}>Retry</Button>
      </MerchantError>
      {w && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card padding="md"><p className="text-[12px] text-text-muted">Available to ship with</p><p className="font-display text-[26px] font-bold">{formatKobo(w.availableKobo)}</p></Card>
          <Card padding="md"><p className="text-[12px] text-text-muted">Held for shipments</p><p className="font-display text-[20px] font-bold">{formatKobo(w.heldKobo)}</p></Card>
          <Card padding="md"><p className="text-[12px] text-text-muted">Balance</p><p className={cn("font-display text-[20px] font-bold", negative && "text-status-danger")}>{formatKobo(w.balanceKobo)}</p></Card>
        </div>
      )}
      {negative && (
        <p className="text-[13px] text-status-danger" role="status">
          {mode === "live" ? "Your balance is negative. New shipments are paused until you top up." : "Your balance is negative. Reset your test wallet to keep testing."}
        </p>
      )}

      {mode === "live" ? <FundingAccountCard /> : <p className="text-[12.5px] text-text-muted">Bank transfers are for your live wallet.</p>}
      {w && manage && <LowBalance key={String(w.lowBalanceThresholdKobo)} current={w.lowBalanceThresholdKobo ?? null} />}
      <Discount />

      {manage && (
        <>
          <Tabs value={tab} onChange={setTab} options={[
            { value: "statement", label: "Statement" }, { value: "holds", label: "Held for shipments" },
            { value: "topups", label: "Top-ups" }, { value: "documents", label: "Documents" },
          ]} />
          {tab === "statement" && <Statement />}
          {tab === "holds" && <Holds />}
          {tab === "topups" && <TopUps />}
          {tab === "documents" && <Documents />}
        </>
      )}

      {dialog === "topup" && <TopUpDialog onClose={() => setDialog(null)} />}
      {dialog === "export" && <ExportDialog kind="wallet-entries" onClose={() => setDialog(null)} />}
      {dialog === "reset" && (
        <ConfirmDialog title="Reset your test balance?" confirmLabel="Reset" message="It goes back to ₦1,000,000. Open holds stay."
          isPending={reset.isPending} error={reset.error} onClose={() => setDialog(null)} onConfirm={() => reset.mutate()} />
      )}
    </Page>
  );
}

function TopUpDialog({ onClose }: { onClose: () => void }) {
  const { mode } = useMerchant();
  const [amount, setAmount] = useState("");
  const idempotency = useIdempotencyKey();
  const kobo = nairaToKobo(amount);
  const valid = kobo !== null && kobo >= MIN_TOP_UP_KOBO && kobo <= MAX_TOP_UP_KOBO;

  const start = useMerchantAction({
    mutationFn: async (amountKobo: number) => {
      const started = await merchantMoneyService.startTopUp(mode, amountKobo, idempotency.keyFor({ mode, amountKobo }));
      // Never navigate anywhere but Paystack's hosted checkout.
      if (!isSafePaymentUrl(started.authorizationUrl)) throw new Error("We couldn't open the payment page safely. Please try again.");
      return started;
    },
    onSuccess: (started) => window.location.assign(started.authorizationUrl),
  });

  return (
    <ConfirmDialog title={`Top up your ${mode} wallet`} confirmLabel="Pay by card" disabled={!valid}
      message={mode === "test" ? "Use a Paystack test card." : "You'll pay on Paystack's secure page."}
      // Stays busy while the browser leaves for Paystack.
      isPending={start.isPending || start.isSuccess} error={start.error} onClose={onClose} onConfirm={() => kobo !== null && start.mutate(kobo)}>
      <Input label="Amount (₦1,000 – ₦10,000,000)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus
        error={amount && !valid ? "Enter an amount between ₦1,000 and ₦10,000,000" : undefined}
        hint="Card fees are deducted from the amount added to your wallet." />
    </ConfirmDialog>
  );
}

function LowBalance({ current }: { current: number | null }) {
  const { mode } = useMerchant();
  const [amount, setAmount] = useState(current !== null ? String(current / 100) : "");
  const kobo = amount.trim() ? nairaToKobo(amount) : null;
  const invalid = !!amount.trim() && kobo === null;
  const save = useMerchantAction({
    mutationFn: (value: number | null) => merchantMoneyService.setLowBalanceThreshold(mode, value),
    invalidate: [QUERY_KEYS.merchantScoped(mode, "wallet")],
    success: "Low-balance alert saved.",
  });
  return (
    <Section title="Low-balance alert">
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!invalid) save.mutate(kobo); }}>
        <div className="flex-1 min-w-[200px]">
          <Input label="Warn me when available balance is below ₦" hint="Leave empty to turn it off." inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={invalid ? "Enter an amount" : undefined} />
        </div>
        <Button type="submit" variant="outline" disabled={invalid} isLoading={save.isPending}>Save</Button>
      </form>
      <MerchantError error={save.error} />
    </Section>
  );
}

function Discount() {
  const { mode } = useMerchant();
  const pricing = useQuery({ queryKey: QUERY_KEYS.merchantScoped(mode, "pricing"), queryFn: () => merchantMoneyService.getDiscount(mode), retry: false });
  const d = pricing.data;
  if (pricing.error) return <MerchantError error={pricing.error} title="Couldn't load your discount" />;
  if (!d) return null;
  return (
    <Section title="Volume discount">
      <p className="text-[13px] text-text-secondary">
        <strong className="text-text-primary">{d.percent}%</strong> this month
        {d.source === "negotiated" ? " — your negotiated rate." : ` (${d.basis.shipments} shipments in ${d.basis.month}).`}
        {d.nextTier && ` Ship ${Math.max(0, d.nextTier.minShipments - d.basis.shipments)} more this month to get ${d.nextTier.percent}% next month.`}
      </p>
    </Section>
  );
}
