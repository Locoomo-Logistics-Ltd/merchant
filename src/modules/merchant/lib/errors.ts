import { getErrorMessage, isApiError, fieldDetails, objectDetails } from "@/core/api/errors";
import { formatKobo, humanize } from "./format";
import { STORE_URL_MESSAGE } from "@/modules/merchant/schemas/account.schema";

/** UI copy for merchant error codes (docs/MERCHANT_FRONTEND_GUIDE.md §6–§15f, §21). */
const COPY: Record<string, string> = {
  FORBIDDEN: "You don't have access to this.",
  NOT_FOUND: "Not found. It may belong to the other mode — check the Test / Live switch.",
  PAYLOAD_TOO_LARGE: "That's too large to send in one go.",
  INVALID_CURSOR: "This list changed. Reload it from the top.",
  EMAIL_NOT_VERIFIED: "Verify your email to continue.",
  MERCHANT_PLATFORM_DISABLED: "Merchant services are temporarily unavailable. We'll be right back.",
  MERCHANT_PERMISSION_DENIED: "Your role doesn't allow this.",
  ADMINS_CANNOT_JOIN_MERCHANTS: "Use a non-admin account for the merchant dashboard.",
  ALREADY_A_MERCHANT_MEMBER: "You're already on a business's team. Leave it first to join or create another.",
  MERCHANT_NOT_EDITABLE: "Your details can't be changed while the account is in this state.",
  MERCHANT_DETAILS_LOCKED: "Contact your account manager to change this.",
  NOT_APPLICABLE_TO_INDIVIDUALS: "CAC details don't apply to individual sellers.",
  UPLOAD_NOT_FOUND: "That file didn't finish uploading. Upload it again.",
  UPLOAD_FAILED: "We couldn't upload that file. Please try again.",
  DIRECTOR_LIMIT_REACHED: "You've reached the number of IDs you can add. Remove one first.",
  BANK_ACCOUNT_VERIFICATION_FAILED: "We couldn't find that account. Check the number and bank.",
  PAYMENT_PROVIDER_ERROR: "We couldn't reach the bank or payment provider. Try again in a few minutes.",
  TERMS_VERSION_OUTDATED: "The terms changed while this page was open. Review them and agree again.",
  INVALID_MERCHANT_TRANSITION: "The account's status changed, or doesn't allow this. We've refreshed it.",
  ALREADY_A_TEAM_MEMBER: "They're already on your team.",
  OWNER_ROLE_PROTECTED: "The owner can't be changed or removed.",
  INVALID_MERCHANT_INVITE: "This invitation has expired or was already used. Ask for a new one.",
  INVITE_EMAIL_MISMATCH: "This invitation is for a different email address. Sign out and sign in with that address.",
  MERCHANT_NOT_APPROVED: "This unlocks when your account is approved.",
  MERCHANT_SUSPENDED: "Your account is suspended. Contact your account manager. Existing parcels keep moving.",
  API_KEY_LIMIT_REACHED: "You have too many active keys. Revoke an unused one first.",
  API_KEY_REVOKED: "That key was revoked. Refresh the list.",
  WEBHOOK_ENDPOINT_LIMIT_REACHED: "You can have 5 endpoints per mode. Remove one first.",
  REPLAY_WINDOW_EXCEEDED: "Replays reach back 30 days at most.",
  WALLET_BALANCE_LIMIT_EXCEEDED: "That would take your wallet over its limit. Contact your account manager to raise it.",
  TOP_UPS_UNAVAILABLE: "Test top-ups aren't available here. Use Reset test wallet.",
  CONTACT_DETAILS_REQUIRED: "Add a contact email and phone to your business profile first.",
  FUNDING_ACCOUNT_CONFLICT: "Your contact email is already used by another business on Locoomo. Change it in your profile and try again.",
  LIVE_MODE_ONLY: "This is only available in Live mode.",
  TEST_MODE_ONLY: "This is only available in Test mode.",
  INVALID_STATEMENT_MONTH: "Choose a month up to this one.",
  INVOICE_NOT_AVAILABLE: "Invoices are available in live mode once the month has ended.",
  CLAIM_NOT_ALLOWED: "You can't make that kind of claim on this shipment now.",
  CLAIM_WINDOW_CLOSED: "Claims must be filed within 30 days.",
  CLAIM_ALREADY_OPEN: "There's already a claim for this shipment.",
  CLAIM_ALREADY_DECIDED: "This claim was already decided.",
  RETURN_BATCH_NOT_OPEN: "This batch was already collected or cancelled.",
  REPORT_RANGE_INVALID: "Choose a range of at most 93 days, with the start before the end.",
  EXPORT_LINK_INVALID: "That link expired. Export again.",
  PICK_LINK_UNAVAILABLE: "This link was just used, cancelled or has expired.",
  MANIFEST_NOT_EDITABLE: "This manifest has moved on and can't be changed.",
  NOT_A_HUB: "No hub is set up for your account yet. Contact your account manager.",
  LIVE_SHIPMENTS_NOT_AVAILABLE: "Live shipments aren't available yet. Switch to Test.",
  SHIPMENT_CREATION_PAUSED: "New live shipments are paused on your account. Contact your account manager.",
  SHIPMENT_NOT_EDITABLE: "That can't be changed now that the shipment has moved on.",
  SHIPMENT_NOT_CANCELLABLE: "It was already dropped off. Use Return to sender instead.",
  SHIPMENT_NOT_RETURNABLE: "This shipment can't be returned now.",
  INVALID_SIMULATION: "That can't happen from the shipment's current status.",
  DESTINATION_NODE_UNAVAILABLE: "This Node isn't accepting parcels. Pick another.",
  ORIGIN_NODE_UNAVAILABLE: "That drop-off Node isn't available. Pick another.",
  ORIGIN_REQUIRED: "Pick where you'll drop it off.",
  RECEIVER_UNREACHABLE: "Add the buyer's email so we can send the collection code.",
  NO_DELIVERY_OPTION: "This parcel is too big or heavy for any of our vehicles, or we don't cover this route yet.",
  PRICING_NOT_CONFIGURED: "Pricing is unavailable right now. Try again shortly.",
  DAILY_LIMIT_REACHED: "You've reached today's shipment limit. It resets at midnight.",
  IMPORTS_IN_PROGRESS: "You have 3 imports running. Wait for one to finish.",
  IMPORT_SIZE: "Imports hold 1 to 10,000 shipments.",
  LAST_SUPER_ADMIN: "Give someone else full access first. There must always be at least one.",
  SELF_APPROVAL_NOT_ALLOWED: "You can't approve your own request.",
  APPROVAL_NOT_PENDING: "This request was already decided. We've refreshed the list.",
  REVIEW_HAS_REJECTED_ITEMS: "A section is still rejected. Accept it, or request changes instead.",
  NO_REJECTED_ITEMS: "Reject at least one section before requesting changes.",
  CLAIM_PAYOUT_PENDING: "A payout for this claim is already waiting for approval.",
  CLAIM_PAYOUT_TOO_HIGH: "That's more than the most this claim can pay.",
  SUBJECT_QUERY_INVALID: "Enter a valid phone number or email.",
  MFA_REQUIRED_FOR_ROLE: "Admins can't turn off two-factor authentication.",
  IDEMPOTENCY_IN_PROGRESS: "Your first attempt is still running. Wait a moment, then try again.",
};

