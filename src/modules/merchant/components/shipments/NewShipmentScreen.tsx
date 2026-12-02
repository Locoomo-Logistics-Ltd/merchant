"use client";

import { useRouter } from "next/navigation";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS, ROUTES } from "@/core/config/constants";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { useIdempotencyKey } from "@/modules/merchant/hooks/use-idempotency-key";
import { formatLagosDate } from "@/modules/merchant/lib/format";
import { Page } from "@/modules/merchant/components/shared/ui";
import { ShipmentForm } from "./ShipmentForm";
import type { CreateShipmentPayload } from "@/core/types";

export function NewShipmentScreen() {
  const { mode, can } = useMerchant();
  const router = useRouter();
  const idempotency = useIdempotencyKey();

  const create = useMerchantAction({
    mutationFn: (payload: CreateShipmentPayload) =>
      merchantShippingService.createShipment(mode, payload, idempotency.keyFor({ mode, payload })),
    invalidate: [QUERY_KEYS.merchantScoped(mode)],
    success: (s) => `Shipment created. Drop it off at ${s.origin.nodeName ?? "your drop-off point"}${s.dropDeadline ? ` by ${formatLagosDate(s.dropDeadline)}` : ""}.`,
    onSuccess: (shipment) => {
      idempotency.done();
      router.replace(ROUTES.merchantShipment(shipment.id));
    },
  });

  return (
    <Page title={mode === "test" ? "New test shipment" : "New shipment"} back={{ href: ROUTES.merchantShipments, label: "Shipments" }}>
      {can("shipments.write") ? (
        <ShipmentForm
          withDestination
          submitLabel="Create shipment"
          // Stays busy after success while the detail page loads, so it can't be sent twice.
          isSubmitting={create.isPending || create.isSuccess}
          error={create.error}
          onSubmit={(draft, destinationNodeId) => create.mutate({ ...draft, destinationNodeId: destinationNodeId! })}
        />
      ) : (
        <p className="text-[13px] text-text-secondary">Your role can view shipments but not create them.</p>
      )}
    </Page>
  );
}
