"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, Select, Textarea } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { isApiError, objectDetails } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatDateTime, formatKobo } from "@/modules/merchant/lib/format";
import { CLAIM_TYPE_LABELS } from "@/modules/merchant/lib/labels";
import { claimTypesFor } from "@/modules/merchant/lib/shipment-rules";
import { uploadPrivateFile } from "@/modules/merchant/lib/upload";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { FileInput } from "@/modules/merchant/components/shared/FileInput";
import { Details, ListState, Loading, MerchantError, Page, Row, Rows, Section } from "@/modules/merchant/components/shared/ui";
import type { Claim, ClaimType, FileClaimPayload } from "@/core/types";

const MAX_EVIDENCE = 10;

function claimBadge(claim: Claim) {
  if (claim.status === "approved") return <Badge tone="success">Paid {formatKobo(claim.payoutKobo)}</Badge>;
  if (claim.status === "rejected") return <Badge tone="danger">Not approved</Badge>;
  return <Badge tone="info">Under review</Badge>;
}

export function ClaimListScreen() {
  const { mode } = useMerchant();
  const [status, setStatus] = useState("");
  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "claims", "list", status), (cursor) =>
    merchantShippingService.listClaims(mode, { cursor, status: status || undefined })
  );
  return (
    <Page title="Claims" description="Lost or damaged parcels. File a claim from the shipment's page within 30 days of its last status change.">
      <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All claims</option>
        <option value="open">Under review</option>
        <option value="approved">Paid</option>
        <option value="rejected">Not approved</option>
      </Select>
      <ListState list={list} empty={{ title: "No claims", description: "Claims you file, and ones Locoomo opens for you, show up here." }}>
        <Rows>
          {list.items.map((c) => (
            <Row key={c.id} href={ROUTES.merchantClaim(c.id)} title={`${c.reference} · ${CLAIM_TYPE_LABELS[c.type] ?? c.type}`}
              subtitle={`${c.trackingCode} · filed by ${c.source === "exception" ? "Locoomo" : "you"}`}
              meta={`${formatDateTime(c.createdAt)} · up to ${formatKobo(c.maxPayoutKobo)}`} aside={claimBadge(c)} />
          ))}
        </Rows>
      </ListState>
    </Page>
  );
}

export function ClaimDetailScreen({ id }: { id: string }) {
  const { mode, can } = useMerchant();
  const query = useQuery({ queryKey: QUERY_KEYS.merchantScoped(mode, "claim", id), queryFn: () => merchantShippingService.getClaim(mode, id), retry: false });
  const decide = useMerchantAction({
    mutationFn: (decision: "approve" | "reject") => merchantShippingService.decideTestClaim(id, decision),
    invalidate: [QUERY_KEYS.merchantScoped("test")],
    invalidateOnError: true,
    success: "Test claim decided.",
  });
  const c = query.data;

  return (
    <Page title="Claim" back={{ href: ROUTES.merchantClaims, label: "Claims" }}>
      {query.isLoading && <Loading />}
      <MerchantError error={query.error} />
      {c && (
        <>
          <div>{claimBadge(c)}</div>
          <Section>
            <Details items={[
              ["Shipment", <Link key="s" href={ROUTES.merchantShipment(c.shipmentId)} className="text-brand-blue font-semibold">{c.reference} ({c.trackingCode})</Link>],
              ["Type", CLAIM_TYPE_LABELS[c.type] ?? c.type],
              ["Filed by", c.source === "exception" ? "Locoomo" : "You"],
              ["What happened", c.description],
              ["Evidence files", c.evidence.length],
              ["Declared value", c.declaredValueKobo !== null ? formatKobo(c.declaredValueKobo) : null],
              ["Most we can pay", formatKobo(c.maxPayoutKobo)],
              ["Decision note", c.decisionNote],
              ["Decided", c.decidedAt ? formatDateTime(c.decidedAt) : null],
              ["Filed", formatDateTime(c.createdAt)],
            ]} />
          </Section>
          {mode === "test" && c.status === "open" && can("shipments.write") && (
            <div className="flex gap-2">
              <Button size="sm" isLoading={decide.isPending && decide.variables === "approve"} disabled={decide.isPending} onClick={() => decide.mutate("approve")}>Approve (test)</Button>
              <Button size="sm" variant="outline" isLoading={decide.isPending && decide.variables === "reject"} disabled={decide.isPending} onClick={() => decide.mutate("reject")}>Reject (test)</Button>
            </div>
          )}
          <MerchantError error={decide.error} />
        </>
      )}
    </Page>
  );
}

