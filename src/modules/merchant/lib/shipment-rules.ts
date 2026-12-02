/** Which actions each status allows (guide §12.8, §15a). The server enforces them too. */
import type { ClaimType, Shipment, SimulateTarget } from "@/core/types";

const BEFORE_COLLECTION = ["created", "received", "in_transit", "ready_for_collection"];
export const canEditReceiver = (status: string) => BEFORE_COLLECTION.includes(status);
export const canEditParcel = (status: string) => status === "created";
export const canCancel = (status: string) => status === "created";
export const canReturn = (status: string) => ["received", "in_transit", "ready_for_collection"].includes(status);

const IN_OUR_CARE = ["received", "in_transit", "ready_for_collection", "returning", "return_ready", "exception"];
const HANDED_OVER = ["collected", "returned"];
export const CLAIM_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** The claim types to offer, or none when it's too late or the status never allows one. */
export function claimTypesFor(shipment: Pick<Shipment, "status" | "statusChangedAt">, now = Date.now()): ClaimType[] {
  if (now - new Date(shipment.statusChangedAt).getTime() > CLAIM_WINDOW_MS) return [];
  if (IN_OUR_CARE.includes(shipment.status)) return ["lost", "damaged", "missing_item"];
  if (HANDED_OVER.includes(shipment.status)) return ["damaged", "missing_item"];
  return [];
}

type Step = { to: SimulateTarget; label: string };
export const SIMULATOR_STEPS: Record<string, Step[]> = {
  created: [
    { to: "received", label: "Drop off" }, { to: "refused", label: "Refuse at counter" }, { to: "expired", label: "Expire" },
    { to: "ready_for_collection", label: "Deliver to buyer's Node" }, { to: "collected", label: "Collected" },
  ],
  received: [
    { to: "in_transit", label: "In transit" }, { to: "ready_for_collection", label: "Deliver to buyer's Node" },
    { to: "fee_adjusted", label: "Re-measure (fee change)" }, { to: "destination_changed", label: "Reroute" },
  ],
  in_transit: [{ to: "ready_for_collection", label: "Deliver to buyer's Node" }],
  ready_for_collection: [{ to: "collected", label: "Collected" }, { to: "returning", label: "Not collected (return)" }],
  returning: [{ to: "return_ready", label: "Back at your Node" }],
  return_ready: [{ to: "returned", label: "You collected it" }, { to: "disposed", label: "Dispose" }],
};
export const SIMULATE_TARGETS: SimulateTarget[] = [
  "received", "in_transit", "ready_for_collection", "collected", "returning", "return_ready", "returned",
  "cancelled", "expired", "refused", "exception", "disposed", "fee_adjusted", "destination_changed",
];
