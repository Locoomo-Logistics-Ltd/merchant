import { httpClient } from "@/core/api/client";
import { ENDPOINTS } from "@/core/api/endpoints";
import { ApiError } from "@/core/api/errors";
import { persistSession, readPersistedSession, clearPersistedSession } from "@/core/api/session-storage";
import type {
  AuthSession, GoogleAuthPayload, LoginConsumerPayload, MfaChallenge, MfaVerifyPayload,
  PasswordResetRequestPayload, RegisterConsumerPayload, User,
} from "@/core/types";
import { isMfaChallenge } from "@/core/types";

function toSession(user: User): AuthSession {
  if (!user?.id) {
    throw new ApiError({ message: "Unexpected response from server; missing user data.", code: "MALFORMED_RESPONSE" });
  }
  return { user };
}

/**
 * Shared by password, Google and 2FA sign-in. Locoomo Admin accounts
 * can't use the merchant dashboard (guide §5.1). With 2FA on, the role is
 * only known after the code is verified, so the check runs there too.
 */
async function completeSignIn(user: User): Promise<AuthSession> {
  if (user?.role === "admin") {
    // The call that returned this user already set cookies: revoke them.
    await httpClient.post(ENDPOINTS.auth.sessionLogout).catch(() => {});
    throw new ApiError({ message: "The email or password doesn't match our records.", code: "INVALID_CREDENTIALS" });
  }
  const session = toSession(user);
  persistSession(session);
  return session;
}

export const authService = {
  async login(payload: LoginConsumerPayload): Promise<AuthSession | MfaChallenge> {
    const raw = await httpClient.post<User | MfaChallenge>(ENDPOINTS.auth.consumerLogin, payload, { skipAuth: true });
    return isMfaChallenge(raw) ? raw : completeSignIn(raw);
  },

  /** `POST /auth/google` is both sign-in and sign-up; the server verifies the Google token. */
  async loginWithGoogle(payload: GoogleAuthPayload): Promise<AuthSession | MfaChallenge> {
    const raw = await httpClient.post<User | MfaChallenge>(ENDPOINTS.auth.google, payload, { skipAuth: true });
    return isMfaChallenge(raw) ? raw : completeSignIn(raw);
  },

  /** Second step of a 2FA sign-in. Cookies are set only now. */
  async verifyMfa(payload: MfaVerifyPayload): Promise<AuthSession> {
    return completeSignIn(await httpClient.post<User>(ENDPOINTS.auth.mfaVerify, payload, { skipAuth: true }));
  },

  /** Does not sign in: send the person to log in afterwards. */
  async register(payload: RegisterConsumerPayload): Promise<User> {
    return httpClient.post<User>(ENDPOINTS.auth.consumerRegister, payload, { skipAuth: true });
  },

  /** The emailed link opens the Locoomo app's reset page. */
  async requestPasswordReset(payload: PasswordResetRequestPayload): Promise<void> {
    await httpClient.post(ENDPOINTS.auth.passwordResetRequest, payload, { skipAuth: true });
  },

  /** There is no session endpoint: the stored session is trusted until a call answers `401`. */
  async getSession(): Promise<AuthSession | null> {
    return readPersistedSession();
  },

  async logout(): Promise<void> {
    await httpClient.post(ENDPOINTS.auth.sessionLogout);
    clearPersistedSession();
  },
};
