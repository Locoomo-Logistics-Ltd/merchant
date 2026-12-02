"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, CopyButton, Select } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { isApiError } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { openPdf } from "@/lib/download";
import { safeHttpUrl } from "@/lib/safe-url";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { formatDateTime, formatKobo, formatLagosDate, humanize } from "@/modules/merchant/lib/format";
import { HANDLING, RETURN_REASONS, SIZE_LABELS, shipmentStatusLook } from "@/modules/merchant/lib/labels";
import { canCancel, canEditParcel, canEditReceiver, canReturn, claimTypesFor } from "@/modules/merchant/lib/shipment-rules";
import { ConfirmDialog, Details, Loading, MerchantError, Page, Section, ShipmentBadge } from "@/modules/merchant/components/shared/ui";
import { EditDestinationDialog, EditMetadataDialog, EditParcelDialog, EditReceiverDialog } from "./ShipmentEditDialogs";
import { SimulatorPanel } from "./SimulatorPanel";
import { ShipmentTimeline } from "./ShipmentTimeline";
import type { Shipment } from "@/core/types";

type DialogName = "cancel" | "return" | "receiver" | "destination" | "parcel" | "metadata" | null;

export function ShipmentDetailScreen({ id }: { id: string }) {
  const { mode } = useMerchant();
  const shipment = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "shipment", id),
    queryFn: () => merchantShippingService.getShipment(mode, id),
    retry: false,
  });

  return (
    <Page title={shipment.data?.reference ?? "Shipment"} back={{ href: ROUTES.merchantShipments, label: "Shipments" }}>
      {shipment.isLoading && <Loading />}
      {!shipment.data && shipment.error && (
        <MerchantError error={shipment.error}>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => shipment.refetch()}>Retry</Button>
        </MerchantError>
      )}
      {shipment.data && <Detail shipment={shipment.data} />}
    </Page>
  );
}

