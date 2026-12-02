"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Select } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { openPdf } from "@/lib/download";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatDateTime, formatKobo } from "@/modules/merchant/lib/format";
import { SHIPMENT_STATUSES, shipmentStatusLook } from "@/modules/merchant/lib/labels";
import { dayRangeToIso } from "@/modules/merchant/lib/date-range";
import { ExportDialog } from "@/modules/merchant/components/shared/ExportDialog";
import { ListState, MerchantError, Page, Row, Rows, ShipmentBadge } from "@/modules/merchant/components/shared/ui";

const MAX_LABELS = 100;
const MAX_MANIFEST = 1000;

export function ShipmentListScreen() {
  const { overview, mode, can } = useMerchant();
  const router = useRouter();
  const writes = can("shipments.write");
  const [searchText, setSearchText] = useState("");
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<Map<string, string>>(new Map()); // id → status
  const [format, setFormat] = useState<"a6" | "a4">("a6");
  const [exporting, setExporting] = useState(false);

  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "shipments", reference, status, from, to), (cursor) =>
    merchantShippingService.listShipments(mode, {
      cursor, limit: 50,
      reference: reference || undefined,
      status: status || undefined,
      createdFrom: from ? dayRangeToIso({ from, to: from }).from : undefined,
      createdTo: to ? dayRangeToIso({ from: to, to }).to : undefined,
    })
  );

  const toggle = (id: string, itemStatus: string) =>
    setSelected((current) => {
      const next = new Map(current);
      if (next.has(id)) next.delete(id);
      else next.set(id, itemStatus);
      return next;
    });

  const ids = [...selected.keys()];
  const manifestIds = [...selected].filter(([, s]) => s === "created").map(([id]) => id);

  const labels = useMerchantAction({
    mutationFn: () => openPdf(() => merchantShippingService.getLabels(mode, ids, format), `locoomo-labels-${format}.pdf`),
  });
  const manifestKey = useIdempotencyKey();
  const manifest = useMerchantAction({
    mutationFn: () =>
      merchantShippingService.createManifest(mode, { shipmentIds: manifestIds }, manifestKey.keyFor({ mode, manifestIds })),
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    success: (m) => `Manifest ${m.reference} created.`,
    onSuccess: (m) => { manifestKey.done(); router.push(ROUTES.merchantManifest(m.id)); },
  });

  const filtered = !!(reference || status || from || to);

  return (
    <Page title="Shipments" wide
      actions={
        <>
          {writes && <Link href={ROUTES.merchantShipmentNew}><Button size="sm">New shipment</Button></Link>}
          {writes && <Link href={ROUTES.merchantPickLinkNew}><Button size="sm" variant="outline">Send a pick link</Button></Link>}
          <Link href={ROUTES.merchantShipmentImport}><Button size="sm" variant="outline">{writes ? "Import CSV" : "Imports"}</Button></Link>
          <Button size="sm" variant="ghost" onClick={() => setExporting(true)}>Download CSV</Button>
        </>
      }>
      <form className="grid gap-3 sm:grid-cols-[1fr_200px_160px_160px] items-end" onSubmit={(e) => { e.preventDefault(); setReference(searchText.trim()); setSelected(new Map()); }}>
        <Input label="Reference (exact match)" value={searchText} onChange={(e) => { setSearchText(e.target.value); if (!e.target.value) setReference(""); }} placeholder="Press Enter to search" />
        <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setSelected(new Map()); }}>
          <option value="">All statuses</option>
          {SHIPMENT_STATUSES.map((value) => <option key={value} value={value}>{shipmentStatusLook(value).label}</option>)}
        </Select>
        <Input label="Created from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Created to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </form>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-status-info-bg px-3 py-2">
          <span className="text-[13px] font-semibold text-text-primary">{selected.size} selected</span>
          <Select aria-label="Label paper" className="h-9 text-[12.5px]" value={format} onChange={(e) => setFormat(e.target.value as "a6" | "a4")}>
            <option value="a6">A6 (label printer)</option>
            <option value="a4">A4 (4 per page)</option>
          </Select>
          <Button size="sm" variant="outline" disabled={ids.length > MAX_LABELS} isLoading={labels.isPending} onClick={() => labels.mutate()}>Print labels</Button>
          {writes && overview.merchant.hubNodeId && (
            <Button size="sm" variant="outline" disabled={!manifestIds.length || manifestIds.length > MAX_MANIFEST} isLoading={manifest.isPending} onClick={() => manifest.mutate()}>
              New manifest ({manifestIds.length} awaiting drop-off)
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Map())}>Clear</Button>
          {ids.length > MAX_LABELS && <span className="text-[12px] text-status-warning">Labels print up to {MAX_LABELS} at a time.</span>}
        </div>
      )}
      <MerchantError error={labels.error ?? manifest.error} />

      <ListState list={list}
        empty={filtered
          ? { title: "No matching shipments", description: "Try different filters." }
          : {
              title: mode === "test" ? "No test shipments yet" : "No shipments yet",
              description: mode === "test" ? "Create one to see how it works." : "Your live parcels will show up here.",
              action: writes ? <Link href={ROUTES.merchantShipmentNew}><Button size="sm">{mode === "test" ? "Create test shipment" : "New shipment"}</Button></Link> : undefined,
            }}>
        <Rows>
          {list.items.map((s) => (
            <Row key={s.id} href={ROUTES.merchantShipment(s.id)}
              lead={<input type="checkbox" aria-label={`Select ${s.reference}`} checked={selected.has(s.id)} onChange={() => toggle(s.id, s.status)} />}
              title={<>{s.reference} <span className="font-mono text-[12px] text-text-muted">{s.trackingCode}</span></>}
              subtitle={`${s.receiver.name} → ${s.destination.nodeName ?? "station"}`}
              meta={`${formatKobo(s.fee.chargedKobo ?? s.fee.quotedKobo)} · ${formatDateTime(s.createdAt)}`}
              aside={<ShipmentBadge status={s.status} />} />
          ))}
        </Rows>
      </ListState>
      {exporting && <ExportDialog kind="shipments" onClose={() => setExporting(false)} />}
    </Page>
  );
}
