/**
 * Two-factor authentication, step-up ("Confirm it's you") and sessions.
 * Contract: docs/MERCHANT_FRONTEND_GUIDE.md §4 — applies to every Locoomo
 * app, not only the merchant dashboard.
 */
import type { User } from "./user.types";

/** `POST /auth/login` and `/auth/google` answer this instead of a User when 2FA is on. Lasts 5 min / 5 tries. */
export interface MfaChallenge {
  mfaRequired: true;
  mfaToken: string;
}

export type SignInResponse = User | MfaChallenge;

export function isMfaChallenge(value: unknown): value is MfaChallenge {
  return !!value && typeof value === "object" && (value as MfaChallenge).mfaRequired === true;
}

export type MfaVerifyPayload = { mfaToken: string } & ({ code: string } | { recoveryCode: string });

export interface MfaStatus {
  enabled: boolean;
  confirmedAt: string | null;
  recoveryCodesRemaining: number;
  /** Admins: must have it, can't turn it off. */
  required: boolean;
  /** Only when `required && !enabled`. */
  enrollmentDeadline: string | null;
}

export interface MfaSetup {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
}

export interface DeviceSession {
  id: string;
  startedAt: string;
  lastActiveAt: string;
  ip: string | null;
  userAgent: string | null;
  current: boolean;
}

export type ReauthPayload =
  | { code: string }
  | { recoveryCode: string }
  | { password: string }
  | { googleIdToken: string };