/** Plain wording for fields whose server validation message shows the code name. */
const FIELD_COPY: Record<string, string> = {
  storeUrl: STORE_URL_MESSAGE,
};

export interface MerchantErrorView {
  /** Replaces the screen's default heading. */
  title?: string;
  message: string;
  /** For support, on server faults. */
  reference?: string;
}

const PROBLEMS: Record<string, string> = {
  not_found: "Not found", not_ready: "Not ready yet", other_node: "At a different Node", in_batch: "Already in a batch",
  not_awaiting_drop_off: "Already dropped off", in_another_manifest: "On another manifest",
};

export function describeMerchantError(error: unknown): MerchantErrorView {
  if (!isApiError(error)) return { message: getErrorMessage(error) };
  const details = objectDetails(error);

  switch (error.code) {
    case "VALIDATION_FAILED": {
      const fields = fieldDetails(error).map((item) => FIELD_COPY[item.field] ?? item.message);
      return { title: "Check your details", message: fields.length ? fields.join(". ") : error.message };
    }
    case "RATE_LIMITED":
      return {
        message: error.retryAfter
          ? `Too many requests. Try again in ${error.retryAfter} seconds.`
          : "Too many requests. Try again in a moment.",
      };
    case "INSUFFICIENT_WALLET_BALANCE":
      return {
        message:
          typeof details.requiredKobo === "number" && typeof details.availableKobo === "number"
            ? `Not enough funds: this needs ${formatKobo(details.requiredKobo)}, you have ${formatKobo(details.availableKobo)}.`
            : "Your wallet balance is too low for this shipment.",
      };
    case "DUPLICATE_REFERENCE":
      return { message: "That reference is already used by a shipment or an open pick link." };
    case "MFA_REQUIRED_FOR_LIVE_KEYS":
      return {
        message:
          details.who === "owner"
            ? "Ask the account owner to turn on two-factor authentication."
            : "Turn on two-factor authentication (Security) to manage live keys.",
      };
    case "MERCHANT_CLOSE_BLOCKED": {
      const inFlight = Number(details.inFlightShipments ?? 0);
      if (inFlight > 0) return { message: `You can't close yet: ${inFlight} live parcels are still on their way.` };
      const balance = Number(details.balanceKobo ?? 0);
      if (balance < 0) return { message: `Your live wallet is ${formatKobo(-balance)} below zero. Top up to ₦0 first.` };
      return { message: error.message };
    }
    case "ONBOARDING_INCOMPLETE":
      return { message: "Some sections still need attention." };
    case "RETURN_BATCH_INVALID":
    case "MANIFEST_INVALID": {
      const problems = Array.isArray(details.problems) ? (details.problems as { problem?: string }[]) : [];
      const summary = [...new Set(problems.map((p) => PROBLEMS[p.problem ?? ""] ?? humanize(p.problem ?? "unknown")))];
      return { message: `Some parcels changed — check your selection.${summary.length ? ` (${summary.join(", ")})` : ""}` };
    }
    // The server's message explains what's wrong with the URL or file.
    case "INVALID_WEBHOOK_URL":
    case "INVALID_IMPORT_FILE":
      return { message: error.message };
    case "INTERNAL_ERROR":
      return { message: "Something went wrong on our side.", reference: error.correlationId };
    default:
      // Anything unlisted: the server's own message (guide §21).
      return { message: COPY[error.code] ?? error.message, reference: error.status >= 500 ? error.correlationId : undefined };
  }
}

/** `details[].field` → message, for putting errors under inputs. `prefix` (e.g. `shipment.`) is stripped. */
export function fieldErrorMap(error: unknown, prefix = ""): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of fieldDetails(error)) {
    const field = prefix && item.field.startsWith(prefix) ? item.field.slice(prefix.length) : item.field;
    map[field] ??= FIELD_COPY[field] ?? item.message;
  }
  return map;
}