function Detail({ shipment: s }: { shipment: Shipment }) {
  const { overview, mode, can } = useMerchant();
  const queryClient = useQueryClient();
  const writes = can("shipments.write");
  const [dialog, setDialog] = useState<DialogName>(null);
  const [format, setFormat] = useState<"a6" | "a4">("a6");
  const scoped = QUERY_KEYS.merchantScoped(mode);

  /** Every mutation returns the updated shipment: show it at once, then refetch lists, timeline and wallet. */
  const applied = (next: Shipment) => {
    queryClient.setQueryData(QUERY_KEYS.merchantScoped(mode, "shipment", next.id), next);
    queryClient.invalidateQueries({ queryKey: scoped });
    setDialog(null);
  };

  const cancel = useMerchantAction({
    mutationFn: () => merchantShippingService.cancelShipment(mode, s.id),
    success: "Shipment cancelled. The held fee was released.",
    invalidate: [scoped], invalidateOnError: true, onSuccess: applied,
  });
  const giveBack = useMerchantAction({
    mutationFn: () => merchantShippingService.returnToSender(mode, s.id),
    success: "The parcel is coming back to you.",
    invalidate: [scoped], invalidateOnError: true, onSuccess: applied,
  });
  const label = useMerchantAction({
    mutationFn: () => openPdf(() => merchantShippingService.getLabel(mode, s.id, format), `${s.trackingCode}-${format}.pdf`),
  });

  const claims = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "claims", "for-shipment", s.id),
    queryFn: () => merchantShippingService.listClaims(mode, { shipmentId: s.id }),
    enabled: can("shipments.read"),
    retry: false,
  });
  const activeClaim = claims.data?.items.find((c) => c.status === "open" || c.status === "approved");
  const claimId = activeClaim?.id ?? s.exception?.claimId ?? null;
  const mayClaim = writes && !claimId && s.status !== "exception" && claimTypesFor(s).length > 0 && claims.isSuccess;

  const trackingUrl = safeHttpUrl(s.trackingUrl);
  const originName = s.origin.nodeName ?? "your drop-off point";
  const raced = isApiError(cancel.error) && cancel.error.code === "SHIPMENT_NOT_CANCELLABLE";
  const repriced = s.fee.chargedKobo !== null && s.fee.chargedKobo !== s.fee.quotedKobo;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <ShipmentBadge status={s.status} />
        <span className="font-mono text-[18px] font-bold text-text-primary">{s.trackingCode}</span>
        <CopyButton value={s.trackingCode} />
      </div>

      {s.status === "created" && s.dropDeadline && (
        <p className="text-[13px] text-status-warning">Drop off by {formatLagosDate(s.dropDeadline)}, or it expires.</p>
      )}
      {s.status === "ready_for_collection" && s.collection.deadline && (
        <p className="text-[13px] text-text-secondary">Buyer has until {formatLagosDate(s.collection.deadline)} to collect.</p>
      )}
      {s.status === "return_ready" && (
        <p className="text-[13px] text-status-warning">
          Back at {originName}. We&apos;ve emailed your collection code to {overview.merchant.contactEmail ?? "the account owner"}.
        </p>
      )}
      {trackingUrl && (
        <p className="text-[13px]">
          <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="text-brand-blue font-semibold">Public tracking page</a>{" "}
          <CopyButton value={trackingUrl} label="Copy link" />
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Label paper" className="h-9 text-[12.5px]" value={format} onChange={(e) => setFormat(e.target.value as "a6" | "a4")}>
          <option value="a6">A6 label</option>
          <option value="a4">A4 sheet</option>
        </Select>
        <Button size="sm" variant="outline" isLoading={label.isPending} onClick={() => label.mutate()}>Print label</Button>
        {writes && canEditReceiver(s.status) && <Button size="sm" variant="outline" onClick={() => setDialog("receiver")}>Edit receiver</Button>}
        {writes && canEditParcel(s.status) && <Button size="sm" variant="outline" onClick={() => setDialog("destination")}>Change destination</Button>}
        {writes && canEditParcel(s.status) && <Button size="sm" variant="outline" onClick={() => setDialog("parcel")}>Edit parcel</Button>}
        {writes && <Button size="sm" variant="ghost" onClick={() => setDialog("metadata")}>Edit metadata</Button>}
        {writes && canCancel(s.status) && <Button size="sm" variant="danger" onClick={() => { cancel.reset(); setDialog("cancel"); }}>Cancel shipment</Button>}
        {writes && canReturn(s.status) && <Button size="sm" variant="outline" onClick={() => { giveBack.reset(); setDialog("return"); }}>Return to sender</Button>}
        {mayClaim && <Link href={ROUTES.merchantClaimNew(s.id)}><Button size="sm" variant="ghost">File a claim</Button></Link>}
        {claimId && <Link href={ROUTES.merchantClaim(claimId)}><Button size="sm" variant="ghost">View claim</Button></Link>}
      </div>
      <MerchantError error={label.error} />

      <Section title="Receiver">
        <Details items={[["Name", s.receiver.name], ["Phone", s.receiver.phone], ["Email", s.receiver.email]]} />
      </Section>
      <Section title="Route">
        <Details items={[
          [s.status === "created" ? "Drop off at" : "Dropped off at", `${originName}${s.status === "created" ? " (any other station except the buyer's also accepts it)" : ""}`],
          ["Buyer collects at", `${s.destination.nodeName ?? "–"}${s.destination.address ? `, ${s.destination.address}` : ""}${s.destination.changed ? " (changed by Locoomo: the original station was unavailable)" : ""}`],
        ]} />
      </Section>
      <Section title="Parcel">
        <Details items={[
          ["Contents", s.parcel.description],
          ["Size", SIZE_LABELS[s.parcel.size] ?? s.parcel.size],
          ["Weight", s.parcel.weightKg ? `${s.parcel.weightKg} kg` : null],
          ["Dimensions", s.parcel.lengthCm ? `${s.parcel.lengthCm} × ${s.parcel.widthCm} × ${s.parcel.heightCm} cm` : null],
          ["Handling", s.parcel.handling.map((h) => HANDLING[h] ?? h).join(", ")],
          ["Declared value", s.parcel.declaredValueKobo !== null ? formatKobo(s.parcel.declaredValueKobo) : null],
          ["Measured at drop-off", s.parcel.measured ? `${s.parcel.measured.weightKg ?? "–"} kg, ${s.parcel.measured.size}` : null],
          ["Your barcode", s.externalBarcode],
        ]} />
      </Section>
      <Section title="Fee">
        <Details items={[
          ["Quoted", formatKobo(s.fee.quotedKobo)],
          ["Charged", s.fee.chargedKobo !== null ? `${formatKobo(s.fee.chargedKobo)}${repriced ? " (after measuring)" : ""}` : null],
          ["State", s.fee.state === "held" ? "Held" : s.fee.state === "charged" ? "Charged" : "Released (not charged)"],
        ]} />
      </Section>
      {(s.collection.collectedAt || s.return || s.exception) && (
        <Section title="Outcome">
          <Details items={[
            ["Collected", s.collection.collectedAt ? formatDateTime(s.collection.collectedAt) : null],
            ["How", s.collection.method === "code" ? "Collected with code" : s.collection.method === "id_check" ? "Collected with photo ID" : null],
            ["Collected by", s.collection.collectorName],
            ["Return reason", s.return ? RETURN_REASONS[s.return.reason] ?? humanize(s.return.reason) : null],
            ["Storage fees from", s.return?.storageFeesFrom ? formatLagosDate(s.return.storageFeesFrom) : null],
            ["Disposed of if not collected", s.return?.disposeAt ? formatLagosDate(s.return.disposeAt) : null],
            ["Problem", s.exception ? `${humanize(s.exception.type)} · ${formatDateTime(s.exception.reportedAt)}` : null],
          ]} />
        </Section>
      )}
      {Object.keys(s.metadata ?? {}).length > 0 && (
        <details className="rounded-[16px] border border-border-default bg-bg-card p-4">
          <summary className="text-[13px] font-semibold cursor-pointer">Metadata</summary>
          <div className="mt-3"><Details items={Object.entries(s.metadata)} /></div>
        </details>
      )}

      <ShipmentTimeline shipmentId={s.id} />
      {mode === "test" && writes && <SimulatorPanel shipment={s} onUpdated={applied} />}

      {dialog === "cancel" && (
        <ConfirmDialog title="Cancel this shipment?" danger confirmLabel="Cancel shipment"
          message={`The held ${formatKobo(s.fee.quotedKobo)} is released.`}
          isPending={cancel.isPending} error={cancel.error} disabled={raced} onClose={() => setDialog(null)} onConfirm={() => cancel.mutate()}>
          {raced && <Button variant="outline" onClick={() => { giveBack.reset(); setDialog("return"); }}>Return to sender instead</Button>}
        </ConfirmDialog>
      )}
      {dialog === "return" && (
        <ConfirmDialog title="Return to sender?" confirmLabel="Bring it back"
          message={s.status === "ready_for_collection"
            ? `Bring this parcel back to ${originName}? The buyer's collection code stops working now.`
            : `Bring this parcel back to ${originName}? It's already on its way, so it will reach the buyer's station first and come straight back. The buyer won't be offered it.`}
          isPending={giveBack.isPending} error={giveBack.error} onClose={() => setDialog(null)} onConfirm={() => giveBack.mutate()} />
      )}
      {dialog === "receiver" && <EditReceiverDialog shipment={s} onSaved={applied} onClose={() => setDialog(null)} />}
      {dialog === "destination" && <EditDestinationDialog shipment={s} onSaved={applied} onClose={() => setDialog(null)} />}
      {dialog === "parcel" && <EditParcelDialog shipment={s} onSaved={applied} onClose={() => setDialog(null)} />}
      {dialog === "metadata" && <EditMetadataDialog shipment={s} onSaved={applied} onClose={() => setDialog(null)} />}
      <p className="text-[11.5px] text-text-muted">Status: {shipmentStatusLook(s.status).label} · updated {formatDateTime(s.updatedAt)}</p>
    </>
  );
}
