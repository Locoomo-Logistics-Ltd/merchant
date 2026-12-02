import { httpClient } from "@/core/api/client";
import { ENDPOINTS } from "@/core/api/endpoints";
import { withQuery } from "@/core/api/query";
import { merchantHeaders } from "./merchant-headers";
import type {
  Claim, CreatedWebhookEndpoint, CreatePickLinkPayload, CreateShipmentPayload, CursorPage,
  FileClaimPayload, Manifest, ManifestReceipt, MerchantNode, MerchantQuote, MerchantQuoteParams,
  Mode, NodeSearchParams, PickLink, ReturnBatch, ReturnItem, Shipment, ShipmentImport,
  ShipmentImportRow, ShipmentListParams, ShipmentTimelineEntry, SimulatePayload,
  UpdateShipmentPayload, UploadSignature, WebhookDelivery, WebhookEndpoint, WebhookTestResult,
} from "@/core/types";

const E = ENDPOINTS.merchant;
type Page = { limit?: number; cursor?: string };

/**
 * The mode-scoped merchant routes: shipping, returns, claims and
 * webhooks. Every method takes the `mode` it acts in and sends it as
 * `Locoomo-Mode` — never read from a global, so a request can't pick up a
 * mode the user switched to while it was being built.
 *
 * `idempotencyKey` on a create is one key per user action, reused on
 * retry (`useIdempotencyKey`); omit it elsewhere and a fresh one is sent.
 */
