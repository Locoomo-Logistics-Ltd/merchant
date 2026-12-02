/**
 * Merchant platform types.
 *
 * Source: docs/MERCHANT_FRONTEND_GUIDE.md §20, cross-checked against the
 * OpenAPI spec staging serves at `GET /merchant/openapi.json` (2026-11-30)
 * for every route it covers. The account, team and API-key routes are
 * session-only and absent from that spec, so the guide is their only
 * contract. Enums the API may extend are widened with `(string & {})`.
 */

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type Mode = "test" | "live";

// ── Account ─────────────────────────────────────────────────────────
export type MerchantType = "business" | "individual";
export type MerchantStatus =
  | "draft" | "submitted" | "in_review" | "changes_requested"
  | "approved" | "rejected" | "suspended" | "closed";
export type MerchantRole = "owner" | "admin" | "developer" | "operations" | "finance" | "viewer";
export type MerchantInviteRole = Exclude<MerchantRole, "owner">;
export type MerchantPermission =
  | "shipments.read" | "shipments.write" | "returns.collect" | "developers.manage"
  | "wallet.manage" | "account.manage" | "team.manage" | "ownership";
export type SectionKey = "profile" | "business_registration" | "directors" | "bank_account" | "terms";
export type MonthlyVolume = "up_to_100" | "up_to_1k" | "up_to_10k" | "up_to_100k" | "over_100k";
export type IdType = "nin" | "passport" | "drivers_licence" | "voters_card";
export type DocumentKind = "cac_certificate" | "cac_status_report" | "proof_of_address";

export interface MerchantAddress {
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
}

export interface Merchant {
  id: string;
  type: MerchantType;
  status: MerchantStatus;
  tradingName: string;
  legalName: string | null;
  category: string | null;
  storeUrl: string | null;
  expectedMonthlyVolume: MonthlyVolume | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: MerchantAddress | null;
  cacNumber: string | null;
  receiverCodeRelay: boolean;
  creationPaused: boolean;
  /** Set by Locoomo for bulk shippers; unlocks manifests and `origin: hub`. */
  hubNodeId?: string | null;
  terms: { acceptedVersion: string | null; acceptedAt: string | null; currentVersion: string };
  decisionNote: string | null;
  suspensionReason: string | null;
  approvedAt?: string | null;
  suspendedAt?: string | null;
  createdAt?: string;
}

export interface ChecklistItem {
  key: SectionKey;
  complete: boolean;
  missing: string[];
  review: { decision: "accepted" | "rejected"; reason: string | null } | null;
}

export interface MerchantDocument { id: string; kind: DocumentKind; uploadedAt: string }
export interface Director { id: string; fullName: string; idType: IdType; idNumberLast4: string; createdAt: string }
export interface MerchantBankAccount {
  bankCode: string;
  bankName: string;
  accountNumberLast4: string;
  accountName: string;
  verifiedAt: string;
}

export interface MerchantOverview {
  merchant: Merchant;
  me: { memberId: string; role: MerchantRole; permissions: MerchantPermission[] };
  onboarding: { items: ChecklistItem[]; readyToSubmit: boolean; editable: boolean };
  documents: MerchantDocument[];
  directors: Director[];
  bankAccount: MerchantBankAccount | null;
}

export interface ProfileUpdatePayload {
  tradingName?: string;
  legalName?: string;
  category?: string;
  storeUrl?: string;
  expectedMonthlyVolume?: MonthlyVolume;
  contactEmail?: string;
  contactPhone?: string;
  address?: { line1: string; line2?: string; city?: string; state?: string };
  cacNumber?: string;
}

export interface UploadSignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
}

export interface AddDirectorPayload {
  fullName: string;
  idType: IdType;
  idNumber: string;
  idDocumentPublicId: string;
}

// ── Team ────────────────────────────────────────────────────────────
export interface TeamMember {
  id: string; userId: string; firstName: string; lastName: string;
  email: string; role: MerchantRole; joinedAt: string;
}
export interface TeamInvite { id: string; email: string; role: MerchantInviteRole; expiresAt: string; createdAt: string }
export interface TeamView { members: TeamMember[]; invites: TeamInvite[] }
export interface InvitePreview { merchantName: string; role: MerchantInviteRole; email: string; expiresAt: string }

