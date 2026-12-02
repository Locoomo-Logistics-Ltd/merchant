"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Input, Select, type BadgeTone } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { openPdf } from "@/lib/download";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatDateTime, humanize } from "@/modules/merchant/lib/format";
import { ConfirmDialog, Details, ListState, Loading, MerchantError, Page, Row, Rows, Section, ShipmentBadge } from "@/modules/merchant/components/shared/ui";
import type { Manifest, ManifestReceipt } from "@/core/types";

const LOOK: Record<Manifest["status"], { label: string; tone: BadgeTone }> = {
  open: { label: "Loading", tone: "info" },
  closed: { label: "On its way", tone: "warning" },
  received: { label: "Checked in", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
const badge = (status: Manifest["status"]) => <Badge tone={LOOK[status]?.tone ?? "neutral"}>{LOOK[status]?.label ?? humanize(status)}</Badge>;

export function ManifestListScreen() {
  const { overview, mode, can } = useMerchant();
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [expected, setExpected] = useState("");
  const idempotency = useIdempotencyKey();
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "manifests", status), (cursor) =>
    merchantShippingService.listManifests(mode, { cursor, status: status || undefined })
  );
  const create = useMerchantAction({
    mutationFn: () => {
      const payload = expected ? { expectedDropAt: new Date(expected).toISOString() } : {};
      return merchantShippingService.createManifest(mode, payload, idempotency.keyFor({ mode, payload }));
    },
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    onSuccess: (m) => { idempotency.done(); router.push(ROUTES.merchantManifest(m.id)); },
  });

  if (!overview.merchant.hubNodeId) {
    return <Page title="Manifests"><p className="text-[13px] text-text-secondary">No hub is set up for your account yet. Contact your account manager.</p></Page>;
  }

  return (
    <Page title="Manifests" description="Tell your hub what's on the truck so it's checked in quickly and anything missing is reported back.">
      {can("shipments.write") && (
        <Section title="New manifest">
          <Input label="Expected drop (optional)" type="datetime-local" value={expected} onChange={(e) => setExpected(e.target.value)} />
          <MerchantError error={create.error} />
          <Button className="self-start" isLoading={create.isPending} onClick={() => create.mutate()}>New manifest</Button>
        </Section>
      )}
      <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {Object.entries(LOOK).map(([value, look]) => <option key={value} value={value}>{look.label}</option>)}
      </Select>
      <ListState list={list} empty={{ title: "No manifests", description: "Create one when you have a batch for your hub." }}>
        <Rows>
          {list.items.map((m) => (
            <Row key={m.id} href={ROUTES.merchantManifest(m.id)} title={<span className="font-mono">{m.reference}</span>}
              subtitle={`${m.hub.name} · ${m.shipmentCount} shipments · ${m.receivedCount} received${m.missingCount ? ` · ${m.missingCount} missing` : ""}`}
              meta={m.expectedDropAt ? `Expected ${formatDateTime(m.expectedDropAt)}` : `Created ${formatDateTime(m.createdAt)}`}
              aside={badge(m.status)} />
          ))}
        </Rows>
      </ListState>
    </Page>
  );
}

