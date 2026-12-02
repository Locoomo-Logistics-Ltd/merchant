"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Input, Modal, Select, type BadgeTone } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { formatDateTime } from "@/modules/merchant/lib/format";
import { WEBHOOK_EVENT_GROUPS } from "@/modules/merchant/lib/labels";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { ConfirmDialog, ListState, Loading, MerchantError, Page, Rows, SecretOnceDialog, Section, Tabs } from "@/modules/merchant/components/shared/ui";
import type { WebhookDelivery, WebhookEndpoint, WebhookTestResult } from "@/core/types";

const MAX_ENDPOINTS = 5;
const SIGNING_WARNING = "Use this to verify our signatures. It is shown once.";

type DialogState =
  | { type: "form"; endpoint: WebhookEndpoint | null }
  | { type: "roll" | "delete" | "replay"; endpoint: WebhookEndpoint }
  | null;

export function WebhooksScreen() {
  const [tab, setTab] = useState<"endpoints" | "deliveries">("endpoints");
  return (
    <Page title="Webhooks" description="How your server hears about shipment changes. Endpoints are separate for Test and Live." wide>
      <Tabs value={tab} onChange={setTab} options={[{ value: "endpoints", label: "Endpoints" }, { value: "deliveries", label: "Delivery log" }]} />
      {tab === "endpoints" ? <Endpoints /> : <Deliveries />}
    </Page>
  );
}

function useEndpoints() {
  const { mode } = useMerchant();
  const key = QUERY_KEYS.merchantScoped(mode, "webhooks");
  const query = useQuery({ queryKey: key, queryFn: () => merchantShippingService.listWebhooks(mode), retry: false });
  return { mode, key, query };
}

function Endpoints() {
  const { mode, key, query } = useEndpoints();
  const [dialog, setDialog] = useState<DialogState>(null);
  // `whsec_…` — returned once; held only until the dialog closes.
  const [secret, setSecret] = useState<string | null>(null);
  const reveal = (value: string) => { setDialog(null); setSecret(value); };
  const count = query.data?.length ?? 0;

  return (
    <>
      <Button size="sm" className="self-start" disabled={count >= MAX_ENDPOINTS} onClick={() => setDialog({ type: "form", endpoint: null })}>Add endpoint</Button>
      {count >= MAX_ENDPOINTS && <p className="text-[12.5px] text-text-muted">You can have {MAX_ENDPOINTS} endpoints per mode. Remove one first.</p>}
      {query.isLoading && <Loading />}
      <MerchantError error={query.error} />
      {query.data?.length === 0 && <p className="text-[13px] text-text-secondary">No {mode} endpoints yet.</p>}
      {query.data?.map((endpoint) => (
        <EndpointCard key={endpoint.id} endpoint={endpoint} listKey={key} onDialog={setDialog} />
      ))}

      {dialog?.type === "form" && <EndpointForm endpoint={dialog.endpoint} listKey={key} onClose={() => setDialog(null)} onSecret={reveal} />}
      {dialog?.type === "roll" && <RollSecret endpoint={dialog.endpoint} listKey={key} onClose={() => setDialog(null)} onSecret={reveal} />}
      {dialog?.type === "delete" && <DeleteEndpoint endpoint={dialog.endpoint} listKey={key} onClose={() => setDialog(null)} />}
      {dialog?.type === "replay" && <Replay endpoint={dialog.endpoint} onClose={() => setDialog(null)} />}
      {secret && <SecretOnceDialog title="Signing secret" secret={secret} warning={SIGNING_WARNING} onClose={() => setSecret(null)} />}
    </>
  );
}

type DialogProps = { listKey: readonly unknown[]; onClose: () => void };

