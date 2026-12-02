import { Card } from "@/components/ui";
import { formatHours, formatKobo } from "@/modules/merchant/lib/format";
import { shipmentStatusLook } from "@/modules/merchant/lib/labels";
import { Section } from "@/modules/merchant/components/shared/ui";
import type { ReportSummary } from "@/core/types";

export function KpiTiles({ report }: { report: ReportSummary }) {
  const tiles: [string, string][] = [
    ["Shipments created", String(report.shipments.created)],
    ["Collected", String(report.shipments.byStatus.collected ?? 0)],
    ["Collection rate", report.shipments.collectionRate === null ? "–" : `${Math.round(report.shipments.collectionRate * 1000) / 10}%`],
    ["Drop-off to ready (median)", formatHours(report.times.dropOffToReadyHours)],
    ["Ready to collected (median)", formatHours(report.times.readyToCollectedHours)],
    ["Shipping spend", formatKobo(report.money.shippingCharged)],
    ["Storage fees", formatKobo(report.money.storageCharged)],
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {tiles.map(([label, value]) => (
        <Card key={label} padding="sm">
          <p className="text-[11.5px] text-text-muted">{label}</p>
          <p className="font-display text-[18px] font-bold text-text-primary break-words">{value}</p>
        </Card>
      ))}
    </div>
  );
}

export function ReportBreakdown({ report }: { report: ReportSummary }) {
  const statuses = Object.entries(report.shipments.byStatus);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Section title="By status">
        {!statuses.length && <p className="text-[13px] text-text-muted">No shipments in this period.</p>}
        <ul className="flex flex-col gap-1 text-[13px]">
          {statuses.map(([status, count]) => <li key={status} className="flex justify-between"><span>{shipmentStatusLook(status).label}</span><strong>{count}</strong></li>)}
        </ul>
      </Section>
      <Section title="Top destinations">
        {!report.topDestinations.length && <p className="text-[13px] text-text-muted">None yet.</p>}
        <ul className="flex flex-col gap-1 text-[13px]">
          {report.topDestinations.map((d) => <li key={d.nodeName} className="flex justify-between gap-2"><span className="truncate">{d.nodeName}</span><strong>{d.shipments}</strong></li>)}
        </ul>
      </Section>
    </div>
  );
}
