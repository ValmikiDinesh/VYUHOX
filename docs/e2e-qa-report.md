# WP-08D-2 E2E QA & Portal Isolation Report

**Sprint:** WP-08D-2 (Portal Session Isolation, Anti-Misleading UI, Dynamic Visual Alignment & Real Headless Browser Zero-Error QA)  
**Date:** 2026-12-04  
**Base Commit:** `3b04b05`

---

## 1. Root-Cause Defects Identified & Resolved

### 1.1 Portal Session Leakage, `/admin` `F5` Flip & Auto-Logout Fixes
1. **`AdminAuthPage.jsx` Token Overwrite Bug (`AdminAuthPage.jsx`, `App.jsx`):**
   - `AdminAuthPage.jsx` previously invoked `onAuthSuccess(res.user, res.workspace, detectedCurrency, 'superadmin')`, passing the literal string `'superadmin'` into `handleAdminAuthSuccess(..., token)`. This overwrote the genuine JWT returned by `/api/auth/admin-login`, triggering immediate `401 TOKEN_INVALID` responses and logout.
   - Removed offline mock superadmin bypass (`mockAdminUser`) and hardcoded `'vyuhox2026'` click-to-autofill text. `AdminAuthPage.jsx` now forwards `res.token` directly and requires real server authentication.
2. **Legacy `/admin` -> `/app` Redirect & Missing Route Gate (`App.jsx`, `authStorage.js`):**
   - `handleAdminAuthSuccess` previously called `window.history.replaceState({}, '', '/app')` and `navigateTo('/app')`, pushing Super Admins off `/admin`. Updated to canonicalize strictly to `/admin` with dedicated `currentView === 'admin_portal'` / `'admin_login'`.
   - `authStorage.js` previously shared global `vyuhox_token`, `vyuhox_user`, `vyuhox_active_workspace`, and `vyuhox_active_ws_id` keys across portals. Split strictly into `vyuhox_admin_*` and `vyuhox_client_*` keys with one-time, role-gated migration (`migrateLegacyStorageOnce`) that removes legacy shared keys.
   - Added a hard `/admin` render gate in `App.jsx` before client shell JSX: unauthenticated `/admin` renders `AdminAuthPage`, token verification displays a Sovereign Carbon loading state, and `App.jsx` never flashes `Sidebar`, `TopBar`, or `ClientDashboardView` on `/admin` during `F5` reload.
3. **Structured Explicit-Auth `401` Handling & Generic REST Helpers (`client/src/services/api.js`):**
   - Updated `authedFetch` to resolve the target portal (`/api/admin/*` or `/admin` pathname -> `'admin'`, else `'client'`), track whether an `Authorization` header was actually sent, clone `401` JSON responses, and dispatch `vyuhox:session_expired` (with `{ portal, code }`) **only** when the backend explicitly returns `TOKEN_EXPIRED`, `TOKEN_INVALID`, or `AUTH_REQUIRED`. Non-auth `403`, `404`, `429`, `5xx`, network errors, and 3rd-party integration responses never wipe valid portal sessions.
   - Converted raw `fetch()` calls in `getExchangeRate`, `onboardBrochure`, and `uploadWorkspaceAsset` to `authedFetch`.
   - Implemented missing `api.request`, `api.get`, `api.post`, `api.put`, `api.patch`, and `api.delete` helpers needed by `App.jsx`, `SupportHelpWidget.jsx`, and `SuperAdminDashboard.jsx`.
   - Replaced native `window.alert()` calls across `client/src/` with a non-blocking global `vyuhox:toast` notification stack (`notifyToast`).
   - Added deterministic Socket.IO cleanup (`removeAllListeners()`, `disconnect()`) on unmount, logout, and portal change.

### 1.2 Concurrency Race Fixes Exposed by Real Browser Audit
While running the real Chrome click-through against live Express (`:5000`) and MongoDB Atlas, concurrent initial mounts on an empty workspace triggered two `E11000 duplicate key error` HTTP `500` responses:
- **`src/routes/socialRoutes.js`** (`GET /api/social/integrations/status` and `GET /api/social/config/:workspaceId`): replaced non-atomic `findOne` + `create` with atomic `SocialAccountConfig.findOneAndUpdate({ workspaceId }, { $setOnInsert: { workspaceId } }, { upsert: true, new: true })`.
- **`src/routes/strategyRoutes.js`** (`GET /api/strategy/brand-voice/:workspaceId`, `GET /api/strategy/visual-brand-kit/:workspaceId`, `PUT /api/strategy/visual-brand-kit/:workspaceId`): replaced non-atomic `findOne` + `create` with atomic `BusinessBrain.findOneAndUpdate(..., { upsert: true, new: true })`.

