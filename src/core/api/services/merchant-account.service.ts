import { httpClient } from "@/core/api/client";
import { ENDPOINTS } from "@/core/api/endpoints";
import { withQuery } from "@/core/api/query";
import type {
  AddDirectorPayload, ApiKey, ApiRequestLog, BankOption, CreateApiKeyPayload, CreatedApiKey,
  CursorPage, Director, DocumentKind, MerchantInviteRole, InvitePreview, MerchantBankAccount,
  MerchantDocument, MerchantOverview, MerchantRole, MerchantType, Mode, PayoutAccountPayload,
  ProfileUpdatePayload, RollExpiry, TeamInvite, TeamMember, TeamView, UpdateApiKeyPayload,
  UploadSignature,
} from "@/core/types";

const E = ENDPOINTS.merchant;

/**
 * Merchant account, onboarding (KYC), team and API keys. These routes
 * ignore `Locoomo-Mode` (API keys and logs take `?mode=`). Profile,
 * terms and submit answer with the whole overview — replace the cached
 * one with it.
 */
export const merchantAccountService = {
  // ── Account and onboarding (guide §5–7, §14) ──
  /** `403 NOT_A_MERCHANT_MEMBER` → the user has no business yet. */
  getOverview: () => httpClient.get<MerchantOverview>(E.account),
  createAccount: (payload: { type: MerchantType; tradingName: string }) =>
    httpClient.post<MerchantOverview>(E.account, payload),
  updateProfile: (payload: ProfileUpdatePayload) => httpClient.patch<MerchantOverview>(E.profile, payload),
  /** One signature per file. */
  getUploadSignature: () => httpClient.post<UploadSignature>(E.uploads),
  setDocument: (kind: DocumentKind, publicId: string) =>
    httpClient.put<MerchantDocument>(E.document(kind), { publicId }),
  addDirector: (payload: AddDirectorPayload) => httpClient.post<Director>(E.directors, payload),
  removeDirector: (id: string) => httpClient.delete<void>(E.director(id)),
  getBanks: () => httpClient.get<BankOption[]>(E.banks),
  /** Step-up. `accountName` comes back from the bank. */
  setBankAccount: (payload: PayoutAccountPayload) => httpClient.put<MerchantBankAccount>(E.bankAccount, payload),
  acceptTerms: (version: string) => httpClient.post<MerchantOverview>(E.terms, { version }),
  submit: () => httpClient.post<MerchantOverview>(E.submit),
  /** Step-up. */
  closeAccount: () => httpClient.post<void>(E.close),

  // ── Team (guide §8) ──
  getTeam: () => httpClient.get<TeamView>(E.team),
  invite: (payload: { email: string; role: MerchantInviteRole }) => httpClient.post<TeamInvite>(E.teamInvites, payload),
  revokeInvite: (id: string) => httpClient.delete<void>(E.teamInvite(id)),
  /** Step-up. */
  changeRole: (memberId: string, role: MerchantRole) => httpClient.patch<TeamMember>(E.teamMember(memberId), { role }),
  removeMember: (memberId: string) => httpClient.delete<void>(E.teamMember(memberId)),
  leaveTeam: () => httpClient.delete<void>(E.leaveTeam),
  /** Step-up. */
  transferOwnership: (memberId: string) => httpClient.post<void>(E.transferOwnership, { memberId }),
  /** Works signed out. */
  previewInvite: (token: string) => httpClient.post<InvitePreview>(E.invitePreview, { token }, { skipAuth: true }),
  acceptInvite: (token: string) =>
    httpClient.post<{ merchantId: string; role: MerchantRole }>(E.inviteAccept, { token }),

  // ── API keys and logs (guide §9) ──
  listApiKeys: (mode: Mode) => httpClient.get<ApiKey[]>(withQuery(E.apiKeys, { mode })),
  /** The response carries the secret, once. */
  createApiKey: (payload: CreateApiKeyPayload) => httpClient.post<CreatedApiKey>(E.apiKeys, payload),
  updateApiKey: (id: string, payload: UpdateApiKeyPayload) => httpClient.patch<ApiKey>(E.apiKey(id), payload),
  rollApiKey: (id: string, expireOldIn: RollExpiry) =>
    httpClient.post<CreatedApiKey>(E.apiKeyRoll(id), { expireOldIn }),
  revokeApiKey: (id: string) => httpClient.post<ApiKey>(E.apiKeyRevoke(id)),
  revokeAllApiKeys: (mode: Mode) => httpClient.post<{ revoked: number }>(E.apiKeysRevokeAll, { mode }),
  listApiLogs: (params: { mode: Mode; outcome?: "errors"; apiKeyId?: string; limit?: number; cursor?: string }) =>
    httpClient.get<CursorPage<ApiRequestLog>>(withQuery(E.apiLogs, params)),
};
