"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Input } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { dayRangeToIso, defaultRange, rangeProblem } from "@/modules/merchant/lib/date-range";
import { Loading, MerchantError, Page, Tabs } from "@/modules/merchant/components/shared/ui";
import { KpiTiles, ReportBreakdown } from "./ReportSummaryView";

export function ReportsScreen() {
  const { mode } = useMerchant();
  const [preset, setPreset] = useState<"7" | "30" | "90" | "custom">("30");
  const [range, setRange] = useState(() => defaultRange(30));
  const problem = rangeProblem(range);
  const report = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "report", range.from, range.to),
    queryFn: () => merchantMoneyService.getReportSummary(mode, dayRangeToIso(range)),
    enabled: !problem,
    retry: false,
  });

  return (
    <Page title="Reports" description="Counts are for shipments created in the period, by their status now." wide>
      <Tabs value={preset} onChange={(next) => { setPreset(next); if (next !== "custom") setRange(defaultRange(Number(next))); }}
        options={[{ value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }, { value: "custom", label: "Custom" }]} />
      {preset === "custom" && (
        <div className="grid grid-cols-2 gap-3 max-w-[420px]">
          <Input label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <Input label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </div>
      )}
      {problem && <p className="text-[13px] text-status-danger" role="alert">{problem}</p>}
      {report.isLoading && <Loading />}
      <MerchantError error={report.error}>
        <Button size="sm" variant="outline" className="mt-2" onClick={() => report.refetch()}>Retry</Button>
      </MerchantError>
      {report.data && <><KpiTiles report={report.data} /><ReportBreakdown report={report.data} /></>}
    </Page>
  );
}
