# Golemetry Web

The web client for **Golemetry** — the same AI football predictions, daily Top 5, AI bets and
bankroll tools as the Android app, in a responsive single-page app that works on phones, tablets
and desktops.

## Features

- **Today hub** — yesterday / last-7-days / Top 5 accuracy with a per-day bar chart, today's
  ranked Top 5, favourite-league form and a track record.
- **Matches** — date strip with calendar jump, search, league filter, status chips
  (all / my leagues / with prediction / finished) and collapsible league sections.
- **Match detail** — 1X2, over/under, BTTS and corners probabilities, bookmaker/model odds,
  AI-recommended bets with risk labels, expected goals, analysis and news impact.
- **Top 5** — today's five picks plus a collapsible history with green/red result dots and the
  canonical record.
- **AI Bets** — singles and 2/3/4-fold accumulators, risk/market/sort filters, a custom
  accumulator builder (2–10 legs, combined odds, AI probability and edge) and an assistant that
  answers "safest for odds of 2", "best value" or "3-leg combo".
- **Bets** — balance, profit, money in play, win rate and ROI; registered singles/accumulators
  settle automatically from results (or manually), plus a flat-stake simulator for the daily
  Top 5, AI accumulators or a custom strategy.
- **Robot** — the backend-decided compounding bankroll: full history, start value/date,
  per-day record with the same green/red dots as Top 5, and expandable days showing every bet.
- **Settings** — six languages (EN/PT/ES/FR/DE/NL), light/dark/system theme, favourite leagues,
  API configuration, ad consent and local-data reset.
- **Responsive** — bottom navigation on phones, sidebar on desktop, safe-area aware, installable
  as a PWA.

Bets, bookmarks and preferences live in the browser (`localStorage`); no account is required.

## Stack

Vue 3 · TypeScript · Vite · Tailwind CSS 4 · vue-router · vue-i18n · lucide icons · Vitest.

## Quick start

```bash
npm install
cp .env.example .env.local
# put the shared Golemetry API key in GOLEMETRY_API_KEY (dev proxy only)
npm run dev
```

The key stays in the Vite dev proxy; it is never bundled. Production uses the same-origin `/api`
proxy, which injects the key at CloudFront.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on `:5173` |
| `npm run build` | Production build in `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | `vue-tsc --noEmit` |
| `npm test` | Vitest unit tests (prediction/accuracy/bankroll logic) |

## API

The client uses the same endpoints as the Android app:

- `GET /predictions?date=…&includeLowConfidence=true`
- `GET /predictions/top?date=…&limit=5`
- `GET /leagues?date=…`
- `GET /metadata?ids=…` (fallback; logos use the API-Sports CDN)

`VITE_API_BASE` defaults to `https://golemetry.nexumbra.eu`.

## Remove ads (web)

The web sells the same one-time **Remove ads** product as the Android app, at
**1,19 EUR**. The backend creates a Stripe Checkout Session for the linked
account; the price is `price_1UkWb20y8ffU1RYXPwRnZ5tP` (one-time, EUR, tax
inclusive).

Browsing stays anonymous. **Buying requires an account**: the web sends the
visitor through the shared Nexumbra Cognito Hosted UI (Google or email/password)
before opening Stripe, so the purchase can be restored on another device.

- `src/config/billing.ts` holds the price display. The backend creates the
  Stripe Checkout Session, so the buyer and account ids are bound server-side.
- `startRemoveAdsPurchase()` checks `GET /me`; if the anonymous user is not
  linked, it starts Cognito login (authorization code + PKCE) with a pending
  purchase flag and resumes checkout after the callback.
- `POST /auth/link` verifies the Cognito ID token against the pool JWKS
  (RS256, issuer, audience, token type, expiry), stores `userId → Cognito sub`
  in `GolemetryUserLinks`, and migrates an anonymous entitlement to the account.
- `POST /api/billing/checkout` creates the session only for a linked account,
  with the anonymous `userId` as `client_reference_id` and the account id in
  metadata. The webhook/confirm resolve the owner and reject an account mismatch.
- Stripe sends `checkout.session.completed` to `POST /api/stripe/webhook`. The
  Go API verifies `Stripe-Signature`, checks the session metadata/amount/buyer
  (or a legacy Payment Link), then writes `GolemetryEntitlements` under the
  account owner.
