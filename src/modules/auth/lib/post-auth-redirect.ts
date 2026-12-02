import { STORAGE_KEYS } from "@/core/config/constants";

/**
 * Where to go back to after signing in: deep links and invite links
 * (which must survive sign-up and email verification). Held in
 * sessionStorage, never a `?next=` URL.
 *
 * Only paths inside this app are accepted, so a stored value can't become
 * an open redirect. Backslashes and control characters are refused because
 * browsers can read them as `//other-site`.
 */
export function isSafeAppPath(path: string): boolean {
  if (!/^\/(?!\/)/.test(path) || /[\\\u0000-\u001f]/.test(path)) return false;
  return !/^\/(?:login|create-account|forgot-password)(?:[/?#]|$)/.test(path);
}

export function rememberPostAuthRedirect(path: string) {
  if (typeof window === "undefined" || !isSafeAppPath(path)) return;
  window.sessionStorage.setItem(STORAGE_KEYS.postAuthRedirect, path);
}

export function takePostAuthRedirect(): string | null {
  if (typeof window === "undefined") return null;
  const path = window.sessionStorage.getItem(STORAGE_KEYS.postAuthRedirect);
  window.sessionStorage.removeItem(STORAGE_KEYS.postAuthRedirect);
  return path && isSafeAppPath(path) ? path : null;
}
