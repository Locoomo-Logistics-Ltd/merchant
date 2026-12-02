"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, CopyButton, type BadgeTone } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatDateTime, formatLagosDate, humanize } from "@/modules/merchant/lib/format";
import { RETURN_REASONS } from "@/modules/merchant/lib/labels";
import { groupByNode, MAX_BATCH, storageNotice } from "@/modules/merchant/lib/returns";
import { ConfirmDialog, ListState, Loading, MerchantError, Page, Row, Rows, Section, ShipmentBadge, Tabs } from "@/modules/merchant/components/shared/ui";
import type { ReturnBatch, ReturnItem } from "@/core/types";

type Tab = "ready" | "incoming" | "batches";
const BATCH_TONES: Record<ReturnBatch["status"], BadgeTone> = { open: "info", collected: "success", cancelled: "neutral" };

export function ReturnsScreen() {
  const { can } = useMerchant();
  const [tab, setTab] = useState<Tab>("ready");
  const options: { value: Tab; label: string }[] = [
    { value: "ready", label: "Waiting" },
    { value: "incoming", label: "On the way back" },
    ...(can("returns.collect") ? [{ value: "batches" as const, label: "Batches" }] : []),
  ];
  return (
    <Page title="Returns" description="Parcels come back to the station they were dropped at. You collect them there.">
      <Tabs value={tab} onChange={setTab} options={options} />
      {tab === "batches" ? <Batches /> : <ReturnList key={tab} state={tab} />}
    </Page>
  );
}

function ReturnList({ state }: { state: "ready" | "incoming" }) {
  const { mode } = useMerchant();
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "returns", state), (cursor) =>
    merchantShippingService.listReturns(mode, { state, cursor, limit: 200 })
  );
  return (
    <ListState list={list} empty={{ title: state === "ready" ? "Nothing waiting" : "Nothing on the way", description: "Returned parcels show up here." }}>
      {groupByNode(list.items).map((group) =>
        state === "ready" ? (
          <NodeReturns key={group.node.id} node={group.node} items={group.items} />
        ) : (
          <Section key={group.node.id} title={`${group.node.name} (${group.items.length})`}>
            <ul className="flex flex-col gap-2">
              {group.items.map((item) => <li key={item.shipmentId} className="text-[13px]"><ReturnLine item={item} /></li>)}
            </ul>
          </Section>
        )
      )}
    </ListState>
  );
}

function ReturnLine({ item }: { item: ReturnItem }) {
  return (
    <>
      <span className="font-semibold text-text-primary">{item.reference}</span>{" "}
      <span className="font-mono text-[12px] text-text-muted">{item.trackingCode}</span>
      <span className="block text-[12px] text-text-secondary">
        {item.returnReason ? RETURN_REASONS[item.returnReason] ?? humanize(item.returnReason) : "Return"}
        {item.readyForCollectionAt ? ` · waiting since ${formatDateTime(item.readyForCollectionAt)}` : ""}
      </span>
    </>
  );
}

function StorageBadge({ item }: { item: ReturnItem }) {
  const notice = storageNotice(item);
  if (notice.kind === "dispose") return <Badge tone="danger">Disposed of on {formatLagosDate(notice.date)} if not collected</Badge>;
  if (notice.kind === "charging") return <Badge tone="warning">₦100/day since {formatLagosDate(notice.date)}</Badge>;
  return <Badge>{notice.date ? `Free until ${formatLagosDate(notice.date)}` : "Free storage"}</Badge>;
}

function NodeReturns({ node, items }: { node: ReturnItem["node"]; items: ReturnItem[] }) {
  const { mode, can } = useMerchant();
  const router = useRouter();
  const collect = can("returns.collect");
  const eligible = items.filter((i) => !i.returnBatch).map((i) => i.shipmentId);
  // Default: everything not already in a batch. Track what was unticked, so newly loaded rows are ticked too.
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const chosen = eligible.filter((id) => !unticked.has(id)).slice(0, MAX_BATCH);
  const idempotency = useIdempotencyKey();

  const create = useMerchantAction({
    mutationFn: () => {
      const payload = { nodeId: node.id, shipmentIds: chosen };
      return merchantShippingService.createReturnBatch(mode, payload, idempotency.keyFor({ mode, payload }));
    },
    sensitive: true, // the response carries the collection code
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    invalidateOnError: true,
    onSuccess: (batch) => { idempotency.done(); router.push(ROUTES.merchantReturnBatch(batch.id)); },
  });

  return (
    <Section title={`${node.name} (${items.length})`}>
      <p className="text-[12.5px] text-text-muted">{node.address}, {node.city}</p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.shipmentId} className="flex items-start gap-2 text-[13px]">
            {collect && !item.returnBatch && (
              <input type="checkbox" className="mt-1" aria-label={`Include ${item.reference}`} checked={!unticked.has(item.shipmentId)}
                onChange={() => setUnticked((current) => { const next = new Set(current); if (next.has(item.shipmentId)) next.delete(item.shipmentId); else next.add(item.shipmentId); return next; })} />
            )}
            <span className="flex-1 min-w-0">
              <ReturnLine item={item} />
              <span className="flex flex-wrap gap-1.5 mt-1">
                <StorageBadge item={item} />
                {item.returnBatch && <Badge tone="info">In batch {item.returnBatch.reference}</Badge>}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <MerchantError error={create.error} />
      {collect && eligible.length > 0 && (
        <Button size="sm" className="self-start" disabled={!chosen.length} isLoading={create.isPending} onClick={() => create.mutate()}>
          Collect these ({chosen.length})
        </Button>
      )}
    </Section>
  );
}

