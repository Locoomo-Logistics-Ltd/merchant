import type { BadgeTone } from "@/components/ui/Badge";
import { humanize } from "./format";
import type {
  ApiKeyScope, IdType, MerchantHandling, MerchantParcelSize, MerchantRole, MerchantStatus, MonthlyVolume,
} from "@/core/types";

type StatusLook = { label: string; tone: BadgeTone };

const SHIPMENT: Record<string, StatusLook> = {
  created: { label: "Awaiting drop-off", tone: "neutral" },
  received: { label: "Dropped off", tone: "info" },
  in_transit: { label: "In transit", tone: "info" },
  ready_for_collection: { label: "Ready for collection", tone: "purple" },
  collected: { label: "Collected", tone: "success" },
  returning: { label: "Returning to you", tone: "warning" },
  return_ready: { label: "Ready for you to collect", tone: "warning" },
  returned: { label: "Returned", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  expired: { label: "Expired", tone: "neutral" },
  refused: { label: "Refused at drop-off", tone: "danger" },
  exception: { label: "Problem (lost or damaged)", tone: "danger" },
  disposed: { label: "Disposed", tone: "neutral" },
};
export const SHIPMENT_STATUSES = Object.keys(SHIPMENT);
/** Unknown statuses must not break a screen (guide §12.2). */
export const shipmentStatusLook = (status: string): StatusLook =>
  SHIPMENT[status] ?? { label: humanize(status), tone: "neutral" };

export const MERCHANT_STATUS_LABELS: Record<MerchantStatus, string> = {
  draft: "Draft", submitted: "Submitted", in_review: "In review", changes_requested: "Changes needed",
  approved: "Approved", rejected: "Not approved", suspended: "Suspended", closed: "Closed",
};

export const ROLE_LABELS: Record<MerchantRole, string> = {
  owner: "Owner", admin: "Admin", developer: "Developer", operations: "Operations", finance: "Finance", viewer: "Viewer",
};
export const ROLE_DESCRIPTIONS: Record<Exclude<MerchantRole, "owner">, string> = {
  admin: "Everything except transferring ownership and closing the account",
  developer: "API keys, webhooks, API logs; create and manage shipments",
  operations: "Create and manage shipments, collect returns",
  finance: "Wallet, statements and invoices; view shipments",
  viewer: "View only",
};

export const SIZE_LABELS: Record<MerchantParcelSize, string> = {
  small: "Small", medium: "Medium", large: "Large", extra_large: "Extra large",
};
export const SIZE_HINTS: Record<MerchantParcelSize, string> = {
  small: "Fits in an envelope", medium: "Fits in a backpack", large: "Fits in a basket", extra_large: "Moving box size",
};
export const HANDLING: Record<MerchantHandling, string> = {
  fragile: "Fragile", keep_upright: "Keep upright", perishable: "Perishable", liquid: "Liquid",
};

export const SCOPE_LABELS: Record<ApiKeyScope, string> = {
  "shipments:read": "Read shipments",
  "shipments:write": "Create and change shipments",
  "manifests:write": "Manifests (bulk drop-off)",
  "webhooks:manage": "Manage webhooks (off by default)",
  "wallet:read": "Read wallet balance",
  "claims:write": "File claims",
};
export const ALL_SCOPES = Object.keys(SCOPE_LABELS) as ApiKeyScope[];
export const DEFAULT_SCOPES = ALL_SCOPES.filter((scope) => scope !== "webhooks:manage");

/** There's no endpoint listing event types; this is the OpenAPI `events` enum. */
export const WEBHOOK_EVENT_GROUPS: { label: string; events: string[] }[] = [
  { label: "Shipment lifecycle", events: ["shipment.created", "shipment.updated", "shipment.received", "shipment.in_transit", "shipment.ready_for_collection", "shipment.collection_reminder", "shipment.collected"] },
  { label: "Ended before drop-off", events: ["shipment.cancelled", "shipment.expired", "shipment.refused"] },
  { label: "Changes we made", events: ["shipment.fee_adjusted", "shipment.destination_changed"] },
  { label: "Returns", events: ["shipment.returning", "shipment.return_ready", "shipment.returned", "shipment.disposed"] },
  { label: "Problems and claims", events: ["shipment.exception", "claim.decided"] },
  { label: "Manifests and wallet", events: ["manifest.received", "wallet.funded", "wallet.low_balance"] },
  { label: "Account", events: ["merchant.status_changed"] },
];

export const WALLET_ENTRY_LABELS: Record<string, string> = {
  top_up: "Top-up", shipment_charge: "Shipment", shipment_adjustment: "Re-priced after measuring",
  adjustment: "Adjustment by Locoomo", claim_credit: "Claim payout", storage_fee: "Storage: return not collected",
  refund: "Refund to bank", test_funding: "Test funds",
};

export const VOLUME_LABELS: Record<MonthlyVolume, string> = {
  up_to_100: "Up to 100", up_to_1k: "Up to 1,000", up_to_10k: "Up to 10,000", up_to_100k: "Up to 100,000", over_100k: "More than 100,000",
};
export const ID_TYPE_LABELS: Record<IdType, string> = {
  nin: "NIN slip", passport: "International passport", drivers_licence: "Driver's licence", voters_card: "Voter's card",
};
export const RETURN_REASONS: Record<string, string> = {
  not_collected: "Buyer didn't collect", delivery_failed: "Couldn't be delivered", merchant_request: "You asked for it back",
};
export const CLAIM_TYPE_LABELS = { lost: "Lost", damaged: "Damaged", missing_item: "Missing item" } as const;