- On the success redirect the web calls `POST /api/billing/confirm`, then polls
  `GET /me` until the webhook lands. The query string alone never unlocks anything.
- `GET /me` returns the entitlement plus `accountId`, `email` and `linked`; the
  web caches `adsRemoved` only as an offline hint.
- CloudFront forwards `Stripe-Signature` on `/api/*`; the secret key and webhook
  secret live in Secrets Manager `golemetry-stripe-secrets`.
- Refund events (`charge.refunded`, `refund.updated`) revoke the entitlement.

The entitlement is keyed by the linked account, so signing in on another browser
restores it. The Android Play purchase is still separate until the app signs
into the same account and the backend verifies Play purchases.

### Account data

`GET/PUT /api/user-data` stores the account's preferences (language, theme,
favourite leagues, bankroll, unit stake), saved matches and bets. The document
is capped at 200 KB and kept in `GolemetryUserData`.

- On first login the local anonymous document is merged with the account:
  favourites/bookmarks are unioned and bets are merged by id.
- After that, the newer `preferencesUpdatedAt`/`dataUpdatedAt` wins, so edits and
  deletions propagate to the other devices.
- Local changes are pushed with a 1.5 s debounce; account data is pulled on app
  start and after login.
- “Reset local data” clears this device and its anonymous identity; it does not
  delete the account document, which returns on the next sign-in.

## Advertising

**AdMob is mobile-only** — it cannot render on the web. The web build therefore supports Google
AdSense / Ad Manager, while the AdMob unit IDs stay in `src/config/ads.ts` as placeholders so both
clients can later be wired to the same account.

### Web (AdSense Auto ads)

- The production build enables **Google Auto ads** with the real publisher
  `ca-pub-4469564826374044`. The exact AdSense script
  (`pagead2.googlesyndication.com/.../adsbygoogle.js?client=...`) is injected by
  `AutoAds.vue` **after the visitor accepts** the consent banner; it is not requested before
  consent, when ads are disabled, or when ads are removed.
- Auto ads place themselves; the manual `<ins>` slots are disabled while `ADS.autoAds` is true.
  Set `autoAds: false` in `src/config/ads.ts` to go back to controlled placements, where
  `VITE_ADSENSE_SLOT` / `VITE_ADSENSE_SLOT_HOME|MATCHES|AI|BETS` are used.
- Auto ads can appear on any route, including Top 5 (the Android app only shows manual placements
  on non-Top-5 lists). If that matters, exclude the Top 5 URL in the AdSense dashboard.
- A labelled dashed placeholder is visible in development, or in production with
  `VITE_ADS_SHOW_PLACEHOLDER=true`.
- `ads.txt` and `app-ads.txt` contain the publisher line and are served with a short cache.
- **Before personalised ads in the EEA**, replace the simple banner with a Google-certified CMP
  (Funding Choices / Ad Manager); Auto ads are subject to the same consent rules.
- `VITE_ADS_ENABLED=false` disables everything; the CI currently sets it to `true`.

### Android (AdMob)

- Real AdMob IDs live in `app/src/main/res/values/config.xml`
  (`ca-app-pub-4469564826374044…`): app id, rewarded, interstitial, app-open and native.
- UMP consent is requested before `MobileAds.initialize`; if consent cannot be obtained, no ad
  request is made and the content gate falls back to unlocking without a video.
- Facebook is kept for install attribution but `setAutoLogAppEventsEnabled` runs only after
  consent.
- “Remove ads” is the Play billing purchase (`golemetry_remove_ads`) on Android; the web sells it through Stripe Checkout with an account login.

### Today unlock gate

Mirroring the Android app, today's content is locked until the visitor watches
an ad (once per calendar day):

- Home **Today's Top 5**, Matches when the selected date is **today**, the whole
  **Top 5** tab and the whole **AI** tab show a "Watch Ad to Unlock" card.
- The modal shows an ad unit and a 5-second timer, then unlocks for the rest of
  the day (`localStorage` key `golemetry.unlocked.v1`).
- If ads are disabled or consent is declined, the card unlocks without an ad —
  the same fallback as the Android app, so the content stays usable.
