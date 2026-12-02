/** A short "Chrome on Windows" label for the signed-in devices list. Good enough without a parsing library. */
export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  const browser =
    /Edg\//.test(userAgent) ? "Edge"
    : /OPR\//.test(userAgent) ? "Opera"
    : /SamsungBrowser/.test(userAgent) ? "Samsung Internet"
    : /Chrome\/|CriOS/.test(userAgent) ? "Chrome"
    : /Firefox\/|FxiOS/.test(userAgent) ? "Firefox"
    : /Safari\//.test(userAgent) ? "Safari"
    : "App";
  const os =
    /iPhone/.test(userAgent) ? "iPhone"
    : /iPad/.test(userAgent) ? "iPad"
    : /Android/.test(userAgent) ? "Android"
    : /Windows/.test(userAgent) ? "Windows"
    : /Mac OS X/.test(userAgent) ? "Mac"
    : /Linux/.test(userAgent) ? "Linux"
    : "unknown device";
  return `${browser} on ${os}`;
}
