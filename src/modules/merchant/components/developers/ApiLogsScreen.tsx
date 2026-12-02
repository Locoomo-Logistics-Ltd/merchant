"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, CopyButton, Select } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { formatDateTime } from "@/modules/merchant/lib/format";
import { ListState, Page, Row, Rows, Tabs } from "@/modules/merchant/components/shared/ui";
import type { Mode } from "@/core/types";

export function ApiLogsScreen() {
  const [mode, setMode] = useState<Mode>("test");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [apiKeyId, setApiKeyId] = useState("");

  const keys = useQuery({
    queryKey: QUERY_KEYS.merchantAccount("api-keys", mode),
    queryFn: () => merchantAccountService.listApiKeys(mode),
    retry: false,
  });
  const logs = useCursorList(QUERY_KEYS.merchantAccount("api-logs", mode, errorsOnly, apiKeyId), (cursor) =>
    merchantAccountService.listApiLogs({
      mode, cursor, limit: 50,
      outcome: errorsOnly ? "errors" : undefined,
      apiKeyId: apiKeyId || undefined,
    })
  );

  return (
    <Page title="API logs" description="Every request made with your API keys in the last 30 days. Metadata only, never request or response bodies." wide>
      <Tabs value={mode} onChange={(next) => { setMode(next); setApiKeyId(""); }} options={[{ value: "test", label: "Test" }, { value: "live", label: "Live" }]} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Select label="Key" value={apiKeyId} onChange={(e) => setApiKeyId(e.target.value)}>
            <option value="">All keys</option>
            {keys.data?.map((key) => <option key={key.id} value={key.id}>{key.name} ({key.displayKey})</option>)}
          </Select>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-text-primary h-12">
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} /> Errors only
        </label>
      </div>
      <ListState list={logs} empty={{ title: "No requests", description: "Requests made with your API keys show up here." }}>
        <Rows>
          {logs.items.map((log) => (
            <Row
              key={log.id}
              title={<span className="font-mono text-[12.5px]">{log.method} {log.path}</span>}
              subtitle={`${formatDateTime(log.createdAt)} · ${log.apiKeyName} · ${log.ip} · ${log.durationMs} ms`}
              meta={<span className="font-mono">{log.correlationId}</span>}
              aside={
                <>
                  <Badge tone={log.statusCode >= 400 ? "danger" : "success"}>{log.statusCode}</Badge>
                  <CopyButton value={log.correlationId} label="Copy ID" />
                </>
              }
            />
          ))}
        </Rows>
      </ListState>
    </Page>
  );
}