- **AdSense has no rewarded format.** The web gate uses the display unit
  `5554416174` (`ca-pub-4469564826374044`) plus the 5-second timer. The unit is
  the one from the AdSense dashboard ("Ad golemetry web", auto/full-width). It
  can be overridden with `VITE_ADSENSE_SLOT_REWARDED` (Gitea secret
  `GOLEMETRY_ADSENSE_SLOT_REWARDED`). For a true rewarded video, wire Google Ad
  Manager / a rewarded network instead of the timer.
- “Remove ads” is sold in both clients: Play Billing on Android, Stripe on the web (with an account link for restore).

## Deployment (Gitea Actions)

`.gitea/workflows/ci.yml` runs on every push/PR:

1. clone the pushed SHA,
2. `npm ci`,
3. typecheck + unit tests,
4. keyless production build (`VITE_API_BASE=/api`),
5. on `main`, `scripts/deploy-cdn.sh` syncs `dist/` to the private S3 bucket behind
   CloudFront and invalidates the distribution.

**Live:** <https://golemetry-web.nexumbra.eu>

### API key handling

The browser only calls `https://golemetry-web.nexumbra.eu/api/...`. CloudFront:

- rewrites `/api/x` to `/x` with a viewer-request function,
- forwards the request to `golemetry.nexumbra.eu` with an **origin header**
  `x-api-key` (the key lives in the distribution config, never in the bundle),
- does not forward any viewer `x-api-key` header (query-only origin request policy),
- caches nothing on `/api/*`.

The static build contains no API key and no upstream API hostname. For local
development, the Vite dev proxy injects `GOLEMETRY_API_KEY` in Node, so the
browser still never sees it.

There is no longer a local/LAN deployment: the site is served only from S3 +
CloudFront. The legacy `scripts/deploy.sh` and Node BFF were removed on
2026-12-11 so nothing is served from the Gitea host.

### Anonymous identity (phase 1)

The web client creates an invisible anonymous identity — no sign-up, no cookie
banner for identity:

1. the browser generates a random `deviceId` once (`localStorage`);
2. `POST /api/auth/anonymous {deviceId, platform:"web"}` returns a stable
   `userId`, a 1-hour HS256 access token and a 180-day refresh token;
3. requests carry `Authorization: Bearer <accessToken>`;
4. `POST /api/auth/refresh` rotates the refresh token (single use) when the
   access token expires.

The backend stores only SHA-256 hashes of refresh tokens in
`GolemetrySessions` (TTL 180 days), users in `GolemetryUsers`, and the signing
secret in Secrets Manager (`golemetry/auth`). CloudFront forwards
`Authorization`/`Content-Type` on `/api/*` and allows POST.

**This phase is additive.** The API key still authenticates every endpoint, so
old app versions and the first load work exactly as before; the token is an
identity layer for per-user quotas, saved bets/bookmarks and account linking. The Android app can use the same endpoints with
`platform:"android"` and store the tokens in `EncryptedSharedPreferences`.

Phase-1 storage is `localStorage` for both tokens; the access token is short
lived and the refresh token can move to an HttpOnly cookie later without
changing the API contract.

- GitHub: <https://github.com/pedroafonsodias/golemetry-web>

The dev proxy reads the shared API key from `GOLEMETRY_API_KEY` in `.env.local`; production
CloudFront injects it at the edge. It is never bundled or committed.

## Project structure

```
src/
  api/        typed client + wire types
  components/ app shell, cards, charts, ads, modals
  config/     advertising configuration
  lib/        prediction/accuracy/AI/bankroll maths + formatting
  views/      Home, Matches, Match, Top 5, AI, Bets, Settings, Setup
  i18n.ts     six locales
  router.ts   routes
  store.ts    reactive data/settings/bets store (localStorage)
```

## Parity with the Android app

The web client uses the same API and the same rules: the 50% public-confidence floor, "No
prediction" rows excluded from accuracy, the canonical TopPredictions history, and AI risk scores.
The Android Play purchase is replaced on the web by Stripe Checkout with an account login;
rewarded ads/AdMob cards are replaced by AdSense and the web reward slot. The data model and
betting logic are shared.