// ── Developers ──────────────────────────────────────────────────────
export type ApiKeyKind = "secret" | "publishable";
export type ApiKeyScope =
  | "shipments:read" | "shipments:write" | "manifests:write"
  | "webhooks:manage" | "wallet:read" | "claims:write";

export interface ApiKey {
  id: string;
  mode: Mode;
  kind: ApiKeyKind;
  name: string;
  /** Masked, e.g. `sk_test_…a1B2`. The full secret is never listed. */
  displayKey: string;
  scopes: ApiKeyScope[];
  allowedIps: string[];
  allowedOrigins: string[];
  hidePrices: boolean;
  state: "active" | "expiring" | "expired" | "revoked";
  expiresAt: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  createdAt: string;
}

/** `secret` is shown once. Hold it only in the show-once dialog — never cache, store or log it. */
export interface CreatedApiKey { key: ApiKey; secret: string }

export interface CreateApiKeyPayload {
  mode: Mode;
  kind: ApiKeyKind;
  name: string;
  scopes?: ApiKeyScope[];
  allowedIps?: string[];
  allowedOrigins?: string[];
  hidePrices?: boolean;
}
export type UpdateApiKeyPayload = Partial<
  Pick<CreateApiKeyPayload, "name" | "scopes" | "allowedIps" | "allowedOrigins" | "hidePrices">
>;
export type RollExpiry = "now" | "1h" | "24h" | "7d";

export interface ApiRequestLog {
  id: string; apiKeyId: string; apiKeyName: string; method: string; path: string;
  statusCode: number; durationMs: number; ip: string; correlationId: string; createdAt: string;
}

export interface WebhookEndpoint {
  id: string;
  mode: Mode;
  url: string;
  description: string | null;
  /** `[]` = every event, including ones added later. */
  events: string[];
  enabled: boolean;
  disabledReason: string | null;
  failingSince: string | null;
  lastSuccessAt: string | null;
  previousSecretExpiresAt: string | null;
  createdAt: string;
}
export interface CreatedWebhookEndpoint { endpoint: WebhookEndpoint; secret: string }
export interface WebhookTestResult {
  delivered: boolean; responseStatus: number | null; durationMs: number; error: string | null;
}
export interface WebhookDelivery {
  id: string; eventId: string; eventType: string; endpointId: string;
  status: "pending" | "delivering" | "succeeded" | "failed";
  attempts: number; nextAttemptAt: string | null; lastAttemptAt: string | null;
  responseStatus: number | null; responseBody: string | null; error: string | null;
  durationMs: number | null; createdAt: string;
}

// ── Nodes, quotes, shipments ────────────────────────────────────────
export type MerchantParcelSize = "small" | "medium" | "large" | "extra_large";
export type MerchantHandling = "fragile" | "keep_upright" | "perishable" | "liquid";

export interface MerchantNode {
  id: string; name: string; address: string; city: string; state: string;
  latitude: number; longitude: number;
  /** `null` without `near`. */
  distanceKm: number | null;
  openingHours: import("./logistics.types").OpeningHours | null;
  contactPhone: string | null;
  /** `false` = temporarily full. Shipments are still accepted. */
  acceptingParcels: boolean;
}

export interface NodeSearchParams {
  near?: string; radiusKm?: number; q?: string; state?: string; city?: string;
  parcelSize?: MerchantParcelSize; limit?: number; cursor?: string;
}

export interface MerchantFeeBreakdown {
  baseKobo: number; distanceKobo: number; volumeDiscountKobo: number; vatKobo: number;
}

export interface MerchantQuote {
  currency: string;
  amountKobo: number | null;
  breakdown: MerchantFeeBreakdown | null;
  vehicleClass: string;
  estimatedReadyInWorkingDays: number;
}

export interface MerchantQuoteParams {
  originNodeId?: string;
  destinationNodeId: string;
  parcelSize: MerchantParcelSize;
  weightKg?: number; lengthCm?: number; widthCm?: number; heightCm?: number;
}

export type KnownShipmentStatus =
  | "created" | "received" | "in_transit" | "ready_for_collection" | "collected"
  | "returning" | "return_ready" | "returned"
  | "cancelled" | "expired" | "refused" | "exception" | "disposed";
/** New statuses may be added — screens must tolerate them. */
export type ShipmentStatus = KnownShipmentStatus | (string & {});
export type NotifyReceiver = "locoomo" | "merchant" | "both";