function Batches() {
  const { mode } = useMerchant();
  const list = useCursorList(
    QUERY_KEYS.merchantScoped(mode, "return-batches"),
    (cursor) => merchantShippingService.listReturnBatches(mode, { cursor }),
    { gcTime: 0 }
  );
  return (
    <ListState list={list} empty={{ title: "No batches", description: "Collect several returns at one station with a single code." }}>
      <Rows>
        {list.items.map((batch) => (
          <Row key={batch.id} href={ROUTES.merchantReturnBatch(batch.id)} title={<span className="font-mono">{batch.reference}</span>}
            subtitle={`${batch.node.name} · ${batch.shipmentCount} parcels`} meta={formatDateTime(batch.createdAt)}
            aside={<Badge tone={BATCH_TONES[batch.status] ?? "neutral"}>{humanize(batch.status)}</Badge>} />
        ))}
      </Rows>
    </ListState>
  );
}

/** Styled like a boarding pass: reference and code. The code is a credential, so it isn't kept after leaving. */
export function ReturnBatchScreen({ id }: { id: string }) {
  const { mode, can } = useMerchant();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"code" | "cancel" | null>(null);
  const key = QUERY_KEYS.merchantScoped(mode, "return-batch", id);
  const query = useQuery({ queryKey: key, queryFn: () => merchantShippingService.getReturnBatch(mode, id), retry: false, gcTime: 0 });

  const applied = (next: ReturnBatch) => {
    queryClient.setQueryData(key, next);
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.merchantScoped(mode) });
    setDialog(null);
  };
  const options = { sensitive: true, invalidate: [key], invalidateOnError: true, onSuccess: applied };
  const newCode = useMerchantAction({ ...options, mutationFn: () => merchantShippingService.newReturnBatchCode(mode, id), success: "New code issued. The old one no longer works." });
  const cancel = useMerchantAction({ ...options, mutationFn: () => merchantShippingService.cancelReturnBatch(mode, id), success: "Batch cancelled." });
  const collect = useMerchantAction({ ...options, mutationFn: () => merchantShippingService.collectTestReturnBatch(id), success: "Collection simulated." });
  const batch = query.data;

  return (
    <Page title="Return batch" back={{ href: ROUTES.merchantReturns, label: "Returns" }}>
      {query.isLoading && <Loading />}
      <MerchantError error={query.error} />
      {batch && (
        <>
          <Section>
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[18px] font-bold">{batch.reference}</span>
              <Badge tone={BATCH_TONES[batch.status] ?? "neutral"}>{humanize(batch.status)}</Badge>
            </div>
            {batch.status === "open" && batch.code && (
              <div className="rounded-[14px] border-2 border-dashed border-brand-blue bg-status-info-bg px-4 py-5 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted mb-1">Collection code</p>
                <p className="font-mono text-[40px] leading-none font-bold tracking-[0.12em] text-brand-blue">{batch.code}</p>
                <p className="mt-2 text-[12px] text-text-secondary">Valid until {formatLagosDate(batch.codeExpiresAt)}</p>
                <CopyButton value={batch.code} label="Copy code" className="mt-2" />
              </div>
            )}
            <p className="text-[13px] text-text-primary"><strong>{batch.node.name}</strong>, {batch.node.address}, {batch.node.city}</p>
            {batch.status === "open" && <p className="text-[12.5px] text-text-secondary">Bring this and an ID matching your business name. Staff hand over every parcel below.</p>}
            {batch.collectedAt && <p className="text-[13px]">Collected {formatDateTime(batch.collectedAt)}{batch.collectorName ? ` by ${batch.collectorName}` : ""}</p>}
          </Section>
          <Rows>
            {batch.shipments?.map((s) => (
              <Row key={s.id} href={ROUTES.merchantShipment(s.id)} title={s.reference} subtitle={s.trackingCode}
                meta={s.collectedAt ? `Collected ${formatDateTime(s.collectedAt)}` : undefined} aside={<ShipmentBadge status={s.status} />} />
            ))}
          </Rows>
          {batch.status === "open" && can("returns.collect") && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { newCode.reset(); setDialog("code"); }}>New code</Button>
              <Button size="sm" variant="ghost" onClick={() => { cancel.reset(); setDialog("cancel"); }}>Cancel batch</Button>
              {mode === "test" && can("shipments.write") && <Button size="sm" variant="ghost" isLoading={collect.isPending} onClick={() => collect.mutate()}>Simulate collection</Button>}
            </div>
          )}
          <MerchantError error={collect.error} />
        </>
      )}
      {dialog === "code" && <ConfirmDialog title="Issue a new code?" confirmLabel="New code" message="Use this if the code leaked or was locked after wrong tries. The old one stops working." isPending={newCode.isPending} error={newCode.error} onClose={() => setDialog(null)} onConfirm={() => newCode.mutate()} />}
      {dialog === "cancel" && <ConfirmDialog title="Cancel this batch?" danger confirmLabel="Cancel batch" message="The returns go back to waiting, each with the code we emailed for it." isPending={cancel.isPending} error={cancel.error} onClose={() => setDialog(null)} onConfirm={() => cancel.mutate()} />}
    </Page>
  );
}
