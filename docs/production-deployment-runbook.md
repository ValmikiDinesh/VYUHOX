# VYUHOX Autonomous GTM SaaS — Production Deployment Runbook (WP-09)

This runbook documents zero-friction, split-domain production deployment for VYUHOX:
- **Frontend SPA:** Vercel or Cloudflare Pages (`https://vyuhox.com`)
- **Backend API & Socket.IO:** Docker container on Railway, Render, or Linux VPS (`https://api.vyuhox.com`)
- **Database:** MongoDB Atlas (`vyuhox`)
- **Permanent Media & Document Storage:** Cloudflare R2 (`https://cdn.vyuhox.com`)

---

## 1. MongoDB Atlas Hardening & Backups

1. **Cluster & Database Name:** Provision an M10+ dedicated cluster (or M0/M2 for staging) hosting the `vyuhox` database.
2. **Least-Privilege Database User:** Create a dedicated SCRAM-SHA-256 user with `readWrite` permissions scoped strictly to the `vyuhox` database (never `atlasAdmin` for application traffic).
3. **Network Access & TLS:**
   - Restrict IP Access List to your Railway/Render/VPS egress IPs or private VPC peering.
   - Enforce TLS 1.2+ (`tls=true&retryWrites=true&w=majority`).
4. **Backups:** Enable **Cloud Backup (Continuous / Scheduled Snapshots)** with daily snapshots retained for at least 30 days and Point-in-Time Restore (PITR) enabled before accepting paid client workspaces.

---

## 2. Cloudflare R2 Bucket, Custom Domain & CORS Policy

All client workspace uploads (logos, product images, PDF brochures), AI studio visuals, TTS voiceovers, and exported motion reels are stored via `src/services/storage/ObjectStorageService.js` under strict tenant-scoped keys (`workspaces/<workspaceId>/<category>/<uuid>-<filename>`).

1. **Create R2 Bucket:**
   - Bucket name: `vyuhox-media`
   - Region: Automatic
2. **Bind Public Custom Domain:**
   - Connect `https://cdn.vyuhox.com` (Cloudflare proxied DNS) to the `vyuhox-media` bucket so published assets resolve cleanly over HTTPS (`R2_PUBLIC_URL=https://cdn.vyuhox.com`).
3. **Create S3 API Token:**
   - Generate an R2 API token with **Object Read & Write** permissions scoped specifically to `vyuhox-media`.
   - Record `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_URL`.
4. **Configure Bucket CORS Policy (R2 Settings -> CORS Policy):**
   ```json
   [
     {
       "AllowedOrigins": [
         "https://vyuhox.com",
         "https://www.vyuhox.com"
       ],
       "AllowedMethods": ["GET", "HEAD", "PUT", "POST", "DELETE"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```

---

## 3. Backend Docker Container (Railway / Render / VPS)

The root [`Dockerfile`](../Dockerfile) builds an isolated Node 22 Alpine runtime using `npm ci --omit=dev`, excludes `.env` and `tests/` via [`.dockerignore`](../.dockerignore), runs as non-root user `node`, exposes port `5000`, and defines a native `HEALTHCHECK` probing `GET /api/health`.

### Build & Local Container Smoke Check
```bash
docker build -t vyuhox-api:latest .
docker run --rm -p 5000:5000 \
  -e NODE_ENV=production \
  -e PORT=5000 \
  -e MONGO_URI="mongodb+srv://..." \
  -e JWT_SECRET="<64-char-random-hex>" \
  -e MEDIA_SIGNING_SECRET="<64-char-random-hex>" \
  -e LLM_CONFIG_ENCRYPTION_KEY="<64-char-random-hex>" \
  -e CORS_ORIGINS="https://vyuhox.com,https://www.vyuhox.com" \
  -e STORAGE_PROVIDER=r2 \
  -e R2_ACCOUNT_ID="..." \
  -e R2_ACCESS_KEY_ID="..." \
  -e R2_SECRET_ACCESS_KEY="..." \
  -e R2_BUCKET_NAME="vyuhox-media" \
  -e R2_PUBLIC_URL="https://cdn.vyuhox.com" \
  vyuhox-api:latest
```