function EndpointCard({ endpoint, listKey, onDialog }: { endpoint: WebhookEndpoint; listKey: readonly unknown[]; onDialog: (d: DialogState) => void }) {
  const { mode } = useMerchant();
  const [result, setResult] = useState<WebhookTestResult | null>(null);
  const test = useMerchantAction({
    mutationFn: () => merchantShippingService.testWebhook(mode, endpoint.id),
    invalidate: [QUERY_KEYS.merchantScoped(mode, "deliveries")],
    onSuccess: setResult,
  });
  const toggle = useMerchantAction({
    mutationFn: (enabled: boolean) => merchantShippingService.updateWebhook(mode, endpoint.id, { enabled }),
    invalidate: [listKey],
    success: (updated) => (updated.enabled ? "Endpoint enabled. Replay to resend what it missed." : "Endpoint paused."),
  });

  const status = !endpoint.enabled
    ? <Badge tone="danger">Disabled{endpoint.disabledReason ? `: ${endpoint.disabledReason}` : ""}</Badge>
    : endpoint.failingSince
      ? <Badge tone="warning">Failing since {formatDateTime(endpoint.failingSince)}</Badge>
      : <Badge tone="success">Active</Badge>;

  return (
    <Section>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-text-primary break-all">{endpoint.url}</p>
          <p className="text-[12.5px] text-text-secondary">
            {endpoint.description ? `${endpoint.description} · ` : ""}
            {endpoint.events.length ? `${endpoint.events.length} events` : "All events"}
            {endpoint.lastSuccessAt ? ` · last delivered ${formatDateTime(endpoint.lastSuccessAt)}` : ""}
          </p>
          {endpoint.failingSince && endpoint.enabled && <p className="text-[12px] text-text-muted">We disable it after 36 hours of failures.</p>}
          {endpoint.previousSecretExpiresAt && (
            <p className="text-[12px] text-status-warning">Old secret still accepted until {formatDateTime(endpoint.previousSecretExpiresAt)}.</p>
          )}
        </div>
        {status}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" isLoading={test.isPending} onClick={() => { setResult(null); test.mutate(); }}>Send test event</Button>
        <Button size="sm" variant="ghost" onClick={() => onDialog({ type: "form", endpoint })}>Edit</Button>
        <Button size="sm" variant="ghost" isLoading={toggle.isPending} onClick={() => toggle.mutate(!endpoint.enabled)}>{endpoint.enabled ? "Pause" : "Enable"}</Button>
        <Button size="sm" variant="ghost" onClick={() => onDialog({ type: "replay", endpoint })}>Replay</Button>
        <Button size="sm" variant="ghost" onClick={() => onDialog({ type: "roll", endpoint })}>Roll secret</Button>
        <Button size="sm" variant="ghost" onClick={() => onDialog({ type: "delete", endpoint })}>Delete</Button>
      </div>
      {result && (
        <p className={result.delivered ? "text-[12.5px] text-status-success" : "text-[12.5px] text-status-danger"} role="status">
          {result.delivered ? "✓ Delivered" : "✗ Not delivered"}
          {result.responseStatus ? ` · HTTP ${result.responseStatus}` : ""} · {result.durationMs} ms
          {result.error ? ` · ${result.error}` : ""}
        </p>
      )}
      <MerchantError error={test.error ?? toggle.error} />
    </Section>
  );
}

function EndpointForm({ endpoint, listKey, onClose, onSecret }: DialogProps & { endpoint: WebhookEndpoint | null; onSecret: (s: string) => void }) {
  const { mode } = useMerchant();
  const [url, setUrl] = useState(endpoint?.url ?? "");
  const [description, setDescription] = useState(endpoint?.description ?? "");
  // `[]` means every event, including ones added later.
  const [allEvents, setAllEvents] = useState(!endpoint?.events.length);
  const [events, setEvents] = useState<string[]>(endpoint?.events ?? []);

  const create = useMerchantAction({
    mutationFn: () => merchantShippingService.createWebhook(mode, { url: url.trim(), events: allEvents ? [] : events, ...(description.trim() ? { description: description.trim() } : {}) }),
    sensitive: true,
    invalidate: [listKey],
    onSuccess: (created) => { onSecret(created.secret); create.reset(); },
  });
  const update = useMerchantAction({
    // Send only what changed: changing the URL needs step-up, the rest doesn't.
    mutationFn: () => merchantShippingService.updateWebhook(mode, endpoint!.id, {
      ...(url.trim() !== endpoint!.url ? { url: url.trim() } : {}),
      description: description.trim(),
      events: allEvents ? [] : events,
    }),
    invalidate: [listKey],
    success: "Endpoint updated.",
    onSuccess: onClose,
  });
  const action = endpoint ? update : create;
  const valid = /^https:\/\/\S+$/i.test(url.trim()) && (allEvents || events.length > 0);

  return (
    <Modal title={endpoint ? "Edit endpoint" : "Add endpoint"} onClose={onClose} dismissible={!action.isPending}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (valid && !action.isPending) action.mutate(); }}>
        <Input label="URL (public https://)" type="url" placeholder="https://shop.example.com/webhooks/locoomo" value={url} onChange={(e) => setUrl(e.target.value)} error={fieldErrorMap(action.error).url} />
        <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <label className="flex items-center gap-2 text-[13px] text-text-primary">
          <input type="checkbox" checked={allEvents} onChange={(e) => setAllEvents(e.target.checked)} /> All events
        </label>
        {!allEvents && WEBHOOK_EVENT_GROUPS.map((group) => (
          <fieldset key={group.label} className="flex flex-col gap-1 text-[12.5px] text-text-primary">
            <legend className="font-semibold text-text-secondary mb-1">{group.label}</legend>
            {group.events.map((event) => (
              <label key={event} className="flex items-center gap-2 font-mono">
                <input type="checkbox" checked={events.includes(event)}
                  onChange={(e) => setEvents((current) => (e.target.checked ? [...current, event] : current.filter((x) => x !== event)))} />
                {event}
              </label>
            ))}
          </fieldset>
        ))}
        <MerchantError error={action.error} />
        <Button type="submit" disabled={!valid} isLoading={action.isPending}>{endpoint ? "Save changes" : "Add endpoint"}</Button>
      </form>
    </Modal>
  );
}

