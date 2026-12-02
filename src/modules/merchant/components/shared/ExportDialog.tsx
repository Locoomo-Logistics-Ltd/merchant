"use client";

import { useState } from "react";
import { Input } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { exportDownloadUrl } from "@/modules/merchant/lib/export-link";
import { dayRangeToIso, rangeProblem, defaultRange } from "@/modules/merchant/lib/date-range";
import { ConfirmDialog } from "./ui";

/** "Download CSV": creates a 15-minute signed link and opens it (guide §15d). */
export function ExportDialog({ kind, onClose }: { kind: "shipments" | "wallet-entries"; onClose: () => void }) {
  const { mode } = useMerchant();
  const [range, setRange] = useState(() => defaultRange(30));
  const problem = rangeProblem(range);

  const create = useMerchantAction({
    mutationFn: async () => {
      const link = await merchantMoneyService.createExport(mode, kind, dayRangeToIso(range));
      const url = exportDownloadUrl(link.downloadPath);
      if (!url) throw new Error("We couldn't open that download safely. Please try again.");
      return url;
    },
    sensitive: true,
    onSuccess: (url) => {
      window.location.assign(url);
      onClose();
    },
  });

  return (
    <ConfirmDialog title={kind === "shipments" ? "Export shipments (CSV)" : "Export wallet lines (CSV)"} confirmLabel="Download"
      message="At most 93 days. The download link works for 15 minutes." disabled={!!problem}
      isPending={create.isPending} error={create.error} onClose={onClose} onConfirm={() => create.mutate()}>
      <div className="grid grid-cols-2 gap-3">
        <Input label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        <Input label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
      </div>
      {problem && <p className="text-[12px] text-status-danger" role="alert">{problem}</p>}
    </ConfirmDialog>
  );
}
