"use client";

import { useQuery } from "@tanstack/react-query";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { formatDateTime, formatKobo, humanize } from "@/modules/merchant/lib/format";
import { RETURN_REASONS, shipmentStatusLook } from "@/modules/merchant/lib/labels";
import { Loading, MerchantError, Section } from "@/modules/merchant/components/shared/ui";
import type { ShipmentTimelineEntry } from "@/core/types";

const EVENT_LABELS: Record<string, string> = {
  created: "Created", updated: "Details changed", fee_adjusted: "Price adjusted after measuring",
  destination_changed: "Collection station changed by Locoomo", collection_reminder: "Buyer reminded to collect",
};

/** `data` is free-form per event; show only the documented fields, and only when they have the expected shape. */
function eventDetail(entry: ShipmentTimelineEntry): string | null {
  const data = entry.data ?? {};
  const previousOrigin = data.previousOrigin as { nodeName?: string } | undefined;
  if (previousOrigin?.nodeName) return `Booked for ${previousOrigin.nodeName}, dropped here`;
  const adjustment = data.adjustment as { previousKobo?: number; newKobo?: number; reason?: string } | undefined;
  if (typeof adjustment?.previousKobo === "number" && typeof adjustment.newKobo === "number") {
    return `Price changed from ${formatKobo(adjustment.previousKobo)} to ${formatKobo(adjustment.newKobo)}${adjustment.reason ? `: ${humanize(adjustment.reason).toLowerCase()}` : ""}`;
  }
  if (typeof data.reason === "string") return RETURN_REASONS[data.reason] ?? humanize(data.reason);
  if (Array.isArray(data.changed)) return `Changed: ${data.changed.join(", ")}`;
  return null;
}

export function ShipmentTimeline({ shipmentId }: { shipmentId: string }) {
  const { mode } = useMerchant();
  const timeline = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "timeline", shipmentId),
    queryFn: () => merchantShippingService.getTimeline(mode, shipmentId),
    retry: false,
  });

  return (
    <Section title="Timeline">
      {timeline.isLoading && <Loading />}
      <MerchantError error={timeline.error} />
      <ol className="flex flex-col">
        {timeline.data?.map((entry, index) => (
          <li key={`${entry.sequence}-${entry.type}-${index}`} className="relative pl-5 pb-3 last:pb-0 border-l border-border-default last:border-transparent">
            <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-brand-blue" aria-hidden="true" />
            <p className="text-[13px] font-semibold text-text-primary">{EVENT_LABELS[entry.type] ?? shipmentStatusLook(entry.type).label}</p>
            <p className="text-[12px] text-text-muted">
              {formatDateTime(entry.at)}{entry.nodeName ? ` · at ${entry.nodeName}` : ""}
            </p>
            {eventDetail(entry) && <p className="text-[12px] text-text-secondary">{eventDetail(entry)}</p>}
          </li>
        ))}
      </ol>
    </Section>
  );
}
