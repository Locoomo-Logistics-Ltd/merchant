"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Button, CopyButton, type BadgeTone } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { safeHttpUrl } from "@/lib/safe-url";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatDateTime, humanize } from "@/modules/merchant/lib/format";
import { ConfirmDialog, ListState, Page, Row, Rows, Section } from "@/modules/merchant/components/shared/ui";
import { ShipmentForm } from "./ShipmentForm";
import type { CreatePickLinkPayload, PickLink } from "@/core/types";

const TONES: Record<PickLink["status"], BadgeTone> = { open: "info", used: "success", cancelled: "neutral", expired: "neutral" };

export function PickLinksScreen() {
  const { mode, can } = useMerchant();
  const writes = can("shipments.write");
  const [cancelling, setCancelling] = useState<PickLink | null>(null);
  const key = QUERY_KEYS.merchantScoped(mode, "pick-links");
  const list = useCursorList(key, (cursor) => merchantShippingService.listPickLinks(mode, { cursor, limit: 50 }));
  const cancel = useMerchantAction({
    mutationFn: (id: string) => merchantShippingService.cancelPickLink(mode, id),
    invalidate: [key], invalidateOnError: true, success: "Link cancelled.", onSuccess: () => setCancelling(null),
  });

  return (
    <Page title="Pick links" description="No checkout? Send your buyer a link and they choose their own pickup station. Each link works once, for 7 days."
      actions={writes && <Link href={ROUTES.merchantPickLinkNew}><Button size="sm">Send a pick link</Button></Link>}>
      <ListState list={list} empty={{ title: "No pick links", description: "Links you create show up here." }}>
        <Rows>
          {list.items.map((link) => (
            <Row key={link.id} title={link.reference} subtitle={link.receiverName}
              meta={link.status === "open" ? `Expires ${formatDateTime(link.expiresAt)}` : `Created ${formatDateTime(link.createdAt)}`}
              aside={
                <>
                  <Badge tone={TONES[link.status] ?? "neutral"}>{humanize(link.status)}</Badge>
                  {link.status === "open" && (
                    <div className="flex items-center gap-2">
                      <CopyButton value={link.url} label="Copy link" />
                      {writes && <Button size="sm" variant="ghost" onClick={() => { cancel.reset(); setCancelling(link); }}>Cancel</Button>}
                    </div>
                  )}
                  {link.shipmentId && <Link href={ROUTES.merchantShipment(link.shipmentId)} className="text-[12px] font-semibold text-brand-blue">View shipment</Link>}
                </>
              } />
          ))}
        </Rows>
      </ListState>
      {cancelling && (
        <ConfirmDialog title="Cancel this link?" danger confirmLabel="Cancel link" message={`${cancelling.receiverName} won't be able to use it.`}
          isPending={cancel.isPending} error={cancel.error} onClose={() => setCancelling(null)} onConfirm={() => cancel.mutate(cancelling.id)} />
      )}
    </Page>
  );
}

export function NewPickLinkScreen() {
  const { mode, can } = useMerchant();
  const idempotency = useIdempotencyKey();
  const [hidePrices, setHidePrices] = useState(false);
  const create = useMerchantAction({
    mutationFn: (payload: CreatePickLinkPayload) => merchantShippingService.createPickLink(mode, payload, idempotency.keyFor({ mode, payload })),
    invalidate: [QUERY_KEYS.merchantScoped(mode, "pick-links")],
    onSuccess: () => idempotency.done(),
  });
  const link = create.data;
  const url = safeHttpUrl(link?.url);
  const share = url && link
    ? `https://wa.me/?text=${encodeURIComponent(`Hi ${link.receiverName.split(" ")[0]}, choose where to collect your order: ${url}`)}`
    : null;

  return (
    <Page title="Send a pick link" back={{ href: ROUTES.merchantPickLinks, label: "Pick links" }}>
      {!can("shipments.write") ? (
        <p className="text-[13px] text-text-secondary">Your role can view pick links but not create them.</p>
      ) : link ? (
        <Section title="Your link is ready">
          <p className="rounded-[10px] bg-bg-subtle p-3 font-mono text-[12.5px] break-all select-all">{link.url}</p>
          <CopyButton value={link.url} label="Copy" />
          {share && <a href={share} target="_blank" rel="noopener noreferrer"><Button fullWidth>Share on WhatsApp</Button></a>}
          <p className="text-[12.5px] text-text-muted">It works once, until {formatDateTime(link.expiresAt)}.</p>
          <Button variant="outline" onClick={() => create.reset()}>Create another</Button>
        </Section>
      ) : (
        <ShipmentForm withDestination={false} submitLabel="Create link" errorPrefix="shipment." isSubmitting={create.isPending} error={create.error}
          onSubmit={(shipment) => create.mutate({ shipment, hidePrices })}>
          <label className="flex items-center gap-2 text-[13px] text-text-primary">
            <input type="checkbox" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} /> Hide prices from the buyer
          </label>
        </ShipmentForm>
      )}
    </Page>
  );
}
