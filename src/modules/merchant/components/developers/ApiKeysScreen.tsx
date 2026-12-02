"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Input, Modal, Select, Textarea } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { formatDateTime } from "@/modules/merchant/lib/format";
import { ALL_SCOPES, DEFAULT_SCOPES, SCOPE_LABELS } from "@/modules/merchant/lib/labels";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { ConfirmDialog, Loading, MerchantError, Page, Row, Rows, SecretOnceDialog, Tabs } from "@/modules/merchant/components/shared/ui";
import type { ApiKey, ApiKeyKind, ApiKeyScope, Mode, RollExpiry } from "@/core/types";

const SECRET_WARNING =
  "You won't be able to see this key again. Store it somewhere safe, like a password manager or your server's secrets.";
const lines = (text: string) => text.split(/[\n,]/).map((line) => line.trim()).filter(Boolean);

function stateBadge(key: ApiKey) {
  if (key.state === "active") return <Badge tone="success">Active</Badge>;
  if (key.state === "expiring") return <Badge tone="warning">Stops working {formatDateTime(key.expiresAt)}</Badge>;
  return <Badge>{key.state === "revoked" ? "Revoked" : "Expired"}</Badge>;
}

type DialogState =
  | { type: "create" }
  | { type: "edit"; key: ApiKey }
  | { type: "roll"; key: ApiKey }
  | { type: "revoke"; key: ApiKey }
  | { type: "revokeAll" }
  | null;

/**
 * Keys for the merchant's **own servers**. This app never uses them. The
 * full secret arrives once and lives only in `revealed` until the dialog
 * closes — not in the query cache, storage or logs.
 */
export function ApiKeysScreen() {
  const { overview } = useMerchant();
  // API keys take `?mode=`, independent of the header's Test/Live switch.
  const [tab, setTab] = useState<Mode>("test");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [revealed, setRevealed] = useState<string | null>(null);

  const listKey = QUERY_KEYS.merchantAccount("api-keys", tab);
  const keys = useQuery({ queryKey: listKey, queryFn: () => merchantAccountService.listApiKeys(tab), retry: false });
  const liveLocked = tab === "live" && overview.merchant.status !== "approved";
  const activeLive = tab === "live" ? (keys.data ?? []).filter((k) => k.state === "active" || k.state === "expiring").length : 0;

  return (
    <Page title="API keys" description="For your developers: your servers use these to call the Locoomo Merchant API. Never put a secret key in a website or app."
      actions={!liveLocked && <Button size="sm" onClick={() => setDialog({ type: "create" })}>Create key</Button>}>
      <Tabs value={tab} onChange={setTab} options={[{ value: "test", label: "Test keys" }, { value: "live", label: "Live keys" }]} />
      {liveLocked && <p className="text-[13px] text-text-secondary">Live keys unlock when your account is approved.</p>}
      {tab === "live" && !liveLocked && (
        <p className="text-[12.5px] text-text-muted">Live keys need two-factor authentication on your account and the owner&apos;s.</p>
      )}
      {keys.isLoading && <Loading />}
      <MerchantError error={keys.error} />

      {keys.data?.length === 0 && <p className="text-[13px] text-text-secondary">No {tab} keys yet.</p>}
      {(["secret", "publishable"] as const).map((kind) => {
        const group = (keys.data ?? []).filter((key) => key.kind === kind);
        if (!group.length) return null;
        return (
          <section key={kind} className="flex flex-col gap-2">
            <h2 className="text-[13px] font-semibold text-text-secondary">{kind === "secret" ? "Secret keys" : "Publishable keys"}</h2>
            <Rows>
              {group.map((key) => (
                <Row
                  key={key.id}
                  title={<span className="font-mono">{key.displayKey}</span>}
                  subtitle={key.name}
                  meta={key.lastUsedAt ? `Last used ${formatDateTime(key.lastUsedAt)}${key.lastUsedIp ? ` from ${key.lastUsedIp}` : ""}` : "Never used"}
                  aside={
                    <>
                      {stateBadge(key)}
                      {(key.state === "active" || key.state === "expiring") && (
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setDialog({ type: "edit", key })}>Edit</Button>
                          {key.state === "active" && <Button size="sm" variant="ghost" onClick={() => setDialog({ type: "roll", key })}>Roll</Button>}
                          <Button size="sm" variant="ghost" onClick={() => setDialog({ type: "revoke", key })}>Revoke</Button>
                        </div>
                      )}
                    </>
                  }
                />
              ))}
            </Rows>
          </section>
        );
      })}

      {activeLive > 0 && (
        <Button variant="danger" size="sm" className="self-start" onClick={() => setDialog({ type: "revokeAll" })}>
          Revoke all live keys (a key leaked)
        </Button>
      )}

      {(dialog?.type === "create" || dialog?.type === "edit") && (
        <KeyForm mode={tab} existing={dialog.type === "edit" ? dialog.key : null} listKey={listKey}
          onClose={() => setDialog(null)} onSecret={(secret) => { setDialog(null); setRevealed(secret); }} />
      )}
      {dialog?.type === "roll" && (
        <RollDialog apiKey={dialog.key} listKey={listKey} onClose={() => setDialog(null)} onSecret={(secret) => { setDialog(null); setRevealed(secret); }} />
      )}
      {dialog?.type === "revoke" && <RevokeDialog apiKey={dialog.key} listKey={listKey} onClose={() => setDialog(null)} />}
      {dialog?.type === "revokeAll" && <RevokeAllDialog count={activeLive} listKey={listKey} onClose={() => setDialog(null)} />}
      {revealed && <SecretOnceDialog title="Your new key" secret={revealed} warning={SECRET_WARNING} onClose={() => setRevealed(null)} />}
    </Page>
  );
}

