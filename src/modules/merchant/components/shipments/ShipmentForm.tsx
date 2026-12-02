"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { merchantMoneyService } from "@/core/api/services/merchant-money.service";
import { isApiError, objectDetails } from "@/core/api/errors";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { cn } from "@/lib/utils";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useDebounced } from "@/modules/merchant/hooks/use-debounced";
import {
  EMPTY_SHIPMENT, SHIPMENT_API_FIELDS, shipmentSchema, toShipmentDraft, type ShipmentFormValues,
} from "@/modules/merchant/schemas/shipment.schema";
import { HANDLING, SIZE_HINTS, SIZE_LABELS } from "@/modules/merchant/lib/labels";
import { describeMerchantError, fieldErrorMap } from "@/modules/merchant/lib/errors";
import { formatKobo } from "@/modules/merchant/lib/format";
import { MerchantError, Section } from "@/modules/merchant/components/shared/ui";
import { NodePicker } from "./NodePicker";
import type { CreateShipmentPayload, MerchantHandling, MerchantNode, MerchantParcelSize, MerchantQuoteParams } from "@/core/types";

export type ShipmentDraft = Omit<CreateShipmentPayload, "destinationNodeId">;

interface ShipmentFormProps {
  /** A pick link has no destination: the buyer chooses it. */
  withDestination: boolean;
  submitLabel: string;
  isSubmitting: boolean;
  error: unknown;
  /** `shipment.` for pick links, whose field errors are nested. */
  errorPrefix?: string;
  onSubmit: (draft: ShipmentDraft, destinationNodeId: string | null) => void;
  children?: React.ReactNode;
}

