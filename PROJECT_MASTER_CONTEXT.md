# PROJECT MASTER CONTEXT — VYUHOX

## 1. Project Overview & Architecture
**VYUHOX** (derived from *Vyuha* — ancient strategic formation) is an Autonomous Go-to-Market (GTM) SaaS platform and Autonomous AI Company Engine.

### Core Systems & Engines
1. **Sanjaya AI Voice Commander (सञ्जय):**
   - Autonomous Voice Commander & Chief Battlefield Strategist with Divya-Drishti (celestial/omniscient strategic vision).
   - Natural spoken directive decomposition, real-time audio telemetry, multi-agent orchestration, and financial authorization gates.
2. **Autonomous AI Executive Workforce:**
   - **Alexander Rivers (CEO):** Synthesizes daily company overview, strategic telemetry, and business governance.
   - **Maya Vance (Voice AI SDR):** Bland AI sub-800ms carrier latency phone outreach, qualification, and live call transfer.
   - **Sarah SDR (Omnichannel Outreach):** Tailored WhatsApp, SMS, and email outbound campaigns.
3. **Data & Lead Acquisition:**
   - **Waterfall Lead Scraper:** Multi-source enrichment (Outscraper, Apollo, Google Places) with email syntax and disposable domain filters.
4. **Calendar & Meeting Scheduler:**
   - Public booking, availability calculations, and distributed transaction-fenced slot locking.
5. **Multi-Tenant Financial Engine:**
   - Dual-gateway payment processing (Stripe USD & Razorpay INR), immutable double-entry `WalletLedger`, and automated fair billing adjustments.

---

## 2. Key Milestones & Work Packages

### Milestone 2.1: Security & Multi-Tenant Isolation
- Complete tenant barrier across all endpoints (`authMiddleware` + `verifyWorkspaceAccess`).
- Role-Based Access Control (RBAC) protecting Primary SuperAdmin from deactivation or demotion.
- Distributed locking with monotonic fencing tokens (`DistributedLock`) preventing appointment overlap and race conditions.

### Work Package 01 (WP-01): Financial Security Foundation
- **ACID-Compliant Wallet Ledger:** Atomic transactions for debits and credits via `WalletLedgerService`.
- **Payment Order Cross-Field Validation:** Webhook handlers (`PaymentWebhookService`) validate `orderId`, `workspaceId`, `currency`, and exact amount before crediting.
- **Provider-Scoped Idempotency:** Compound unique index on `{ gateway: 1, gatewayEventId: 1 }` preventing replay attacks while allowing cross-provider event ID safety.
- **Secure Password Setup & Account Recovery:** Single-use crypto tokens, bcrypt hashing, anti-enumeration, and 60-second rate limiting on token resend.

### Work Package 02.0 (WP-02.0): Sanjaya Security & Tenant Containment
- Multi-tenant boundary on all Sanjaya and AI Company endpoints (`/api/sanjaya/*` and `/api/ai-company/*`).
- Parameter tampering prevention rejecting nested cross-tenant workspace IDs.

### Work Package 02.0.1-R (WP-02.0.1-R): Execution Idempotency & Crash Recovery
- **Fenced Execution Pipeline:** Monotonic integer `fencingToken`, UUID `claimToken`, and 5-minute lease heartbeats.
- **Compound Partial Unique Index:** `{ workspaceId: 1, idempotencyKey: 1 }` filtered by `{ idempotencyKey: { $type: "string", $gt: "" } }` with pre-save normalization.
- **Retention & TTL Segregation:** 7-day TTL for staging proposals; permanent retention via `$unset: { expiresAt: '' }` on settled actions.
- **3-Way Crash Recovery:**
  1. `CONFIRMED_COMPLETION` $\rightarrow$ `SETTLED` + fair billing.
  2. `CONFIRMED_FAILURE` $\rightarrow$ `FAILED` + single compensating refund (`REF-SNJ-SCR-...`).
  3. `RECONCILIATION_REQUIRED` $\rightarrow$ Held for administrative review without blind refunds.
- **Fair Billing:** Automatic prorated credit adjustments for unfulfilled leads ($0.15/lead).
- **Test Isolation Guard:** Hard environment check preventing test mock execution outside `vyuhox_test`.

---

## 3. Test & Verification Summary
- Total Automated Backend Tests: **211 / 211 PASS (100%)**
  - `tests/execution-idempotency-recovery.test.js` (14/14 PASS)
  - `tests/wp02-0-1-execution-idempotency.test.js` (13/13 PASS)
  - `tests/wp02-security-containment.test.js` (24/24 PASS)
  - `tests/wp01-final-corrections.test.js` (20/20 PASS)
  - `tests/wp01-corrective-actions.test.js` (28/28 PASS)
  - `tests/financial-security-ledger.test.js` (25/25 PASS)
  - `tests/security-tenancy-remediation.test.js` (87/87 PASS)
- Frontend Production Build: **Vite 2009 modules compiled cleanly in 1.94s**.
