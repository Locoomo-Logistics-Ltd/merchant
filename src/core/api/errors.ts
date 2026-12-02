import { ValidationDetail } from "./types";



export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId?: string;
  /** Usually field errors; a few codes (e.g. `ONBOARDING_INCOMPLETE`) send an object. Use `fieldDetails()` / `objectDetails()`. */
  readonly details?: ErrorDetails;
  /** Seconds, from the `Retry-After` header on a `429`. */
  readonly retryAfter?: number;

  constructor(params: {
    message: string;
    status?: number;
    code?: string;
    details?: ErrorDetails;
    correlationId?: string;
    retryAfter?: number;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.status = params.status ?? 500;
    this.code = params.code ?? "UNKNOWN_ERROR";
    this.details = params.details;
    this.correlationId = params.correlationId;
    this.retryAfter = params.retryAfter;
  }
}

export type ErrorDetails = ValidationDetail[] | Record<string, unknown>;

/** `details` as field errors, or `[]` when this error carries none (or an object instead). */
export function fieldDetails(error: unknown): ValidationDetail[] {
  return isApiError(error) && Array.isArray(error.details) ? error.details : [];
}

/** `details` as an object, or `{}`. */
export function objectDetails(error: unknown): Record<string, unknown> {
  return isApiError(error) && error.details && !Array.isArray(error.details) ? error.details : {};
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Friendly fallback message for any error surfaced to the UI. */
export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}