export function ShipmentForm({ withDestination, submitLabel, isSubmitting, error, errorPrefix, onSubmit, children }: ShipmentFormProps) {
  const { overview, mode, can } = useMerchant();
  const { merchant } = overview;
  const hubId = merchant.hubNodeId ?? null;

  // Until a hub is assigned, a drop-off Node is required.
  const [originType, setOriginType] = useState<"hub" | "node">(hubId ? "hub" : "node");
  const [origin, setOrigin] = useState<MerchantNode | null>(null);
  const [destination, setDestination] = useState<MerchantNode | null>(null);
  const [nodeErrors, setNodeErrors] = useState<{ origin?: string; destination?: string }>({});

  const { register, handleSubmit, control, formState: { errors } } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: EMPTY_SHIPMENT,
  });
  const [size, weightKg, lengthCm, widthCm, heightCm] = useWatch({ control, name: ["size", "weightKg", "lengthCm", "widthCm", "heightCm"] });

  const hub = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "node", hubId),
    queryFn: () => merchantShippingService.getNode(mode, hubId!),
    enabled: !!hubId,
    retry: false,
  });
  const wallet = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "wallet"),
    queryFn: () => merchantMoneyService.getWallet(mode),
    retry: false,
  });

  const originReady = originType === "hub" || !!origin;
  const inRange = (v: string, min: number, max: number) => Number(v) >= min && Number(v) <= max;
  const hasDimensions = [lengthCm, widthCm, heightCm].every((v) => inRange(v, 1, 500));
  const quoteParams: MerchantQuoteParams | null =
    withDestination && destination && originReady
      ? {
          destinationNodeId: destination.id,
          parcelSize: size,
          ...(originType === "node" && origin ? { originNodeId: origin.id } : {}),
          ...(inRange(weightKg, 0.1, 1000) ? { weightKg: Number(weightKg) } : {}),
          ...(hasDimensions ? { lengthCm: Number(lengthCm), widthCm: Number(widthCm), heightCm: Number(heightCm) } : {}),
        }
      : null;
  const debouncedQuote = useDebounced(quoteParams ? JSON.stringify(quoteParams) : "", 300);
  const quote = useQuery({
    queryKey: QUERY_KEYS.merchantScoped(mode, "quote", debouncedQuote),
    queryFn: () => merchantShippingService.getQuote(mode, JSON.parse(debouncedQuote) as MerchantQuoteParams),
    enabled: !!debouncedQuote && !!quoteParams,
    retry: false,
  });

  const serverErrors = fieldErrorMap(error, errorPrefix);
  const code = isApiError(error) ? error.code : null;
  const codeMessage = code ? describeMerchantError(error).message : "";
  const fieldError = (name: keyof ShipmentFormValues) =>
    errors[name]?.message ??
    serverErrors[SHIPMENT_API_FIELDS[name]] ??
    (name === "receiverEmail" && code === "RECEIVER_UNREACHABLE" ? codeMessage : undefined);
  const originError =
    nodeErrors.origin ?? serverErrors["origin.nodeId"] ??
    (code === "ORIGIN_REQUIRED" || code === "ORIGIN_NODE_UNAVAILABLE" ? codeMessage : undefined);
  const destinationError =
    nodeErrors.destination ?? serverErrors.destinationNodeId ?? (code === "DESTINATION_NODE_UNAVAILABLE" ? codeMessage : undefined);

  // Also run when the text fields are invalid, so every problem shows at once.
  const checkStations = () => {
    const missing = {
      origin: originReady ? undefined : "Pick where you'll drop it off.",
      destination: !withDestination || destination ? undefined : "Pick where the buyer collects.",
    };
    setNodeErrors(missing);
    return missing;
  };

  const submit = (values: ShipmentFormValues) => {
    const missing = checkStations();
    if (missing.origin || missing.destination || isSubmitting) return;
    const originBody: CreateShipmentPayload["origin"] =
      originType === "hub" ? { type: "hub" } : { type: "node", nodeId: origin!.id };
    onSubmit(toShipmentDraft(values, originBody), destination?.id ?? null);
  };

  const existingShipment = code === "DUPLICATE_REFERENCE" ? objectDetails(error).existingShipmentId : undefined;

  return (
    <form noValidate onSubmit={handleSubmit(submit, checkStations)} className="flex flex-col gap-4">
      {wallet.data && (
        <p className="text-[12.5px] text-text-secondary self-start rounded-full bg-bg-subtle px-3 py-1.5">
          Available {formatKobo(wallet.data.availableKobo)}
        </p>
      )}

      <Section title="Where">
        {hubId && (
          <Select label="You drop it off at" value={originType} onChange={(e) => setOriginType(e.target.value as "hub" | "node")}>
            <option value="hub">Our hub{hub.data ? ` (${hub.data.name})` : ""}</option>
            <option value="node">A specific station</option>
          </Select>
        )}
        {originType === "node" && (
          <NodePicker label="Drop-off station" placeholder="Choose where you'll drop it off" value={origin} excludeId={destination?.id}
            onChange={(node) => { setOrigin(node); setNodeErrors({}); }} error={originError} />
        )}
        {originType === "hub" && originError && <p className="text-[12px] text-status-danger" role="alert">{originError}</p>}
        {withDestination && (
          <NodePicker label="Buyer collects at" placeholder="Choose the buyer's station" value={destination} parcelSize={size}
            excludeId={originType === "node" ? origin?.id : undefined}
            onChange={(node) => { setDestination(node); setNodeErrors({}); }} error={destinationError} />
        )}
      </Section>

      <Section title="Who">
        <Input label="Buyer's name" error={fieldError("receiverName")} {...register("receiverName")} />
        <Input label="Buyer's phone" type="tel" placeholder="0803 123 4567" error={fieldError("receiverPhone")} {...register("receiverPhone")} />
        <Input label="Buyer's email (recommended)" type="email" hint="We'll email the collection code too." error={fieldError("receiverEmail")} {...register("receiverEmail")} />
      </Section>

      <Section title="What">
        <Input label="What's inside? Be specific, e.g. Wireless earbuds" error={fieldError("description")} {...register("description")} />
        <Controller control={control} name="size" render={({ field }) => <SizeCards value={field.value} onChange={field.onChange} />} />
        <Input label="Weight (kg, optional)" type="number" inputMode="decimal" step="0.1" error={fieldError("weightKg")} {...register("weightKg")} />
        <div>
          <p className="text-[13px] font-medium text-text-secondary mb-1.5">Dimensions in cm (optional — all three, or none)</p>
          <div className="grid grid-cols-3 gap-2">
            <Input aria-label="Length in cm" placeholder="Length" inputMode="numeric" error={fieldError("lengthCm")} {...register("lengthCm")} />
            <Input aria-label="Width in cm" placeholder="Width" inputMode="numeric" error={fieldError("widthCm")} {...register("widthCm")} />
            <Input aria-label="Height in cm" placeholder="Height" inputMode="numeric" error={fieldError("heightCm")} {...register("heightCm")} />
          </div>
        </div>
        <Controller control={control} name="handling" render={({ field }) => (
          <div className="flex flex-wrap gap-3" role="group" aria-label="Handling">
            {(Object.keys(HANDLING) as MerchantHandling[]).map((flag) => (
              <label key={flag} className="flex items-center gap-1.5 text-[13px] text-text-primary">
                <input type="checkbox" checked={field.value.includes(flag)}
                  onChange={(e) => field.onChange(e.target.checked ? [...field.value, flag] : field.value.filter((f) => f !== flag))} />
                {HANDLING[flag]}
              </label>
            ))}
          </div>
        )} />
        <Input label="Value of the goods (₦, optional)" inputMode="decimal" hint="Used for claims. Compensation is capped at ₦50,000 unless your contract says otherwise." error={fieldError("declaredValueNaira")} {...register("declaredValueNaira")} />
        <Input label="Your reference (order number)" error={fieldError("reference")} {...register("reference")} />
      </Section>

      <details className="rounded-[16px] border border-border-default bg-bg-card p-4">
        <summary className="text-[13px] font-semibold text-text-primary cursor-pointer">Advanced</summary>
        <div className="flex flex-col gap-3 mt-3">
          <Input label="Barcode already on the parcel" error={fieldError("externalBarcode")} {...register("externalBarcode")} />
          {merchant.receiverCodeRelay && (
            <Select label="Who sends the buyer their collection code?" error={fieldError("notifyReceiver")} {...register("notifyReceiver")}>
              <option value="locoomo">Locoomo</option>
              <option value="merchant">We do (it arrives in the webhook)</option>
              <option value="both">Both</option>
            </Select>
          )}
          <Textarea label="Metadata" hint="One key=value per line. Echoed back in the API and webhooks." error={fieldError("metadata")} {...register("metadata")} />
        </div>
      </details>

      {withDestination && quoteParams && (
        <Section title="Price">
          {quote.isFetching && <p className="text-[13px] text-text-muted" role="status">Getting a price…</p>}
          <MerchantError error={quote.error} title="No price yet" />
          {quote.data && !quote.isFetching && <QuotePanel quote={quote.data} />}
        </Section>
      )}

      {children}

      <MerchantError error={error}>
        {typeof existingShipment === "string" && (
          <Link href={ROUTES.merchantShipment(existingShipment)} className="text-[13px] font-semibold text-brand-blue">View that shipment</Link>
        )}
        {code === "INSUFFICIENT_WALLET_BALANCE" && can("wallet.manage") && (
          <Link href={ROUTES.merchantWallet} className="text-[13px] font-semibold text-brand-blue">
            {mode === "test" ? "Reset your test wallet" : "Top up your wallet"}
          </Link>
        )}
      </MerchantError>

      <Button type="submit" size="lg" isLoading={isSubmitting}>{submitLabel}</Button>
    </form>
  );
}