type KeyDialogProps = { listKey: readonly unknown[]; onClose: () => void };

function KeyForm({ mode, existing, listKey, onClose, onSecret }: KeyDialogProps & { mode: Mode; existing: ApiKey | null; onSecret: (secret: string) => void }) {
  const [kind, setKind] = useState<ApiKeyKind>(existing?.kind ?? "secret");
  const [name, setName] = useState(existing?.name ?? "");
  const [scopes, setScopes] = useState<ApiKeyScope[]>(existing?.scopes ?? DEFAULT_SCOPES);
  const [allowedIps, setAllowedIps] = useState(existing?.allowedIps.join("\n") ?? "");
  const [allowedOrigins, setAllowedOrigins] = useState(existing?.allowedOrigins.join("\n") ?? "");
  const [hidePrices, setHidePrices] = useState(existing?.hidePrices ?? false);

  const restrictions = () =>
    kind === "secret"
      ? { scopes, allowedIps: lines(allowedIps) }
      : { allowedOrigins: lines(allowedOrigins), hidePrices };

  const create = useMerchantAction({
    mutationFn: () => merchantAccountService.createApiKey({ mode, kind, name: name.trim(), ...restrictions() }),
    sensitive: true,
    invalidate: [listKey],
    onSuccess: (created) => {
      onSecret(created.secret);
      create.reset(); // drop the secret from mutation state
    },
  });
  const update = useMerchantAction({
    mutationFn: () => merchantAccountService.updateApiKey(existing!.id, { name: name.trim(), ...restrictions() }),
    invalidate: [listKey],
    invalidateOnError: true,
    success: "Key updated. The change applies immediately.",
    onSuccess: onClose,
  });
  const action = existing ? update : create;
  const errors = fieldErrorMap(action.error);
  const valid = name.trim().length >= 1 && name.trim().length <= 60;

  return (
    <Modal title={existing ? "Edit key" : `Create a ${mode} key`} onClose={onClose} dismissible={!action.isPending}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (valid && !action.isPending) action.mutate(); }}>
        {!existing && (
          <fieldset className="flex flex-col gap-2 text-[13px] text-text-primary">
            {([["secret", "Secret key (for your server)"], ["publishable", "Publishable key (for your checkout page)"]] as const).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="kind" checked={kind === value} onChange={() => setKind(value)} /> {label}
              </label>
            ))}
          </fieldset>
        )}
        <Input label="Name, e.g. Production server" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        {kind === "secret" ? (
          <>
            <fieldset className="flex flex-col gap-1.5 text-[13px] text-text-primary">
              <legend className="text-[13px] font-medium text-text-secondary mb-1">What it can do</legend>
              {ALL_SCOPES.map((scope) => (
                <label key={scope} className="flex items-center gap-2">
                  <input type="checkbox" checked={scopes.includes(scope)}
                    onChange={(e) => setScopes((current) => (e.target.checked ? [...current, scope] : current.filter((s) => s !== scope)))} />
                  {SCOPE_LABELS[scope]}
                </label>
              ))}
            </fieldset>
            <Textarea label="Only allow these IP addresses (optional)" hint="One IP or CIDR range per line. Empty allows any." value={allowedIps} onChange={(e) => setAllowedIps(e.target.value)} error={errors.allowedIps} />
          </>
        ) : (
          <>
            <Textarea label="Only allow these websites (optional)" hint="One origin per line, e.g. https://shop.example.com" value={allowedOrigins} onChange={(e) => setAllowedOrigins(e.target.value)} error={errors.allowedOrigins} />
            <label className="flex items-center gap-2 text-[13px] text-text-primary">
              <input type="checkbox" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} /> Hide prices in checkout
            </label>
          </>
        )}
        <MerchantError error={action.error} />
        <Button type="submit" disabled={!valid || (kind === "secret" && !scopes.length)} isLoading={action.isPending}>
          {existing ? "Save changes" : "Create key"}
        </Button>
      </form>
    </Modal>
  );
}