export interface ShipmentParcelInput {
  description: string;
  size: MerchantParcelSize;
  weightKg?: number; lengthCm?: number; widthCm?: number; heightCm?: number;
  handling?: MerchantHandling[];
  declaredValueKobo?: number;
}

export interface Shipment {
  id: string;
  mode: Mode;
  reference: string;
  trackingCode: string;
  trackingUrl: string | null;
  status: ShipmentStatus;
  sequence: number;
  statusChangedAt: string;
  origin: { type: "hub" | "node"; nodeId: string | null; nodeName: string | null };
  destination: {
    nodeId: string | null; nodeName: string | null; address: string | null;
    city: string | null; state: string | null; changed: boolean;
  };
  receiver: { name: string; phone: string; email: string | null };
  parcel: {
    description: string;
    size: MerchantParcelSize;
    weightKg: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null;
    handling: MerchantHandling[];
    declaredValueKobo: number | null;
    measured: { weightKg: number | null; size: string } | null;
  };
  externalBarcode: string | null;
  manifestId: string | null;
  fee: {
    currency: string; quotedKobo: number; chargedKobo: number | null;
    state: "held" | "charged" | "released"; breakdown: MerchantFeeBreakdown | null;
  };
  dropDeadline: string | null;
  collection: {
    deadline: string | null; collectedAt: string | null;
    method: "code" | "id_check" | null; collectorName: string | null;
  };
  return: {
    reason: string; readyForCollectionAt: string | null;
    storageFeesFrom: string | null; disposeAt: string | null;
  } | null;
  exception: { type: "lost" | "damaged"; reportedAt: string; claimId: string | null } | null;
  notifyReceiver: NotifyReceiver;
  metadata: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateShipmentPayload {
  reference: string;
  destinationNodeId: string;
  origin?: { type: "hub" } | { type: "node"; nodeId: string };
  receiver: { name: string; phone: string; email?: string };
  parcel: ShipmentParcelInput;
  externalBarcode?: string;
  notifyReceiver?: NotifyReceiver;
  metadata?: Record<string, string>;
}

export interface UpdateShipmentPayload {
  receiver?: { name?: string; phone?: string; email?: string | null };
  destinationNodeId?: string;
  parcel?: ShipmentParcelInput;
  metadata?: Record<string, string>;
}

export interface ShipmentListParams {
  reference?: string; status?: string; destinationNodeId?: string; manifestId?: string;
  createdFrom?: string; createdTo?: string; limit?: number; cursor?: string;
}

export interface ShipmentTimelineEntry {
  type: string; at: string; nodeName: string | null; sequence: number;
  data: Record<string, unknown> | null;
}

export type SimulateTarget =
  | Exclude<KnownShipmentStatus, "created"> | "fee_adjusted" | "destination_changed";
export interface SimulatePayload {
  to: SimulateTarget;
  exceptionType?: "lost" | "damaged";
  destinationNodeId?: string;
}

// ── Imports ─────────────────────────────────────────────────────────
export interface ShipmentImport {
  id: string; mode: Mode; source: "json" | "csv";
  status: "queued" | "processing" | "done" | "failed";
  fileName: string | null; totalRows: number; created: number; failed: number; pending: number;
  failureReason: string | null; createdAt: string; completedAt: string | null;
}
export interface ShipmentImportRow {
  index: number; line: number | null; status: "pending" | "created" | "failed";
  reference: string | null; shipmentId: string | null;
  error: { code: string; message: string; details?: unknown } | null;
}

// ── Pick links ──────────────────────────────────────────────────────
export interface PickLink {
  id: string; reference: string; status: "open" | "used" | "cancelled" | "expired";
  url: string; receiverName: string; hidePrices: boolean; expiresAt: string;
  shipmentId: string | null; usedAt: string | null; createdAt: string;
}
export interface CreatePickLinkPayload {
  shipment: Omit<CreateShipmentPayload, "destinationNodeId">;
  hidePrices?: boolean;
}

/** The buyer's page — `GET /pick/:token`, no session. */
export interface PublicPickLink {
  status: PickLink["status"];
  merchantName: string;
  receiverFirstName: string;
  parcel: { description: string; size: string };
  hidePrices: boolean;
  expiresAt: string;
  picked: { trackingCode: string; nodeName: string } | null;
}
export interface PickNode {
  id: string; name: string; address: string; city: string; state: string;
  latitude: number; longitude: number; distanceKm: number | null;
  /** `null` when the seller hides prices — show nothing, never ₦0. */
  priceKobo: number | null;
}

// ── Manifests ───────────────────────────────────────────────────────
export interface Manifest {
  id: string; reference: string;
  status: "open" | "closed" | "received" | "cancelled";
  hub: { id: string; name: string; address: string; city: string };
  expectedDropAt: string | null; shipmentCount: number; receivedCount: number;
  unexpectedCount: number; missingCount: number | null;
  closedAt: string | null; receivedAt: string | null; createdAt: string;
}
export interface ManifestReceipt {
  manifestId: string; reference: string; received: number;
  missing: { shipmentId: string; reference: string }[];
  unexpected: { shipmentId: string; reference: string }[];
}

// ── Returns ─────────────────────────────────────────────────────────
export interface ReturnNode { id: string; name: string; address: string; city: string }
export interface ReturnItem {
  shipmentId: string; reference: string; trackingCode: string; status: string;
  returnReason: string | null; readyForCollectionAt: string | null;
  storageFeesFrom: string | null; disposeAt: string | null;
  node: ReturnNode;
  returnBatch: { id: string; reference: string } | null;
}
export interface ReturnBatch {
  id: string; reference: string; status: "open" | "collected" | "cancelled"; node: ReturnNode;
  /** 6 digits while open — a credential. */
  code: string | null;
  codeExpiresAt: string | null; shipmentCount: number;
  shipments?: { id: string; reference: string; trackingCode: string; status: string; collectedAt: string | null }[];
  collectedAt: string | null; collectorName: string | null; createdAt: string;
}

// ── Claims ──────────────────────────────────────────────────────────
export type ClaimType = "lost" | "damaged" | "missing_item";
export type ClaimStatus = "open" | "approved" | "rejected";
export interface Claim {
  id: string; shipmentId: string; reference: string; trackingCode: string;
  type: ClaimType; source: "merchant" | "exception"; status: ClaimStatus;
  description: string; evidence: string[];
  declaredValueKobo: number | null; maxPayoutKobo: number; payoutKobo: number | null;
  decisionNote: string | null; decidedAt: string | null; createdAt: string; updatedAt: string;
}
export interface FileClaimPayload { shipmentId: string; type: ClaimType; description: string; evidence?: string[] }

// ── Wallet ──────────────────────────────────────────────────────────
export interface MerchantWallet {
  mode: Mode; currency: string;
  balanceKobo: number; heldKobo: number; availableKobo: number;
  /** Documented in both guides; absent from the OpenAPI `WalletView`, so treated as optional. */
  lowBalanceThresholdKobo?: number | null;
  updatedAt: string;
}
export interface WalletEntry {
  id: string; type: string; amountKobo: number; balanceAfterKobo: number;
  description: string; shipmentId: string | null; createdAt: string;
}
export interface WalletHold {
  id: string; shipmentId: string; status: "active" | "captured" | "released";
  amountKobo: number; capturedKobo: number | null; createdAt: string; resolvedAt: string | null;
}
export interface TopUp {
  id: string; mode: Mode; method: "card" | "bank_transfer";
  status: "pending" | "succeeded" | "failed" | "abandoned";
  amountKobo: number; feeKobo: number; creditedKobo: number | null;
  reference: string; paidAt: string | null; createdAt: string;
}
export interface StartedTopUp { topUp: TopUp; authorizationUrl: string }
export interface FundingAccount { bankName: string; accountNumber: string; accountName: string; createdAt: string }
export interface MerchantDiscount {
  percent: number; source: "tier" | "negotiated";
  basis: { month: string; shipments: number };
  tier: { minShipments: number; percent: number };
  nextTier: { minShipments: number; percent: number } | null;
}

// ── Reports ─────────────────────────────────────────────────────────
export interface ReportSummary {
  from: string; to: string; mode: Mode;
  shipments: { created: number; byStatus: Record<string, number>; collectionRate: number | null };
  times: { dropOffToReadyHours: number | null; readyToCollectedHours: number | null };
  money: { shippingCharged: number; storageCharged: number; claimsCredited: number; toppedUp: number };
  topDestinations: { nodeName: string; shipments: number }[];
}
export interface ExportLink { downloadPath: string; expiresAt: string }
export interface GoLiveChecklist {
  ready: boolean;
  items: { key: string; label: string; kind: "auto" | "manual"; required: boolean; done: boolean | null; hint: string }[];
}