function RollSecret({ endpoint, listKey, onClose, onSecret }: DialogProps & { endpoint: WebhookEndpoint; onSecret: (s: string) => void }) {
  const { mode } = useMerchant();
  const roll = useMerchantAction({
    mutationFn: () => merchantShippingService.rollWebhookSecret(mode, endpoint.id),
    sensitive: true,
    invalidate: [listKey],
    onSuccess: (rolled) => { onSecret(rolled.secret); roll.reset(); },
  });
  return (
    <ConfirmDialog title="Roll signing secret?" confirmLabel="Roll secret" message="A new secret is created. The old one keeps signing for 24 hours."
      isPending={roll.isPending} error={roll.error} onClose={onClose} onConfirm={() => roll.mutate()} />
  );
}

function DeleteEndpoint({ endpoint, listKey, onClose }: DialogProps & { endpoint: WebhookEndpoint }) {
  const { mode } = useMerchant();
  const remove = useMerchantAction({
    mutationFn: () => merchantShippingService.deleteWebhook(mode, endpoint.id),
    invalidate: [listKey],
    success: "Endpoint deleted.",
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog title="Delete endpoint?" danger confirmLabel="Delete" message={`Stop sending events to ${endpoint.url}?`}
      isPending={remove.isPending} error={remove.error} onClose={onClose} onConfirm={() => remove.mutate()} />
  );
}

/** `datetime-local` wants local time without a zone. */
const toLocalInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const DAY_MS = 86_400_000;

function Replay({ endpoint, onClose }: { endpoint: WebhookEndpoint; onClose: () => void }) {
  const { mode } = useMerchant();
  const [bounds] = useState(() => {
    const now = Date.now();
    return { min: toLocalInput(new Date(now - 30 * DAY_MS)), max: toLocalInput(new Date(now)), initial: toLocalInput(new Date(now - DAY_MS)) };
  });
  const [since, setSince] = useState(bounds.initial);
  const replay = useMerchantAction({
    mutationFn: () => merchantShippingService.replayWebhook(mode, endpoint.id, new Date(since).toISOString()),
    invalidate: [QUERY_KEYS.merchantScoped(mode, "deliveries")],
    success: ({ queued }) => `Queued ${queued} events.`,
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog title="Replay events" confirmLabel="Replay" disabled={!since} message="Resends every subscribed event since this time (up to 30 days back)."
      isPending={replay.isPending} error={replay.error} onClose={onClose} onConfirm={() => replay.mutate()}>
      <Input label="Since" type="datetime-local" min={bounds.min} max={bounds.max} value={since} onChange={(e) => setSince(e.target.value)} />
    </ConfirmDialog>
  );
}

const DELIVERY_TONES: Record<WebhookDelivery["status"], BadgeTone> = { pending: "neutral", delivering: "info", succeeded: "success", failed: "danger" };

function Deliveries() {
  const { mode, query: endpoints } = useEndpoints();
  const [endpointId, setEndpointId] = useState("");
  const [status, setStatus] = useState("");
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "deliveries", endpointId, status), (cursor) =>
    merchantShippingService.listDeliveries(mode, { cursor, limit: 50, endpointId: endpointId || undefined, status: status || undefined })
  );

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Endpoint" value={endpointId} onChange={(e) => setEndpointId(e.target.value)}>
          <option value="">All endpoints</option>
          {endpoints.data?.map((e) => <option key={e.id} value={e.id}>{e.url}</option>)}
        </Select>
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          {Object.keys(DELIVERY_TONES).map((value) => <option key={value} value={value}>{value}</option>)}
        </Select>
      </div>
      <ListState list={list} empty={{ title: "No deliveries", description: "Events we send are kept here for 30 days." }}>
        <Rows>
          {list.items.map((d) => (
            <li key={d.id} className="p-3.5">
              <details>
                <summary className="flex flex-wrap items-center justify-between gap-2 cursor-pointer">
                  <span className="text-[13px]">
                    <span className="font-mono font-semibold text-text-primary">{d.eventType}</span>
                    <span className="text-text-muted"> · {formatDateTime(d.createdAt)} · attempt {d.attempts}{d.responseStatus ? ` · HTTP ${d.responseStatus}` : ""}</span>
                  </span>
                  <Badge tone={DELIVERY_TONES[d.status] ?? "neutral"}>{d.status}</Badge>
                </summary>
                <div className="mt-2 flex flex-col gap-1.5 text-[12px] text-text-secondary">
                  {d.status === "pending" && d.nextAttemptAt && <p>Next attempt {formatDateTime(d.nextAttemptAt)}</p>}
                  {d.error && <p className="text-status-danger">{d.error}</p>}
                  {/* Rendered as text: this is whatever the merchant's server replied. */}
                  {d.responseBody && <pre className="max-h-48 overflow-auto rounded-[8px] bg-bg-subtle p-2 whitespace-pre-wrap break-all">{d.responseBody}</pre>}
                  <p className="font-mono break-all">{d.eventId}</p>
                </div>
              </details>
            </li>
          ))}
        </Rows>
      </ListState>
      <p className="text-[12px] text-text-muted">
        Failed deliveries are retried after 5 s, 1 min, 5 min, 30 min, 2 h, 5 h, then three times 10 h apart. Reply 2xx within 10 seconds; redirects count as failures.
      </p>
    </>
  );
}
