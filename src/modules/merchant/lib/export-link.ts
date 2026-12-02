import { env } from "@/core/config/env";

const DOWNLOAD_PREFIX = "/api/v1/merchant/exports/download?";

/**
 * The URL to open for an export's signed `downloadPath` (it needs no
 * cookie or key — the token is the credential). Anything other than the
 * documented download path is refused rather than navigated to.
 */
export function exportDownloadUrl(downloadPath: string, apiBaseUrl: string = env.apiBaseUrl): string | null {
  if (!downloadPath.startsWith(DOWNLOAD_PREFIX)) return null;
  // A relative base means same-origin through the Next rewrite.
  return /^https?:\/\//i.test(apiBaseUrl) ? new URL(downloadPath, apiBaseUrl).toString() : downloadPath;
}
