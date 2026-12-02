"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { dayRangeToIso, defaultRange } from "@/modules/merchant/lib/date-range";
import { formatKobo } from "@/modules/merchant/lib/format";
import { isStepDone, nextStep, stepTitle } from "@/modules/merchant/lib/onboarding-steps";
import { Loading, MerchantError, Page, Section } from "@/modules/merchant/components/shared/ui";
import { GoLiveCard } from "./GoLiveCard";
import { KpiTiles } from "./ReportSummaryView";

export function MerchantHomeScreen() {
  const { overview, mode, can } = useMerchant();
  const reads = can("shipments.read");
  const wallet = useQuery({ queryKey: QUERY_KEYS.merchantScoped(mode, "wallet"), queryFn: () => merchantMoneyService.getWallet(mode), retry: false });
  const report = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "report", "home"),
    queryFn: () => merchantMoneyService.getReportSummary(mode, dayRangeToIso(defaultRange(30))),
    enabled: reads,
    retry: false,
  });
  const { items } = overview.onboarding;
  const complete = items.filter(isStepDone).length;
  const upNext = nextStep(items);
  const setup = ["draft", "changes_requested"].includes(overview.merchant.status);

  return (
    <Page title="Home" wide actions={can("shipments.write") && <Link href={ROUTES.merchantShipmentNew}><Button size="sm">New shipment</Button></Link>}>
      {setup && (
        <Section title="Finish setting up">
          <p className="text-[13px] text-text-secondary">
            {complete} of {items.length} steps done.{" "}
            {upNext ? <>Next: <strong className="text-text-primary">{stepTitle(upNext.key, overview.merchant.type)}</strong>.</> : "Submit your business so we can review it."}
          </p>
          {can("account.manage") && (
            <Link href={ROUTES.merchantOnboarding} className="self-start">
              <Button size="sm">{upNext ? "Continue setup" : "Submit for review"}</Button>
            </Link>
          )}
        </Section>
      )}
      <Section title={`${mode === "test" ? "Test" : "Live"} wallet`} action={<Link href={ROUTES.merchantWallet} className="text-[12.5px] font-semibold text-brand-blue">Open wallet</Link>}>
        <p className="font-display text-[24px] font-bold">{wallet.data ? formatKobo(wallet.data.availableKobo) : "–"} <span className="text-[12px] font-sans font-normal text-text-muted">available</span></p>
        <MerchantError error={wallet.error} />
      </Section>
      {reads && (
        <>
          <h2 className="text-[15px] font-semibold text-text-primary">Last 30 days</h2>
          {report.isLoading && <Loading />}
          <MerchantError error={report.error} />
          {report.data && <KpiTiles report={report.data} />}
          <GoLiveCard />
        </>
      )}
    </Page>
  );
}
