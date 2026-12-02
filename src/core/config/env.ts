/** Every env var the app reads is declared here. */
export const env = {
  /** Always same-origin: `next.config.ts` proxies it, which keeps the session cookies first-party. */
  apiBaseUrl: "/api/v1",

  /** Origin of the Locoomo app. Empty hides the links to it. */
  consumerAppUrl: (process.env.NEXT_PUBLIC_CONSUMER_APP_URL ?? "").replace(/\/$/, ""),

  /** Public Google Identity Services client ID. Empty disables the button. */
  googleSignInClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",

  mapsProvider: (process.env.NEXT_PUBLIC_MAPS_PROVIDER ?? "geoapify") as "geoapify" | "google",
  geoapifyApiKey: process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY ?? "",
  geoapifyMapStyle: process.env.NEXT_PUBLIC_GEOAPIFY_MAP_STYLE ?? "osm-bright",
  googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "",
  googleMapsMapId: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? "",
} as const;
