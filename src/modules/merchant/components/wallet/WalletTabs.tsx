"use client";

import { useState } from "react";
import { Badge, Button, CopyButton, Input, Select } from "@/components/ui";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { saveBlob } from "@/lib/download";
import { cn } from "@/lib/utils";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { formatDateTime, formatKobo, humanize } from "@/modules/merchant/lib/format";
import { dayRangeToIso } from "@/modules/merchant/lib/date-range";
import { monthsSince } from "@/modules/merchant/lib/months";
import { WALLET_ENTRY_LABELS } from "@/modules/merchant/lib/labels";
import { ListState, MerchantError, Row, Rows, Section } from "@/modules/merchant/components/shared/ui";

export function Statement() {
  const { mode } = useMerchant();
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "wallet-entries", type, from, to), (cursor) =>
    merchantMoneyService.listEntries(mode, {
      cursor, limit: 50, type: type || undefined,
      from: from ? dayRangeToIso({ from, to: from }).from : undefined,
      to: to ? dayRangeToIso({ from: to, to }).to : undefined,
    })
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All</option>
          {Object.entries(WALLET_ENTRY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <ListState list={list} empty={{ title: "No wallet lines", description: "Top-ups and charges show up here." }}>
        <Rows>
          {list.items.map((entry) => (
            <Row key={entry.id} href={entry.shipmentId ? ROUTES.merchantShipment(entry.shipmentId) : undefined}
              title={entry.description} subtitle={WALLET_ENTRY_LABELS[entry.type] ?? humanize(entry.type)} meta={formatDateTime(entry.createdAt)}
              aside={
                <>
                  <span className={cn("text-[13.5px] font-bold", entry.amountKobo > 0 ? "text-status-success" : "text-text-primary")}>
                    {entry.amountKobo > 0 ? "+" : "−"}{formatKobo(Math.abs(entry.amountKobo))}
                  </span>
                  <span className="text-[11.5px] text-text-muted">Balance {formatKobo(entry.balanceAfterKobo)}</span>
                </>
              } />
          ))}
        </Rows>
      </ListState>
    </>
  );
}

export function Holds() {
  const { mode } = useMerchant();
  const [status, setStatus] = useState("active");
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "wallet-holds", status), (cursor) =>
    merchantMoneyService.listHolds(mode, { cursor, status })
  );
  return (
    <>
      <Select aria-label="Hold status" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="active">Waiting for drop-off</option>
        <option value="captured">Charged</option>
        <option value="released">Released</option>
      </Select>
      <ListState list={list} empty={{ title: "Nothing here", description: "Fees are held while shipments wait for drop-off." }}>
        <Rows>
          {list.items.map((hold) => (
            <Row key={hold.id} href={ROUTES.merchantShipment(hold.shipmentId)} title={formatKobo(hold.amountKobo)}
              subtitle="View shipment" meta={formatDateTime(hold.createdAt)}
              aside={hold.capturedKobo !== null && <span className="text-[12px] text-text-muted">Charged {formatKobo(hold.capturedKobo)}</span>} />
          ))}
        </Rows>
      </ListState>
    </>
  );
}

export function TopUps() {
  const { mode } = useMerchant();
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "top-ups"), (cursor) => merchantMoneyService.listTopUps(mode, { cursor }));
  return (
    <ListState list={list} empty={{ title: "No top-ups", description: "Card payments and bank transfers show up here." }}>
      <Rows>
        {list.items.map((t) => (
          <Row key={t.id} title={`${formatKobo(t.amountKobo)} · ${t.method === "card" ? "Card" : "Bank transfer"}`}
            subtitle={`Fee ${formatKobo(t.feeKobo)} · credited ${formatKobo(t.creditedKobo)}`}
            meta={<>{formatDateTime(t.createdAt)} · {t.reference} <CopyButton value={t.reference} label="Copy reference" /></>}
            aside={<Badge tone={t.status === "succeeded" ? "success" : t.status === "pending" ? "info" : "danger"}>{humanize(t.status)}</Badge>} />
        ))}
      </Rows>
    </ListState>
  );
}

export function Documents() {
  const { overview, mode } = useMerchant();
  const months = monthsSince(overview.merchant.approvedAt ?? overview.merchant.createdAt);
  const [month, setMonth] = useState(months[0]);
  const finished = month !== months[0];

  const download = useMerchantAction({
    mutationFn: async ({ doc, format }: { doc: "statement" | "invoice"; format: "pdf" | "csv" }) => {
      const file = doc === "statement"
        ? await merchantMoneyService.getStatement(mode, month, format)
        : await merchantMoneyService.getInvoice(month, format);
      saveBlob(file.blob, file.filename ?? `locoomo-${doc}-${month}.${format}`);
    },
  });
  const buttons = (doc: "statement" | "invoice", label: string) => (
    <div className="flex flex-wrap gap-2">
      {(["pdf", "csv"] as const).map((format) => (
        <Button key={format} size="sm" variant="outline" disabled={download.isPending}
          isLoading={download.isPending && download.variables?.doc === doc && download.variables.format === format}
          onClick={() => download.mutate({ doc, format })}>
          {label} ({format.toUpperCase()})
        </Button>
      ))}
    </div>
  );

  return (
    <Section title="Monthly documents">
      <Select label="Month (Lagos time)" value={month} onChange={(e) => { setMonth(e.target.value); download.reset(); }}>
        {months.map((value, i) => <option key={value} value={value}>{value}{i === 0 ? " (to date)" : ""}</option>)}
      </Select>
      {buttons("statement", "Statement")}
      {mode === "live" && finished && buttons("invoice", "Tax invoice")}
      {mode === "live" && !finished && <p className="text-[12px] text-text-muted">Tax invoices are available once the month has ended.</p>}
      <p className="text-[12px] text-text-muted">The PDF statement lists up to 500 lines; use CSV for more.</p>
      <MerchantError error={download.error} />
    </Section>
  );
}