### Startup Fail-Closed Guardrails (`src/config/envValidator.js`)
In `NODE_ENV=production`, `server.js` refuses to bind or serve traffic if:
- `MONGO_URI` is missing or contains placeholder credentials.
- `JWT_SECRET` or `LLM_CONFIG_ENCRYPTION_KEY` is shorter than 32 characters or matches a development default.
- `CORS_ORIGINS` is empty or contains `*`.
- Neither Cloudflare R2 variables nor explicit `STORAGE_PROVIDER=persistent|local` is set.

### Probes, Reverse Proxy & Graceful Drain
- **Liveness Probe:** `GET https://api.vyuhox.com/api/health` (`200` JSON with `status`, `uptime`, `storageProvider`, `dbState`).
- **Readiness Probe:** `GET https://api.vyuhox.com/api/ready` (`200` when Mongoose `readyState === 1`; `503` otherwise so zero-downtime rolling deploys wait for Atlas connection).
- **Proxy Headers:** `app.set('trust proxy', 1)` honors `X-Forwarded-For` / `X-Forwarded-Proto` behind Railway, Render, Cloudflare Tunnel, or Nginx; security middleware emits `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **Graceful Shutdown:** On `SIGTERM` or `SIGINT`, Express stops all 4 background cron intervals, drains Socket.IO and active HTTP keep-alive connections, and disconnects Mongoose cleanly before exit (10s timeout guard).

---

## 4. Frontend Deployment (Vercel / Cloudflare Pages)

The frontend SPA uses `client/src/services/runtimeConfig.js` to read `VITE_API_URL` across all REST calls (`api.js`), media URL resolution (`safeMediaResolver.js`), and Socket.IO WebSocket connections (`App.jsx`, `AISoftwareOrganization.jsx`).

### Vercel Setup
1. Import repository and set **Root Directory** to `client`.
2. **Build Command:** `npm run build` | **Output Directory:** `dist`.
3. **Environment Variable:**
   ```env
   VITE_API_URL=https://api.vyuhox.com
   ```
4. [`client/vercel.json`](../client/vercel.json) automatically enforces:
   - Client-side SPA fallback rewrites (`/app`, `/admin`, `/pricing`, etc. -> `/index.html`).
   - `Cache-Control: public, max-age=31536000, immutable` on `/assets/(.*)`.
   - `Cache-Control: no-cache, no-store, must-revalidate` on `/index.html` so new deployments propagate immediately.
5. **Custom Domain:** Attach `vyuhox.com` and `www.vyuhox.com` in Vercel, matching `CORS_ORIGINS` on the backend container.

---

## 5. Production Webhook & Integration Callback URLs

Configure these exact verified endpoints on external provider dashboards and copy their signing secrets into backend secrets or Super Admin Provider Governance:

| Provider | Webhook / Callback URL | Security / Signing Secret Header |
|---|---|---|
| **Razorpay (India Billing & Wallet)** | `https://api.vyuhox.com/api/webhooks/razorpay` (legacy alias: `/api/billing/webhook/razorpay`) | `X-Razorpay-Signature` verified via `RAZORPAY_WEBHOOK_SECRET` |
| **Stripe (Global Billing & Wallet)** | `https://api.vyuhox.com/api/webhooks/stripe` (legacy alias: `/api/billing/webhook/stripe`) | `Stripe-Signature` verified via `STRIPE_WEBHOOK_SECRET` |
| **Meta v26.0 (WhatsApp / IG / Messenger / Lead Ads)** | Verification (`GET`) & Events (`POST`): `https://api.vyuhox.com/api/webhooks/meta` and `https://api.vyuhox.com/api/webhooks/whatsapp` | `X-Hub-Signature-256` verified via `META_APP_SECRET` (`META_VERIFY_TOKEN` for challenge handshake) |
| **Voice Carriers (Twilio / Exotel / Vapi)** | `https://api.vyuhox.com/api/voice/webhook/completed` (alias: `/api/voice/webhook`) | Twilio/Exotel/Vapi request signature & `VAPI_WEBHOOK_SECRET` |
| **Google Ads Rejection Webhook** | `https://api.vyuhox.com/api/ads/webhooks/rejection` | Authenticated webhook payload validation |
| **Google Cloud OAuth & Workspace Origins** | Authorized JS Origins: `https://vyuhox.com`, `https://www.vyuhox.com` (Client app initiates OAuth via `POST /api/integrations/oauth/connect` and `POST /api/calendar/google/connect`) | Configured `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` |
