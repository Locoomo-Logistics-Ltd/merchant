"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Select } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { humanize } from "@/modules/merchant/lib/format";
import { SIMULATE_TARGETS, SIMULATOR_STEPS } from "@/modules/merchant/lib/shipment-rules";
import { MerchantError, Section } from "@/modules/merchant/components/shared/ui";
import type { Shipment, SimulatePayload, SimulateTarget } from "@/core/types";

/** Test shipments don't move by themselves (guide §13). Rendered in test mode only. */
export function SimulatorPanel({ shipment, onUpdated }: { shipment: Shipment; onUpdated: (next: Shipment) => void }) {
  const { can } = useMerchant();
  const [target, setTarget] = useState<SimulateTarget | "">("");
  const [exceptionType, setExceptionType] = useState<"lost" | "damaged">("lost");
  const [used, setUsed] = useState(false);

  const simulate = useMerchantAction({
    mutationFn: (payload: SimulatePayload) => merchantShippingService.simulate(shipment.id, payload),
    invalidateOnError: true,
    invalidate: [QUERY_KEYS.merchantScoped("test")],
    onSuccess: (next) => { setUsed(true); onUpdated(next); },
  });
  const run = (to: SimulateTarget) => simulate.mutate({ to, ...(to === "exception" ? { exceptionType } : {}) });

  // So developers can see how their endpoint answered.
  const deliveries = useQuery({
    queryKey: QUERY_KEYS.merchantScoped("test", "deliveries", "recent"),
    queryFn: () => merchantShippingService.listDeliveries("test", { limit: 10 }),
    enabled: used && can("developers.manage"),
    refetchInterval: 5_000,
    retry: false,
  });
  const steps = SIMULATOR_STEPS[shipment.status] ?? [];

  return (
    <Section title="Simulate (test mode)">
      <div className="flex flex-wrap gap-2">
        {steps.map((step) => (
          <Button key={step.to} size="sm" variant="outline" disabled={simulate.isPending} onClick={() => run(step.to)}>{step.label}</Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Simulate another event" className="h-9 text-[12.5px]" value={target} onChange={(e) => setTarget(e.target.value as SimulateTarget)}>
          <option value="">More…</option>
          {SIMULATE_TARGETS.map((value) => <option key={value} value={value}>{humanize(value)}</option>)}
        </Select>
        {target === "exception" && (
          <Select aria-label="Problem type" className="h-9 text-[12.5px]" value={exceptionType} onChange={(e) => setExceptionType(e.target.value as "lost" | "damaged")}>
            <option value="lost">Lost</option>
            <option value="damaged">Damaged</option>
          </Select>
        )}
        <Button size="sm" disabled={!target} isLoading={simulate.isPending} onClick={() => target && run(target)}>Run</Button>
      </div>
      <MerchantError error={simulate.error} />
      {deliveries.data && (
        <div className="text-[12.5px]">
          <p className="font-semibold text-text-secondary mb-1">Webhooks sent</p>
          {!deliveries.data.items.length && <p className="text-text-muted">None yet. Add a test endpoint under Webhooks.</p>}
          <ul className="flex flex-col gap-1">
            {deliveries.data.items.map((d) => (
              <li key={d.id} className="flex justify-between gap-2">
                <span className="font-mono truncate">{d.eventType}</span>
                <Badge tone={d.status === "succeeded" ? "success" : d.status === "failed" ? "danger" : "neutral"}>
                  {d.status}{d.responseStatus ? ` ${d.responseStatus}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