export function ManifestDetailScreen({ id }: { id: string }) {
  const { mode, can } = useMerchant();
  const router = useRouter();
  const writes = can("shipments.write");
  const [dialog, setDialog] = useState<"add" | "close" | "cancel" | "receive" | null>(null);
  const [receipt, setReceipt] = useState<ManifestReceipt | null>(null);
  const idempotency = useIdempotencyKey();
  const scoped = QUERY_KEYS.merchantScoped(mode);

  const manifest = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "manifest", id),
    queryFn: () => merchantShippingService.getManifest(mode, id),
    retry: false,
  });
  const shipments = useCursorList(QUERY_KEYS.merchantScoped(mode, "manifest-shipments", id), (cursor) =>
    merchantShippingService.listShipments(mode, { manifestId: id, cursor, limit: 100 })
  );

  const done = () => setDialog(null);
  const close = useMerchantAction({ mutationFn: () => merchantShippingService.closeManifest(mode, id), invalidate: [scoped], invalidateOnError: true, success: "Manifest closed.", onSuccess: done });
  const cancel = useMerchantAction({ mutationFn: () => merchantShippingService.cancelManifest(mode, id), invalidate: [scoped], invalidateOnError: true, success: "Manifest cancelled.", onSuccess: done });
  const print = useMerchantAction({ mutationFn: () => openPdf(() => merchantShippingService.getManifestDocument(mode, id), "manifest.pdf") });
  const requeue = useMerchantAction({
    mutationFn: async () => {
      // Missing parcels are the ones on this manifest that are still awaiting drop-off.
      const page = await merchantShippingService.listShipments(mode, { manifestId: id, status: "created", limit: 200 });
      const shipmentIds = page.items.map((s) => s.id);
      if (!shipmentIds.length) throw new Error("There are no missing parcels left to move.");
      return merchantShippingService.createManifest(mode, { shipmentIds }, idempotency.keyFor({ mode, shipmentIds }));
    },
    invalidate: [scoped],
    onSuccess: (m) => { idempotency.done(); router.push(ROUTES.merchantManifest(m.id)); },
  });

  const m = manifest.data;
  return (
    <Page title={m?.reference ?? "Manifest"} back={{ href: ROUTES.merchantManifests, label: "Manifests" }}>
      {manifest.isLoading && <Loading />}
      <MerchantError error={manifest.error} />
      {m && (
        <>
          <div>{badge(m.status)}</div>
          <Section>
            <Details items={[
              ["Hub", `${m.hub.name}, ${m.hub.address}, ${m.hub.city}`],
              ["Shipments", m.shipmentCount],
              ["Received", m.receivedCount],
              ["Not on the manifest", m.unexpectedCount],
              ["Missing", m.missingCount],
              ["Expected drop", m.expectedDropAt ? formatDateTime(m.expectedDropAt) : null],
              ["Truck left", m.closedAt ? formatDateTime(m.closedAt) : null],
              ["Checked in", m.receivedAt ? formatDateTime(m.receivedAt) : null],
            ]} />
          </Section>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" isLoading={print.isPending} onClick={() => print.mutate()}>Print manifest</Button>
            {writes && m.status === "open" && <Button size="sm" variant="outline" onClick={() => setDialog("add")}>Add shipments</Button>}
            {writes && m.status === "open" && <Button size="sm" onClick={() => { close.reset(); setDialog("close"); }}>Truck has left</Button>}
            {writes && (m.status === "open" || m.status === "closed") && <Button size="sm" variant="ghost" onClick={() => { cancel.reset(); setDialog("cancel"); }}>Cancel manifest</Button>}
            {writes && mode === "test" && (m.status === "open" || m.status === "closed") && <Button size="sm" variant="ghost" onClick={() => setDialog("receive")}>Simulate hub check-in</Button>}
            {writes && m.status === "received" && !!m.missingCount && <Button size="sm" variant="outline" isLoading={requeue.isPending} onClick={() => requeue.mutate()}>Add missing to a new manifest</Button>}
          </div>
          <p className="text-[12px] text-text-muted">Give the printed manifest to the driver. The hub scans its QR first.</p>
          <MerchantError error={print.error ?? requeue.error} />
          {receipt && (
            <p className="text-[13px] text-text-primary" role="status">
              {receipt.received} checked in, {receipt.missing.length} missing, {receipt.unexpected.length} not on the manifest.
            </p>
          )}
          <h2 className="text-[15px] font-semibold text-text-primary">Shipments</h2>
          <ListState list={shipments} empty={{ title: "No shipments yet", description: "Add shipments that are awaiting drop-off." }}>
            <Rows>
              {shipments.items.map((s) => <Row key={s.id} href={ROUTES.merchantShipment(s.id)} title={s.reference} subtitle={s.trackingCode} aside={<ShipmentBadge status={s.status} />} />)}
            </Rows>
          </ListState>
        </>
      )}
      {dialog === "add" && <AddShipments manifestId={id} onClose={done} />}
      {dialog === "close" && <ConfirmDialog title="Has the truck left?" confirmLabel="Close manifest" message="Nothing more can be added afterwards." isPending={close.isPending} error={close.error} onClose={done} onConfirm={() => close.mutate()} />}
      {dialog === "cancel" && <ConfirmDialog title="Cancel this manifest?" danger confirmLabel="Cancel manifest" message="Its shipments are freed for another manifest." isPending={cancel.isPending} error={cancel.error} onClose={done} onConfirm={() => cancel.mutate()} />}
      {dialog === "receive" && <SimulateReceive manifestId={id} onClose={done} onDone={(r) => { setReceipt(r); done(); }} />}
    </Page>
  );
}

