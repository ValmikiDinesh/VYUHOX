# TECHNICAL DECISIONS — VYUHOX ARCHITECTURE

This document records the architectural standards and permanent technical decisions established for the VYUHOX platform.

---

## 1. Sanjaya Execution Idempotency
- **Decision:** Uses a compound partial unique index on `{ workspaceId: 1, idempotencyKey: 1 }`. Empty/null keys are `$unset` before save.
- **Index Specification:**
  ```javascript
  sanjayaActionSchema.index(
    { workspaceId: 1, idempotencyKey: 1 },
    {
      unique: true,
      partialFilterExpression: {
        idempotencyKey: { $type: 'string', $gt: '' },
      },
      name: 'idx_workspace_idempotencyKey_unique',
    }
  );
  ```
- **Rationale:** 
  1. Standard sparse indexes in MongoDB exclude documents only when the field is missing entirely, not when it contains `null` or `""`.
  2. BSON type `'string'` alone indexes empty strings `""`, causing consecutive unkeyed directives to trigger `E11000` duplicate key collisions.
  3. Filter `{ idempotencyKey: { $type: 'string', $gt: '' } }` ensures the index is selected by MongoDB's query optimizer for equality queries while completely omitting empty or null keys.
  4. Both route handlers and Mongoose schema setters enforce `.trim()` and convert empty strings, null, or undefined to `undefined`, unsetting the property on MongoDB documents.

---

## 2. Crash Recovery & Fencing Tokens
- **Decision:** Implements fencing tokens (`fencingToken`), lease claims, and a 3-way stranded recovery model (`CONFIRMED_COMPLETION`, `CONFIRMED_FAILURE`, `RECONCILIATION_REQUIRED`).
- **Mechanics:**
  1. **Monotonic Integer Fencing:** Every lease claim atomically increments `fencingToken: $inc: { fencingToken: 1 }` and assigns a fresh UUID `claimToken` with a 5-minute lease (`leaseExpiresAt`).
  2. **Stale Worker Write Rejection:** All subsequent stage transitions and state updates query `{ _id, fencingToken }`. If another worker took over after lease expiry, the incremented fencing token causes stale writes to fail-closed with HTTP 409 (`FENCING_TOKEN_INVALIDATED`), eliminating split-brain state mutations.
  3. **3-Way Stranded Recovery Classification:**
     - **Confirmed Completion:** External scraper delivery verified (`WORK_COMPLETED` or `deliveredCount > 0`) $\rightarrow$ Settle action, apply fair billing prorated refund if partial, and unset `expiresAt`.
     - **Confirmed Failure:** Action stranded before debit or after debit but before scraper dispatch $\rightarrow$ Mark `FAILED`, issue 100% compensating credit (`REF-SNJ-SCR-...`) if debit was committed, and unset `expiresAt`.
     - **Uncertain Outcome:** Action stranded during dispatch (`DISPATCHING_SCRAPER`) with indeterminate delivery status $\rightarrow$ Transition to `RECONCILIATION_REQUIRED`. The system does **not** blind-refund or blind-settle, preventing double-loss risk.
  4. **Admin Resolution:** Explicit manual resolution via `SanjayaVoiceCommander.resolveReconciliationAction` supporting `FULL_REFUND`, `PARTIAL_REFUND`, and `SETTLE`.

---

## 3. Retention & TTL Segregation
- **Decision:** Separate unexecuted directive proposals from settled financial transactions using selective TTL unsetting.
- **Mechanics:**
  - Staging proposals are created with `expiresAt: Date (now + 7 days)` indexed by `idx_sanjayaaction_expiresAt_ttl` with `expireAfterSeconds: 0`.
  - Upon transition to `COMPLETED`, `SETTLED`, or `FAILED`, the document executes `$unset: { expiresAt: '' }`.
  - Unsetting `expiresAt` permanently excludes the record from MongoDB's TTL background monitor, ensuring immutable audit retention and perpetual deduplication.

---

## 4. Webhook Validation & Financial Integrity
- **Decision:** `PaymentWebhookService` explicitly cross-validates workspace, currency, and exact amount against `PaymentOrder` before wallet credit.
- **Mechanics:**
  1. When handling Stripe `checkout.session.completed` or Razorpay `order.paid` webhooks, the service resolves the underlying `PaymentOrder`.
  2. Before transitioning to `PAID` or invoking `WalletLedgerService.recordCredit`, the service verifies:
     - `order.workspaceId.toString() === webhookWorkspaceId.toString()`
     - `order.currency.toUpperCase() === webhookCurrency.toUpperCase()`
     - `order.amount === webhookAmount` (including currency-specific decimal/paise normalization)
     - `order.status === 'PENDING'` (rejecting already expired, cancelled, or settled orders).
  3. Provider-scoped idempotency index on `{ gateway: 1, gatewayEventId: 1 }` in `PaymentEvent` prevents event replay attacks while permitting cross-provider event ID overlap.

---

## 5. Test Driver Environment Isolation
- **Decision:** Test drivers (`LeadScraperService`, `LlmGatewayService`) have a hard Node environment guard preventing execution outside `vyuhox_test`.
- **Mechanics:**
  ```javascript
  if (process.env.NODE_ENV !== 'test' || mongoose.connection.name !== 'vyuhox_test') {
    throw new Error('Test driver invoked in production environment');
  }
  ```
  - This check is enforced both during registration (`setTestDriver`) and execution (`executeWaterfallScrape`, `execute`).
  - Production environments and non-test databases can never accidentally bypass live external gateways or inject simulated fixture data.

---

## 6. Persistent Conversation Memory & 5-Level Autonomy Governance (WP-03.2)
- **Decision:** All dialogue turns save structured execution receipts, action pills, and financial cards in `SanjayaTurn.metadata`. Autonomy permissions and spending caps are strictly evaluated at the service boundary before any mutating action.
- **Mechanics:**
  1. **Turn Metadata Rehydration:**
     - Assistant turns store `{ title, action, targetTab, executedTask, recommendedActions, actionId, idempotencyKey, spokenText, authorizationCard }` inside `turn.metadata`.
     - `GET /api/sanjaya/history` rehydrates turns and cross-checks `SanjayaAction` live status: `STAGED` actions preserve pending authorization cards; `SETTLED` or `COMPLETED` actions mark `authorized: true` to prevent stale double authorizations after browser refreshes.
     - `POST /api/sanjaya/session/new` atomically updates `isActive: false` on previous active sessions and provisions a clean session.
  2. **5-Level Controlled Autonomy Hierarchy:**
     - Level 1 (*Observe & Advise*): All mutating tools (`CREATE_SOCIAL_POST`, `CREATE_AD_CAMPAIGN`, etc.) are halted at the governance gate. Read-only advisory and reporting queries are always permitted.
     - Level 2 (*Recommend & Stage* - Default): Mutating drafts and proposals permitted; paid operations staged with 1-click authorization cards.
     - Levels 3–5 (*Bounded to Full Autonomy*): Autonomous execution velocity subject to hard spend caps.
  3. **Financial Spend Cap Guardrails:**
     - `getTodaySpendUSD` computes daily DEBIT ledger records since midnight UTC.
     - Actions exceeding `maxSingleActionUSD` or pushing cumulative daily spend past `maxDailySpendUSD` are halted under Marcus CFO governance regardless of autonomy level.
  4. **Emergency Stop / Kill Switch:**
     - Setting `workspace.governance.emergencyStop = true` instantly freezes mutating execution across all 6 specialist agents and returns HTTP 403 on `/api/sanjaya/authorize-action`. Read-only coaching and governance commands ("Resume all AI agents") remain operational to permit recovery.
