import type { NextConfig } from "next";

/**
 * Security headers for every route. The script/connect allow-list is
 * Report-Only (as in the Locoomo app) until it has been watched on
 * staging: Google sign-in, map tiles and Cloudinary uploads all need it.
 */
const isDev = process.env.NODE_ENV === "development";

const ENFORCED_CSP = ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"].join("; ");

const REPORT_ONLY_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https://maps.geoapify.com https://res.cloudinary.com https://*.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.geoapify.com https://api.cloudinary.com https://accounts.google.com",
  "frame-src https://accounts.google.com",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: ENFORCED_CSP },
  { key: "Content-Security-Policy-Report-Only", value: REPORT_ONLY_CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // The whole dashboard is private.
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },

  async rewrites() {
    // Deliberately no default: an unset value must never fall through to the live API.
    const upstream = process.env.API_PROXY_TARGET;
    if (!upstream) {
      throw new Error("API_PROXY_TARGET is not set. Copy .env.example to .env.local and set the API origin.");
    }
    return [{ source: "/api/v1/:path*", destination: `${upstream.replace(/\/$/, "")}/api/v1/:path*` }];
  },
};

export default nextConfig;