export function NewClaimScreen() {
  const { mode, can } = useMerchant();
  const router = useRouter();
  const shipmentId = useSearchParams().get("shipmentId") ?? "";
  const shipment = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "shipment", shipmentId),
    queryFn: () => merchantShippingService.getShipment(mode, shipmentId),
    enabled: !!shipmentId,
    retry: false,
  });
  const [type, setType] = useState<ClaimType | "">("");
  const [description, setDescription] = useState("");
  // Uploaded as soon as they're picked, so retrying the claim doesn't upload twice.
  const [evidence, setEvidence] = useState<{ publicId: string; name: string }[]>([]);
  const idempotency = useIdempotencyKey();

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        const publicId = await uploadPrivateFile(() => merchantShippingService.getClaimUploadSignature(mode), file);
        setEvidence((current) => [...current, { publicId, name: file.name }]);
      }
    },
  });
  const fileClaim = useMerchantAction({
    mutationFn: (payload: FileClaimPayload) => merchantShippingService.fileClaim(mode, payload, idempotency.keyFor({ mode, payload })),
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    invalidateOnError: true,
    success: "Claim filed. We'll email you when we decide.",
    onSuccess: (claim) => { idempotency.done(); router.replace(ROUTES.merchantClaim(claim.id)); },
  });

  const types = shipment.data ? claimTypesFor(shipment.data) : [];
  const length = description.trim().length;
  const valid = !!type && length >= 10 && length <= 2000 && !upload.isPending;
  const existing = isApiError(fileClaim.error) && fileClaim.error.code === "CLAIM_ALREADY_OPEN" ? objectDetails(fileClaim.error).claimId : undefined;

  return (
    <Page title="File a claim" back={shipmentId ? { href: ROUTES.merchantShipment(shipmentId), label: "Shipment" } : { href: ROUTES.merchantClaims, label: "Claims" }}
      description="We pay the parcel's declared value, capped at ₦50,000 unless your contract says otherwise. Claims must be filed within 30 days of the shipment's last status change.">
      {!shipmentId && <p className="text-[13px] text-text-secondary">Open a shipment and choose &quot;File a claim&quot;.</p>}
      {shipment.isLoading && <Loading />}
      <MerchantError error={shipment.error} />
      {shipment.data && (!can("shipments.write") || !types.length) && <p className="text-[13px] text-text-secondary">A claim can&apos;t be filed for this shipment.</p>}
      {shipment.data && can("shipments.write") && types.length > 0 && (
        <form className="flex flex-col gap-4" onSubmit={(e) => {
          e.preventDefault();
          if (!valid || fileClaim.isPending) return;
          fileClaim.mutate({ shipmentId, type: type as ClaimType, description: description.trim(), ...(evidence.length ? { evidence: evidence.map((f) => f.publicId) } : {}) });
        }}>
          <p className="text-[13px] font-semibold">{shipment.data.reference} · {shipment.data.trackingCode}</p>
          <fieldset className="flex flex-col gap-2 text-[13px]">
            <legend className="text-[13px] font-medium text-text-secondary mb-1">What went wrong?</legend>
            {types.map((value) => (
              <label key={value} className="flex items-center gap-2"><input type="radio" name="type" checked={type === value} onChange={() => setType(value)} /> {CLAIM_TYPE_LABELS[value]}</label>
            ))}
          </fieldset>
          <Textarea label="What happened? (10–2000 characters)" rows={5} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} error={fieldErrorMap(fileClaim.error).description} />
          <div className="flex flex-col gap-2">
            {evidence.map((file) => (
              <p key={file.publicId} className="flex justify-between gap-2 text-[12.5px]">
                <span className="truncate">{file.name}</span>
                <button type="button" className="text-brand-blue font-semibold" onClick={() => setEvidence((c) => c.filter((f) => f.publicId !== file.publicId))}>Remove</button>
              </p>
            ))}
            {evidence.length < MAX_EVIDENCE && (
              <FileInput label={upload.isPending ? "Uploading…" : "Photos or PDFs (optional, up to 10)"} multiple disabled={upload.isPending}
                onFiles={(files) => upload.mutate(files.slice(0, MAX_EVIDENCE - evidence.length))} />
            )}
            <MerchantError error={upload.error} />
          </div>
          <MerchantError error={fileClaim.error}>
            {typeof existing === "string" && <Link href={ROUTES.merchantClaim(existing)} className="text-[13px] font-semibold text-brand-blue">View that claim</Link>}
          </MerchantError>
          <Button type="submit" disabled={!valid} isLoading={fileClaim.isPending || fileClaim.isSuccess}>File claim</Button>
        </form>
      )}
    </Page>
  );
}
