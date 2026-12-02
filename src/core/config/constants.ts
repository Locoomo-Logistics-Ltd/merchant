export const ROUTES = {
  // Signed-out pages
  login: "/login",
  createAccount: "/create-account",
  forgotPassword: "/forgot-password",

  // Dashboard. These sit at the root so the links the backend builds from
  // `MERCHANT_DASHBOARD_URL` (`/accept-invite`, `/wallet`) land directly.
  merchantHome: "/",
  merchantCreate: "/create",
  merchantOnboarding: "/onboarding",
  merchantAcceptInvite: "/accept-invite",
  merchantShipments: "/shipments",
  merchantShipmentNew: "/shipments/new",
  merchantShipmentImport: "/shipments/import",
  merchantShipment: (id: string) => `/shipments/${id}`,
  merchantPickLinks: "/pick-links",
  merchantPickLinkNew: "/pick-links/new",
  merchantManifests: "/manifests",
  merchantManifest: (id: string) => `/manifests/${id}`,
  merchantReturns: "/returns",
  merchantReturnBatch: (id: string) => `/returns/batches/${id}`,
  merchantClaims: "/claims",
  merchantClaim: (id: string) => `/claims/${id}`,
  merchantClaimNew: (shipmentId: string) => `/claims/new?shipmentId=${encodeURIComponent(shipmentId)}`,
  merchantWallet: "/wallet",
  merchantReports: "/reports",
  merchantTeam: "/team",
  merchantApiKeys: "/developers/keys",
  merchantApiLogs: "/developers/logs",
  merchantWebhooks: "/developers/webhooks",
  merchantSecurity: "/security",
  merchantSettings: "/settings",
} as const;

export const QUERY_KEYS = {
  session: ["session"] as const,

  mfaStatus: ["security", "mfa"] as const,
  deviceSessions: ["security", "sessions"] as const,

  /** Account-level merchant data: not affected by the Test/Live switch. */
  merchantOverview: ["merchant", "overview"] as const,
  merchantBanks: ["merchant", "banks"] as const,
  merchantTeam: ["merchant", "team"] as const,
  merchantAccount: (...parts: unknown[]) => ["merchant", "account", ...parts] as const,
  /** Mode-scoped data. The mode is part of the key, so Test and Live can never share a cache entry. */
  merchantScoped: (mode: string, ...parts: unknown[]) => ["merchant", "mode", mode, ...parts] as const,
};

export const STORAGE_KEYS = {
  /** The persisted-session localStorage key, shared by `auth.service.ts` and `client.ts`. */
  session: "locoomo_session",
  /** sessionStorage: a path to return to after signing in (invite links, deep links). */
  postAuthRedirect: "locoomo_post_auth_redirect",
  /** Last Test/Live choice. */
  merchantMode: "locoomo_merchant_mode",
  /** Desktop sidebar: expanded, collapsed, or expand on hover. */
  sidebarMode: "locoomo_merchant_sidebar",
  /** Prefix: who has finished or skipped the tutorial. */
  tourSeen: "locoomo_merchant_tour",
} as const;

export const CURRENCY = {
  code: "NGN",
  symbol: "₦",
} as const;