/** A tick-list of shipments for the two manifest dialogs. */
function Checklist({ items, selected, onToggle }: { items: { id: string; label: string }[]; selected: Set<string>; onToggle: (id: string) => void }) {
  return (
    <ul className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
      {items.map((item) => (
        <li key={item.id}>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={selected.has(item.id)} onChange={() => onToggle(item.id)} /> {item.label}
          </label>
        </li>
      ))}
    </ul>
  );
}

function useSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  return { selected, toggle };
}

function AddShipments({ manifestId, onClose }: { manifestId: string; onClose: () => void }) {
  const { mode } = useMerchant();
  const { selected, toggle } = useSelection();
  const idempotency = useIdempotencyKey();
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "shipments", "for-manifest"), (cursor) =>
    merchantShippingService.listShipments(mode, { status: "created", cursor, limit: 200 })
  );
  const available = list.items.filter((s) => !s.manifestId);
  const add = useMerchantAction({
    mutationFn: () => {
      const ids = [...selected];
      return merchantShippingService.addToManifest(mode, manifestId, ids, idempotency.keyFor({ mode, manifestId, ids }));
    },
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    invalidateOnError: true,
    success: "Shipments added.",
    onSuccess: () => { idempotency.done(); onClose(); },
  });
  return (
    <ConfirmDialog title="Add shipments" confirmLabel={`Add ${selected.size || ""}`} disabled={!selected.size || selected.size > 1000}
      message="Shipments awaiting drop-off that aren't on another manifest." isPending={add.isPending} error={add.error} onClose={onClose} onConfirm={() => add.mutate()}>
      <ListState list={{ ...list, items: available }} empty={{ title: "Nothing to add", description: "No shipments are waiting." }}>
        <Checklist items={available.map((s) => ({ id: s.id, label: `${s.reference} · ${s.trackingCode}` }))} selected={selected} onToggle={toggle} />
      </ListState>
    </ConfirmDialog>
  );
}

function SimulateReceive({ manifestId, onClose, onDone }: { manifestId: string; onClose: () => void; onDone: (r: ManifestReceipt) => void }) {
  const { selected, toggle } = useSelection();
  const list = useCursorList(QUERY_KEYS.merchantScoped("test", "manifest-waiting", manifestId), (cursor) =>
    merchantShippingService.listShipments("test", { manifestId, status: "created", cursor, limit: 200 })
  );
  const receive = useMerchantAction({
    mutationFn: () => merchantShippingService.receiveTestManifest(manifestId, [...selected]),
    invalidate: [QUERY_KEYS.merchantScoped("test")],
    onSuccess: onDone,
  });
  return (
    <ConfirmDialog title="Simulate hub check-in" confirmLabel="Check in" message="Tick any parcels to leave off the truck."
      isPending={receive.isPending} error={receive.error} onClose={onClose} onConfirm={() => receive.mutate()}>
      <ListState list={list} empty={{ title: "No parcels waiting", description: "" }}>
        <Checklist items={list.items.map((s) => ({ id: s.id, label: s.reference }))} selected={selected} onToggle={toggle} />
      </ListState>
    </ConfirmDialog>
  );
}