function RollDialog({ apiKey, listKey, onClose, onSecret }: KeyDialogProps & { apiKey: ApiKey; onSecret: (secret: string) => void }) {
  const [expiry, setExpiry] = useState<RollExpiry>("24h");
  const roll = useMerchantAction({
    mutationFn: () => merchantAccountService.rollApiKey(apiKey.id, expiry),
    sensitive: true,
    invalidate: [listKey],
    invalidateOnError: true,
    onSuccess: (created) => {
      onSecret(created.secret);
      roll.reset();
    },
  });
  return (
    <ConfirmDialog title={`Roll ${apiKey.name}`} confirmLabel="Create new key" message="A new key replaces this one." isPending={roll.isPending} error={roll.error} onClose={onClose} onConfirm={() => roll.mutate()}>
      <Select label="Keep the old key working for" value={expiry} onChange={(e) => setExpiry(e.target.value as RollExpiry)}>
        <option value="now">Don&apos;t (revoke now)</option>
        <option value="1h">1 hour</option>
        <option value="24h">24 hours</option>
        <option value="7d">7 days</option>
      </Select>
    </ConfirmDialog>
  );
}

function RevokeDialog({ apiKey, listKey, onClose }: KeyDialogProps & { apiKey: ApiKey }) {
  const revoke = useMerchantAction({
    mutationFn: () => merchantAccountService.revokeApiKey(apiKey.id),
    invalidate: [listKey],
    invalidateOnError: true,
    success: "Key revoked.",
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog title="Revoke key?" danger confirmLabel="Revoke" message={`Revoke ${apiKey.name}? Anything using this key stops working immediately.`}
      isPending={revoke.isPending} error={revoke.error} onClose={onClose} onConfirm={() => revoke.mutate()} />
  );
}

function RevokeAllDialog({ count, listKey, onClose }: KeyDialogProps & { count: number }) {
  const [typed, setTyped] = useState("");
  const revoke = useMerchantAction({
    mutationFn: () => merchantAccountService.revokeAllApiKeys("live"),
    invalidate: [listKey],
    success: ({ revoked }) => `Revoked ${revoked} live keys.`,
    onSuccess: onClose,
  });
  return (
    <ConfirmDialog title="Revoke all live keys?" danger confirmLabel="Revoke all" disabled={typed.trim() !== String(count)}
      message={`Every live key stops working immediately. Type ${count} (the number of active live keys) to confirm.`}
      isPending={revoke.isPending} error={revoke.error} onClose={onClose} onConfirm={() => revoke.mutate()}>
      <Input label="Number of active live keys" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} />
    </ConfirmDialog>
  );
}