export const merchantShippingService = {
  // ── Nodes and quotes ──
  listNodes: (mode: Mode, params: NodeSearchParams = {}) =>
    httpClient.get<CursorPage<MerchantNode>>(withQuery(E.nodes, params), merchantHeaders(mode)),
  getNode: (mode: Mode, id: string) => httpClient.get<MerchantNode>(E.node(id), merchantHeaders(mode)),
  getQuote: (mode: Mode, params: MerchantQuoteParams) =>
    httpClient.get<MerchantQuote>(withQuery(E.quotes, params), merchantHeaders(mode)),

  // ── Shipments ──
  listShipments: (mode: Mode, params: ShipmentListParams = {}) =>
    httpClient.get<CursorPage<Shipment>>(withQuery(E.shipments, params), merchantHeaders(mode)),
  getShipment: (mode: Mode, id: string) => httpClient.get<Shipment>(E.shipment(id), merchantHeaders(mode)),
  getTimeline: (mode: Mode, id: string) =>
    httpClient.get<ShipmentTimelineEntry[]>(E.shipmentTimeline(id), merchantHeaders(mode)),
  createShipment: (mode: Mode, payload: CreateShipmentPayload, idempotencyKey: string) =>
    httpClient.post<Shipment>(E.shipments, payload, merchantHeaders(mode, idempotencyKey)),
  updateShipment: (mode: Mode, id: string, payload: UpdateShipmentPayload) =>
    httpClient.patch<Shipment>(E.shipment(id), payload, merchantHeaders(mode)),
  cancelShipment: (mode: Mode, id: string) =>
    httpClient.post<Shipment>(E.shipmentCancel(id), undefined, merchantHeaders(mode, true)),
  returnToSender: (mode: Mode, id: string) =>
    httpClient.post<Shipment>(E.shipmentReturn(id), undefined, merchantHeaders(mode, true)),
  simulate: (id: string, payload: SimulatePayload) =>
    httpClient.post<Shipment>(E.simulate(id), payload, merchantHeaders("test", true)),
  getLabel: (mode: Mode, id: string, format: "a6" | "a4") =>
    httpClient.file(withQuery(E.shipmentLabel(id), { format }), merchantHeaders(mode)),
  getLabels: (mode: Mode, shipmentIds: string[], format: "a6" | "a4") =>
    httpClient.file(E.shipmentLabels, { ...merchantHeaders(mode, true), body: { shipmentIds, format } }),

  // ── CSV imports ──
  getImportTemplate: (mode: Mode) => httpClient.file(E.importTemplate, merchantHeaders(mode)),
  createImport: (mode: Mode, file: File, idempotencyKey: string) => {
    const form = new FormData();
    form.append("file", file);
    return httpClient.post<ShipmentImport>(E.imports, form, merchantHeaders(mode, idempotencyKey));
  },
  listImports: (mode: Mode, params: Page = {}) =>
    httpClient.get<CursorPage<ShipmentImport>>(withQuery(E.imports, params), merchantHeaders(mode)),
  getImport: (mode: Mode, id: string) => httpClient.get<ShipmentImport>(E.import(id), merchantHeaders(mode)),
  getImportRows: (mode: Mode, id: string, params: Page & { status?: string } = {}) =>
    httpClient.get<CursorPage<ShipmentImportRow>>(withQuery(E.importRows(id), params), merchantHeaders(mode)),

  // ── Pick links ──
  listPickLinks: (mode: Mode, params: Page = {}) =>
    httpClient.get<CursorPage<PickLink>>(withQuery(E.pickLinks, params), merchantHeaders(mode)),
  createPickLink: (mode: Mode, payload: CreatePickLinkPayload, idempotencyKey: string) =>
    httpClient.post<PickLink>(E.pickLinks, payload, merchantHeaders(mode, idempotencyKey)),
  cancelPickLink: (mode: Mode, id: string) =>
    httpClient.post<PickLink>(E.pickLinkCancel(id), undefined, merchantHeaders(mode, true)),

  // ── Manifests ──
  listManifests: (mode: Mode, params: Page & { status?: string } = {}) =>
    httpClient.get<CursorPage<Manifest>>(withQuery(E.manifests, params), merchantHeaders(mode)),
  getManifest: (mode: Mode, id: string) => httpClient.get<Manifest>(E.manifest(id), merchantHeaders(mode)),
  createManifest: (mode: Mode, payload: { expectedDropAt?: string; shipmentIds?: string[] }, idempotencyKey: string) =>
    httpClient.post<Manifest>(E.manifests, payload, merchantHeaders(mode, idempotencyKey)),
  addToManifest: (mode: Mode, id: string, shipmentIds: string[], idempotencyKey: string) =>
    httpClient.post<Manifest>(E.manifestShipments(id), { shipmentIds }, merchantHeaders(mode, idempotencyKey)),
  closeManifest: (mode: Mode, id: string) =>
    httpClient.post<Manifest>(E.manifestClose(id), undefined, merchantHeaders(mode, true)),
  cancelManifest: (mode: Mode, id: string) =>
    httpClient.post<Manifest>(E.manifestCancel(id), undefined, merchantHeaders(mode, true)),
  getManifestDocument: (mode: Mode, id: string) => httpClient.file(E.manifestDocument(id), merchantHeaders(mode)),
  receiveTestManifest: (id: string, missingShipmentIds: string[]) =>
    httpClient.post<ManifestReceipt>(E.manifestReceive(id), { missingShipmentIds }, merchantHeaders("test", true)),

  // ── Returns ──
  listReturns: (mode: Mode, params: Page & { state: "ready" | "incoming"; nodeId?: string }) =>
    httpClient.get<CursorPage<ReturnItem>>(withQuery(E.returns, params), merchantHeaders(mode)),
  listReturnBatches: (mode: Mode, params: Page & { status?: string } = {}) =>
    httpClient.get<CursorPage<ReturnBatch>>(withQuery(E.returnBatches, params), merchantHeaders(mode)),
  getReturnBatch: (mode: Mode, id: string) => httpClient.get<ReturnBatch>(E.returnBatch(id), merchantHeaders(mode)),
  createReturnBatch: (mode: Mode, payload: { nodeId: string; shipmentIds: string[] }, idempotencyKey: string) =>
    httpClient.post<ReturnBatch>(E.returnBatches, payload, merchantHeaders(mode, idempotencyKey)),
  newReturnBatchCode: (mode: Mode, id: string) =>
    httpClient.post<ReturnBatch>(E.returnBatchCode(id), undefined, merchantHeaders(mode, true)),
  cancelReturnBatch: (mode: Mode, id: string) =>
    httpClient.post<ReturnBatch>(E.returnBatchCancel(id), undefined, merchantHeaders(mode, true)),
  collectTestReturnBatch: (id: string) =>
    httpClient.post<ReturnBatch>(E.returnBatchCollect(id), undefined, merchantHeaders("test", true)),

  // ── Claims ──
  listClaims: (mode: Mode, params: Page & { status?: string; shipmentId?: string } = {}) =>
    httpClient.get<CursorPage<Claim>>(withQuery(E.claims, params), merchantHeaders(mode)),
  getClaim: (mode: Mode, id: string) => httpClient.get<Claim>(E.claim(id), merchantHeaders(mode)),
  getClaimUploadSignature: (mode: Mode) =>
    httpClient.post<UploadSignature>(E.claimUploads, undefined, merchantHeaders(mode, true)),
  fileClaim: (mode: Mode, payload: FileClaimPayload, idempotencyKey: string) =>
    httpClient.post<Claim>(E.claims, payload, merchantHeaders(mode, idempotencyKey)),
  decideTestClaim: (id: string, decision: "approve" | "reject") =>
    httpClient.post<Claim>(E.claimDecide(id), { decision }, merchantHeaders("test", true)),

  // ── Webhooks ──
  listWebhooks: (mode: Mode) => httpClient.get<WebhookEndpoint[]>(E.webhooks, merchantHeaders(mode)),
  /** The signing secret is in the response, once. */
  createWebhook: (mode: Mode, payload: { url: string; events: string[]; description?: string }) =>
    httpClient.post<CreatedWebhookEndpoint>(E.webhooks, payload, merchantHeaders(mode, true)),
  updateWebhook: (
    mode: Mode,
    id: string,
    payload: { url?: string; events?: string[]; description?: string; enabled?: boolean }
  ) => httpClient.patch<WebhookEndpoint>(E.webhook(id), payload, merchantHeaders(mode)),
  deleteWebhook: (mode: Mode, id: string) => httpClient.delete<void>(E.webhook(id), merchantHeaders(mode)),
  rollWebhookSecret: (mode: Mode, id: string) =>
    httpClient.post<CreatedWebhookEndpoint>(E.webhookRollSecret(id), undefined, merchantHeaders(mode, true)),
  testWebhook: (mode: Mode, id: string) =>
    httpClient.post<WebhookTestResult>(E.webhookTest(id), undefined, merchantHeaders(mode, true)),
  replayWebhook: (mode: Mode, id: string, since: string) =>
    httpClient.post<{ queued: number }>(E.webhookReplay(id), { since }, merchantHeaders(mode, true)),
  listDeliveries: (mode: Mode, params: Page & { endpointId?: string; status?: string } = {}) =>
    httpClient.get<CursorPage<WebhookDelivery>>(withQuery(E.webhookDeliveries, params), merchantHeaders(mode)),
};
