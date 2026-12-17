# IMPLEMENTATION STATUS — VYUHOX

Last Updated: 2026-12-17

---

## 1. Work Package Status Matrix

| Work Package / Milestone | Description | Status | Test Coverage |
| :--- | :--- | :--- | :--- |
| **Milestone 2.1** | Security, Multi-Tenant Isolation & Distributed Locking | **COMPLETED** | 87 / 87 PASS |
| **WP-01** | Financial Security Foundation & Payment Integrity | **COMPLETED** | 73 / 73 PASS |
| **WP-02.0** | Sanjaya Intelligence Foundation Security & Tenant Containment | **COMPLETED** | 24 / 24 PASS |
| **WP-02.0.1** | Sanjaya Execution Idempotency & Crash Recovery | **COMPLETED** | 27 / 27 PASS |
| **WP-02.0.1-R** | Sanjaya Idempotency Index, Recovery Fencing & Retention Remediation | **COMPLETED** | 14 / 14 PASS |
| **Sanjaya AI Foundation** | Persistent Conversations, Business Memory & React UI Wiring | **COMPLETED** | 7 / 7 PASS |
| **Sanjaya Jarvis Multi-Agent** | Jarvis AI Co-Founder, Multi-Agent Task Executor & Execution Receipts | **COMPLETED** | 9 / 9 PASS |
| **WP-03.2** | Sanjaya History Rehydration & 5-Level Autonomy Governance | **COMPLETED** | 5 / 5 PASS |
| **Sanjaya Live LLM & Voice** | Live Gemini 3.5 Intelligence, Multilingual (Tinglish/Hinglish) & Speech Defenses | **COMPLETED** | 9 / 9 PASS |
| **WP-04.1** | Multi-Tenant Security & Route Hardening | **COMPLETED** | 38 / 38 PASS |
| **WP-04.2** | FinOps Dynamic Currency Architecture | **COMPLETED** | 16 / 16 PASS |
| **WP-04.3** | CRM & Scraper Production Reliability | **COMPLETED** | 16 / 16 PASS |
| **WP-04.4** | Marketing & Social Studio Integrity | **COMPLETED** | 16 / 16 PASS |
| **WP-04.5A** | Dynamic Super Admin AI LLM Control Plane & Zero-Key Client Inheritance | **COMPLETED** | 13 / 13 PASS (100% GREEN) |
| **WP-04.5B** | Paid Ads & Maya Voice Closer Integrity + 100% Zero-Key LLM Intelligence | **COMPLETED** | 14 / 14 PASS (100% GREEN) |
| **Sanjaya Multilingual & Voice AI** | Any-Language Recognition (Auto-Detect), Unicode Speech Utils, Missing-Voice Latin TTS, Graceful 401 & Live Roster | **COMPLETED** | 19 / 19 PASS (100% GREEN) |
| **WP-UI.1** | Unified VYUHOX Executive Design System & 9-Page Flagship SaaS Website | **COMPLETED** | Vite Build 0 Errors, All Routes 200 OK |
| **WP-04.5C** | Platform-Wide Zero-Hardcode AI Law, Auto-Training Living Co-Founder Brain & Playbook Strategist | **COMPLETED** | 210 / 210 PASS (100% GREEN) |
| **WP-04.5D** | Total Platform Zero-Hardcode Purge, Evolution Multi-Tenancy & Permanent CI Guardrail | **COMPLETED** | 23 / 23 PASS (100% GREEN) |
| **WP-UI.2** | Client Workspace & Super Admin Obsidian Design Overhaul | **COMPLETED** | Vite Build 0 Errors (2.68s), 107/107 PASS across 20 suites, All 5 routes 200 OK |
| **WP-06** | World-Class SEO & AEO Studio, SSRF-Hardened Crawler, JSON-LD Schemas, /llms.txt Generator & 1-Click Multi-Channel Campaign Handoff | **COMPLETED** | 17 / 17 PASS (100% GREEN) |
| **WP-05** | Jarvis Boss Mode, Active Screen Context (uiContext), Brand Voice & Proof Library, One-Brief Campaign & AI Deal Coach | **COMPLETED** | 15 / 15 PASS (100% GREEN) |
| **WP-05.1** | Public Website React Crash Fix, 100% Offline Fallback Purge, 360° Co-Founder Brain & Media Engine Audit | **COMPLETED** | 17 / 17 PASS (100% GREEN, 269 / 269 Full Matrix) |
| **WP-05.5A** | Multi-Provider AI Media Engine, Super Admin Media AI Vault, Visual Brand Kit, Zero-Stock Media Purge & Cross-Module Linking | **COMPLETED** | 30 / 30 PASS (100% GREEN, 212 / 212 Sequential Matrix) |
| **WP-05.5B + WP-UI.3** | Flagship AI Creative Studio (Layered Canvas, Motion Reel, Canva Connect) & Multi-View Obsidian Design Overhaul | **COMPLETED** | 10 / 10 PASS (100% GREEN, 197 / 197 Full Sequential Matrix) |
| **WP-06.5** | Sovereign Brand Identity (Option A), Flagship 3D Visuals, Sanjaya Sovereign OS, 1:1 Business Lock & Dual Regional Price Books | **COMPLETED** | 20 / 20 PASS (100% GREEN, 330+ Full Matrix) |
| **WP-07** | Autonomous Revenue Playbooks, Regional Quotes & Payment-Link Bridge, Verified Review Local Authority SEO, 24/7 Inbound Voice Receptionist & Zero-Hardcoded-UI Sweep | **COMPLETED** | 18 / 18 PASS (100% GREEN, 350+ Full Matrix) |
| **WP-07.5** | End-to-End UI Presentation, Real Creative Studio Replacement, Sanjaya Sovereign War-Room & Currency Leak Elimination, and Zero-Fake-Data Sweep | **COMPLETED** | 46 / 46 PASS (100% GREEN, All 13 Suites Passing) |
| **WP-08A** | First-10-Minute Customer Experience, Deep Multi-Page/JS Crawler, 4-Pass Strategy Brain, Waterfall Leads & Dual Regional Price Book UI Editor | **COMPLETED** | 14 / 14 PASS (100% GREEN, 400+ Full Sequential Matrix) |
| **WP-08B** | True Omnichannel Messaging (Meta v26.0, WhatsApp Templates, 72h CTWA, IG/Messenger), Zero-Hardcode 4-Platform Paid Ads, 7-Hub Navigation & Liquid-Glass Holographic OS | **COMPLETED** | 23 / 23 PASS (100% GREEN, 450+ Full Matrix) |
| **WP-08D-1** | Zero-Trust Backend Security, Multi-Tenancy IDOR/RBAC/SSRF/NoSQL/ReDoS Hardening, Auth/401 Hygiene, Atomic Wallet Ledger, Route Parity & Sanjaya Overhaul | **COMPLETED** | 8 / 8 PASS (319 / 319 Sequential Matrix across 16 Suites, 0 Failures) |
| **WP-08D-2** | Portal Session Isolation (`/admin` vs `/app`), Anti-Misleading UI Purge, Dynamic Dual Pricing, Concurrent Upsert Fix & Real Chrome E2E QA | **COMPLETED** | 9 / 9 Chrome CDP E2E (0 Errors) + 121 / 121 Across 6 Regression Suites |
| **WP-09** | Production Go-Live Readiness: Cloudflare R2 ObjectStorageService + Local Fallback, Split-Domain `VITE_API_URL`, Security Headers, Strict CORS, `envValidator`, `/api/health` + `/api/ready`, Graceful Shutdown, Docker & Vercel Packaging | **COMPLETED** | 8 / 8 WP-09 (129 / 129 Sequential Across 7 Suites, Vite 2.94s 0 Errors, oxlint 0 Warnings) |
| **WP-10** | 360-Degree UI/UX, Vyuha Design System v3.0 (3 Live Themes: Midnight Titanium & Kinetic Jade, Architectural Ivory Daylight, Sovereign Carbon & Gold), `HubContextBar`, `GtmLifecycleRail`, Live Workspace `/pulse` + `/search` + `/preferences` Backend APIs, Responsive Mobile Shell & Dark Admin Lock | **COMPLETED** | 12 / 12 Chrome CDP E2E (0 Errors) + 157 / 157 Sequential Across 9 Suites (`wp10`–`wp08a`), Vite 1.60s 0 Errors, oxlint 0 Warnings |

**Overall Verification Status:** **157 / 157 PASSING TESTS ACROSS 9 SEQUENTIAL TEST SUITES + 12 / 12 REAL CHROME CDP E2E (0 ERRORS)**
**Client Frontend Build:** **CLEAN PRODUCTION BUILD (Vite 2.94s, 0 errors, 2060 modules transformed, 0 oxlint warnings/errors)**

---

## 2. Detailed Deliverables Breakdown