function SizeCards({ value, onChange }: { value: MerchantParcelSize; onChange: (size: MerchantParcelSize) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Parcel size">
      {(Object.keys(SIZE_LABELS) as MerchantParcelSize[]).map((option) => (
        <button key={option} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}
          className={cn("text-left rounded-[12px] border-2 p-3", value === option ? "border-brand-blue bg-status-info-bg" : "border-border-default bg-bg-card")}>
          <span className="block text-[13.5px] font-semibold text-text-primary">{SIZE_LABELS[option]}</span>
          <span className="block text-[11.5px] text-text-muted">{SIZE_HINTS[option]}</span>
        </button>
      ))}
    </div>
  );
}

function QuotePanel({ quote }: { quote: import("@/core/types").MerchantQuote }) {
  const b = quote.breakdown;
  return (
    <div className="text-[13px] text-text-secondary flex flex-col gap-1">
      <p className="font-display text-[22px] font-bold text-text-primary">{formatKobo(quote.amountKobo)}</p>
      {b && (
        <details>
          <summary className="cursor-pointer text-brand-blue font-semibold">Breakdown</summary>
          <p>Base {formatKobo(b.baseKobo)} · Distance {formatKobo(b.distanceKobo)}{b.volumeDiscountKobo ? ` · Volume discount ${formatKobo(b.volumeDiscountKobo)}` : ""}</p>
        </details>
      )}
      {!!b && b.vatKobo > 0 && <p>Includes VAT of {formatKobo(b.vatKobo)}</p>}
      <p>Ready for collection in about {quote.estimatedReadyInWorkingDays} working days after drop-off.</p>
      <p className="text-[12px] text-text-muted">An estimate: the final price is confirmed when we measure your parcel.</p>
    </div>
  );
}
