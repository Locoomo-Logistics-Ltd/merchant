import { env } from "@/core/config/env";
import { ROUTES, STORAGE_KEYS } from "@/core/config/constants";
import { ApiError } from "./errors";
import { ENDPOINTS } from "./endpoints";
import { useAuthStore } from "@/store/auth.store";

import { ApiResponse } from "./types";


interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** Marks a route as not needing a session — also skips the 401 → refresh → retry logic below (there's no session to refresh yet on login/register/etc). */
  skipAuth?: boolean;
}

/**
 * One network round trip. Adds the cookie credentials, the JSON content
 * type (skipped for `FormData`, so the browser can set the multipart
 * boundary) and, on every non-GET request, the `X-Locoomo-Client` CSRF
 * header (docs/MERCHANT_FRONTEND_GUIDE.md §3.1).
 */
async function send(path: string, options: RequestOptions): Promise<Response> {
  const { body, headers, skipAuth, ...rest } = options;
  void skipAuth;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const method = (rest.method ?? "GET").toUpperCase();

  try {
    return await fetch(`${env.apiBaseUrl}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...(method === "GET" ? {} : { "X-Locoomo-Client": "web" }),
        ...(headers as Record<string, string> | undefined),
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError({
      message: "Couldn't reach the server. Check your connection and try again.",
      code: "NETWORK_ERROR",
      status: 0,
    });
  }
}

function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Turns a failed (or unreadable) response into an `ApiError`. */
function toApiError(response: Response, payload: ApiResponse<unknown> | null): ApiError {
  const retryAfter = Number(response.headers?.get("retry-after")) || undefined;
  if (!payload || payload.success !== false) {
    return new ApiError({
      message: `Unexpected response from server (${response.status}).`,
      code: "UNKNOWN_ERROR",
      status: response.status,
      retryAfter,
    });
  }
  return new ApiError({
    message: payload.error.message,
    code: payload.error.code,
    status: response.status,
    correlationId: payload.error.correlationId,
    details: payload.error.details,
    retryAfter,
  });
}

async function rawRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  const text = await response.text();
  const apiResponse = parseJson(text) as ApiResponse<T> | null;

  // A successful response with a genuinely empty body is a `204 No
  // Content`, not a malformed one — `DELETE
  // /node-operators/nodes/:nodeId/staff/:userId` (docs/API.md,
  // 2026-09-03) is the first route in this API that answers that way,
  // and it has no envelope to unwrap because it has nothing to return.
  // Checked before the null-guard below so it can't be mistaken for the
  // "server sent us something we couldn't parse" case, which is a real
  // failure and must keep throwing.
  if (!text && response.ok) {
    return undefined as T;
  }

  if (!apiResponse || !apiResponse.success) {
    throw toApiError(response, apiResponse);
  }

  return apiResponse.data;
}

export interface DownloadedFile {
  blob: Blob;
  /** From `Content-Disposition`, when the server names the file. */
  filename: string | null;
}

/** For routes that answer with a file (PDF/CSV) instead of the JSON envelope. Errors are still the envelope. */
async function rawFile(path: string, options: RequestOptions): Promise<DownloadedFile> {
  const response = await send(path, options);
  if (!response.ok) {
    throw toApiError(response, parseJson(await response.text()) as ApiResponse<unknown> | null);
  }
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? null;
  return { blob: await response.blob(), filename };
}

// ── 401 → refresh → retry ─────────────────────────────────────────
// Access tokens expire every 15 min (docs/API.md) with no way for the
// user to notice — every authenticated call that comes back 401
// UNAUTHENTICATED gets one silent refresh-and-retry attempt before the
// error surfaces. Refresh tokens are single-use and rotate on every
// call, so two concurrent 401s must not each fire their own refresh
// (the second would fail with INVALID_REFRESH_TOKEN even though
// nothing's wrong) — `refreshPromise` centralizes that into one
// in-flight call every caller awaits.

let refreshPromise: Promise<boolean> | null = null;

function refreshSessionOnce(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = rawRequest(ENDPOINTS.auth.sessionRefresh, { method: "POST" })
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** Per docs/API.md: any error from /auth/refresh clears both cookies server-side — treat it as a hard sign-out rather than retrying further. */
function handleHardSignOut() {
  useAuthStore.getState().clear();
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.session);
  if (window.location.pathname !== ROUTES.login) {
    window.location.href = ROUTES.login;
  }
}

// ── Step-up: "Confirm it's you" ───────────────────────────────────
// Sensitive routes answer `403 REAUTH_REQUIRED` when the user hasn't
// proven who they are in the last 10 minutes. The UI registers a dialog
// here (`ReauthDialog`); the client waits for it and replays the same
// request. Which routes need it is deliberately not hard-coded
// (docs/MERCHANT_FRONTEND_GUIDE.md §4.3).

type ReauthHandler = () => Promise<void>;
let reauthHandler: ReauthHandler | null = null;
let reauthPromise: Promise<void> | null = null;

export function setReauthHandler(handler: ReauthHandler | null) {
  reauthHandler = handler;
}

/** One dialog even if several requests need it at once. */
function reauthOnce(handler: ReauthHandler): Promise<void> {
  if (!reauthPromise) {
    reauthPromise = handler().finally(() => {
      reauthPromise = null;
    });
  }
  return reauthPromise;
}

const IN_PROGRESS_RETRIES = 3;
const IN_PROGRESS_DELAY_MS = 1000;

interface Attempts {
  refreshed?: boolean;
  reauthed?: boolean;
  inProgress?: number;
}

function hasIdempotencyKey(options: RequestOptions): boolean {
  return !!(options.headers as Record<string, string> | undefined)?.["Idempotency-Key"];
}

/** Runs `exec`, recovering from the three errors a replay can fix. The replay reuses `options`, so an `Idempotency-Key` is kept. */
async function withRecovery<R>(
  path: string,
  options: RequestOptions,
  exec: () => Promise<R>,
  attempts: Attempts = {}
): Promise<R> {
  try {
    return await exec();
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;

    // Refresh and logout must never trigger a refresh of their own. Other
    // `/auth/*` routes (2FA settings, sessions, step-up) are ordinary
    // signed-in routes and do; the signed-out ones pass `skipAuth`.
    const canRefresh =
      path !== ENDPOINTS.auth.sessionRefresh && path !== ENDPOINTS.auth.sessionLogout;
    if (err.code === "UNAUTHENTICATED" && !options.skipAuth && canRefresh && !attempts.refreshed) {
      const refreshed = await refreshSessionOnce();
      if (refreshed) {
        return withRecovery(path, options, exec, { ...attempts, refreshed: true });
      }
      handleHardSignOut();
    }

    if (err.code === "REAUTH_REQUIRED" && reauthHandler && !attempts.reauthed) {
      // Cancelling the dialog surfaces the original error.
      const confirmed = await reauthOnce(reauthHandler).then(() => true, () => false);
      if (confirmed) {
        return withRecovery(path, options, exec, { ...attempts, reauthed: true });
      }
    }

    const tries = attempts.inProgress ?? 0;
    if (err.code === "IDEMPOTENCY_IN_PROGRESS" && hasIdempotencyKey(options) && tries < IN_PROGRESS_RETRIES) {
      await new Promise((resolve) => setTimeout(resolve, IN_PROGRESS_DELAY_MS));
      return withRecovery(path, options, exec, { ...attempts, inProgress: tries + 1 });
    }

    throw err;
  }
}

function request<T>(path: string, options: RequestOptions): Promise<T> {
  return withRecovery(path, options, () => rawRequest<T>(path, options));
}

export const httpClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET" }),

  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body }),

  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body }),

  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body }),

  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),

  /** Download a file. `body` turns it into a POST (batch labels). */
  file: (path: string, options: RequestOptions = {}) => {
    const resolved = { ...options, method: options.body === undefined ? "GET" : "POST" };
    return withRecovery(path, resolved, () => rawFile(path, resolved));
  },
};
