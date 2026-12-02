# Locoomo Merchant

The merchant dashboard (`merchant.locoomo.com`): a Next.js app for businesses that ship with Locoomo. Split out of the Locoomo app (`../safehop`) on 2026-11-30.

## Run it
```
cp .env.example .env.local    # then fill in the values
yarn install
yarn dev                      # http://localhost:3002
```
`API_PROXY_TARGET` is required and has no default, so an unset value can't reach the live API. Use staging for all testing. Checks: `yarn typecheck`, `yarn lint`, `yarn build`.

## How it works
- Calls go to this app's own `/api/v1`, which Next proxies to the API. Cookie session (`httpOnly`); no Merchant API key (`sk_`/`pk_`) belongs here.
- A merchant is an ordinary Locoomo account (not Admin). Signing in here is separate from signing in to the Locoomo app.
- Email verification and password-reset links open the **Locoomo app** (`FRONTEND_URL`).
- The buyer's pick-link page (`/pick/{token}`) and the admin screens for merchants stay in the Locoomo app.
- Pages are at the root, matching the links the backend builds: `/accept-invite`, `/wallet`.
- `src/modules/merchant` (screens), `src/modules/auth`, `src/modules/security`, `src/core` (API, types).

## Shared with the Locoomo app (copied, not linked)
`core/api/{client,errors,query,cloudinary,session-storage}.ts`, the auth/security/user services, `components/{ui,icons,layout,maps}`, `globals.css` and the `lib/` helpers. **A fix to any of these may be needed in both repositories**, especially `client.ts` (session refresh, CSRF header, step-up).

## Before deploying (backend)
- `MERCHANT_DASHBOARD_URL` = this app's origin, with **no path** (e.g. `https://merchant.locoomo.com`).
- Add this origin to `CORS_ORIGIN` (guide §2).
- `FRONTEND_URL` stays the Locoomo app.
- Allow this origin for the Google sign-in client ID, and in the Geoapify key's referrer list.

`docs/` holds copies of the frontend guide and API reference.
