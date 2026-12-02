"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { saveBlob } from "@/lib/download";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { buildFailedRowsCsv } from "@/modules/merchant/lib/csv";
import { formatDateTime, humanize } from "@/modules/merchant/lib/format";
import { ListState, Loading, MerchantError, Page, Row, Rows, Section } from "@/modules/merchant/components/shared/ui";
import type { ShipmentImport } from "@/core/types";

const MAX_BYTES = 5 * 1024 * 1024;
const POLL_MS = 3_000;
const finished = (status?: string) => status === "done" || status === "failed";

const COLUMNS: [string, string][] = [
  ["reference, destination_node_id", "Required"],
  ["origin_node_id", "Required until your hub is assigned"],
  ["receiver_name, receiver_phone", "Required"],
  ["description, size", "Required"],
  ["receiver_email, weight_kg, length_cm, width_cm, height_cm", "Optional"],
  ["handling", "Several separated by ; or |"],
  ["declared_value_ngn", "In naira, not kobo"],
  ["external_barcode, notify_receiver", "Optional"],
  ["meta_<key>", "Becomes metadata"],
];

export function ImportScreen() {
  const { mode, can } = useMerchant();
  const queryClient = useQueryClient();
  const writes = can("shipments.write");
  const idempotency = useIdempotencyKey();
  const [file, setFile] = useState<File | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The uploaded text, kept in memory so failed rows can be downloaded again.
  const [source, setSource] = useState<{ id: string; text: string } | null>(null);

  const listKey = QUERY_KEYS.merchantScoped(mode, "imports");
  const imports = useCursorList(listKey, (cursor) => merchantShippingService.listImports(mode, { cursor }));

  const template = useMerchantAction({
    mutationFn: async () => {
      const result = await merchantShippingService.getImportTemplate(mode);
      saveBlob(result.blob, result.filename ?? "locoomo-shipments-template.csv");
    },
  });
  const upload = useMerchantAction({
    mutationFn: async (picked: File) => {
      const text = await picked.text();
      const created = await merchantShippingService.createImport(mode, picked, idempotency.keyFor([mode, picked.name, text]));
      return { created, text };
    },
    onSuccess: ({ created, text }) => {
      idempotency.done();
      setSource({ id: created.id, text });
      setActiveId(created.id);
      setFile(null);
      queryClient.invalidateQueries({ queryKey: listKey });
    },
  });

  return (
    <Page title="Import shipments" back={{ href: ROUTES.merchantShipments, label: "Shipments" }} wide>
      {writes && (
        <Section title="Upload a CSV">
          <Button size="sm" variant="outline" className="self-start" isLoading={template.isPending} onClick={() => template.mutate()}>Download template</Button>
          <details className="text-[12.5px] text-text-secondary">
            <summary className="cursor-pointer font-semibold">Columns</summary>
            <ul className="mt-2 flex flex-col gap-1">
              {COLUMNS.map(([columns, rule]) => <li key={columns}><code className="text-text-primary">{columns}</code> — {rule}</li>)}
            </ul>
          </details>
          <label className="text-[13px] text-text-secondary">
            CSV file (up to 5 MB, 10,000 rows)
            <input type="file" accept=".csv,text/csv" className="block mt-1"
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                e.target.value = "";
                const problem = !picked ? null : !/\.csv$/i.test(picked.name) ? "Choose a .csv file." : picked.size > MAX_BYTES ? "That file is over 5 MB." : null;
                setFileProblem(problem);
                setFile(problem ? null : picked);
                upload.reset();
              }} />
          </label>
          {fileProblem && <p className="text-[12px] text-status-danger" role="alert">{fileProblem}</p>}
          {file && <p className="text-[12.5px] text-text-primary">{file.name}</p>}
          <MerchantError error={template.error ?? upload.error} />
          <Button className="self-start" disabled={!file} isLoading={upload.isPending} onClick={() => file && upload.mutate(file)}>
            Import {mode === "test" ? "test " : ""}shipments
          </Button>
        </Section>
      )}

      {activeId && <ImportProgress id={activeId} original={source?.id === activeId ? source.text : null} listKey={listKey} />}

      <h2 className="text-[15px] font-semibold text-text-primary">Past imports</h2>
      <ListState list={imports} empty={{ title: "No imports yet", description: "Files you import show up here." }}>
        <Rows>
          {imports.items.map((item) => (
            <Row key={item.id} title={item.fileName ?? "Import"} subtitle={`${item.created} created, ${item.failed} failed of ${item.totalRows}`}
              meta={formatDateTime(item.createdAt)}
              aside={<><Badge tone={item.status === "done" ? "success" : item.status === "failed" ? "danger" : "info"}>{humanize(item.status)}</Badge>
                <Button size="sm" variant="ghost" onClick={() => setActiveId(item.id)}>View</Button></>} />
          ))}
        </Rows>
      </ListState>
    </Page>
  );
}