### 1.3 Anti-Misleading UI, Canonical Agent Roster & Dynamic Price Book Alignment
- **`PricingPage.jsx`:** Replaced static `$99/$199/$299/$699` cards with live `GET /api/public/pricing?country=IN|US`, rendering INR (`+ 18% GST • Razorpay`) vs USD (`Stripe`) and utility compute rates directly from the MongoDB regional price book.
- **`ConnectChannelsModal.jsx` & `SettingsWalletView.jsx`:** Removed hardcoded channel numbers/tokens (`+1 (415) 890-2234`, `@VyuhoxGtmBot`, fake `'Connected'`/`'Active'` status, hardcoded LLM status pills) and wired `ConnectChannelsModal` directly to `getWorkspaceIntegrations`, `connectChannelOAuth`, `pingChannelIntegration`, and `disconnectChannelIntegration`.
- **`ClientDashboardView.jsx` & `DashboardView.jsx`:** Removed fake green status claims (`SPF/DKIM/DMARC 100% Valid`, `All 6 Online`, static agent latencies, synthetic non-zero sparklines when `leads.length === 0`) and gated status badges truthfully on workspace state (`hasStrategy`, `leads.length`, `stats`).
- **Sidebar & Safe Formatters (`Sidebar.jsx`, `TopBar.jsx`, `client/src/utils/safeFormat.js`):** Added `safeNumber`, `safeText`, `safeDate`, `resolveWorkspaceBilling`, and `formatWalletCurrency`; removed hardcoded `* 83` INR multiplier fallback; gated `Revenue Playbooks` `'6 Live'` pill behind active subscription status while preserving canonical 7-Hub navigation.
- **Canonical Agent Roster & Claims (`PublicLayout.jsx`, `SanjayaWorkforcePage.jsx`, `SolutionsPage.jsx`, `AboutPage.jsx`, `HomePage.jsx`, `SocialStudio.jsx`, `OmnichannelInbox.jsx`, `StrategyPlanner.jsx`, `AgentStore.jsx`, `ModeSwitchModal.jsx`):** Removed `'SOC2 Type II'` claims (replaced with `AES-256-GCM Encrypted Vaults` and `Strict 1:1 Tenant Isolation`), removed legacy names (`Sophia Sterling`, `Commander`, `All 8`), and replaced `OAUTH READY` / `Autopilot: ON` / hardcoded `$249/mo`.
- **Super Admin Console (`SuperAdminSidebar.jsx`, `SuperAdminTopBar.jsx`, `MediaAiVaultPanel.jsx`, `SuperAdminDashboard.jsx`):** Aligned styling to dark Sovereign Carbon + Brushed Platinum framing (`#111114` / `#09090B`), removed fake `Math.random()` latency in `MediaAiVaultPanel.jsx`, removed speculative `'12 Providers'`/`'12 Engines'` labels, and scoped displayed providers strictly to VYUHOX's active stack (`Gemini`, `OpenAI`, `Anthropic`, `fal.ai`, `Firecrawl`, `Jina Reader`, `Crawl4AI`, `Outscraper`, `Apollo`, `Apify`, `BounceBan`).

---

## 2. Verification Results

### 2.1 Real Headless Google Chrome CDP E2E Audit (`scripts/e2e-browser-audit.mjs`)
Executed directly against Vite (`http://localhost:5173`) and live Express (`http://localhost:5000` connected to MongoDB Atlas `vyuhox`):
- **Assertions Passed:** `9 / 9`
  - `[PASS]` Pricing page loads dynamic MongoDB dual price book USD/INR
  - `[PASS]` Client login succeeds to `/app` using `vyuhox_client_token` only
  - `[PASS]` Client Sidebar enforces exact 7 Sovereign Hubs
  - `[PASS]` Client `/app` stays authenticated across 2 consecutive `F5` reloads (no auto-logout)
  - `[PASS]` Unauthenticated `/admin` renders Super Admin Mission Control (never Client Dashboard)
  - `[PASS]` Super Admin login stays strictly on `/admin` and writes `vyuhox_admin_token`
  - `[PASS]` Super Admin `/admin` survives 3 consecutive `F5` reloads with zero flip to Client Dashboard
  - `[PASS]` Same browser holds separate `vyuhox_admin_token` and `vyuhox_client_token` with zero legacy key
  - `[PASS]` Dual-portal navigation (`/admin` <-> `/app` + `F5`) enforces 100% isolated rendering
- **Console Errors:** `0`
- **Page Errors:** `0`
- **HTTP >= 400 Errors:** `0`
- **DOM / Honesty Issues:** `0`
- **Horizontal Overflow Issues:** `0`

### 2.2 Lint, Build & Regression Test Suites
- **Linter (`npx --prefix client oxlint -c .oxlintrc.json -A all -D no-undef client/src`):** `0 warnings, 0 errors` (`101` files)
- **Production Bundle (`npm --prefix client run build`):** `2059 modules transformed`, built cleanly in `3.01s` (`0 errors`)
- **Automated Node Test Suites (Isolated test DB `127.0.0.1:27018/vyuhox_test`, sequential runs):**
  - `tests/wp08d2-portal-isolation-honest-ui-e2e.test.js`: **6 / 6 PASS** (`0 failed`)
  - `tests/wp08d1-backend-security-sanjaya-hardening.test.js`: **8 / 8 PASS** (`0 failed`)
  - `tests/wp05-1-react-runtime-render.test.js`: **19 / 19 PASS** (`0 failed`)
  - `tests/wp04-5d-zero-hardcode-guardrail.test.js`: **48 / 48 PASS** (`0 failed`)
  - `tests/wp08b-omnichannel-4platform-ads-holographic-os.test.js`: **24 / 24 PASS** (`0 failed`, `--test-force-exit`)
  - `tests/wp08a-onboarding-crawler-waterfall-pricebook.test.js`: **16 / 16 PASS** (`0 failed`, `--test-force-exit`)
  - **Combined Total:** **121 / 121 PASS** across 6 suites (`0 failed, 0 skipped`)
