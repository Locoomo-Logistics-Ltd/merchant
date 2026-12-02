import { httpClient } from "@/core/api/client";
import { ENDPOINTS } from "@/core/api/endpoints";
import type { DeviceSession, MfaSetup, MfaStatus, ReauthPayload } from "@/core/types";

/**
 * Two-factor authentication, step-up and signed-in devices
 * (docs/MERCHANT_FRONTEND_GUIDE.md §4). Signing in with a 2FA code is
 * `authService.verifyMfa`. `setup`, `regenerateRecoveryCodes` and
 * `disable` need step-up; the client's `REAUTH_REQUIRED` handling covers it.
 */
export const securityService = {
  getMfaStatus: () => httpClient.get<MfaStatus>(ENDPOINTS.auth.mfa),
  setupTotp: () => httpClient.post<MfaSetup>(ENDPOINTS.auth.mfaSetup),
  confirmTotp: (code: string) => httpClient.post<{ recoveryCodes: string[] }>(ENDPOINTS.auth.mfaConfirm, { code }),
  regenerateRecoveryCodes: () => httpClient.post<{ recoveryCodes: string[] }>(ENDPOINTS.auth.mfaRecoveryCodes),
  disableMfa: () => httpClient.delete<void>(ENDPOINTS.auth.mfa),

  /** A wrong factor answers `401 INVALID_CREDENTIALS` / `INVALID_MFA_CODE`, which never triggers a refresh or sign-out. */
  reauth: (payload: ReauthPayload) =>
    httpClient.post<{ reauthenticatedUntil: string }>(ENDPOINTS.auth.reauth, payload),

  listSessions: () => httpClient.get<DeviceSession[]>(ENDPOINTS.auth.sessions),
  revokeSession: (id: string) => httpClient.delete<void>(ENDPOINTS.auth.session(id)),
  revokeOtherSessions: () => httpClient.post<{ revoked: number }>(ENDPOINTS.auth.sessionsRevokeOthers),

  resendVerificationEmail: () => httpClient.post<void>(ENDPOINTS.auth.verifyEmailResend),
};