function ImportProgress({ id, original, listKey }: { id: string; original: string | null; listKey: readonly unknown[] }) {
  const { mode } = useMerchant();
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "import", id),
    queryFn: async () => {
      const next = await merchantShippingService.getImport(mode, id);
      if (finished(next.status)) queryClient.invalidateQueries({ queryKey: listKey });
      return next;
    },
    refetchInterval: (q) => (finished(q.state.data?.status) ? false : POLL_MS),
  });
  const data: ShipmentImport | undefined = status.data;
  const done = data ? data.created + data.failed : 0;

  return (
    <Section title="Progress">
      {status.isLoading && <Loading />}
      <MerchantError error={status.error} />
      {data && (
        <>
          <div className="h-2 rounded-full bg-bg-subtle overflow-hidden" role="progressbar" aria-valuenow={done} aria-valuemax={data.totalRows} aria-label="Import progress">
            <div className="h-full bg-brand-blue transition-all" style={{ width: `${data.totalRows ? (done / data.totalRows) * 100 : 0}%` }} />
          </div>
          <p className="text-[13px] text-text-secondary" role="status">
            {finished(data.status) ? `${data.created} created, ${data.failed} failed.` : `${humanize(data.status)}: ${done} of ${data.totalRows}`}
          </p>
          {data.failureReason && <p className="text-[13px] text-status-danger">{data.failureReason}</p>}
          {finished(data.status) && data.failed > 0 && <FailedRows id={id} original={original} />}
        </>
      )}
    </Section>
  );
}

function FailedRows({ id, original }: { id: string; original: string | null }) {
  const { mode } = useMerchant();
  const rows = useCursorList(QUERY_KEYS.merchantScoped(mode, "import-rows", id), (cursor) =>
    merchantShippingService.getImportRows(mode, id, { cursor, limit: 100, status: "failed" })
  );
  const download = useMerchantAction({
    // Walk every page so the file holds all failures, not just the ones on screen.
    mutationFn: async () => {
      const indexes: number[] = [];
      let cursor: string | undefined;
      do {
        const page = await merchantShippingService.getImportRows(mode, id, { cursor, limit: 200, status: "failed" });
        indexes.push(...page.items.map((row) => row.index));
        cursor = page.hasMore && page.nextCursor ? page.nextCursor : undefined;
      } while (cursor);
      saveBlob(new Blob([buildFailedRowsCsv(original!, indexes)], { type: "text/csv" }), "failed-rows.csv");
    },
  });

  return (
    <>
      {original && <Button size="sm" variant="outline" className="self-start" isLoading={download.isPending} onClick={() => download.mutate()}>Download failed rows</Button>}
      <MerchantError error={download.error} />
      <ListState list={rows} empty={{ title: "No failed rows", description: "" }}>
        <Rows>
          {rows.items.map((row) => {
            const fields = Array.isArray(row.error?.details) ? (row.error.details as { field?: string }[]).map((d) => d.field).filter(Boolean) : [];
            return <Row key={row.index} title={`Line ${row.line ?? row.index + 2}${row.reference ? ` · ${row.reference}` : ""}`} subtitle={row.error?.message} meta={fields.join(", ")} />;
          })}
        </Rows>
      </ListState>
    </>
  );
}
