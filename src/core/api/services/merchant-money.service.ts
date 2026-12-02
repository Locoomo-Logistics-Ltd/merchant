import { httpClient } from "@/core/api/client";
import { ENDPOINTS } from "@/core/api/endpoints";
import { withQuery } from "@/core/api/query";
import { merchantHeaders } from "./merchant-headers";
import type {
  CursorPage, ExportLink, FundingAccount, GoLiveChecklist, MerchantDiscount, MerchantWallet,
  Mode, ReportSummary, StartedTopUp, TopUp, WalletEntry, WalletHold,
} from "@/core/types";

const E = ENDPOINTS.merchant;
type Page = { limit?: number; cursor?: string };

/** Wallet, billing documents, reports and exports. One wallet per mode. All money is integer kobo. */
export const merchantMoneyService = {
  getWallet: (mode: Mode) => httpClient.get<MerchantWallet>(E.wallet, merchantHeaders(mode)),
  listEntries: (mode: Mode, params: Page & { type?: string; from?: string; to?: string } = {}) =>
    httpClient.get<CursorPage<WalletEntry>>(withQuery(E.walletEntries, params), merchantHeaders(mode)),
  listHolds: (mode: Mode, params: Page & { status?: string } = {}) =>
    httpClient.get<CursorPage<WalletHold>>(withQuery(E.walletHolds, params), merchantHeaders(mode)),
  setLowBalanceThreshold: (mode: Mode, lowBalanceThresholdKobo: number | null) =>
    httpClient.patch<MerchantWallet>(E.walletSettings, { lowBalanceThresholdKobo }, merchantHeaders(mode)),
  resetTestWallet: () => httpClient.post<MerchantWallet>(E.walletReset, undefined, merchantHeaders("test", true)),

  startTopUp: (mode: Mode, amountKobo: number, idempotencyKey: string) =>
    httpClient.post<StartedTopUp>(E.topUps, { amountKobo }, merchantHeaders(mode, idempotencyKey)),
  listTopUps: (mode: Mode, params: Page = {}) =>
    httpClient.get<CursorPage<TopUp>>(withQuery(E.topUps, params), merchantHeaders(mode)),
  getTopUp: (mode: Mode, id: string) => httpClient.get<TopUp>(E.topUp(id), merchantHeaders(mode)),

  /** `null` until one is opened (and always in test mode). */
  getFundingAccount: (mode: Mode) =>
    httpClient.get<FundingAccount | null>(E.fundingAccount, merchantHeaders(mode)),
  openFundingAccount: () =>
    httpClient.post<FundingAccount>(E.fundingAccount, undefined, merchantHeaders("live", true)),

  getDiscount: (mode: Mode) => httpClient.get<MerchantDiscount>(E.pricing, merchantHeaders(mode)),
  getStatement: (mode: Mode, month: string, format: "pdf" | "csv") =>
    httpClient.file(withQuery(E.statement(month), { format }), merchantHeaders(mode)),
  getInvoice: (month: string, format: "pdf" | "csv") =>
    httpClient.file(withQuery(E.invoice(month), { format }), merchantHeaders("live")),

  getReportSummary: (mode: Mode, params: { from?: string; to?: string } = {}) =>
    httpClient.get<ReportSummary>(withQuery(E.reportSummary, params), merchantHeaders(mode)),
  createExport: (mode: Mode, kind: "shipments" | "wallet-entries", range: { from: string; to: string }) =>
    httpClient.post<ExportLink>(
      kind === "shipments" ? E.exportShipments : E.exportWalletEntries,
      range,
      merchantHeaders(mode, true)
    ),
  getGoLiveChecklist: (mode: Mode) => httpClient.get<GoLiveChecklist>(E.goLiveChecklist, merchantHeaders(mode)),
};