export function getFriendlyError(error: unknown) {
  if (!isApiError(error)) {
    return {
      title: "We hit a small delay",
      message:
        "We couldn't complete your request right now. Our system may be temporarily busy.",
      action:
        "Please try again in a moment.",
      type: "error",
    };
  }


  switch (error.code) {


    case "VALIDATION_FAILED":
      return {
        title: "Let's fix a few details",
        message:
          fieldDetails(error)
            .map((item) => item.message)
            .join(". ") ||
          "Some information needs to be corrected.",
        action:
          "Update the highlighted fields and try again.",
        type: "validation",
      };


    // ── Two-factor sign-in (docs/MERCHANT_FRONTEND_GUIDE.md §4.1) ──
    case "INVALID_MFA_CODE":
      return {
        title: "That code didn't work",
        message: "Try the newest code from your authenticator app.",
        action: "Check your phone's time is set automatically.",
        type: "error",
      };


    case "INVALID_MFA_CHALLENGE":
      return {
        title: "That sign-in attempt expired",
        message: "For your security, sign in again.",
        action: "Enter your email and password once more.",
        type: "warning",
      };


    case "MFA_ENROLLMENT_REQUIRED":
      return {
        title: "Two-factor authentication required",
        message: "Your account must have two-factor authentication turned on.",
        action: "Open Security and set it up.",
        type: "warning",
      };


    case "INVALID_CREDENTIALS":
    case "UNAUTHORIZED":
      return {
        title: "We couldn't sign you in",
        message:
          "The email or password doesn't match our records.",
        action:
          "Check your details and try again.",
        type: "error",
      };


    case "UNAUTHENTICATED":
      return {
        title: "You've been signed out",
        message:
          "Your session has expired or is no longer valid.",
        action:
          "Please log in again to continue.",
        type: "error",
      };


    case "FORBIDDEN":
      return {
        title: "You don't have access",
        message:
          "Your account doesn't have permission to do this.",
        action:
          "Contact Locoomo support if you think this is a mistake.",
        type: "error",
      };


    case "ACCOUNT_SUSPENDED":
      return {
        title: "Your account is suspended",
        message:
          "Your password was correct, but this account has been suspended.",
        action:
          "Contact Locoomo support for help restoring access.",
        type: "error",
      };


    case "RIDER_ALREADY_ONBOARDED":
      return {
        title: "Already submitted",
        message:
          "You've already completed this step — it's either awaiting approval or already active.",
        action:
          "Check your approval status below.",
        type: "warning",
      };


    // Multi-Node (docs/API.md, 2026-09-02). These two are the mirror
    // image of each other, and both mean the *other* create route was
    // the right one: `onboarding` is first-Node-only, `nodes` is
    // every-Node-after-the-first-only. `useNodeSetup` picks between
    // them on the current list being empty, so seeing either of these
    // means that list was stale — refetching is the fix, not a
    // different form.
    case "NODE_OPERATOR_ALREADY_ONBOARDED":
      return {
        title: "You're already set up",
        message:
          "This account has already completed its first Pickup station.",
        action:
          "Use \"Add Node\" on My Nodes to add another location.",
        type: "warning",
      };


    case "NODE_OPERATOR_NOT_ONBOARDED":
      return {
        title: "Set up your first station first",
        message:
          "You can only add more locations once your first Pickup station is submitted.",
        action:
          "Set up your first station, then come back to add another.",
        type: "warning",
      };


    // Covers staff invites, the visibility toggle, and dispatch — all
    // three need an Admin-approved Node, and in every case the only
    // available next step is the same: wait for approval.
    case "NODE_NOT_ACTIVE":
      return {
        title: "This station isn't live yet",
        message:
          "It's still waiting on admin approval, so this isn't available yet.",
        action:
          "We'll email you once it's approved — everything unlocks right after.",
        type: "warning",
      };


    // Unreachable through the UI: the remove action is only ever fed
    // from `GET .../staff`, which never lists owners. Mapped anyway so
    // that if it ever does surface, it reads as an explanation rather
    // than the generic "we hit a small delay."
    case "CANNOT_REMOVE_OWNER_MEMBERSHIP":
      return {
        title: "You can't remove the owner",
        message:
          "That person owns this station — only staff members can be removed.",
        action:
          "Nothing was changed.",
        type: "warning",
      };


    case "USER_NOT_FOUND":
      return {
        title: "No account found",
        message:
          "We couldn't find a Locoomo account with those details.",
        action:
          "Check your email or create a new account.",
        type: "warning",
      };


    case "ACCOUNT_DISABLED":
      return {
        title: "Your account needs attention",
        message:
          "This account is currently unavailable.",
        action:
          "Contact Locoomo support and we'll help you get moving.",
        type: "error",
      };


    case "EMAIL_ALREADY_REGISTERED":
      return {
        title: "You're already registered",
        message:
          "An account with this email already exists.",
        action:
          "Try logging in instead.",
        type: "warning",
      };


    // ── Google auth (docs/API.md, POST /auth/google) ──────────────

    case "INVALID_GOOGLE_TOKEN":
      return {
        title: "Google sign-in didn't go through",
        message:
          "We couldn't verify that with Google.",
        action:
          "Please try continuing with Google again.",
        type: "error",
      };


    case "CONSENT_REQUIRED":
      return {
        title: "No account found",
        message:
          "We couldn't find a Locoomo account for that Google sign-in.",
        action:
          "Sign up first — Google sign-in will work right away afterward.",
        type: "warning",
      };


    case "PROFILE_INCOMPLETE":
      return {
        title: "Add your phone number first",
        message:
          "We need a phone number on file before this can go through.",
        action:
          "Complete your profile, then try again.",
        type: "warning",
      };


    case "INVALID_OTP":
      return {
        title: "That code didn't work",
        message:
          "The verification code is incorrect or has expired.",
        action:
          "Request a new code and try again.",
        type: "error",
      };


    case "INVALID_RESET_TOKEN":
      return {
        title: "This reset link expired",
        message:
          "Your password reset link is invalid, expired, or has already been used.",
        action:
          "Request a new link and try again.",
        type: "error",
      };


    case "INVALID_VERIFICATION_TOKEN":
      return {
        title: "This link didn't work",
        message:
          "Your email verification link is invalid, expired, or has already been used.",
        action:
          "No need to worry — verifying your email isn't required to use Locoomo.",
        type: "warning",
      };


    case "INVALID_VERIFICATION_DOCUMENT":
      return {
        title: "That document didn't upload correctly",
        message:
          "We couldn't confirm your verification document upload.",
        action:
          "Try uploading it again.",
        type: "error",
      };


    case "INVALID_INVITE_TOKEN":
      return {
        title: "This invite link expired",
        message:
          "Your invite link is invalid, expired, or has already been used.",
        action:
          "Contact whoever invited you for a new one.",
        type: "error",
      };


    case "NODE_CAPACITY_UNAVAILABLE":
      return {
        title: "That drop-off point just filled up",
        message:
          "The pickup station you chose reached capacity while you were checking out.",
        action:
          "Go back and choose a different pickup station.",
        type: "warning",
      };


    case "PRICING_NOT_CONFIGURED":
      return {
        title: "Orders are temporarily unavailable ⏸️",
        message:
          "We can't calculate a delivery fee right now.",
        action:
          "Please try again shortly.",
        type: "error",
      };


    case "BANK_ACCOUNT_VERIFICATION_FAILED":
      return {
        title: "We couldn't verify that account",
        message:
          "That account number doesn't match the bank you selected. Nothing was saved.",
        action:
          "Double-check the account number and bank, then try again.",
        type: "error",
      };


    case "PAYMENT_PROVIDER_ERROR":
      return {
        title: "Payment couldn't start",
        message:
          "Our payment provider didn't respond. No charge was made.",
        action:
          "Please try again in a moment.",
        type: "error",
      };


    // ── Handoffs module (docs/API.md, 2026-08-14) ────────────────

    case "RIDER_NOT_ACTIVE":
      return {
        title: "Your rider account isn't active yet ⏳",
        message:
          "Your verification is still being reviewed, so you can't take jobs just yet.",
        action:
          "Check your verification status — we'll let you know as soon as you're approved.",
        type: "warning",
      };


    case "RIDER_CAPACITY_UNAVAILABLE":
      return {
        title: "You're at your limit",
        message:
          "You can carry up to 3 deliveries at once, and you're already at 3.",
        action:
          "Drop one off, then come back for this job.",
        type: "warning",
      };


    // Stale client state, or someone else advanced the order first
    // (e.g. another rider won the race to accept it). Per docs/API.md
    // the fix is to re-fetch and re-render, never to retry blindly —
    // so the copy sends the user back to a fresh list rather than
    // offering a "try again" that would fail identically.
    case "ILLEGAL_ORDER_TRANSITION":
      return {
        title: "This one moved on without you",
        message:
          "Someone already handled this parcel, or it isn't at this step yet.",
        action:
          "Refresh to see where it actually is now.",
        type: "warning",
      };


    // Deliberately identical for wrong / expired / already-used /
    // locked-out, per docs/API.md — the copy must not hint at which,
    // and the rider needs a fresh code in every one of those cases.
    case "INVALID_HANDOFF_CODE":
      return {
        title: "That code didn't work",
        message:
          "It's incorrect, expired, or already been used.",
        action:
          "Ask for a fresh code, then try again.",
        type: "error",
      };


    // Intake hasn't run yet (so no collection code has ever been
    // minted), or the order is already `completed`. Both mean "there's
    // nothing to resend," and the operator's next move differs, so the
    // copy points at the step rather than the error.
    case "ORDER_NOT_READY_FOR_COLLECTION":
      return {
        title: "This parcel isn't ready yet",
        message:
          "It hasn't been checked in at your counter, or it's already been collected.",
        action:
          "Confirm intake first — that's what emails the receiver their code.",
        type: "warning",
      };


    case "NO_DELIVERY_OPTION":
      return {
        title: "We can't send that parcel",
        message:
          "It's too big or heavy for our vehicles, or no courier covers this route.",
        action:
          "Try different parcel details or another station.",
        type: "warning",
      };


    case "COURIER_HANDOVER_NOT_AVAILABLE":
      return {
        title: "Nothing to hand over right now",
        message:
          "This parcel isn't waiting on a courier at this step.",
        action:
          "Scan the parcel again to see where it is now.",
        type: "warning",
      };


    case "LOGISTICS_PROVIDER_ERROR":
      return {
        title: "Courier service unavailable",
        message:
          "We couldn't reach the courier just now.",
        action:
          "Try again in a moment.",
        type: "error",
      };


    case "ILLEGAL_DELIVERY_ACTION":
      return {
        title: "That action isn't allowed",
        message: error.message,
        action:
          "Refresh and check the delivery's current state.",
        type: "warning",
      };


    case "REVENUE_SPLIT_NOT_CONFIGURED":
      return {
        title: "Payouts aren't set up yet",
        message:
          "The revenue split hasn't been configured, so this parcel can't be completed.",
        action:
          "Ask an Admin to set the revenue split, then try again.",
        type: "error",
      };


    case "NOT_FOUND":
      return {
        title: "We couldn't find that",
        message:
          "It doesn't exist, or it isn't yours to see.",
        action:
          "Check the details and try again.",
        type: "warning",
      };


    case "RATE_LIMITED":
      return {
        title: "Slow down a moment ⏳",
        message:
          "You've made too many attempts in a short time.",
        action:
          "Please wait a little while and try again.",
        type: "warning",
      };


    case "NETWORK_ERROR":
      return {
        title:
          "Your connection took a wrong turn",
        message:
          "We couldn't reach Locoomo right now.",
        action:
          "Check your internet connection and try again.",
        type: "error",
      };


    case "SERVER_ERROR":
    case "INTERNAL_SERVER_ERROR":
    case "INTERNAL_ERROR":
      return {
        title:
          "Locoomo is getting things ready",
        message:
          "We're temporarily unable to complete your request.",
        action:
          "Please try again shortly.",
        type: "error",
      };


    default:
      return {
        title:
          "We hit a small delay",
        message:
          "We couldn't complete your request right now.",
        action:
          "Please try again in a moment.",
        type: "error",
      };
  }
}