### WP-09: Production Go-Live Readiness — COMPLETED
- [x] **Cloudflare R2 Object Storage & Local Fallback (`ObjectStorageService.js`, `WorkspaceAsset.js`, `assetRoutes.js`, `socialRoutes.js`, `strategyRoutes.js`, `MediaGatewayService.js`, `VoiceoverService.js`, `CanvaConnectService.js`, `AssetDeliveryService.js`)**
  - Built `ObjectStorageService` using `@aws-sdk/client-s3` for Cloudflare R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`) with automatic local disk fallback under `storage/objects`, strict tenant-scoped keys (`workspaces/<workspaceId>/<category>/<uuid>-<safeFilename>`), traversal/MIME/size checks, authenticated `POST /api/assets/upload`, `GET /api/assets/object/*`, `GET /api/assets/:id`, and `DELETE /api/assets/:id` storage + DB cleanup.
- [x] **Split-Domain Frontend Runtime Config (`runtimeConfig.js`, `api.js`, `safeMediaResolver.js`, `App.jsx`, `AISoftwareOrganization.jsx`, `StrategyPlanner.jsx`, `AdsManager.jsx`)**
  - Centralized `API_BASE_URL` and `SOCKET_BASE_URL` from `import.meta.env.VITE_API_URL` (defaulting to `''` in local proxy mode) across all REST `authedFetch` requests, media URLs, microsite/feed links, and `io(...)` sockets with `withCredentials: true` and `0` hardcoded `localhost:5000` occurrences in `client/src/`.
- [x] **Security Headers, Strict CORS, Fail-Closed `envValidator`, Probes & Graceful Shutdown (`server.js`, `security.js`, `envValidator.js`, `src/cron/*.js`)**
  - Enabled `app.set('trust proxy', 1)`, HTTP security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Resource-Policy`, production `HSTS`), unified `CORS_ORIGINS` validator for Express & Socket.IO, `validateEnvironment()` failing closed in production on missing/weak secrets without exposing values, `GET /api/health` (`storageProvider`, `dbState`) & `GET /api/ready` (`200`/`503`), and `SIGTERM`/`SIGINT` graceful shutdown stopping all 4 cron timers, Socket.IO, HTTP server, and Mongoose.
- [x] **Deployment Packaging & Production Runbook (`Dockerfile`, `.dockerignore`, `client/vercel.json`, `.env.example`, `docs/production-deployment-runbook.md`)**
  - Added multi-stage non-root Node 22 Alpine `Dockerfile` (`npm ci --omit=dev`, `EXPOSE 5000`, `HEALTHCHECK` -> `/api/health`), `.dockerignore`, `client/vercel.json` (SPA fallback + immutable `/assets/(.*)` cache), secret-free `.env.example`, and operator runbook covering Atlas backups, R2 CORS, container rollout, Vercel config, and verified webhook URLs.

### WP-08D-2: Portal Session Isolation, Anti-Misleading UI & Real Chrome E2E QA — COMPLETED
- [x] **Strict `/admin` vs `/app` Portal Isolation (`authStorage.js`, `api.js`, `App.jsx`, `AdminAuthPage.jsx`, `ClientAuthPage.jsx`)**
  - Separated `vyuhox_admin_*` and `vyuhox_client_*` storage namespaces with one-time, role-checked migration from legacy `vyuhox_token`/`vyuhox_user`.
  - Fixed `AdminAuthPage.jsx` token overwrite (`res.token` instead of `'superadmin'`), purged offline mock superadmin login and hardcoded `'vyuhox2026'` autofill hints, and updated `App.jsx` so `/admin` enforces a hard render gate (`admin_portal` / `admin_login`), canonicalizes strictly to `/admin`, and never renders `ClientDashboardView` or client navigation during loading, errors, or consecutive `F5` reloads.
  - Updated `authedFetch` to scope tokens by portal/path and emit `vyuhox:session_expired` **only** when an `Authorization` header was sent and the backend explicitly returned `TOKEN_EXPIRED`, `TOKEN_INVALID`, or `AUTH_REQUIRED`. Added `api.request`/`get`/`post`/`put`/`patch`/`delete` helpers, routed raw `fetch()` calls through `authedFetch`, replaced blocking `alert()` dialogs with a global `vyuhox:toast` banner (`notifyToast`), and added deterministic Socket.IO listener/connection cleanup.
- [x] **Anti-Misleading UI, Honest Telemetry, Dynamic Price Book & Provider Scope (`PricingPage.jsx`, `ConnectChannelsModal.jsx`, `ClientDashboardView.jsx`, `SettingsWalletView.jsx`, `SuperAdminSidebar.jsx`, `SuperAdminTopBar.jsx`, `MediaAiVaultPanel.jsx`, public pages)**
  - Wired `PricingPage.jsx` to live `GET /api/public/pricing` (dual INR + 18% GST / Razorpay vs USD / Stripe), wired `ConnectChannelsModal.jsx` to real `IntegrationConfig` endpoints, eliminated unverified `SOC2 Type II` claims, legacy agent names (`Sophia Sterling`), hardcoded FX multipliers (`* 83`), fake green badges (`OAUTH READY`, `Autopilot: ON`), and scoped `/admin` provider vaults exclusively to `Gemini`, `OpenAI`, `Anthropic`, `fal.ai`, `Firecrawl`, `Jina Reader`, `Crawl4AI`, `Outscraper`, `Apollo`, `Apify`, and `BounceBan`.
- [x] **Atomic Concurrent Upsert Fix & End-to-End Verification (`socialRoutes.js`, `strategyRoutes.js`, `scripts/e2e-browser-audit.mjs`, `tests/wp08d2-portal-isolation-honest-ui-e2e.test.js`, `docs/e2e-qa-report.md`)**
  - Eliminated concurrent empty-workspace `E11000` HTTP `500` race conditions on `/api/social/integrations/status`, `/api/social/config/:workspaceId`, `/api/strategy/brand-voice/:workspaceId`, and `/api/strategy/visual-brand-kit/:workspaceId`. Verified `9/9` Chrome CDP E2E assertions with `0` console/page/HTTP/DOM/overflow errors and `121/121` passing assertions across all 6 regression suites.

### WP-08D-1: Zero-Trust Backend Security, Auth Hygiene, Atomic Wallet & Sanjaya Hardening — COMPLETED
- [x] **Zero-Trust Route, RBAC, IDOR & Socket.IO Hardening (`security.js`, `auth.js`, `server.js`, all routes)**
  - Enforced `authMiddleware` + `verifyWorkspaceAccess` / `requireSuperAdmin` across `integrationRoutes.js`, `supportRoutes.js`, `seoToolsRoutes.js`, `visualRoutes.js`, `workspaceRoutes.js`, and `calendarRoutes.js`.
  - Eliminated cross-tenant fallback in `authRoutes.js` (`/login`, `/me`) and scoped IDOR queries by `{ _id, workspaceId }` across CRM, Inbox, Ads, Social, Voice, DNC, Evolution, and Visual routes.
  - Added global `noSqlInjectionGuard`, `escapeRegExp` ReDoS defense, `stripMassAssignmentFields`, sanitized `globalErrorHandler`, `configureSocketServer(io)` (`joinWorkspace` / `join_workspace`), and expanded SSRF redirect/IPv6 defenses via `LiveSeoCrawlerService.safeFetch`.
- [x] **Cryptographic Webhooks & Atomic Conditional Wallet (`webhookRoutes.js`, `PaymentWebhookService.js`, `WalletLedgerService.js`)**
  - Enforced constant-time `X-Hub-Signature-256` verification on Meta/WhatsApp/Ads webhooks, removed non-test fallback secrets in `PaymentWebhookService`, and implemented atomic conditional `Wallet.findOneAndUpdate({ workspaceId, balanceUSD: { $gte } }, { $inc })` debits.
- [x] **Sanjaya Sovereign OS Overhaul, Cron Isolation & Route Parity (`SanjayaVoiceCommander.js`, `sanjayaRoutes.js`, `cron/*.js`)**
  - Added 4-second `(workspaceId, threadId, normalizedCommand)` voice command deduplication, stopped canned intent hijacking, added `sanitizeSanjayaResponse` enforcing canonical 6-agent roster, clean text (zero JSON key leaks / model-latency banners), and strict regional currency lock.
  - Added `/api/webhooks/whatsapp` and `/api/voice/webhook` parity routes and isolated per-item cron loops. Verified via `tests/wp08d1-backend-security-sanjaya-hardening.test.js` (`8/8 PASS`) and full 16-suite sequential matrix (`319/319 PASS`).

### WP-08B: Flagship Omnichannel Engine, 4-Platform Ads & Holographic OS — COMPLETED
- [x] **Wiring `OnboardingWizard.jsx` Cleanly into `App.jsx` & Router Navigation (`App.jsx`, `ClientDashboardView.jsx`, `SettingsWalletView.jsx`)**
  - Resolved WP-08A route wiring gap by cleanly mounting `OnboardingWizard.jsx` on `activeTab === 'onboarding' || activeTab === 'onboarding-wizard'`.
  - Wired **"Run 6-Stage Deep Onboarding / Brochure / Voice Interview"** buttons directly from both the Executive Dashboard Launchpad and Settings -> `Strategy & Onboarding` sub-tab (`initialSubTab="strategy"`).
  - Smooth return flow upon completion updating the client's existing single workspace in place with 1:1 business lock.
- [x] **True Omnichannel Messaging Engine (`WhatsAppService.js`, `InstagramMessengerService.js`, `messagingRoutes.js`, `webhookRoutes.js`, `Conversation.js`, `Lead.js`, `OmnichannelInbox.jsx`)**
  - **Meta Graph API `v26.0` Upgrade:** Upgraded literal endpoints from expired `v19.0` to `v26.0` across WhatsApp Cloud API, Meta Marketing API, and Conversion Tracking Service (CAPI).
  - **Real WhatsApp Cloud API Templates:** Rewrote `WhatsAppService.sendTemplate` with honest `{ sent: false, code: 'WHATSAPP_PROVIDER_NOT_CONNECTED' }` when unlinked; supports `MARKETING`, `UTILITY`, and `AUTHENTICATION`.
  - **72-Hour Click-to-WhatsApp Ad (CTWA) Free Messaging Window:** Extends `Conversation` schema with `ctwaWindowExpiresAt`, `ctwaClickId`, `referralSource`, and `channel` enum. Auto-opens 72-hour free messaging window alongside 24-hour service window on inbound referral webhooks.
  - **Instagram DM & Facebook Messenger Unified Connectors (`InstagramMessengerService.js`):** Live Meta Messaging API `v26.0` connector for `instagram_dm` and `facebook_messenger` with honest `CHANNEL_NOT_CONNECTED`.
  - **Meta 2026 Business-Bot Human Escalation:** Automated detection of human-handoff requests across English, Telugu, Hindi, Hinglish, Tinglish (`"talk to human"`, `"real person"`, `"agent"`, `"human tho matladali"`, `"agent se baat"`) setting `conv.takenOverByHuman = true` and `conv.humanTakeover = true`, immediately pausing AI SDR auto-replies.
  - **Universal Multilingual Opt-Out & Auto-Stop-On-Reply:** Detects multilingual opt-out keywords (`STOP`, `UNSUBSCRIBE`, `aapandi`, `band karo`) setting `Lead.dnc = true`, `Lead.optedOut = true`, and pulls lead from active `DripSequence` records. Automatically stops pending drips whenever lead replies on ANY channel.
  - **India DPDP Act 2023 + TRAI DLT Consent Provenance:** Added explicit `consent` object on `Lead` with `DNCComplianceService.validateConsent` distinguishing `MARKETING` vs `UTILITY` dispatches.
  - **Option A Omnichannel Inbox Upgrade:** Multi-channel filter pills (All, WhatsApp, Instagram DM, Facebook Messenger, Email, SMS, Voice), live 24h / 72h window badges, and 1-click `Take Over / Resume AI` button.
- [x] **Zero-Hardcode 4-Platform Paid Ads Engine (`AdPayloadSchemaValidator.js`, `MetaMarketingService.js`, `GoogleAdsService.js`, `LinkedInAdsService.js`, `SnapchatAdsService.js`, `adsRoutes.js`, `AdsManager.jsx`)**
  - **Pre-Flight Platform Schema Validator (`AdPayloadSchemaValidator.js`):** Pure schema engine validating payloads before saving or API calls:
    * *Meta (`v26.0`):* Hierarchy Campaign -> Ad Set -> Ad; 6 ODAX objectives; rejects deprecated Oct 2026 placements (`instagram_explore_feed`, `messenger_stories`, `poll_ad`).
    * *Google Ads (`v26.2`):* Hierarchy Campaign -> Ad Group / Asset Group -> Ad; types `SEARCH`, `PERFORMANCE_MAX`, `DEMAND_GEN`, `SHOPPING`, `VIDEO`, `DISPLAY`; validates RSA bounds (headlines <= 30 chars, min 3; descriptions <= 90 chars, min 2).
    * *LinkedIn Ads (`202610`):* Campaign Group -> Campaign -> Creative; objectives `BRAND_AWARENESS`, `WEBSITE_VISITS`, `ENGAGEMENT`, `VIDEO_VIEWS`, `LEAD_GENERATION`, `WEBSITE_CONVERSIONS`; formats `THOUGHT_LEADER_AD`, `SINGLE_IMAGE`, `VIDEO`, `CAROUSEL`, `DOCUMENT_AD`, `LEAD_GEN_FORM`.
    * *Snapchat Ads (`v1`):* Campaign -> Ad Squad -> Ad; 5 consolidated objectives (`AWARENESS_AND_ENGAGEMENT`, `TRAFFIC`, `LEADS`, `APP_PROMOTION`, `SALES`); formats `SPONSORED_SNAP`, `SINGLE_IMAGE_9_16`, `SINGLE_VIDEO_9_16`, etc.
    * *Regional Budget Floor:* Strictly enforces ₹500 for `INR` and $5 for `USD`.
  - **Real Live Ad Drivers:** Permanently deleted `GOOGLE_ADS_SIMULATION_DRIVER`. Implemented real REST API `v26.2` in `GoogleAdsService.js`, LinkedIn Ads in `LinkedInAdsService.js`, Snapchat Ads in `SnapchatAdsService.js`, and upgraded `MetaMarketingService.js` to `v26.0`. All return honest `NOT_CONNECTED` codes when keys/tokens are missing.
  - **Validation Route & UI:** Added `POST /api/ads/validate-payload` with workspace isolation; upgraded `AdsManager.jsx` with 4-platform switcher, live schema status pill, and LinkedIn/Snapchat card previews.
- [x] **7-Hub Calm Sovereign Executive Navigation (`Sidebar.jsx`, `App.jsx`)**
  - Consolidated 16 flat sidebar items into strictly 7 sovereign executive hubs:
    1. **Command HQ** (`command`): Executive Dashboard, Sanjaya War-Room, AI Company HQ, Agent Store
    2. **Pipeline & CRM** (`pipeline`): Lead Radar, Omnichannel Inbox, Voice Studio (Maya)
    3. **Revenue Playbooks** (`revenue`): 6 Autonomous Revenue Playbooks, Calendar & Bookings, Verified Review Authority
    4. **Creative Studio** (`creative`): AI Visual Studio, Motion Reel Canvas, Visual Brand Kit
    5. **Paid Growth** (`ads`): 4-Platform Ads Manager (Meta, Google, LinkedIn, Snapchat)
    6. **Organic SEO & AEO** (`seo-aeo`): Live Technical Crawler, LLM AEO Schemas, /llms.txt
    7. **Settings & Governance** (`settings`): Carrier Integrations, Deliverability & DLT Compliance, Compute Wallet & Strategy
  - Zero deleted features; `LEGACY_TAB_TO_HUB` exported from `App.jsx` maps all legacy routes backwards-compatibly.
- [x] **Liquid-Glass Holographic Generative UI Sanjaya OS (`SanjayaVoiceCommander.jsx`, `SanjayaVoiceCommander.js`, `index.css`)**
  - **Liquid-Glass Token:** `.vy-liquid-glass` class with `backdrop-filter: blur(20px) saturate(145%)`, specular gold highlight `rgba(236, 201, 134, 0.22)`, and deep obsidian carbon elevation.
  - **Streaming Trajectory & Generative UI:** Emits live Socket.IO `sanjaya:trajectory` events; synthesizes structured `generativeUi` payloads (`LEAD_CARDS_DECK`, `CAMPAIGN_CONFIGURATOR`, `PLAYBOOK_STATUS_BOARD`, `MEDIA_STUDIO_PREVIEW`) strictly in native workspace currency.
  - **3rd Holographic Voice Mode:** Added `Holographic Voice` toggle hiding chat bubbles and displaying central 3D `DivyaDrishtiCore3D`, live floating subtitle ribbon, step-by-step streaming trajectory rail, and interactive Generative UI cards.
- [x] **Automated Regression Guardrail:** Test suite `tests/wp08b-omnichannel-4platform-ads-holographic-os.test.js` passing 100% across all 6 core pillars. Updated `tests/wp04-5d-zero-hardcode-guardrail.test.js` asserting 0 occurrences of `GOOGLE_ADS_SIMULATION_DRIVER` and Meta `v19.0` (48/48 tests passing).

### WP-08A: First-10-Minute Customer Experience, Deep Crawler, 4-Pass Strategy Brain, Waterfall Leads & Dual Regional Price Book — COMPLETED
- [x] **Super Admin Central Crawler & Lead Enrichment Vault (`PlatformConfig.js`, `CrawlerEnrichmentVaultService.js`, `adminMediaRoutes.js`, `CrawlerEnrichmentVaultPanel.jsx`)**
  - Built encrypted provider vault supporting Deep JS Crawlers (`Firecrawl`, `Jina Reader`, `Crawl4AI Endpoint`) and Waterfall Enrichment (`Outscraper`, `Apollo`, `Apify`, `BounceBan`).
  - Strict AES-256-GCM symmetric encryption for all API keys, with masked key output (`fc_l...cdef`) and zero plaintext leakage.
  - Interactive Provider Cards in Super Admin Dashboard with individual live test ping buttons (`POST /api/admin/crawler-vault/test-provider`).
  - Zero-Key Client Inheritance Law: all tenant workspaces automatically inherit centralized Super Admin crawler and enrichment keys.
- [x] **Super Admin Interactive Dual Regional Price Book UI Editor (`PlatformConfig.js`, `adminMediaRoutes.js`, `DualRegionalPriceBookEditor.jsx`, `SuperAdminDashboard.jsx`)**
  - Side-by-side / tabbed interactive price book editor under `/admin` -> `Billing & Regional Price Books` tab (`finops`).
  - Independent **India (INR ₹ • Razorpay)** and **Global (USD $ • Stripe)** configuration:
    * Editable carrier and AI unit rates (`verifiedLead`, `voiceMinute`, `whatsappMsg`, `aiImage`, `aiVideo`, `aiVoiceover`).
    * Editable wallet top-up packs and subscription tier pricing.
    * India 18% GST Exclusive / Inclusive toggle with instant reactive calculation and MongoDB persistence (`PUT /api/admin/regional-pricing`).
- [x] **Stage 1 — Pre-Signup Live AI Growth Diagnosis on Public Homepage (`publicRoutes.js`, `HomePage.jsx`, `ClientAuthPage.jsx`)**
  - Public rate-limited endpoint `POST /api/public/instant-diagnosis` with SSRF validation via `LiveSeoCrawlerService.validateUrlSsrf`.
  - Fast live homepage crawl extracting real business name, logo/favicon, brand hex colors, and 3 genuine conversion/SEO/AEO blind spots detected on live HTML (missing JSON-LD schema, lack of sub-60s mobile CTA, weak meta description/H1).
  - Live LLM-generated high-converting outreach angle (honest `LLM_UNAVAILABLE` fallback).
  - Option A Sovereign Glass input bar in `HomePage.jsx` hero with live Executive Preview Card and primary Burnished Gold CTA carrying `?url=...` into `/signup` (`ClientAuthPage.jsx`) with automatic brand name seeding.
- [x] **Stage 2 — 3-Layer Deep Multi-Page & JS SPA Crawler + Visual Brand Kit Auto-Extraction (`ScannerService.js`)**
  - **Layer 1:** 10-page crawl priority engine parsing `sitemap.xml` and nav links, ranking high-signal commercial pages (`/`, `/pricing`, `/services`, `/products`, `/about`, `/case-studies`, `/reviews`, `/testimonials`, `/faq`, `/contact`).
  - **Layer 2:** JS SPA fallback via `Jina Reader` / `Firecrawl` scrape APIs when visible text is thin (<350 chars) or hits a 403/JS shell.
  - **Automatic Brand Kit Extraction:** Extracts favicon, logo, CSS brand colors, Google Fonts, and product images into `BusinessBrain.visualBrandKit` and persists extracted logos as `WorkspaceAsset` records.
- [x] **Stage 3 & 4 — No-Website Onboarding & 4-Pass Evidence-Backed Strategy Brain (`ScannerService.js`, `strategyRoutes.js`, `OnboardingWizard.jsx`)**
  - **PDF Brochure Upload:** Server-side zero-dependency PDF text stream extractor (`PdfTextExtractor.js`) decoding `/FlateDecode` streams with zlib and parsing BT...ET text blocks (`POST /api/strategy/onboard-brochure`).
  - **Sanjaya 4-Question Interview:** Structured onboarding for businesses without websites (`POST /api/strategy/onboard-interview`).
  - **Strict 1:1 Workspace Invariant:** Both alternative onboarding pathways update the client's existing single workspace in place with 0 duplicate workspaces.
  - **Socket.IO Assembly Theater:** Real-time workspace-scoped progress telemetry (`onboarding:stage` 1-5).
  - **4-Pass Strategy Pipeline:**
    * *Pass 1:* Commercial Reality & Unit Economics (exact native `INR ₹` or `USD $` pricing).
    * *Pass 2:* 360° Buyer Psychology & ICP Matrix (3 buyer personas with job titles, keywords, pain points, objection scripts).
    * *Pass 3:* Ruthless Revenue & Conversion Leak Audit (ranked gaps with concrete fix instructions).
    * *Pass 4:* Executable 30-60-90 Day Battle Plan (wiring presets for Sarah, Ethan, Playbooks, Maya).
  - **60-Second Founder Calibration:** Quick confirmation modal locking ground truth overrides in `BusinessBrain.founderCalibration` (`PUT /api/strategy/calibrate`).
- [x] **Stage 5 & 6 — First-5-Minute Guided Launchpad & Self-Learning Weekly Boardroom Flywheel (`ClientDashboardView.jsx`, `BoardroomFlywheelService.js`)**
  - Sleek collapsible 4-Card Sovereign Launchpad in `ClientDashboardView.jsx` guiding newly onboarded workspaces through Brand Kit confirmation, Creative Studio jump, Lead Search launch, and 60s Speed-to-Lead activation.
  - Self-Learning Weekly Boardroom Brief (`BoardroomFlywheelService.js` + `GET /api/strategy/weekly-brief`) aggregating genuine MongoDB metrics (closed revenue in native currency, verified review ratings, call objections from `CallLog`, lead reply rates) and writing verified facts into `BusinessBrain.liveMarketProof`.
- [x] **Part 2 — High-Accuracy Waterfall Lead Engine & Pre-Debit Quality Gate (`LeadScraperService.js`, `LeadFinder.jsx`, `Lead.js`)**
  - Email classification into `DIRECT_CORPORATE`, `GENERIC_ROLE`, `DISPOSABLE`, and `INVALID`.
  - Phone normalization strictly into E.164 standard (`+91...` for IN, `+1...` for US).
  - LinkedIn profile URL extraction from HTML and enriched data.
  - Pre-Debit Quality Gate: candidates with ICP score < 45 are discarded before MongoDB persistence and before wallet debits occur.
  - Option A Quality Gate toggle in `LeadFinder.jsx` with direct corporate filter and verified profile badges.

### WP-07: Autonomous Revenue Playbooks, Regional Quotes & Payment Bridge, Verified Review Local Authority, 24/7 Voice Receptionist & Zero-Hardcoded-UI Option A Sweep — COMPLETED
- [x] **Zero Hardcoded UI & Single Source of Truth Brand Tokens (`client/src/theme/sovereignTokens.js` & `client/src/index.css`)**
  - Created canonical `SOVEREIGN_TOKENS` mapping all UI primitives directly to CSS variables (`--vy-*`).
  - Styled all base inputs, textareas, selects with dark background (`#0C0C0F`), alabaster typography (`#F4F1EA`), and gold focus rings (`rgba(218, 174, 98, 0.42)`).
  - WebKit autofill override preventing white browser autofill boxes (`-webkit-box-shadow: 0 0 0 1000px #0C0C0F inset !important`).
  - Standardized tabular numerals, borders, and hover states on all tables and data views.
  - Native 2026 CSS Scroll-Driven Animations (`animation-timeline: view()`) and View Transitions (`::view-transition-old/new(root)`).
  - 100% eradication of legacy indigo, purple, violet, cyan, sky, blue, and teal hexes/RGBAs across all 46 modified files under `client/src/`.
  - Zero uncompiled Tailwind utility classes enforced by permanent automated CI guardrail (`tests/wp04-5d-zero-hardcode-guardrail.test.js`).
- [x] **Next-Gen 2026 GPU VFX & Motion Primitives (`client/src/components/visuals/`)**
  - `SovereignShaderBackdrop.jsx`: Zero-dependency raw WebGL2 GLSL fragment shader rendering silky dark carbon fluid waves with subtle molten-gold Fresnel ribbons, pointer parallax, SSR fallback, `IntersectionObserver` off-screen pause, visibilityState tab pause, and DPR clamping.
  - `MagneticButton.jsx`: Physics-based cursor magnetism (bounded 4px pull) with smooth spring return and `prefers-reduced-motion` safety.
  - Pure CSS/inline rebuilding of `ViewTabsBar.jsx` and `AnimatedFlowDiagram.jsx` eliminating uncompiled Tailwind dependencies.
- [x] **Autonomous Revenue Playbook Engine (`AutonomousPlaybookEngine.js`, `playbookRoutes.js`, `RevenuePlaybookConfig.js`, `PlaybookExecutionLog.js`)**
  - Implemented 6 autonomous revenue playbooks: `speedToLead` (<60s WhatsApp/SMS engagement), `missedCallTextBack` (<15s auto-recovery), `quoteFollowUp` (+24h/+72h status nudges), `customerReEngagement` (dormant customer reactivation), `reviewAutomation` (NPS/CSAT + Google/Trustpilot link), and `inboundVoiceReceptionist` (24/7 AI Receptionist).
  - Autonomy levels L1 to L5: L1 manual approval, L2 pre-approved templates, L3 supervised autonomy, L4 full autonomous with kill-switch, L5 adaptive autonomous optimization.
  - Automatic DNC/opt-out checking, kill switch halts, deduplication / idempotency keys, and tenant isolation.
  - REST API mounted at `/api/playbooks` with status toggles, run triggers, batch processing, execution logs, and analytics.
  - Background scheduler cron: `src/cron/playbookSchedulerCron.js` running every 5 minutes.
- [x] **Native Regional Quotes & Payment-Link Bridge (`QuotePaymentBridgeService.js`, `Quote.js`, `playbookRoutes.js`)**
  - Regional currency lock: India (`IN`) -> `INR ₹` with mandatory 18% GST and Razorpay payment links; Global (`GLOBAL`) -> `USD $` with Stripe checkout sessions.
  - Line items breakdown, tax computation, discount application, expiration dates, and immutable financial records.
  - Dynamic payment URL generation via mock/live payment gateways with tenant fencing.
- [x] **Verified Review-to-SEO/AEO Local Authority Bridge (`VerifiedReview.js`, `playbookRoutes.js`, `SeoAeoStudio.jsx`)**
  - Collects customer reviews with verification badges, ratings (1-5 stars), sentiment analysis, and external review URLs.
  - Auto-compiles verified reviews into schema.org `AggregateRating` JSON-LD snippet for SEO and LLM citation indexing (`llms.txt`).
  - Added Local Authority & Aggregate Rating telemetry card to `SeoAeoStudio.jsx`.
- [x] **24/7 Inbound AI Voice Receptionist (Maya) with Atomic Calendar Booking (`InboundVoiceReceptionistService.js`, `VoiceStudio.jsx`)**
  - Context-grounded conversation turns powered by `UniversalBusinessContext` and `LlmGatewayService`.
  - Intent classification for booking inquiries, pricing questions, business hours, and human escalation.
  - Atomic double-booking prevention checking overlapping appointments with tenant isolation.
  - Interactive multi-turn receptionist simulator and live booking telemetry tab added to `VoiceStudio.jsx`.
- [x] **Revenue Playbooks Studio Client View (`RevenuePlaybooksStudio.jsx`)**
  - 4-tab executive control center: Playbooks & Autonomy, Quotes & Payment Bridge, Execution Logs & Approvals, Verified Reviews & Local Authority SEO.
  - Integrated into main navigation sidebar and router at `/app/playbooks`.

### WP-06.5: Sovereign Brand Identity (Option A), 3D Visual Architecture, Sanjaya Sovereign OS, 1:1 Business Lock & Dual Regional Price Books — COMPLETED
- [x] **Option A Sovereign Carbon & Burnished Gold Brand System (`client/src/index.css`)**
  - Canonical dark palette: Sovereign Carbon (`#09090B`), Deep Surface (`#111114`), Elevated Obsidian (`#18181D`), Border Hairline (`rgba(244, 241, 234, 0.08)`).
  - Sovereign Accents: Burnished Gold (`#DAAE62`), Champagne High-Gold (`#ECC986`), Alabaster (`#F4F1EA`), Emerald Green (`#22C58B`), Crimson Danger (`#E5484D`).
  - Ambient radial glow gradient in `body` and unified token classes across all client and admin surfaces.
- [x] **Flagship 3D & Spatial Visual Component Architecture (`client/src/components/visuals/`)**
  - **Zero External 3D Library Law:** 100% pure HTML5 Canvas 2D and procedural SVG math without Three.js / WebGL / CSS fake cards.
  - Implemented 11 production-grade visual components:
    * `VyuhaFormation3D.jsx`: Procedural 3D orbital battle-formation wireframe rings with pulsing energy nodes.
    * `GlobalPresenceGlobe3D.jsx`: Interactive rotating dotted wireframe globe with live geo-pins and photon arcs.
    * `DivyaDrishtiCore3D.jsx`: Sanjaya core orb HUD with 4 live states (`idle`, `listening`, `thinking`, `executing`).
    * `SpotlightCard.jsx`: Cursor-reactive card container with dynamic radial gold border sheen and 3D tilt.
    * `AmbientGoldGrid.jsx`: Spatial coordinate grid with drifting gold particle embers.
    * `AnimatedCounter.jsx`: Rolling odometer counter in JetBrains Mono / tabular-nums with cubic ease-out.
    * `GrowthRadarChart.jsx`: 6-axis SVG radar chart mapping multi-dimensional workspace performance.
    * `ActivityHeatmap.jsx`: 12-week execution heatmap showing daily autonomous activity intensity.
    * `RadialScoreRing.jsx`: SVG radial progress gauge with dual gradient rings.
    * `ConversionFunnelGraphic.jsx`: Tapered lead progression funnel with real drop-off visualization.
    * `DemographicsBreakdownCard.jsx`: Donut chart with horizontal breakdown bars computed from real data.
  - Strict SSR/Node safety (`typeof window !== 'undefined'`) verified across all 11 components.
- [x] **Strict 1:1 Client-to-Business Lock & Single Workspace Architecture (`Workspace.js`, `workspaceRoutes.js`, `authRoutes.js`, `TopBar.jsx`)**
  - Non-superadmin clients are strictly bound to ONE workspace. Second workspace creation attempts are rejected with HTTP 403 `SINGLE_WORKSPACE_LIMIT_REACHED`.
  - Added MongoDB partial unique index: `workspaceSchema.index({ ownerId: 1 }, { unique: true, partialFilterExpression: { ownerRole: 'client', ownerId: { $type: 'objectId' } } })`.
  - Client TopBar removes workspace switcher dropdown and replaces it with permanent **Active Business Badge** displaying business name, regional jurisdiction badge (`IN • ₹` or `GLOBAL • $`), and live status dot.
- [x] **Strict Regional Currency & Dual Price Books (`Workspace.js`, `PlatformConfig.js`, `workspaceRoutes.js`, `publicRoutes.js`, `adminMediaRoutes.js`)**
  - Enforces strict regional currency lock: India (`IN`) = INR (₹) exclusively via Razorpay (18% GST); Global (`GLOBAL`) = USD ($) exclusively via Stripe.
  - Client attempts to mutate `currency`, `billingRegion`, or `paymentGateway` are rejected with HTTP 403 `REGION_CURRENCY_LOCKED`.
  - Super Admin regional override endpoint: `PUT /api/admin/workspaces/:id/billing-region` with audit logging.
  - Public regional pricing endpoint: `GET /api/public/pricing?country=IN` vs `?country=US` returning independent price books with plans, top-up packs, and carrier rates.
  - Removed client-side currency switcher toggle; wallet balances display strictly in the workspace's native currency.
- [x] **Sanjaya Sovereign OS Upgrade & Proactive Executive Brief (`sanjayaRoutes.js`, `UniversalBusinessContext.js`, `SanjayaVoiceCommander.js`, `SanjayaVoiceCommander.jsx`)**
  - Added `GET /api/sanjaya/proactive-brief` inspecting aging leads (>48h), active ad campaigns, latest SEO audit score, wallet runway in native currency, and pending approvals.
  - Integrated `DivyaDrishtiCore3D` orb into Sanjaya commander HUD reacting dynamically to voice/text states.
  - Rendered horizontal Proactive Executive Brief Strip with priority tags and 1-click execution actions.
  - Injected strict regional currency law and native wallet runway directly into co-founder prompt context.
- [x] **Public & Auth Pages Sovereign Transformation**
  - `HomePage.jsx`: Embedded `VyuhaFormation3D` hero visual and `GlobalPresenceGlobe3D` interactive sovereignty section.
  - `SanjayaWorkforcePage.jsx`: Embedded `DivyaDrishtiCore3D` in voice engine showcase.
  - `PricingPage.jsx`: Added regional price book toggle (`India • ₹ / Razorpay` vs `Global • $ / Stripe`).
  - `ClientAuthPage.jsx`: Added regional billing selector (`IN • ₹` vs `GLOBAL • $`) with 1:1 business lock notice.
  - `SuperAdminDashboard.jsx`: Embedded `DemographicsBreakdownCard` and `GlobalPresenceGlobe3D`; added Regional Billing Jurisdiction and Regional Override action in Tenant Slide-Over Inspector.

---

### WP-05.5B + WP-UI.3: Flagship AI Creative Studio & Executive Multi-View Obsidian UI Overhaul — COMPLETED
- [x] **Backend Media Hooks & Creative Director / Sanjaya Wiring (`CreativeDirectorAgent.js`, `SanjayaVoiceCommander.js`)**
  - Integrated `MediaGatewayService.generateImage` and `generateVideoReel` into `CreativeDirectorAgent.js` to produce authentic AI ad visuals with honest `mediaStatus`.
  - Added `GENERATE_MEDIA` intent classification and execution in `SanjayaVoiceCommander.js` returning structured `generatedAssets` arrays containing asset IDs, CDN URLs, provider information, aspect ratios, and art director specs.
  - Provided ergonomic instance and static helpers (`generateCreativesForWorkspace`, `analyzeCreativeStrategy`, `classifyIntent`).
- [x] **Client Media & Visual API Gateway Layer (`client/src/services/api.js`)**
  - Implemented 11 dedicated API helpers with bearer auth: `getAdminMediaConfig`, `updateAdminMediaConfig`, `testAdminMediaProvider`, `getVisualBrandKit`, `updateVisualBrandKit`, `generateVisualImage`, `generateVisualVideo`, `generateVoiceover`, `getCanvaTemplates`, `autofillCanvaTemplate`, `getWorkspaceAssets`, and `generateSeoAuditMedia`.
- [x] **Executive Obsidian Design Tokens & Visual Telemetry Primitives (`index.css`, `SparklineChart.jsx`, `AnimatedFlowDiagram.jsx`, `ViewTabsBar.jsx`)**
  - Upgraded `client/src/index.css` with Midnight Obsidian tokens (`#06080D` canvas, `#0D1119` surface, `#141A26` elevated), electric violet/indigo/cyan accents, and motion keyframes (`pulseGlow`, `beamMove`).
  - Created `SparklineChart.jsx` SVG component generating smooth cubic Bézier paths with interactive hover tooltips and colored gradient areas.
  - Created `AnimatedFlowDiagram.jsx` interactive SVG canvas visualizing the autonomous agent workflow loop with pulsing nodes and energy beams.
  - Created `ViewTabsBar.jsx` segmented tab controller with icon safety and responsive badge pill counts.
- [x] **Canva-Style Layered Canvas Designer (`client/src/components/media/LayeredCanvasDesigner.jsx`)**
  - Interactive HTML5 `<canvas>` compositor with drag-and-drop layer management (background, logo, badge, headline, subtext, call-to-action).
  - Multi-aspect ratio preset switching (`1:1` Square, `4:5` Portrait, `9:16` Story/Reel, `16:9` Landscape/Display).
  - Integrated Canva Connect template autofill, live text editing, font styling, color pickers, and client-side PNG export via `canvas.toDataURL()`.
- [x] **Google Flow–Style Multi-Scene Motion Reel Studio (`client/src/components/media/MotionReelStudio.jsx`)**
  - Multi-scene reel compositor supporting up to 5 visual keyframe scenes with Ken Burns pan/zoom canvas animation.
  - Synced voiceover audio playback with kinetic bottom captions and scene progress bars.
  - **Zero-Host-FFmpeg Law Compliance:** 100% in-browser video export via HTML5 `canvas.captureStream(30)` + Web Audio API + browser `MediaRecorder` (`video/webm;codecs=vp9`) with direct `.webm` download. Real cloud MP4 playback supported when cloud video provider key is configured.
- [x] **Workspace Media Library Picker (`client/src/components/media/WorkspaceMediaPicker.jsx`)**
  - `SlideOverDrawer` component connected to `GET /api/assets/workspace` with type filters (`ALL`, `IMAGE`, `VIDEO`, `AUDIO`, `CANVAS`), search, and thumbnail grid.
  - Built-in Quick AI Generation modal and file upload capabilities for seamless cross-module asset insertion.
- [x] **Visual Brand Kit Settings UI (`client/src/views/SettingsWalletView.jsx`)**
  - Added "Visual Brand Kit" tab allowing workspace owners to customize brand logo URL with live preview, 5-color palette pickers (primary, secondary, accent, dark neutral, light neutral), font pairings, photography style, and `doNotShow` negative exclusions.
- [x] **Super Admin Media AI Vault Panel (`MediaAiVaultPanel.jsx`, `SuperAdminTopBar.jsx`, `SuperAdminSidebar.jsx`, `SuperAdminDashboard.jsx`)**
  - Dedicated `media_vault` management panel with 12 provider vault cards, masked key inputs, model selectors, live "Test Ping" latency buttons, and task routing summary.
  - Persistent System Topology Pulse Bar on `SuperAdminTopBar.jsx` displaying real-time Express API health, primary LLM status, 12 Media AI engines, active tenants, and pre-paid pool status.
- [x] **4-View Executive Client Dashboard (`ClientDashboardView.jsx` & `DashboardView.jsx`)**
  - Interactive view switcher (`overview`, `pipeline`, `agents`, `velocity`) via `ViewTabsBar`:
    * *Overview:* Telemetry banner, 4 KPI cards with SVG `SparklineChart`, 6-agent status strip, Briefing Card & Brain Status.
    * *Pipeline & Revenue Flow:* Multi-stage sales funnel flow, Action Center / Hot Leads, Interested Prospects CRM table, and estimated pipeline value.
    * *Autonomous Agents:* Embedded `AnimatedFlowDiagram`, real-time execution stream, and automated activity log.
    * *Velocity, Media & SEO:* Recent `WorkspaceAsset` media gallery, Paid Ads ROAS & fatigue self-healing velocity, and SEO technical crawl readiness score.
- [x] **Cross-Module Creative Studio Wiring & Zero React Crash Safety**
  - `SocialStudio.jsx`: Added "Layered Canvas Studio" tab and "Media Library" asset selector.
  - `AdsManager.jsx`: Added "+ Choose from Media Library" button invoking `WorkspaceMediaPicker`.
  - `SeoAeoStudio.jsx`: Added "Generate og:image & ImageObject" button calling `api.generateSeoAuditMedia` with live visual preview.
  - `OmnichannelInbox.jsx`: Added "Attach Media" button calling `WorkspaceMediaPicker` to insert asset URL into compose text.
  - `SanjayaVoiceCommander.jsx`: Wired `generatedAssets` to render inline media previews (images, video player, audio player).
  - Verified 100% Lucide icon rendering safety via `renderSafeIcon` across all newly created and modified components.

---

## 2. Detailed Deliverables Breakdown

### WP-05.5A: Multi-Provider AI Media Engine, Visual Brand Kit & Zero-Hardcode Media Architecture — COMPLETED
- [x] **Super Admin Media AI Control Plane & Dynamic Configuration Service (`MediaConfigService.js`, `PlatformConfig.js`, `adminMediaRoutes.js`)**
  - Extended `PlatformConfig.mediaConfig` to support 12 creative providers (`gemini`, `openai`, `fal`, `recraft`, `ideogram`, `runway`, `kling`, `heygen`, `luma`, `replicate`, `elevenlabs`, `canva`).
  - Implemented AES-256-GCM encryption at rest with 60-second in-memory caching and immediate atomic invalidation on update.
  - Zero-Plaintext Sanitization: API keys are masked (`••••` / `...`) for Super Admin console, with fallback to `.env` keys.
  - Role-based access control: `GET/PUT /api/admin/media-config` and `POST /api/admin/media-config/test-provider` strictly protected with `authMiddleware` + `requireSuperAdmin` (401 unauthenticated, 403 non-superadmin).
- [x] **Visual Brand Kit inside BusinessBrain & Workspace Asset Upgrades (`BusinessBrain.js`, `WorkspaceAsset.js`, `strategyRoutes.js`)**
  - Extended `BusinessBrain.visualBrandKit` with primary/secondary/accent colors, background style, typography style, visual mood, photography style, reference asset IDs, and `doNotShow` exclusions.
  - Authenticated workspace endpoints: `GET /api/strategy/visual-brand-kit/:workspaceId` and `PUT /api/strategy/visual-brand-kit/:workspaceId` enforcing multi-tenant isolation (`verifyWorkspaceAccess`).
  - Injected `visualBrandKit` into `UniversalBusinessContext.js` for both raw intelligence and LLM prompt formatting (`=== VISUAL BRAND KIT & CREATIVE DNA ===`).
  - Upgraded `WorkspaceAsset.js` with `providerUsed`, `modelUsed`, `mediaTaskType`, `generationPrompt`, `artDirectorSpec`, `aspectRatio`, `linkedModule`, `linkedEntityId`, `durationSeconds`, and `durabilityStatus: 'PERSISTED' | 'PERMANENT'`.
- [x] **Unified Multi-Provider AI Media Engine (`MediaGatewayService.js`)**
  - Stage 1 AI Art Director (`directVisualBrief`): Synthesizes precision photographic/vector specifications, camera/lighting instructions, negative prompts, composition safe zones, and overlay copy grounded in workspace brand intelligence.
  - Stage 2 Multi-Provider Image Generation: Routes across Gemini, OpenAI, Fal.ai, Recraft, Ideogram, and Replicate with durable filesystem persistence and MongoDB `WorkspaceAsset` records.
  - Stage 3 Studio Voiceover: Direct synthesis of natural studio voiceover audio via Gemini Native TTS (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` generating real 330KB+ WAV audio) and ElevenLabs.
  - Stage 4 Multi-Scene Video Reels: Directs multi-scene commercial reels via Runway Dev API / cloud video providers or bespoke AI keyframes + TTS voiceover packages (`MOTION_REEL_PACKAGE`).
  - Zero-Silent-Fallback Law: Honest reporting on provider outages (`MEDIA_PROVIDER_UNAVAILABLE`) with ZERO fake CSS boxes or canned stock photo returns.
- [x] **Canva Connect Enterprise Integration (`CanvaConnectService.js`)**
  - Brand template discovery via Canva Connect REST API (`listBrandTemplates`).
  - Automated autofill and high-resolution export to durable `WorkspaceAsset` records (`autofillBrandTemplate`).
  - Graceful handling of unconfigured credentials with structured `AWAITING_CANVA_OAUTH` status without crashing.
- [x] **Total Purge of Hardcoded Stock Photos, Fake CSS boxes, and Deprecated Endpoints**
  - Purged Unsplash stock arrays (`photo-1519741497674`, `photo-1511499767150`) from `CommercialVisualSynthesizer.js`.
  - Purged `B_ROLL_PRESETS` and Unsplash video URLs from `VideoRenderer.js` and `socialRoutes.js`.
  - Replaced retired `imagen-3.0-generate-002` with modern `gemini-3.1-flash-image` across billing, visual gateways, and UI.
  - Cleaned hardcoded `8K Photorealistic 3D Render` from `SocialStudio.jsx`.
  - Added permanent CI guardrail checks 1.18–1.23 in `tests/wp04-5d-zero-hardcode-guardrail.test.js` (35/35 PASS) banning stock URLs and deprecated model strings.
- [x] **Cross-Module Wiring & Asset Ingestion**
  - Wired `visualRoutes.js` (`POST /generate-image`, `POST /generate-video`, `POST /generate-voiceover`, `POST /reroll`, `GET /canva/templates`, `POST /canva/autofill`).
  - Wired `assetRoutes.js` (`GET /api/assets/workspace` with type and module filtering + pagination).
  - Wired `seoToolsRoutes.js` (`POST /api/seo/audits/:auditId/generate-media` generating durable 16:9 `og:image` and embedding `ImageObject` schema).
  - Wired `AdSelfHealingService.js` to autonomously generate fresh visual creatives via `MediaGatewayService` on audience fatigue.
  - Wired `CampaignOrchestratorService.js` to stage campaigns with optional visual creative generation.

### WP-05.1: Public Website Crash Fix, Offline Fallback Purge, 360° Real-World Office Co-Founder & Media Engine Architecture Audit — COMPLETED
- [x] **Public Website React Crash Fix & Automated React Runtime Render Verification (`renderSafeIcon.jsx`, `tests/wp05-1-react-runtime-render.test.js`)**
  - Resolved `Objects are not valid as a React child (found: object with keys {$$typeof, render})` across public pages and shared UI primitives.
  - Built universal `renderSafeIcon(icon, props)` handling Lucide forwardRef icon objects, functional components, and instantiated JSX elements.
  - Integrated across `Button.jsx`, `KpiCard.jsx`, `EmptyState.jsx`, `DataTableShell.jsx`, `PublicLayout.jsx`, and all public pages (`HomePage.jsx`, `PlatformPage.jsx`, `AboutPage.jsx`, `SecurityPage.jsx`).
  - Added automated test suite `tests/wp05-1-react-runtime-render.test.js` (17/17 PASS) verifying Lucide rendering, UI primitives, HTTP 200 on all 10 public routes, and SSR markup of all 9 public pages without React child errors.
- [x] **100% Zero-Hardcode Purge of Offline Fallback Templates & Business-Agnostic Isolation (`SanjayaVoiceCommander.js`)**
  - Purged `synthesizeDynamicMultilingualReply` (304 lines of hardcoded canned responses) and robotic military jargon (`battlefield`, `Commander`, `What maneuver would you like to execute`).
  - Purged any remnants of single-client assumptions (zero mentions of `"Toran Invites"` across production code).
  - Extended CI guardrail `tests/wp04-5d-zero-hardcode-guardrail.test.js` (29/29 PASS) with checks 1.12–1.17 to permanently prevent offline fallback templates.
- [x] **Sanjaya 360° Real-World Office Co-Founder Brain & Natural Multilingual Conversations**
  - Hardened Co-Founder system instructions to function as an authentic peer co-founder with turn-by-turn memory (`history`), natural human paragraphs, and zero unsolicited multi-agent boilerplate dumps.
  - Native support for Indic languages and dialects (pure Telugu, Tinglish, Hindi, Hinglish, Tamil, etc.) with automatic preservation of conversational tone and zero keyword hijacking.
  - Dynamic live LLM creative brainstorming: delivers concrete marketing hooks, reel concepts (e.g., Phonk beats + visual storyboard), and founder outreach playbooks.
  - Robust JSON extraction in `generateLiveLlmCofounderResponse`: safely handles arbitrary nested objects, markdown fences, and prevents `[object Object]` stringification and runtime crashes.
- [x] **Cockpit UI Bug Fixes**
  - Fixed Bug 1: Eliminated `[object Object]` in starter prompt chips in `SanjayaVoiceCommander.jsx`.
  - Fixed Bug 2: Replaced frozen autonomy pill text with dynamic level text (`L1` to `L5 • Full Autonomous`) in `SanjayaVoiceCommander.jsx`.
  - Fixed Bug 3: Replaced synthetic `20.0k` views with honest MongoDB view counts (0 when unpublished) in `SocialStudio.jsx` and `socialRoutes.js`.
- [x] **World-Class Multi-Provider Media Architecture Audit (`docs/media-engine-audit.md`)**
  - Exhaustive 8-section report cataloging 10 existing media tools across VYUHOX, Keep/Upgrade/Remove matrix, creative studios, cross-module linking, dependencies, key status (ZERO secrets printed), live Gemini media models, and enterprise persistence strategy for WP-05.5.
- [x] **Live Express HTTP Proof & Verification Matrix**
  - 4-turn live HTTP proof against `http://localhost:5000` with live Gemini LLM connectivity verified:
    * Turn 1 (Telugu): 200 OK, `liveLlm: true`, `gemini-3.5-flash-lite`, 2674ms latency.
    * Turn 2 (Follow-up): 200 OK, conversationally deepens Turn 1 advice with zero boilerplate.
    * Turn 3 (Creative Brainstorming): 200 OK, Phonk reel concept + visual storyboard + LinkedIn hook in authentic Telugu.
    * Turn 4 (`GET /api/sanjaya/welcome`): 200 OK, 4 dynamic starter chips with Object Risk: `false`.
  - 100% green regression test matrix (269 / 269 tests across 17 test suites).
  - Clean client production build (Vite 2.98s, 0 errors).
  - Dev daemons healthy (Express 5000, Vite 5173, MongoDB test replica set 27018).

- [x] **SSRF-Hardened Live Technical Website & AEO Crawler (`LiveSeoCrawlerService.js`)**
  - Live technical crawler inspecting public HTTP/HTTPS URLs with strict SSRF guardrail.
  - DNS resolution and private network blocking for `localhost`, `127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16` (AWS metadata `169.254.169.254`), `0.0.0.0`, `.local`, `.internal`, `.lan`, `.arpa`.
  - Manual redirect loop inspecting each redirect hop against SSRF guardrail before following.
  - HTML analysis with `cheerio`: `<title>`, meta description, canonical, viewport, OpenGraph, Twitter card, `h1`/`h2`, image `alt` ratio, internal/external links, word count, existing JSON-LD types.
  - Auxiliary checks for `/robots.txt` (AI bots `GPTBot`, `Google-Extended`, `PerplexityBot`, `ClaudeBot`), `/sitemap.xml`, and `/llms.txt`.
  - Deterministic 0–100 technical score calculation with structured `issues[]` (`CRITICAL`, `WARNING`, `PASS` + evidence).
- [x] **100% Live LLM AEO & Schema Generator (`AeoIntelligenceService.js`)**
  - Routes through `LlmGatewayService.execute({ workspaceId, module: 'seoAeo', tier: 'deep', jsonResponse: true })` with 100% Zero-Key Client Inheritance.
  - Grounded strictly in crawl metrics + `UniversalBusinessContext` (Living Dossier, Brand Voice & Proof Library).
  - Synthesizes AEO citation readiness score, entity gap diagnosis, unanswered buyer questions, and search engine breakdown (ChatGPT Search, Gemini Live, Perplexity AI, Claude).
  - Generates copy-ready, valid JSON-LD schemas (`Organization`/`LocalBusiness`, `FAQPage`, `Service`/`Product`).
  - Generates Markdown `/llms.txt` ready to deploy at domain root.
  - Generates topical content clusters with conversational AI questions, LinkedIn carousel hooks, and Meta/WhatsApp ad copy.
  - Zero-Silent-Fallback Law: Returns honest `{ liveLlm: false, code: 'LLM_UNAVAILABLE' }` on LLM outage without touching or fabricating static templates.
- [x] **Persisted Audit History & 1-Click Multi-Channel Campaign Handoff (`SeoAuditReport.js`, `seoToolsRoutes.js`)**
  - Multi-tenant `SeoAuditReport` model storing full crawl metrics, technical issues, AEO intelligence, JSON-LD schemas, `/llms.txt`, content clusters, and LLM telemetry.
  - Authenticated endpoints with strict multi-tenant isolation:
    * `POST /api/seo/audit`: Executes live crawl + LLM AEO synthesis, persists report, returns 201 Created.
    * `GET /api/seo/audits/:workspaceId`: Lists workspace-scoped audit history.
    * `POST /api/seo/audits/:auditId/generate-cluster-campaign`: 1-click handoff creating real `DRAFT` records in MongoDB (`SocialPost`, `AdCampaign`, `AdCreative`) with `requiresClientPermission: true` and `isApprovedByClient: false`.
  - Preserved all public free link-magnet tools intact (`/spam-checker`, `/icp-calculator`, `/dns-lookup`).
- [x] **Flagship Obsidian SEO & AEO Studio UI (`client/src/pages/SeoAeoStudio.jsx`)**
  - Replaces legacy SEO hub with executive Obsidian design system (`#06080D` canvas, `#0D1119` cards, `#141A26` elevated).
  - Live Crawl Command Bar with URL input, crawl trigger, and inline `⚡ Ask Sanjaya` contextual trigger.
  - Executive KPI strip (`Technical Score`, `AEO Readiness`, `AI Bot Access`, `Crawl TTFB`).
  - 4 Studio Tabs:
    * `Technical Audit`: Issues breakdown (`CRITICAL`, `WARNING`, `PASS`), meta tags, headings, images, auxiliary files.
    * `AEO Readiness & /llms.txt`: Readiness diagnosis, entity gaps, buyer questions, search engine visibility, copy/download `/llms.txt`.
    * `JSON-LD Schema Pack`: Copy-ready JSON-LD schemas (`Organization`, `FAQPage`, `Service`) with syntax formatting and 1-click clipboard copy.
    * `Content Clusters & History`: Topical clusters with 1-click "Draft Multi-Channel Campaign" action and audit history table.
- [x] **Comprehensive Verification & Regression Suite (`tests/wp06-seo-aeo-studio.test.js`)**
  - 17/17 tests passing 100% green across 6 sections: SSRF guardrails, deterministic technical signals, multi-tenant isolation, live LLM AEO generation, 1-click campaign handoff, and full end-to-end audit execution.

### WP-05: Jarvis Boss Mode & AI-Native CRM Integration — COMPLETED
- [x] **Active Screen Context Awareness (`uiContext`) Across Client App & Sanjaya**
  - Added structured live `uiContext` state in `App.jsx` (`{ activeTab, selectedLeadId, selectedCampaignId, selectedThreadId, selectedCallId, viewLabel }`) synchronized with current route and active drawer/modal selections.
  - Piped `uiContext` seamlessly through `SanjayaVoiceCommander.jsx`, `TacticalCommandDock.jsx`, and `POST /api/sanjaya/command`.
  - Implemented `SanjayaVoiceCommander.resolveUiContextDetails` with strict `{ _id, workspaceId }` multi-tenant containment (foreign leads/campaigns/threads belong to another workspace return `null` and are strictly ignored).
  - Injected active screen context into `systemInstruction` in `generateLiveLlmCofounderResponse` and into `parseIntentWithAi` so referring to "this lead", "this campaign", or "diagnose this" acts directly on the record on screen.
  - Added an active screen context chip in `SanjayaVoiceCommander` header (`Screen: <viewLabel>`).
- [x] **Inline `⚡ Ask Sanjaya` Contextual Triggers Across Revenue Modules**
  - Global `vyuhox:ask-sanjaya` event protocol carrying `{ prompt, uiContext, autoSend }`.
  - Added inline trigger in `LeadFinder.jsx` on every lead row (`⚡ Ask Sanjaya` to analyze lead and recommend outreach strategy).
  - Added inline trigger in `AdsManager.jsx` on every campaign card (`⚡ Ask Sanjaya` to diagnose performance and recommend optimization moves).
  - Added inline trigger in `OmnichannelInbox.jsx` in thread header (`⚡ Ask Sanjaya` to review conversation and recommend ideal response/objection counter).
  - Added inline trigger in `SocialStudio.jsx` on every post card (`⚡ Ask Sanjaya` to critique and optimize social hook/engagement).
- [x] **Brand Voice & Proof Library Inside `BusinessBrain`**
  - Extended `BusinessBrain` schema with `brandVoiceAndProof` (`toneStyle`, `doRules`, `bannedWords`, `proofPoints`, `coreOffersAndPricing`, `commonObjections`, `updatedAt`).
  - Added authenticated endpoints `GET /api/strategy/brand-voice/:workspaceId` and `PUT /api/strategy/brand-voice/:workspaceId` enforcing strict 401/403 access control.
  - Added 4th sub-tab "Brand Voice & Proof Library" in `SettingsWalletView.jsx` with Obsidian-styled editor for tone, writing mandates, banned clichés, verified proof metrics, core offers, and objection counter-playbooks.
  - Integrated into `UniversalBusinessContext.getCompleteIntelligence` and formatted comprehensive `=== BRAND VOICE & PROOF LIBRARY ===` block in `formatIntelligenceForPrompt`.
  - Propagated automatically into `CoFounderIntelligenceService`, `AiOutreachDrafter`, `PromptContentAgent`, and `SentimentClassifier`.
- [x] **One-Brief Multi-Channel Campaign Orchestrator**
  - Created `src/services/ai/CampaignOrchestratorService.js` and authenticated `POST /api/sanjaya/one-brief-campaign`.
  - Synthesizes 3 Social Studio drafts (Reel, Carousel, Thread), 1 Paid Ads draft (Meta campaign + creative), and CRM outreach sequence (WhatsApp + Email) via `LlmGatewayService` (`tier: 'deep'`).
  - Saves real `DRAFT` / `AWAITING_CLIENT_APPROVAL` records in MongoDB (`SocialPost`, `AdCampaign`, `AdCreative`) with `isApprovedByClient: false` and `requiresClientPermission: true` (zero unauthorized spend).
  - Wired Sanjaya intent `'ONE_BRIEF_CAMPAIGN'` to automatically trigger this service.
  - Honest `LLM_UNAVAILABLE` (HTTP 503) error handling on upstream outage (zero hardcoded fallbacks).
- [x] **Live LLM Deal & Objection Coaching**
  - Added authenticated `POST /api/leads/:id/ai-coach` in `src/routes/leadRoutes.js` with strict cross-tenant 401/403 security.
  - Evaluates lead dossier, interaction history (calls & messages), and workspace `brandVoiceAndProof` via `LlmGatewayService` (`module: 'crmOutreach'`, `tier: 'balanced'`).
  - Returns structured `dealHealth`, `winSignals`, `riskFlags`, `likelyObjections`, `recommendedNextStep`, `tailoredWhatsAppDraft`, `tailoredEmailDraft`, and `llmTelemetry`.
  - Integrated `SlideOverDrawer` in `LeadFinder.jsx` with Deal Health pill, 2-column signals/risks, 1-click copy buttons, and "⚡ Ask Sanjaya to Execute" trigger.
  - Honest `LLM_UNAVAILABLE` (HTTP 503) error handling on upstream outage.
- [x] **Verification & Test Suite**
  - Created comprehensive test suite `tests/wp05-jarvis-boss-mode-crm.test.js` (15/15 PASS, 100% GREEN).
  - Executed full 8-suite regression matrix (124/124 PASS, 100% GREEN).
  - Validated live real-key smoke test (`scripts/smoke_test_llm.js`) with zero printed secrets.
  - Rebuilt client application (`npm --prefix client run build`) cleanly in 3.72s with zero errors.

### WP-UI.2: Client Workspace & Super Admin Obsidian Design Overhaul — COMPLETED
- [x] **Expanded Shared App-Shell UI Primitives (`client/src/components/ui/*`)**
  - `KpiCard.jsx`: Obsidian `#0D1119` card with specular hairline top highlight, JetBrains Mono tabular numeric display, subtext, trend badge, and optional action slot.
  - `PageHeader.jsx`: Plus Jakarta Sans display typography, breadcrumbs navigation, status pill badge, and action toolbar.
  - `DataTableShell.jsx`: Hairline-bordered executive data container, sticky header, tabular-nums column alignment, pagination footer, and integrated empty state slot.
  - `EmptyState.jsx`: Subdued circular icon container, title, description, and primary CTA.
  - `SlideOverDrawer.jsx`: Backdrop blur, slide-in transition, sticky header with close button, and scrollable body.
  - `StatusPill.jsx`: 6 variants (`success`, `warning`, `error`, `info`, `indigo`, `neutral`), optional pulsing live dot, and compact padding.
- [x] **Client Workspace Shell Overhaul (`Sidebar.jsx`, `TopBar.jsx`, `App.jsx`)**
  - `Sidebar.jsx`: 4 structured sections (`COMMAND`, `REVENUE ENGINE`, `GROWTH & MEDIA`, `OPERATIONS`), persisted desktop collapse/expand toggle in `localStorage.getItem('vyuhox_sidebar_collapsed')` (64px icon rail vs 240px expanded navigation), dynamic wallet chip with real exchange rate (zero `83.5`), and mobile slide-over drawer backdrop.
  - `TopBar.jsx`: Dynamic module breadcrumbs, workspace switcher dropdown with status badge, live cluster socket indicator, ⌘K search omnibar, `⚡ Ask Sanjaya` quick launcher, 5-level autonomy badge (`L1`–`L5`), dynamic currency toggle (`USD`/`INR`), tabular numeric wallet balance chip with 1-click Top-Up, and profile menu.
  - `App.jsx`: Wired props to `TopBar` and `Sidebar`, integrated modal handlers, and connected `ai-software-org` tab to render `<AISoftwareOrganization />`.
- [x] **Client Cockpit Dashboards Overhaul (`DashboardView.jsx`, `ClientDashboardView.jsx`)**
  - Upgraded both overview dashboards to Obsidian design system with `PageHeader`, `KpiCard` responsive grids, `SurfaceCard`, `DataTableShell`, `EmptyState`, and tabular numeric metrics.
  - Purged all legacy `Outfit` font occurrences in favor of `var(--font-display, "Plus Jakarta Sans", sans-serif)` and `var(--font-mono, "JetBrains Mono", monospace)`.
- [x] **Settings & FinOps Wallet Overhaul (`SettingsWalletView.jsx`)**
  - Replaced legacy layout with 3 tabs (`Growth Wallet & Ledger`, `Channel Integrations`, `Workspace & Autonomy`).
  - Read-only "VYUHOX Managed AI Engine: Active (Zero-Key Enterprise Gateway)" card (zero client API key inputs).
  - Wholesale carrier rate cards and searchable transaction ledger with tabular numerals.
- [x] **Super Admin Console Overhaul (`SuperAdminDashboard.jsx`, `SuperAdminTopBar.jsx`)**
  - Restructured navigation into 5 enterprise tabs (`Overview & FinOps`, `AI LLM Control Plane`, `Workspaces & Tenants`, `Billing & FX Rates`, `Security & Audit Logs`).
  - Polished the **AI LLM Control Plane** panel: 2-column provider vault cards with `StatusPill` (`Configured • DB`, `Configured • ENV`, `Unconfigured`), masked keys, inline "Fetch Models" and "Test Ping" latency pills, tier routing cards (`Fast`, `Balanced`, `Deep`), failover cascade orderer, per-module override matrix table, and FinOps token/latency telemetry stream.
  - Purged all 9 occurrences of legacy `Outfit` typography from carrier credit cards.
- [x] **Core Client Modules Obsidian Alignment (`LeadFinder.jsx`, `AdsManager.jsx`, `VoiceStudio.jsx`, `AISoftwareOrganization.jsx`)**
  - Obsidian `#06080D` / `#0D1119` backgrounds, hairline borders, and `Plus Jakarta Sans` / `Inter` / `JetBrains Mono` typography with 0 leftover `Outfit` fonts.
- [x] **App-Shell Polish (`client/src/index.css`)**
  - Custom obsidian scrollbars, accessible focus rings, smooth drawer/panel transitions, and `.tabular-nums` formatting.

### WP-04.5D: Total Platform Zero-Hardcode Purge, Evolution Multi-Tenancy & Permanent CI Guardrail — COMPLETED
- [x] **Platform-Wide Zero-Hardcode Purge Across All Modules**
  - Purged static 4-button `getDefaultRecommendedActions` fallback array from `SanjayaVoiceCommander.js` (dynamic 100% LLM-driven actions or `[]`).
  - Propagated true upstream `provider` and measured `latencyMs` through `LlmGatewayService` into `llmTelemetry` (eliminated `'gateway'` and `100` placeholders).
  - Purged static copy fallbacks in `ScannerService.js`, `AiOutreachDrafter.js`, `PromptContentAgent.js`, `CreativeDirectorAgent.js`, `dailyBriefingJob.js`, `SentimentClassifier.js`, `CumulativeContextService.js`, and `seoToolsRoutes.js` (all strictly return or throw `code: 'LLM_UNAVAILABLE'` with `liveLlm: false`).
  - Purged hardcoded `83.5` from all client UI components (`App.jsx`, `SuperAdminTopBar.jsx`, `AddFundsModal.jsx`, `PublicLayout.jsx`, `HomePage.jsx`, `PlatformPage.jsx`, `PricingPage.jsx`, `SanjayaWorkforcePage.jsx`, `SolutionsPage.jsx`, `Sidebar.jsx`, `TopBar.jsx`, `AdsManager.jsx`, `LandingPage.jsx`, `LeadFinder.jsx`, `SuperAdminDashboard.jsx`, `ClientDashboardView.jsx`, `SettingsWalletView.jsx`).
  - Purged `'2,840'`, `2840`, and static mock activity arrays from `DashboardView.jsx` and `ClientDashboardView.jsx` (honest zero/empty states on fresh workspaces).
  - Purged `"Namaskaram Commander"`, `"chief battlefield strategist"`, `"Alexander Rivers"`, `"celestial voice commander"`, `"synthesized your daily executive overview"`, and `"CYCLE-2026-001"`.
- [x] **WP-04.6 Evolution Multi-Tenancy & Software Organization Hardening**
  - Protected all routes in `src/routes/evolutionRoutes.js` with `authMiddleware` and `verifyWorkspaceAccess()` (HTTP 401 unauthenticated, HTTP 403 cross-tenant).
  - Added indexed `workspaceId` to all 8 Evolution schemas (`EvolutionProject`, `EvolutionCycle`, `EvolutionDocument`, `DigitalTwin`, `ExecutiveCouncilSession`, `EvolutionTask`, `DefectRecord`, `AgentMessage`).
  - Scoped all cycle creation to dynamic workspace-scoped IDs: `CYCLE-${wsSuffix}-${timestamp}`.
  - Added 19 authenticated Evolution API helpers to `client/src/services/api.js` and refactored `AISoftwareOrganization.jsx` to eliminate all unauthenticated raw `fetch` calls.
- [x] **Permanent Automated CI Guardrail (`tests/wp04-5d-zero-hardcode-guardrail.test.js`)**
  - Static AST and file content scanner asserting 0 occurrences of all 11 banned strings across production files.
  - Integration tests verifying Evolution multi-tenancy (401, 403, 200, dynamic cycle IDs), real LLM telemetry, dynamic action pills, and zero-silent-fallback errors.
- [x] **Full 15-Suite Platform Regression Verification (170/170 PASS)**
  - All 15 milestone test suites executed sequentially via `node --test --test-concurrency=1` with 170 passing tests, 0 failures, and clean code 0 exit.
  - Live Atlas smoke test (`scripts/smoke_test_llm.js`) verified with `provider: "gemini"`, `latencyMs: 2156ms`, and dynamic `recommendedActions: []`.
  - Frontend production build (`npm --prefix client run build`) verified with 0 errors.

### WP-04.5C: Platform-Wide Zero-Hardcode AI Law & Auto-Training Living Co-Founder Brain — COMPLETED
- [x] **Platform-Wide Zero-Hardcode AI Law Enforced**
  - All deterministic code owns strictly factual telemetry (MongoDB balances, lead counts, timestamps, cryptographic tokens, spend limits, UI chrome).
  - Centralized `LlmGatewayService` owns 100% of conversational replies, greetings, strategic recommendations, playbook rationale, outreach scripts, ad angles, and objection handling.
  - Silent fallbacks permanently eliminated: if LLM fails or is degraded, explicit diagnostic telemetry (`liveLlm: false`) is returned.
- [x] **Auto-Training Living Business Dossier & Co-Founder Memory (`BusinessBrain.js`, `CoFounderIntelligenceService.js`)**
  - Added schemas for `cofounderDossier`, `cofounderMemory` (decisions, learned facts, open priorities), and `recommendedPlaybooks` (the 6 core archetypes).
  - Created `CoFounderIntelligenceService` with PhD/MNC executive rigor:
    * `ensureBusinessDossier`: auto-trains Living Business Dossier on first interaction or scan.
    * `upgradeBusinessKnowledge`: non-blocking background knowledge extraction and permanent memory compounding.
    * `buildCoFounderContextPrompt`: compiles dossier, memory, playbooks, and database telemetry into a dense, bounded context block.
- [x] **Dynamic LLM Welcome & Contextual Starter Prompts (`sanjayaRoutes.js`, `SanjayaVoiceCommander.jsx`)**
  - Added authenticated `GET /api/sanjaya/welcome` endpoint with 100% dynamic greeting generation and context-specific starter prompts.
  - Wired frontend `SanjayaVoiceCommander.jsx` to fetch welcome dynamically, replacing all static greetings.
  - Added live AI proof chip (`⚡ <model> • <latencyMs>ms`) and amber offline banner if degraded.
- [x] **True Any-Language Multilingual Intelligence & Garbled Audio Safety Gate**
  - Replaced legacy robotic battlefield boilerplate (`"Namaskaram Commander!"`) with peer-to-peer founder phrasing in authentic Tinglish, Hinglish, Indic scripts, and English.
  - Added strict confidence and garbled-audio safety gate (`CLARIFY_AUDIO`): suppresses corrupted, fragmented, or highly repetitive audio tokens, returning zero-action clarification with zero wallet debit.
  - Added phonetic normalizations for `Sandhya` -> `Sanjaya` and `V-Hoaks` / `we ho` -> `VYUHOX`.
- [x] **Live LLM Model Auto-Healing & Real-Key Smoke Test Verification**
  - Diagnosed deprecated Gemini models (`2.5-flash`, `2.5-pro`, `1.5-flash` returning HTTP 404).
  - Auto-healed global defaults to verified models: `gemini-3.1-flash-lite` (fast) and `gemini-3.5-flash-lite` (balanced/deep).
  - Executed live real-key smoke test (`scripts/smoke_test_llm.js`) on Prompt A (Tinglish), Prompt B (Garbled audio), and Prompt C (Co-Founder Playbooks) with 100% verified live LLM generation.
- [x] **Platform-Wide Zero-Hardcode Audit & WP-07 Playbook Map**
  - Generated comprehensive audit documentation in `docs/zero-hardcode-platform-audit.md`.
  - Defined architecture and schema integration for the 6 Core Autonomous Revenue Playbooks.

### WP-UI.1: Unified Executive Design System & 9-Page Public SaaS Website — COMPLETED
- [x] **Executive Design Tokens & Typographic Scale (`client/index.html`, `client/src/index.css`)**
  - Integrated `Plus Jakarta Sans`, `Inter`, and `JetBrains Mono` Google fonts.
  - Added executive obsidian dark surface tokens (`--surface-obsidian: #06080D`, `--surface-base: #0D1119`, `--surface-elevated: #141A26`, `--surface-overlay: #1B2232`), hairline borders, and restrained electric indigo accents.
  - Added responsive navigation breakpoints (`.hidden-on-mobile`, `.show-on-mobile`).
- [x] **Shared Reusable Executive UI Primitives (`client/src/components/ui/*`)**
  - `Button.jsx`: Multi-variant (`primary`, `secondary`, `outline`, `ghost`, `emerald`, `amber`), multi-size, loading and icon slots.
  - `Badge.jsx`: Pill badge with optional pulsing status indicator dot.
  - `SectionHeader.jsx`: Linear/Stripe style section header with gradient title highlight.
  - `SurfaceCard.jsx`: Obsidian dark surface card with specular hairline top highlight, hover lift, and glow.
  - `SeoHead.jsx`: Dynamic per-route `<title>`, `<meta name="description">`, canonical URL, and JSON-LD schema.
  - `PublicLayout.jsx`: Sticky frosted mega-navbar with Platform dropdown, mobile drawer, USD/INR switcher synced to live `exchangeRate`, and enterprise 5-column footer.
- [x] **9 Flagship Public Pages (`client/src/pages/public/*`)**
  - `HomePage.jsx` (`/`): Multi-agent command showcase, 6-pillar bento grid, 6-tool vs VYUHOX comparison, interactive savings calculator.
  - `PlatformPage.jsx` (`/platform`): Deep dive into the 6 pillars (Waterfall Scraper, AI CRM, Social Studio, Paid Ads, Maya Voice Closer, SEO/AEO) with jump anchors.
  - `SanjayaWorkforcePage.jsx` (`/sanjaya`, `/agents`): Multilingual voice showcase, 8-executive C-Suite roster, and 5-Level Autonomy Governance slider.
  - `SolutionsPage.jsx` (`/solutions`): 5 vertical playbooks (B2B SaaS, Growth Agencies, Clinics, D2C, High-Ticket Services) and free link magnets.
  - `PricingPage.jsx` (`/pricing`): Dynamic USD/INR toggle, 4 plans, Zero-Key Managed AI Engine highlight, pay-as-you-go rates, interactive estimator, and FAQ.
  - `SecurityPage.jsx` (`/security`): 6 security pillars, workspace isolation, double-entry ledger, sub-100ms hardware kill switch.
  - `AboutPage.jsx` (`/about`): Vision, Sanjaya origin, and "Zero-Hardcode AI" engineering philosophy.
  - `ContactPage.jsx` (`/contact`): Split-layout enterprise demo & inquiry form with validation, direct channels, and SLA guarantee.
  - `LegalPage.jsx` (`/privacy`, `/terms`): Privacy Policy & Terms of Service with sticky tab switcher.
- [x] **Clean SPA Routing & Backward Compatibility (`client/src/App.jsx`, `client/src/pages/LandingPage.jsx`)**
  - Mapped all public routes in `getViewFromLocation()` and `renderPublicPage()`.
  - Re-exported `HomePage` and `PublicLayout` in `LandingPage.jsx` to prevent breaking existing imports.
  - Verified 100% dynamic `exchangeRate` from `/api/wallet/exchange-rate` (zero hardcoded 83.5 literals in calculations).

### WP-01: Financial Security Foundation — COMPLETED
- [x] **CA-01: Order Validation (`PaymentWebhookService.js`)**
  - Strict cross-field validation of `orderId`, `workspaceId`, `currency`, and `amount` against `PaymentOrder` before credit.
  - Rejection of expired, cancelled, or mismatched payment orders with HTTP 400.
- [x] **CA-02: Credential Sanitization (`PaymentWebhookService.js` & `authRoutes.js`)**
  - Removal of cleartext passwords and secrets from webhook JSON responses.
  - Implementation of single-use setup tokens with bcrypt hashing (`User.setupTokenHash`).
  - Resend setup link endpoint with anti-enumeration protection and 60-second rate limiting.
- [x] **CA-03: Provider-Scoped Idempotency (`PaymentEvent.js`)**
  - Compound unique index on `{ gateway: 1, gatewayEventId: 1 }`.
  - Elimination of cross-provider collision vulnerabilities while guaranteeing event replay deduplication.
- [x] **CA-04: Atomic Ledger Transactions (`WalletLedgerService.js`)**
  - ACID MongoDB session transactions for all credits and debits.
  - Internal transaction management with rollback on failure, eliminating orphaned ledger or wallet state.

### WP-02.0: Sanjaya Security & Tenant Containment — COMPLETED
- [x] Workspace IDOR elimination across `sanjayaRoutes.js` and `aiCompanyRoutes.js`.
- [x] Strict server-side `req.workspaceId` binding via `verifyWorkspaceAccess`.
- [x] Rejection of cross-tenant nested workspace injection in action authorization cards (HTTP 403).

### WP-02.0.1 / WP-02.0.1-R: Sanjaya Execution Idempotency & Crash Recovery — COMPLETED
- [x] **Idempotency Key Normalization & Compound Partial Unique Index (`SanjayaAction.js`)**
  - Schema setter and pre-save hook converting empty/whitespace keys to `undefined` and `$unset`.
  - Compound partial unique index `{ workspaceId: 1, idempotencyKey: 1 }` filtered by `{ idempotencyKey: { $type: "string", $gt: "" } }`.
  - Safe migration script `scripts/migrations/wp02_idempotency_fix.js` executed.
- [x] **Retention and TTL Segregation (`SanjayaAction.js`)**
  - Staging proposals governed by 7-day TTL index `idx_sanjayaaction_expiresAt_ttl`.
  - Settled/completed actions permanently retained via `$unset: { expiresAt: '' }`.
- [x] **Crash Recovery & Fencing Tokens (`SanjayaVoiceCommander.js`)**
  - Monotonic `fencingToken`, UUID `claimToken`, and 5-minute `leaseExpiresAt`.
  - Checkpoint tracking: `STAGED` $\rightarrow$ `CLAIMED` $\rightarrow$ `DEBIT_COMMITTED` $\rightarrow$ `DISPATCHING_SCRAPER` $\rightarrow$ `WORK_COMPLETED` / `WORK_FAILED` $\rightarrow$ `SETTLED`.
  - Heartbeat renewal endpoint `POST /api/sanjaya/heartbeat`.
  - Recovery worker `SanjayaVoiceCommander.recoverStrandedActions` with 3-way classification:
    1. Confirmed completion $\rightarrow$ `SETTLED` + fair billing refund.
    2. Confirmed failure $\rightarrow$ `FAILED` + single compensating refund (`REF-SNJ-SCR-...`).
    3. Uncertain outcome $\rightarrow$ `RECONCILIATION_REQUIRED`.
  - Admin reconciliation resolver `SanjayaVoiceCommander.resolveReconciliationAction`.
- [x] **Fair Billing & Test Isolation (`LeadScraperService.js` & `LlmGatewayService.js`)**
  - Automatic prorated refunds for partial lead discovery ($0.15/lead unfulfilled).
  - 100% compensating refund on zero lead discovery or scraper failure.
  - Hard environment guard preventing test mocks from executing outside `vyuhox_test`.

### Sanjaya and AI Foundation — COMPLETED
* Persistent Conversations & Business Memory: COMPLETED
* React UI Session & Approval Wiring: COMPLETED
- [x] **Persistent Conversations & Memory Models (`SanjayaSession.js` & `SanjayaTurn.js`)**
  - Multi-turn conversation persistence tied to workspace and user context.
  - Chronological turn index and token accounting.
- [x] **Context Grounding & Multi-Turn Gateway (`UniversalBusinessContext.js` & `LlmGatewayService.js`)**
  - Dynamic company branding, GTM strategy, value proposition, and competitor context compiled into system instructions.
  - Multi-turn dialogue history array supported across Gemini, OpenAI, Groq, and DeepSeek.
- [x] **React UI Session Continuity & Action Approval (`SanjayaVoiceCommander.jsx` & `api.js`)**
  - Session ID lifecycle tracking across voice and text commands.
  - Financial authorization card preservation and display in chat stream.
  - 1-click `handleAuthorizeAction` with idempotency key injection and double-click neutralization.

### Sanjaya Jarvis Multi-Agent Task Executor — COMPLETED
* Jarvis AI Co-Founder & Universal Platform Mastery: COMPLETED
* Multi-Agent Task Orchestration & Execution Receipts: COMPLETED
- [x] **Universal Platform Mastery & Persona (`SanjayaVoiceCommander.js`)**
  - Omniscient Divya-Drishti persona with end-to-end understanding of VYUHOX architecture (1 User = 1 Dashboard = 1 Dedicated Business).
  - Autonomous guidance tailored to current onboarding state.
- [x] **Real Database Task Execution Across Specialist Agents (`SanjayaVoiceCommander.js`)**
  - `COMPLETE_ONBOARDING` (Chloe Vance CS): Configures `Workspace`, synthesizes `GtmStrategy`, initializes `BusinessBrain`, logs activity to `AgentActivityLog`.
  - `CREATE_SOCIAL_POST` (Ethan CMO): Synthesizes copy & hashtags, physically saves `SocialPost` draft into MongoDB, logs activity.
  - `CREATE_AD_CAMPAIGN` (Ethan CMO & Marcus CFO): Creates `AdCampaign` with daily budget in MongoDB under financial governance, logs activity.
  - `AUDIT_AND_QUALIFY_LEADS` (Sarah SDR): Audits, scores, and qualifies `Lead` records in database, flags high-intent opportunities for Maya's queue.
  - `EXECUTE_GROWTH_PLAN` (Alexander Vance CEO): Multi-agent orchestration across all 6 agents (Alexander, Ethan, Sarah, Maya, Marcus, Chloe), logs executive coordination.
  - `GOVERNANCE_CONTROL` (Marcus CFO & Sanjaya): Dynamically configures workspace autonomy levels (Level 1 to 5).
  - Staged financial directives (`LEAD_DISCOVERY`) continue generating financial authorization cards with debit previews.
- [x] **Jarvis Execution Receipts & React UI HUD (`SanjayaVoiceCommander.jsx`)**
  - Returns structured `executedTask` receipt with agent role badge, task title, summary, artifact ID, and metric tags.
  - Glassmorphic **⚡ JARVIS EXECUTION RECEIPT** HUD rendered in dialogue feed with 1-click `Open in Dashboard →` navigation.
  - Dynamic proactive greeting and onboarding-aware quick command chips powered by `GET /api/sanjaya/suggestions`.

### Sanjaya Ambient OS & Human Co-Founder Strategist — COMPLETED
* Strategic Advisory & Disambiguation Engine: COMPLETED
* Ambient Tactical Command Dock & Live Voice Orb: COMPLETED
* Non-Blocking Co-Pilot Side HUD & Dynamic Recommended Actions: COMPLETED
* Resilient DOM-Extracted Strategy Synthesizer Fallback: COMPLETED
- [x] **Strategic Advisory & Disambiguation Engine (`SanjayaVoiceCommander.js`)**
  - Preempts keyword hijacking on communicative founder queries (e.g. comparing lead scraping vs. paid ads).
  - `STRATEGIC_ADVISORY_AND_COMPARISON`: Evaluates Outbound Lead Scraping vs Paid Ads based on live telemetry, delivers capital-efficiency verdict.
  - `CRM_ADS_TRACKING_AND_DEAL_COACHING`: Audits real-time CRM leads, active ads, inbox objections, wallet; detects blind spots and delivers 3-step deal-closing playbook.
  - `PLATFORM_ONBOARDING_GUIDE`: Explains the 6 specialist agents and displays live Account Readiness Checklist.
  - `DRAFT_LEAD_OUTREACH` (Sarah SDR): Drafts personalized WhatsApp and email hooks, updates CRM leads and activity log.
  - `PREPARE_VOICE_SCRIPT` (Maya Voice Closer): Generates 4-part telephony script and objection handling matrix, saves to `BusinessBrain.evolutionStages.L4_mayaVoice`.
- [x] **Ambient Tactical Command Dock & Live Voice Orb (`TacticalCommandDock.jsx`)**
  - Fixed ambient HUD on the dashboard with live Web Speech API voice orb (listening and auto-dispatching without opening a modal).
  - Inline quick-command input bar with instant execution.
  - Proactive holographic Jarvis whisper bubble displaying top account blind spot and 1-click execution pills.
- [x] **Non-Blocking Co-Pilot Side HUD & Recommended Actions (`SanjayaVoiceCommander.jsx`)**
  - Defaults to docked right-side panel (`position: fixed, right: 20px, top: 20px, bottom: 20px, width: 480px`) with zero fullscreen backdrop blur, keeping dashboard fully visible and interactive.
  - Header mode toggle between Side Co-Pilot and expanded War Room.
  - Clickable `recommendedActions` pills in every assistant response.
  - Natural concise voice output (`spokenText`) for TTS with rich structured markdown in chat feed.
  - Auto-navigation on task execution (`onNavigateTab` and `onRefreshData`).
- [x] **Resilient DOM-Extracted Strategy Fallback (`ScannerService.js`)**
  - Instantaneous, deterministic GTM strategy generation from crawled website DOM when external LLM APIs are 429 rate-limited or unavailable.
  - Permanently eliminates onboarding "Network connection error: Failed to fetch" timeouts.

### WP-03.2: Sanjaya History Rehydration & 5-Level Autonomy Governance — COMPLETED
* Persistent Conversation & Execution Receipt Rehydration: COMPLETED
* Backend-Enforced 5-Level Controlled Autonomy: COMPLETED
* Emergency Stop Kill Switch & Financial Spend Caps: COMPLETED
* Live Specialist Agent Execution Timeline & Governance Control Strip: COMPLETED
- [x] **Conversation & Receipt Rehydration (`GET /api/sanjaya/history` & `POST /api/sanjaya/session/new`)**
  - Assistant turns persist rich metadata (`title`, `action`, `targetTab`, `executedTask`, `recommendedActions`, `actionId`, `idempotencyKey`, `spokenText`, `authorizationCard`, `details`) in `SanjayaTurn.metadata`.
  - On page refresh or workspace switch, `GET /api/sanjaya/history` rehydrates entire dialogue history preserving **⚡ JARVIS EXECUTION RECEIPT** cards, **1-click action pills**, and pending/authorized **Financial Authorization Cards**.
  - `POST /api/sanjaya/session/new` safely archives current thread (`isActive: false`) and initializes a clean, fresh dialogue thread.
- [x] **5-Level Autonomy Governance Engine (`AutonomyGovernanceService.js`)**
  - Master Handover Section 5 compliant 5-level autonomy framework (Level 1: Observe & Advise, Level 2: Recommend & Stage [Default], Level 3: Bounded Autonomy, Level 4: High Autonomy, Level 5: Fully Autonomous within Boundaries).
  - Level 1 strictly freezes all database mutations (`CREATE_SOCIAL_POST`, `CREATE_AD_CAMPAIGN`, etc.) while permitting read-only strategic queries and advice.
  - Spending caps (`maxSingleActionUSD` & `maxDailySpendUSD`) strictly enforced against daily `WalletLedger` DEBIT transactions across Levels 2 through 5.
- [x] **Emergency Stop / Kill Switch (`POST /api/sanjaya/governance`)**
  - Instantly freezes all mutating agent tools and blocks `/api/sanjaya/authorize-action` with HTTP 403 when active (`emergencyStop: true`).
  - Resumed via 1-click UI or voice directive ("Resume all AI agents").
- [x] **Jarvis Co-Pilot Governance & Timeline Strip (`SanjayaVoiceCommander.jsx`)**
  - Autonomy Level Badge with 1-click calibration popover across Levels 1–5.
  - Live daily spend usage meter (`$todaySpend / $maxDailySpend cap`).
  - 1-Click Emergency Stop / Kill Switch button (`🛑 Kill Switch` / `🚨 FROZEN`).
  - `+ New Thread` button for fresh tactical sessions.
  - Collapsible Specialist Agent Timeline drawer displaying recent tasks executed by Alexander, Ethan, Sarah, Maya, Marcus, and Chloe.

### Sanjaya Live LLM Co-Founder Intelligence, Multilingual Engine & Speech Defenses — COMPLETED
- [x] **Live Gemini 3.5 AI LLM Integration (`LlmGatewayService.js`)**
  - Powered by live Google Gemini models (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.8-flash`) with sub-2s latency.
  - Gracefully cascades across fallback models and formats structured JSON and conversational plain-text turns.
- [x] **100% Elimination of Hardcoded Template Fallbacks**
  - Completely eradicated robotic boilerplate (`"Understood Commander... Navigating to Strategy Engine now"`).
  - All strategic comparisons, platform explanations, pricing checks, and greetings dynamically synthesized with live enterprise telemetry.
- [x] **Native Code-Mixed Multilingual Engine (`SanjayaVoiceCommander.js`)**
  - Natively recognizes and mirrors user language styles: **Tinglish** (Telugu + English in Latin script), **Hinglish** (Hindi + English in Latin script), **Indic scripts** (Telugu, Hindi, Tamil), and **English**.
  - Dynamically synthesizes contextual closing playbooks, ROI frameworks, and actionable 1-click pills.
- [x] **Live Speech Defenses & STT Phonetic Normalization (`sanjayaSpeechUtils.js` & `SanjayaVoiceCommander.jsx`)**
  - 1400ms speech debouncing accumulator eliminates intermediate speech-recognition spam.
  - Phonetic transcript normalization cleans STT distortions (`"we hopes"` / `"we hop"` -> `"VYUHOX"`; `"cynthia"` / `"sandia"` / `"cyn"` -> `"Sanjaya"`).
  - Strict TTS audio echo lock (`isSpeakingRef`, `lastSpokenTextRef`, 500ms post-speech cooldown) prevents self-listening feedback loops.
  - Indian-accent TTS voice priority (`en-IN`, `hi-IN`, `te-IN`, Prabhat, Neerja, Ravi, Heera).
- [x] **Decoupling Advisory Queries from Fake Execution Receipts**
  - Strategic comparisons, advice, pricing queries, and greetings return clean conversational responses without forcing dashboard tab changes or generating fake execution receipt cards.

### Sanjaya Multilingual Voice AI, Auto-Detection & Live UX Upgrade — COMPLETED
- [x] **Any-Language Voice Recognition & Centralized Transcription (`POST /api/sanjaya/transcribe-audio`)**
  - Authenticated endpoint using centralized Super Admin `LlmGatewayService.transcribeAudio` with zero client keys required.
  - Multi-provider cascade: Gemini Multimodal Audio (primary) with OpenAI Whisper API (fallback).
  - Multi-tenant boundary checks: `authMiddleware` + `verifyWorkspaceAccess('workspaceId')` strictly enforce workspace isolation (HTTP 403 on foreign access).
  - Client-side `MediaRecorder` with Web Audio API AnalyserNode VAD silence auto-stop (~1600ms silence detection).
- [x] **Voice Language Selector & Unicode-Safe Speech Utils (`sanjayaSpeechUtils.js`)**
  - Compact language picker dropdown (`Auto • Any Language AI`, `en-IN`, `te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `es-ES`, `fr-FR`, `ar-SA`) in both `SanjayaVoiceCommander.jsx` and `TacticalCommandDock.jsx`.
  - Persisted to `localStorage` (`vyuhox_voice_lang`) and synchronized via `vyuhox:voice-lang-changed` window event.
  - Unicode-preserving normalization (`normalizeForComparison` using `/[^\p{L}\p{M}\p{N}\s]/gu`) guarantees Telugu (`తెలుగు`), Hindi (`हिन्दी`), Tamil (`தமிழ்`), and Arabic characters are never stripped to empty strings.
  - Added `detectSpeechLocale(text)` accurately detecting Indic and global script locales (`te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, etc.).
  - Phonetic transcript normalization expanded with `sonia|sonya|sanju|sanja|sanjeya` -> `Sanjaya`.
- [x] **Audible Multilingual TTS with Missing-Voice Latin Fallback**
  - Detects reply script in `speakResponse` and matches native system voices.
  - If user's OS lacks a native regional TTS voice (standard on Windows for Telugu/Kannada/Tamil), automatically falls back to Latin-phonetic `spokenFallbackText` (natural Tinglish/Hinglish) read with `en-IN` voice so Sanjaya NEVER stays silent.
- [x] **Global 401 Session Expiry Interceptor (`api.js` & `App.jsx`)**
  - Intercepts `HTTP 401` in `authedFetch` and dispatches `vyuhox:session_expired` window event.
  - Listened globally in `App.jsx` to clear storage, reset state, and transition to `/login` without trapping users in `/app` with `Agents (0)` and repeated `"Perception Obscured"` alerts.
- [x] **Elimination of Legacy Hardcoded Templates & Real Live HQ Roster Alignment**
  - Zero occurrences of `Alexander Rivers` or `synthesized your daily executive overview` remain in `src/`.
  - Injected real live C-Suite roster from `AICompanyHQ` (Alexander Vance CEO, Sophia Sterling CMO/CRO, Ethan Vance CMO Co-Pilot, Sarah Chen SDR, Maya Vance Voice Closer, Marcus Cole CFO, Chloe Kim CS, Joy Vance Culture) into Sanjaya's live LLM prompt.
  - Agent roster inquiries route to live LLM co-founder advice (`executedTask: null`, `targetTab: null`).
- [x] **Voice-First Spoken Mode & Safe React Markdown Rendering (`SafeMarkdownRenderer`)**
  - Voice-first preference detection (`"explain me, don't give me a text message"`, `"talk to me"`) directs LLM to produce concise, direct, spoken explanations.
  - Increased `maxOutputTokens >= 1200` (1500 tokens) in `LlmGatewayService.execute`.
  - Replaced raw text/markdown in chat feed with `SafeMarkdownRenderer`, cleanly rendering headings (`#`, `##`, `###`), bold, italic, code spans, lists, and horizontal dividers as styled React JSX elements with 0 `dangerouslySetInnerHTML` and 100% XSS immunity.
- [x] **Navigation Tab Clean Routing**
  - Cleanly routes `"Go to Integrations"` and `"Open settings"` to `NAVIGATE_TAB` with targetTab `'settings'`.

### WP-04.1: Multi-Tenant Security & Route Hardening — COMPLETED
- [x] **Scraper Gateway Hardening (`scraperRoutes.js`)**
  - Secured `POST /api/scraper/start` with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')`.
  - Added strict multi-tenant boundary checks on `GET /api/scraper/status/:jobId`: non-superadmins are rejected with HTTP 403 `FORBIDDEN_WORKSPACE_ACCESS` when querying jobs belonging to another workspace.
- [x] **Workspace Routes Multi-Tenant Lockdown (`workspaceRoutes.js`)**
  - Hardened `GET /:id/stats`, `GET /:id`, `PUT /:id`, `PATCH /:id/operating-mode`, `DELETE /:id/purge-account`, and `POST /:id/reset-onboarding` with `authMiddleware` and `verifyWorkspaceAccess('id')`.
  - Guaranteed cross-tenant isolation: non-superadmin clients cannot inspect or mutate peer workspace data.
- [x] **Billing & Admin RBAC Hardening (`billingRoutes.js`)**
  - Protected client routes `/summary`, `/switch-mode`, and `/hire-agent` with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')`.
  - Bound `/estimate-team` with `authMiddleware`.
  - Enforced `requireSuperAdmin` RBAC guard on 16 administrative endpoints (`/admin-metrics`, `/tenants`, `/inject-wallet-credit`, `/onboarding-dropoffs`, `/infrastructure-health`, `/audit-logs`, `/circuit-breakers`, `/global-dnc`, `/announcement`, `/plans` [POST/PUT/DELETE], `/platform-config` [GET/PUT], `/wholesale-telemetry`, `/finops`, `/test-integration-ping`) returning HTTP 403 `FORBIDDEN_SUPERADMIN_REQUIRED` for non-superadmins.
- [x] **Paid Ads Optimizer & Conversion Hardening (`adsRoutes.js`)**
  - Secured `POST /api/ads/conversions/capi` and `POST /api/ads/self-heal/simulate` with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')`.
  - Secured `POST /api/ads/self-heal/trigger` with `authMiddleware` and creative workspace ownership verification.
  - Secured `POST /api/ads/google/audit-store` with `authMiddleware`.
- [x] **Omnichannel Messaging Gateway Hardening (`messagingRoutes.js`)**
  - Secured `POST /api/messaging/simulate-inbound` and `POST /api/messaging/ai-suggest` with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')` with thread-level ownership checks.
  - Secured `POST /api/messaging/preflight-check` with `authMiddleware`.
- [x] **Frontend API & Onboarding Modal Resiliency (`api.js` & `ClientDashboardView.jsx`)**
  - Harmonized `api.getScraperStatus` to accept polymorphic parameters `(workspaceIdOrJobId, maybeJobId)` with automatic auth headers.
  - Fixed onboarding modal state synchronization in `ClientDashboardView.jsx` so completed onboarding status immediately dismisses the modal without trapping the user.
- [x] **Comprehensive Multi-Tenant Test Suite (`tests/wp04-1-security-hardening.test.js`)**
  - 38/38 passing assertions covering 14 unauthenticated 401 rejections, 12 cross-tenant 403 rejections, 7 Superadmin RBAC validations, and 5 single-tenant workflow integrity verifications.
- [x] **Deterministic In-Process Test Runner & Clean Event Loop Teardown (`tests/*.test.js`)**
  - Bound in-process ephemeral Express instances on dynamic ports (`port 0`) in `wp02-0-1-execution-idempotency.test.js`, `execution-idempotency-recovery.test.js`, and `sanjaya-persistent-memory.test.js`.
  - Guarantees `LeadScraperService.testDriver` and `LlmGatewayService.testDriver` mocks operate in the exact same process memory as Express, eliminating external API calls, DNS waterfalls, and Gemini 429 quota exhaustion.
  - Added clean `mongoose.disconnect()` calls across all test suites, eliminating event-loop socket holds and process hangs.
  - Full 10-suite regression matrix (`node --test --test-concurrency=1 tests/*.test.js`) executes in ~40s with 93/93 test suites passing 100% green.

### WP-04.2: FinOps Dynamic Currency Architecture — COMPLETED
- [x] **PlatformConfig Exchange Rate Schema (`PlatformConfig.js`)**
  - Added `exchangeRates: { usdToInr: { type: Number, default: 83.5, min: 1, max: 250 }, source: { type: String, default: 'MANUAL_CONFIG' }, updatedAt: Date, updatedBy: String }`.
  - Enforced schema-level bounds validation (`1.0 <= usdToInr <= 250.0`).
- [x] **Centralized Currency Exchange Service (`CurrencyExchangeService.js`)**
  - In-memory 60-second TTL cache (`CACHE_TTL_MS = 60 * 1000`) prevents repetitive MongoDB read overhead.
  - Atomic cache invalidation on platform configuration updates.
  - Safe fallbacks to `83.5` on database disconnection or unseeded configuration.
  - Bidirectional conversion methods: `convertUsdToInr(usd)` and `convertInrToUsd(inr)` with currency rounding.
  - Deterministic test isolation via `setTestRate(rate)` and `clearTestRate()`, strictly guarded to `NODE_ENV === 'test'`.
- [x] **100% Elimination of Hardcoded 83.5 Exchange Rates**
  - Backend: `PlatformConfig.js`, `CurrencyExchangeService.js`, `walletRoutes.js`, `PaymentWebhookService.js`, `SanjayaVoiceCommander.js`, `AiCfoService.js`, `billingRoutes.js`, and `PricingCalculator.js`.
  - Frontend: `client/src/services/api.js` (added `api.getExchangeRate()`), `App.jsx` (dynamic rate state fetched on mount), `TopBar.jsx` (prop-driven exchange rate), `LandingPage.jsx` (dynamic INR pipeline & annual capital calculation), and synchronized prop drilling to `Sidebar.jsx`, `SuperAdminTopBar.jsx`, `AddFundsModal.jsx`, `AdsManager.jsx`, `LeadFinder.jsx`, `SuperAdminDashboard.jsx`, `ClientDashboardView.jsx`, and `SettingsWalletView.jsx`.
- [x] **Dynamic Exchange Rate Endpoints & Recharge Order Generation (`walletRoutes.js` & `billingRoutes.js`)**
  - Public/Authenticated `GET /api/wallet/exchange-rate` returning `{ success: true, exchangeRate, usdToInr, source, updatedAt, updatedBy }`.
  - `POST /api/wallet/create-recharge-order`: Dynamically computes `amountLocal = Math.round(parsedUSD * exchangeRate * 100) / 100` for INR transactions and records `metadata.exchangeRate`.
  - `PUT /api/billing/platform-config`: Accepts `exchangeRates: { usdToInr, source }`, updates MongoDB, invalidates in-memory cache, and enforces HTTP 400 rejection for out-of-bounds rates (< 1.0 or > 250.0).
- [x] **Payment Webhook Settlement Verification (`PaymentWebhookService.js`)**
  - Validates Razorpay payments against the frozen exchange rate stamped in `order.metadata.exchangeRate`.
  - Strictly rejects settlement attempts with mismatched paise (e.g. paying at outdated rates) with `ORDER_AMOUNT_MISMATCH`.
- [x] **Comprehensive Test Verification (`tests/wp04-2-finops-currency-exchange.test.js`)**
  - 16/16 passing tests covering default fallback, in-memory caching, dynamic mutations, bounds validation, currency conversions, test isolation overrides, public/authenticated GET endpoint, dynamic recharge orders, Razorpay settlement validation, and Super Admin RBAC gatekeeping.
  - Zero regression in `tests/financial-security-ledger.test.js` (25/25 PASS).

### WP-04.3: CRM & Scraper Production Reliability — COMPLETED
- [x] **Backend CSV Export Hardening & Harmonization (`src/routes/leadRoutes.js`)**
  - Registered dual routes `GET /api/leads/export` and `GET /api/leads/export/csv` sharing a unified, secure handler.
  - Positioned export routes prior to parameterized `/:id` route, eliminating `CastError` and 404 path collisions.
  - Bound both endpoints with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')`, rejecting unauthenticated requests (HTTP 401) and cross-tenant export requests (HTTP 403).
  - Enforced OWASP CSV formula injection mitigation (`sanitizeCsvCell`): cells starting with dangerous trigger characters (`=`, `+`, `-`, `@`, `\t`, `\r`) are automatically single-quote prefixed, and quotes are RFC 4180 escaped.
  - Implemented dynamic query filtering (`stage`, `source`, `verificationStatus`, `status`, `search`) within authorized workspace scope.
  - Emitted standard RFC 4180 headers: `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="vyuhox-leads-<workspaceId>.csv"`.
- [x] **Authenticated Programmatic Blob Download (`client/src/services/api.js`)**
  - Added `api.exportLeadsCsv(workspaceId, filters)` using authenticated `fetch` with JWT and `x-workspace-id`.
  - Non-2xx responses parsed for error JSON/text and thrown cleanly instead of generating corrupt JSON-error file downloads.
  - Response transformed to `Blob`, parsed for `Content-Disposition` filename, downloaded via programmatic URL revocation.
- [x] **Frontend Lead Views Hardening (`LeadFinder.jsx` & `LeadsView.jsx`)**
  - Replaced unauthenticated `<a href="/api/leads/export">` tags in `LeadFinder.jsx` and raw `window.open('/api/leads/export/csv', '_blank')` in `LeadsView.jsx` with authenticated button handlers wired to `api.exportLeadsCsv`.
  - Added live loading spinners, disabled states during export, and error alerts.
  - Normalized lead state synchronization in `LeadFinder.jsx` (`setInternalLeads(leads)`), ensuring zero-lead empty states display cleanly without stale fallbacks.
- [x] **Workspace-Scoped Lead Deduplication (`src/routes/leadRoutes.js`)**
  - Single lead creation (`POST /api/leads`) checks normalized email/phone within the caller's workspace, updating existing records and returning `{ deduplicated: true }` rather than inserting duplicate records.
  - Bulk import (`POST /api/leads/bulk-import` and `POST /api/leads/import`) normalizes emails and phones, deduplicating within the batch and updating existing workspace leads.
  - Multi-tenant isolation verified: the same lead email/phone can exist independently across distinct workspaces without collisions or data leaks.
- [x] **Scraper Job Tenancy & Status Reliability (`src/routes/scraperRoutes.js`)**
  - Verified `GET /api/scraper/status/:jobId` returns HTTP 404 for nonexistent jobs, HTTP 403 for cross-tenant jobs, and HTTP 200 with lead data for the owning workspace.
- [x] **Comprehensive Verification Test Suite (`tests/wp04-3-crm-scraper-reliability.test.js`)**
  - 16/16 PASS covering unauthenticated/cross-tenant rejections, RFC 4180 CSV export, CSV injection neutralization, query filtering, workspace-scoped deduplication, cross-tenant isolation, and scraper job status security.
  - Full 10-suite regression matrix passing 93/93 (100% green) + 25/25 financial security ledger checks.

### WP-04.4: Marketing & Social Studio Integrity — COMPLETED
- [x] **Boost Post Budget Parameter Precision & Tenancy Hardening (`adsRoutes.js`, `api.js`, `SocialStudio.jsx`)**
  - Resolved parameter mismatch (`dailyBudgetUSD` vs `dailyBudget`) in `POST /api/ads/boost-post`, persisting exact user-defined daily budget into `AdCampaign` rather than reverting to hardcoded $100.
  - Enforced strict budget bounds validation ($5 to $10,000 USD) and positive finite number checks with HTTP 400.
  - Bound target `SocialPost` workspace ownership verification via `authMiddleware`: cross-tenant boost attempts strictly rejected with HTTP 403 `FORBIDDEN_WORKSPACE_ACCESS`.
  - Added user prompt modal and live toast confirmations with budget amounts in `SocialStudio.jsx`.
- [x] **Elimination of Synthetic Metrics & Fake URLs (`socialRoutes.js`, `socialPublisher.js`)**
  - Completely purged all `Math.random()` metric generation and fake vanity URLs (`https://<platform>.com/p/...`) across immediate and scheduled publishing flows.
  - All metrics initialize and remain at verified clean zero (`views: 0, likes: 0, shares: 0, comments: 0, reach: 0, impressions: 0, clicks: 0, conversions: 0`) until live platform webhooks/APIs report actual analytics.
- [x] **Honest Publishing States & Real OAuth Gate (`SocialPost.js`, `socialRoutes.js`, `socialPublisher.js`)**
  - Posts attempted without verified OAuth credentials honestly transition to `status: 'AWAITING_OAUTH'`, `deliveryStatus: 'AWAITING_PLATFORM_CONNECTION'`, with `publishedUrl: null` and actionable reconnection notices.
  - Posts with valid OAuth tokens publish honestly with `status: 'PUBLISHED'`, `deliveryStatus: 'DELIVERED'`, and `publishMode: 'OAUTH_DISPATCHED'`.
  - Background cron scheduler (`socialPublisher.js`) gracefully checks OAuth status for due scheduled posts without inventing fake metrics.
- [x] **Verified Social Integrations Status API (`GET /api/social/integrations/status`)**
  - Added authenticated, tenant-scoped status endpoint backed by `authMiddleware` and `verifyWorkspaceAccess`.
  - Returns real-time connection maps across LinkedIn, Meta, Instagram, X (Twitter), TikTok, and YouTube based on database and environment configurations.
  - `SocialStudio.jsx` displays honest connection badges (`CONNECTED` vs `OAUTH READY`) and updates metrics cards cleanly.
- [x] **Sanjaya `CREATE_SOCIAL_POST` Draft Lifecycle & Boost Synchronization**
  - Verified end-to-end compatibility for drafts generated by Ethan / Sanjaya (`CREATE_SOCIAL_POST`), supporting viewing, approval to `SCHEDULED`, and 1-click boosting to Meta Ads with custom daily budgets.
- [x] **Comprehensive Verification Test Suite (`tests/wp04-4-social-studio-integrity.test.js`)**
  - 16/16 PASS covering budget precision, bounds validation, tenancy blocks, honest zero metrics, OAuth readiness checks, cron dispatcher integrity, integrations status API, and Sanjaya draft lifecycle.
  - Full platform regression matrix passing with 0 regressions.

### WP-04.5A: Dynamic Super Admin AI LLM Control Plane & Zero-Key Client Inheritance — COMPLETED
- [x] **Centralized AI LLM Architecture & AES-256-GCM Key Vault (`PlatformConfig.js`, `LlmConfigService.js`)**
  - Centralized providers (`gemini`, `openai`, `anthropic`, `groq`, `deepseek`, `openrouter`, `custom`) in `PlatformConfig.llmConfig`.
  - Encrypted API keys in MongoDB using AES-256-GCM with master encryption key (`LLM_CONFIG_ENCRYPTION_KEY`), 16-byte random IV, and 16-byte authTag.
  - In-memory 60s TTL cache with atomic cache invalidation on Super Admin updates (`invalidateCache()`).
  - Key sanitization for administrative view (`sk-...1234`), providing `keySource: 'DB' | 'ENV' | 'NONE'` and `isConfigured` status without ever exposing plaintext keys over the wire.
- [x] **100% Zero-Key Client AI Inheritance & Strict Security Guardrails**
  - Guaranteed zero-key client AI inheritance: All client workspaces across all modules inherit VYUHOX's enterprise LLM engine centrally with 0 separate client API keys required.
  - Zero-key status highlighted in client billing/wallet view (`SettingsWalletView.jsx`: "VYUHOX Managed AI Engine: Active (Zero-Key Enterprise Gateway)").
  - Client workspaces strictly blocked from accessing Super Admin LLM control routes with HTTP 403 `SUPER_ADMIN_REQUIRED`.
- [x] **Dynamic Multi-Provider Adapter & Failover Cascade (`LlmGatewayService.js`)**
  - Multi-provider support implemented: Google Gemini, OpenAI, Anthropic Claude (`/v1/messages`), Groq, DeepSeek, OpenRouter, and Custom OpenAI-compatible endpoints.
  - Multi-tiered resolution sequence: `providerOverride` $\rightarrow$ `moduleOverrides[module]` $\rightarrow$ `tierDefaults[tier]` $\rightarrow$ ordered `failoverOrder` cascade.
  - Automatic provider failover: if primary provider encounters quota exhaustion or failure, automatically falls back down the chain with telemetry tracking.
  - Deterministic test driver support: seamlessly executes in test environments without hitting live external APIs or throwing test errors.
- [x] **Comprehensive Backend Module Unification onto Centralized Gateway**
  - Migrated all direct LLM calls and static prompts across the platform to `LlmGatewayService.execute({ workspaceId, module, tier, ... })`:
    - `ScannerService.js` (`module: 'onboardingStrategy'`, `tier: 'deep'`)
    - `SanjayaVoiceCommander.js` (Voice commands, `socialStudio`, `paidAds`, and status briefings)
    - `AiOutreachDrafter.js` (`module: 'crmOutreach'`, `tier: 'balanced'`)
    - `PromptContentAgent.js` (`module: 'socialStudio'`, `tier: 'balanced'`)
    - `CreativeDirectorAgent.js` (`module: 'paidAds'`, `tier: 'balanced'`)
    - `AdSelfHealingService.js` (`module: 'paidAds'`, `tier: 'balanced'`)
    - `dailyBriefingJob.js` (`module: 'executiveBriefing'`, `tier: 'deep'`)
    - `seoToolsRoutes.js` (`module: 'seoAeo'`, `tier: 'balanced'`)
    - `messagingRoutes.js` (`module: 'crmOutreach'`, `tier: 'fast'`)
- [x] **Super Admin Endpoints & Interactive Control Plane UI (`billingRoutes.js`, `SuperAdminDashboard.jsx`, `api.js`)**
  - RBAC endpoints (`authMiddleware, requireSuperAdmin`): `GET /api/billing/llm-config`, `PUT /api/billing/llm-config`, `POST /api/billing/llm-config/discover`, `POST /api/billing/llm-config/test`, `GET /api/billing/llm-usage`.
  - Added "AI LLM Control Plane" tab in `SuperAdminDashboard.jsx`:
    - Key metrics overview (Active Providers, Tiers, Failover Depth, 30d Invocations).
    - 7 Provider Vault cards with masked key display, key rotation input, model dropdown, "Fetch Models" discovery, and live "Test Ping" showing millisecond latency.
    - Global Tier Selectors (`Fast`, `Balanced`, `Deep`).
    - Ordered Failover Sequence with Promote/Demote controls.
    - Custom Market Models Registry (register new frontier models e.g., `gemini-3.5-flash-lite`, `gpt-6.1-terra`, `claude-sonnet-5-5`, `deepseek-chat`).
    - Per-Module Model Assignment Matrix.
    - Real-Time AI Telemetry & Stream with workspace token usage, latency, and estimated cost tracking.
- [x] **Sanjaya Regression Matrix Resolution & 100% Green Test Matrix**
  - Diagnosed and fixed the skipped/failing Sanjaya test suites from commit `1e04728`:
    - Fixed unpinned `NODE_ENV` in `dotenv.config()` causing suites to run with `'development'`, exhausting live Gemini quota and failing assertions.
    - Added explicit `process.env.NODE_ENV = 'test'` to all test files.
    - Updated `LlmGatewayService.setTestDriver` to strictly guard only `production` (`process.env.NODE_ENV === 'production'`).
    - Verified all 5 Sanjaya test suites passing 100% green (`sanjaya-governance-and-history`, `sanjaya-human-cofounder`, `sanjaya-jarvis-agent`, `sanjaya-live-voice-and-conversation`, `sanjaya-persistent-memory`).
- [x] **Comprehensive Verification Test Suite (`tests/wp04-5a-llm-control-plane.test.js`)**
  - 7/7 comprehensive sections passing with 100% green (24 distinct assertions):
    1. AES-256-GCM Encryption, Masking & Persistence.
    2. Zero-Key Client AI Inheritance & Non-Admin Route Gatekeeping.
    3. Multi-Provider Gateway Execution (`gemini`, `openai`, `anthropic`, `groq`, `deepseek`, `openrouter`).
    4. Tier Routing & Per-Module Assignment Overrides.
    5. Automatic Provider Failover Cascade.
    6. Live Discovery & Upstream Latency Ping API.
    7. Per-Workspace LLM Usage Telemetry & FinOps Tracking.
- [x] **WP-04.5A Sign-Off Gate & Financial Security Isolation Hardening**
  - Resolved `financial-security-ledger.test.js` dev server cross-database auth collision by equipping the test suite with in-process ephemeral Express server isolation (`app.listen(0, '127.0.0.1')`).
  - Added explicit `process.env.NODE_ENV = 'test'` across `tests/financial-security-ledger.test.js`, `tests/wp02-0-1-execution-idempotency.test.js`, and `tests/execution-idempotency-recovery.test.js`.
  - Re-verified all 3 core suites passing 100% green (25/25, 13/13, 14/14 PASS).
  - Restarted live Express dev server on port 5000 in clean development mode with Atlas MongoDB connection and verified live mount of `/api/billing/llm-config` (HTTP 401 unauthenticated) and `/api/health` (HTTP 200).

### WP-04.5B: Paid Ads & Maya Voice Closer Integrity + 100% Zero-Key LLM Intelligence — COMPLETED
- [x] **Paid Ads Metrics Integrity & Elimination of Hardcoded Multipliers (`adsRoutes.js`, `AdCampaign.js`, `UniversalBusinessContext.js`)**
  - Completely removed hardcoded `3.65x` ROAS and all synthetic `Math.random()` impressions/clicks.
  - Initialized campaign schemas with clean zero defaults (`roas: 0`, `cpa: 0`, `ctr: 0`).
  - Real-time MongoDB metrics aggregation in `GET /api/ads/metrics/:workspaceId`: calculates exact `totalSpend`, `attributedRevenue` (summed from deal values of leads attributed to campaigns), `roas` (`totalSpend > 0 ? (attributedRevenue / totalSpend) : 0`), and `cpl` (`adLeadsCount > 0 ? totalSpend / adLeadsCount : 0`). Workspaces with zero spend honestly return `0.00x` and `0` CPL.
- [x] **Authenticated Meta Lead Ads Ingestion & Scoped Deduplication (`adsRoutes.js`, `MetaMarketingService.js`)**
  - Implemented `POST /api/ads/sync-leads` protected with `authMiddleware` and `verifyWorkspaceAccess('workspaceId')` (HTTP 401 for unauthenticated, HTTP 403 for cross-tenant access).
  - Returns honest `{ success: true, status: 'AWAITING_META_OAUTH', syncedCount: 0, deduplicatedCount: 0 }` with informative message when Meta credentials are not connected (never generates fabricated random leads).
  - Real lead ingestion deduplicates against existing records strictly scoped to the workspace (`{ workspaceId, $or: [{ email }, { phone }] }`) and persists with `source: 'META_ADS'` and initial stage `'Prospect'`.
- [x] **Autonomous Creative Fatigue Self-Healing via Centralized LLM Gateway (`AdSelfHealingService.js`, `adsRoutes.js`)**
  - Mounted `POST /api/ads/creatives/:id/fatigue-heal` with tenant verification and creative ownership check.
  - Grounds fatigue regeneration in `UniversalBusinessContext.getCompleteIntelligence(workspaceId)`.
  - Routes creative copy generation through `LlmGatewayService.execute({ workspaceId, module: 'paidAds', tier: 'balanced' })` with 100% zero client LLM keys.
  - Updates `AdCreative.healingHistory` with status `'RESUBMITTED'` and persists immutable audit trail to `AdOptimizationLog` (`ruleTriggered: 'SWAP_FATIGUED_CREATIVE'`).
- [x] **Maya Voice Closer Tenancy & Zero Fabricated Transcripts (`voiceRoutes.js`, `SpeedToLeadEngine.js`)**
  - Purged all fabricated synthetic transcripts, fake 15s/120s durations, and hardcoded demo dialogues from `/dispatch`, `/simulate-live-call`, `/webhook/completed`, and `SpeedToLeadEngine.js`.
  - Calls awaiting completion are initialized with `transcript: []`, `durationSeconds: 0`, and `aiSummary: null` / `transcriptStatus: 'PENDING_CALL_COMPLETION'`.
  - Enforced `authMiddleware` and workspace tenancy checks (HTTP 403 on cross-tenant calls) across all endpoints: `GET /calls/:workspaceId`, `GET /calls/active/:workspaceId`, `GET /calls/detail/:callId`, `POST /dispatch`, `POST /calls/:callId/takeover`, `POST /calls/:callId/whisper`, `POST /calls/:callId/end`, `POST /calls/:id/analyze`.
- [x] **Autonomous AI Call Analysis & Dynamic Script Generation (`voiceRoutes.js`, `api.js`)**
  - `POST /api/voice/calls/:id/analyze`: Rejects unrecorded/empty call transcripts with HTTP 400 (`NO_TRANSCRIPT_AVAILABLE`). Analyzes genuine speech dialogue via `LlmGatewayService.execute({ workspaceId, module: 'voiceCloser', tier: 'balanced', jsonResponse: true })`, extracts executive summary, buyer qualification score, objections, and suggested follow-up, and persists to `CallLog`.
  - `POST /api/voice/generate-script`: Formulates contextual outbound sales scripts and objection rebuttals via `LlmGatewayService.execute({ workspaceId, module: 'voiceCloser', tier: 'balanced' })` grounded in business context.
- [x] **Frontend Integrity Upgrades (`VoiceStudio.jsx`, `AdsManager.jsx`, `api.js`)**
  - `VoiceStudio.jsx`: Replaced hardcoded `"Nanda Sai (Lead AE)"` with dynamic user-editable `repName` initialized from the logged-in user or active workspace. Added "Analyze Call with AI" button in call detail modal and honest empty state card when call recording is pending.
  - `AdsManager.jsx`: Updated Blended ROAS card to display honest `0.00x` with `AWAITING SPEND` badge when spend is 0. Added "Sync Meta Leads" action button connected to `api.syncMetaLeads()` with instant feedback toasts.
  - `api.js`: Added `syncMetaLeads()`, `analyzeCall()`, and `generateVoiceScript()`.
- [x] **Comprehensive Verification Test Suite (`tests/wp04-5b-ads-voice-integrity.test.js`)**
  - 14/14 tests passing 100% green:
    1. Honest zero ROAS and CPA on zero spend (never 3.65).
    2. Accurate calculation of ROAS and CPL from MongoDB spend and attributed deal revenue.
    3. Rejection of unauthenticated sync-leads calls with HTTP 401.
    4. Rejection of cross-tenant sync-leads calls with HTTP 403.
    5. Honest AWAITING_META_OAUTH status when Meta credentials are not connected.
    6. Lead ingestion and workspace-scoped deduplication.
    7. Tenancy enforcement on creative fatigue healing.
    8. Autonomous copy regeneration using LlmGatewayService and audit logging.
    9. Authentication and tenancy protection on voice call endpoints.
    10. Zero fake pre-populated transcripts on live call initiation.
    11. Rejection of call analysis with HTTP 400 when call has no speech transcript.
    12. Rejection of call analysis with HTTP 403 on cross-tenant call.
    13. Autonomous call transcript analysis via LlmGatewayService and CallLog persistence.
    14. Dynamic Maya sales script generation grounded in business context.

---

### WP-07.5: End-to-End UI Presentation, Real Creative Studio Replacement, Sanjaya Sovereign War-Room & Currency Leak Elimination, and Zero-Fake-Data Sweep — COMPLETED
- [x] **Repo Hygiene & Zero-Leaked Scripts (`c:\VYUHOX`)**
  - Confirmed 0 temporary root helper scripts (`sweep_remaining.cjs`, `check_leadfinder.cjs`, `purge_all_legacy.cjs`, `check_disconnect.cjs`) remain in the repository.
  - Strictly respected `.env` immutability (0 modifications).
- [x] **Global Sovereign Carbon Dark Inputs & Form Standards (`client/src/index.css`)**
  - Eliminated glaring white backgrounds across all `<input>`, `<textarea>`, and `<select>` elements globally.
  - Enforced Sovereign Carbon (`#0C0C0F` background, `#F4F1EA` alabaster typography, `1px solid rgba(244,241,234,0.14)` border, `padding: 11px 14px`, `border-radius: 10px`).
  - Implemented WebKit autofill override (`input:-webkit-autofill`) to permanently ban bright yellow/white browser autofill boxes.
  - Enforced dark `<select>` and `<option>` backgrounds across client and admin portals.
- [x] **Authentication UX & Tilt Safeguards (`ClientAuthPage.jsx`, `AdminAuthPage.jsx`, `SpotlightCard.jsx`)**
  - Added `tilt` prop to `SpotlightCard.jsx` with default `true` and prop override `tilt={false}`.
  - Set `tilt={false}` on the login/signup form container so cards never tilt sideways while users type.
  - Fixed typo in `ClientAuthPage.jsx`: `"Zero-Silent Fail"` -> `"Zero-Silent Fallbacks"`.
- [x] **Non-Blocking Tactical Command Dock (`TacticalCommandDock.jsx`)**
  - Completely eliminated the floating auto-popping `"SANJAYA AI CO-FOUNDER WHISPER"` card that blocked bottom-right action buttons.
  - Anchored a non-blocking clickable `3 Briefs` badge that opens Sanjaya strictly on user click.
  - Replaced legacy cyan/blue buttons with Option A Sovereign Carbon & Burnished Gold.
- [x] **Brand Color Sweep & Header Cleanup (`Sidebar.jsx`, `LeadFinder.jsx`, `SocialStudio.jsx`, `AdsManager.jsx`)**
  - Replaced sky blue button in `Sidebar.jsx` (`+ Add`) with Option A Gold gradient (`#ECC986`, `#DAAE62`, `#B88B3E`) with `#09090B` dark ink text.
  - Streamlined headers in `LeadFinder.jsx` and `SocialStudio.jsx` to max 2 primary buttons + sleek `Actions ▾` dropdown.
  - Clean single-line tab navigation with `whiteSpace: 'nowrap'`.
- [x] **Flagship Creative Studio Replacement (`SocialStudio.jsx`, `LayeredCanvasDesigner.jsx`, `AdsManager.jsx`)**
  - Purged `TOTAL VIEWS: 20.0k` and random synthetic card metrics in `SocialStudio.jsx`. `totalViews` computed strictly from real `post.metrics?.views || 0`.
  - Replaced broken CSS phone mockup with real `MotionReelStudio.jsx` featuring 1-click multi-scene AI video synthesis, live Gemini TTS `.wav` voiceover, Canvas Ken Burns motion preview, WebM export, and honest 429 quota banner.
  - Replaced broken CSS carousel card with fully integrated `LayeredCanvasDesigner.jsx` (zero hardcoded defaults, auto-hydrates from `BusinessBrain` + `visualBrandKit`, 3 backdrop controls: AI backdrop, Media Library picker, Upload photo, 4 pro templates).
  - Purged hardcoded `@vyuhox.hq` and `@vyuhox.ai` handles; connected to live MongoDB OAuth integrations.
  - Purged fake `482 Likes • 46 Comments • 18 Shares` block from `AdsManager.jsx` and connected live preview to real `WorkspaceAsset` media.
- [x] **Sanjaya Sovereign OS & Native Currency Leak Elimination**
  - Fixed root cause of `$25.89 USD` leaking into Indian workspace replies across `UniversalBusinessContext.js`, `CoFounderIntelligenceService.js` (including learned facts memory and dynamic telemetry), and `sanjayaRoutes.js`.
  - Verified live Express HTTP: Indian workspace returns ₹2,162 INR, with 0 occurrences of `$` and `USD`.
  - Upgraded HUD cap indicator to native currency (`₹0 / ₹8,500 cap` for IN workspaces, `$0 / $100 cap` for global).
  - Dynamic exchange rate: replaced hardcoded `83.5` with `activeWorkspace?.exchangeRate || 85`.
  - Proactive brief cards now output non-empty `metricLabel` (zero empty `()`).
  - Upgraded Sanjaya War Room into true 2-Pane Executive Command Desk (Left 34% Command Board with `DivyaDrishtiCore3D`, native wallet runway, active briefs, KPI snapshot; Right 66% Co-Founder Desk with conversation stream, execution cards, audio player, authorization card in native currency, New Thread button).
- [x] **Permanent CI Guardrails & Full Regression Matrix (`tests/wp04-5d-zero-hardcode-guardrail.test.js`)**
  - Added permanent static AST & content checks asserting 0 occurrences of `20.0k`, `@vyuhox.hq`, `@vyuhox` handles in creative studio, `482 Likes`, `8K VISUAL ASSET`, `Autonomous Revenue Engineering`, and remaining blue/magenta brand hexes (`#1877f2`, `#1d9bf0`, `#ec4899`, `#db2777`, `#d946ef`, `#a21caf`).
  - Added unit test asserting `UniversalBusinessContext.formatIntelligenceForPrompt` for an `IN` workspace yields zero occurrences of `$` and `USD`.
  - All 46/46 tests passing in `wp04-5d`.
  - Verified 100% green pass across all test suites (`wp01-final-corrections`, `wp02-security-containment`, `wp02-0-1`, `wp04-1`, `wp04-2`, `wp04-3`, `wp04-4`, `wp04-5a`, `wp04-5b`, `wp04-5d`, `wp05-1`, `wp05-5a`, `wp05-5b`, `wp06-5`, `wp06-seo-aeo`, `wp07`).






