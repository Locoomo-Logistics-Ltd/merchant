
export const ENDPOINTS = {
  // ── Authentication Module ─────────────────────────────────────
  auth: {
    // Shared self-registration for Consumer, Rider, and NodeOperator —
    // POST /auth/register, differing only in the `role` field. Real,
    // confirmed route per docs/API.md.
    consumerRegister: "/auth/register",
    // Shared login for every role (Consumer, Rider, NodeOperator,
    // Admin) — POST /auth/login is role-agnostic per docs/API.md.
    consumerLogin: "/auth/login",
    // Signup or login with Google — one endpoint, both outcomes,
    // distinguished server-side by whether the verified Google account
    // is already linked to a user. Real, confirmed route per docs/API.md.
    google: "/auth/google",

    // Session (shared across all roles)
    sessionRefresh: "/auth/refresh",
    sessionLogout: "/auth/logout",
    passwordResetRequest: "/auth/password-reset/request",
    passwordResetConfirm: "/auth/password-reset/confirm",
    verifyEmail: "/auth/verify-email",
    inviteConfirm: "/auth/invite/confirm",
    verifyEmailResend: "/auth/verify-email/resend",

    // Two-factor, step-up and sessions (docs/MERCHANT_FRONTEND_GUIDE.md §4)
    mfa: "/auth/mfa",
    mfaVerify: "/auth/mfa/verify",
    mfaSetup: "/auth/mfa/totp/setup",
    mfaConfirm: "/auth/mfa/totp/confirm",
    mfaRecoveryCodes: "/auth/mfa/recovery-codes",
    reauth: "/auth/reauth",
    sessions: "/auth/sessions",
    session: (id: string) => `/auth/sessions/${id}`,
    sessionsRevokeOthers: "/auth/sessions/revoke-others",
  },

  // ── Users Module ───────────────────────────────────────────────
  users: {
    // Real, confirmed route per docs/API.md — Admin-only, invites a
    // node_operator/rider/admin account (never `consumer`).
    invite: "/users/invite",
    // Real, confirmed routes per docs/API.md — any authenticated role.
    // GET returns the caller's own account; PATCH sets `phone`, the one
    // field registration (password or Google) never collects.
    me: "/users/me",
  },

  // ── Merchant platform (docs/MERCHANT_FRONTEND_GUIDE.md §22) ────
  // The dashboard calls these with the ordinary cookie session. API keys
  // (`sk_…`) are for merchants' own servers and are never used here.
  merchant: {
    account: "/merchant/account",
    profile: "/merchant/account/profile",
    uploads: "/merchant/account/uploads",
    document: (kind: string) => `/merchant/account/documents/${kind}`,
    directors: "/merchant/account/directors",
    director: (id: string) => `/merchant/account/directors/${id}`,
    banks: "/merchant/banks",
    bankAccount: "/merchant/account/bank-account",
    terms: "/merchant/account/terms",
    submit: "/merchant/account/submit",
    close: "/merchant/account/close",

    team: "/merchant/team",
    teamInvites: "/merchant/team/invites",
    teamInvite: (id: string) => `/merchant/team/invites/${id}`,
    teamMember: (id: string) => `/merchant/team/members/${id}`,
    leaveTeam: "/merchant/team/members/me",
    transferOwnership: "/merchant/team/transfer-ownership",
    invitePreview: "/merchant/invites/preview",
    inviteAccept: "/merchant/invites/accept",

    apiKeys: "/merchant/api-keys",
    apiKey: (id: string) => `/merchant/api-keys/${id}`,
    apiKeyRoll: (id: string) => `/merchant/api-keys/${id}/roll`,
    apiKeyRevoke: (id: string) => `/merchant/api-keys/${id}/revoke`,
    apiKeysRevokeAll: "/merchant/api-keys/revoke-all",
    apiLogs: "/merchant/api-logs",

    webhooks: "/merchant/webhook-endpoints",
    webhook: (id: string) => `/merchant/webhook-endpoints/${id}`,
    webhookRollSecret: (id: string) => `/merchant/webhook-endpoints/${id}/roll-secret`,
    webhookTest: (id: string) => `/merchant/webhook-endpoints/${id}/test`,
    webhookReplay: (id: string) => `/merchant/webhook-endpoints/${id}/replay`,
    webhookDeliveries: "/merchant/webhook-deliveries",

    nodes: "/merchant/nodes",
    node: (id: string) => `/merchant/nodes/${id}`,
    quotes: "/merchant/quotes",

    shipments: "/merchant/shipments",
    shipment: (id: string) => `/merchant/shipments/${id}`,
    shipmentTimeline: (id: string) => `/merchant/shipments/${id}/timeline`,
    shipmentCancel: (id: string) => `/merchant/shipments/${id}/cancel`,
    shipmentReturn: (id: string) => `/merchant/shipments/${id}/return-to-sender`,
    shipmentLabel: (id: string) => `/merchant/shipments/${id}/label`,
    shipmentLabels: "/merchant/shipments/labels",
    simulate: (id: string) => `/merchant/test/shipments/${id}/simulate`,

    imports: "/merchant/shipment-imports",
    importTemplate: "/merchant/shipment-imports/template.csv",
    import: (id: string) => `/merchant/shipment-imports/${id}`,
    importRows: (id: string) => `/merchant/shipment-imports/${id}/rows`,

    pickLinks: "/merchant/pick-links",
    pickLink: (id: string) => `/merchant/pick-links/${id}`,
    pickLinkCancel: (id: string) => `/merchant/pick-links/${id}/cancel`,

    manifests: "/merchant/manifests",
    manifest: (id: string) => `/merchant/manifests/${id}`,
    manifestShipments: (id: string) => `/merchant/manifests/${id}/shipments`,
    manifestClose: (id: string) => `/merchant/manifests/${id}/close`,
    manifestCancel: (id: string) => `/merchant/manifests/${id}/cancel`,
    manifestDocument: (id: string) => `/merchant/manifests/${id}/document`,
    manifestReceive: (id: string) => `/merchant/test/manifests/${id}/receive`,

    returns: "/merchant/returns",
    returnBatches: "/merchant/return-batches",
    returnBatch: (id: string) => `/merchant/return-batches/${id}`,
    returnBatchCode: (id: string) => `/merchant/return-batches/${id}/code`,
    returnBatchCancel: (id: string) => `/merchant/return-batches/${id}/cancel`,
    returnBatchCollect: (id: string) => `/merchant/test/return-batches/${id}/collect`,

    claims: "/merchant/claims",
    claim: (id: string) => `/merchant/claims/${id}`,
    claimUploads: "/merchant/claims/uploads",
    claimDecide: (id: string) => `/merchant/test/claims/${id}/decide`,

    wallet: "/merchant/wallet",
    walletEntries: "/merchant/wallet/entries",
    walletHolds: "/merchant/wallet/holds",
    walletSettings: "/merchant/wallet/settings",
    walletReset: "/merchant/test/wallet/reset",
    topUps: "/merchant/wallet/top-ups",
    topUp: (id: string) => `/merchant/wallet/top-ups/${id}`,
    fundingAccount: "/merchant/wallet/funding-account",
    pricing: "/merchant/pricing",
    statement: (month: string) => `/merchant/statements/${month}`,
    invoice: (month: string) => `/merchant/invoices/${month}`,

    reportSummary: "/merchant/reports/summary",
    exportShipments: "/merchant/exports/shipments",
    exportWalletEntries: "/merchant/exports/wallet-entries",
    goLiveChecklist: "/merchant/go-live-checklist",
  },
} as const;
