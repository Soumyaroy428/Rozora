# Observability, Telemetry & Production Runbooks — Rozora

## 1. Distributed Tracing & Structured Logging
* **End-to-End Correlation IDs:** Cloudflare or Fastify generates a unique `x-request-id` (`req_*`) on every incoming request and propagates it into Socket.io events, BullMQ job payloads (`job.data.correlationId`), and external gateway headers.
* **Structured JSON Logs (`Pino`):** Every log line includes `{ level, time, correlationId, userId, bookingId, shiftId, durationMs }` and streams asynchronously to **Better Stack / Axiom**.
* **Crash & Performance Monitoring (`Sentry`):** Source-mapped error tracking across Expo React Native, Next.js dashboards, and Fastify API workers.

---

## 2. Production Incident Runbooks (On-Call SOPs)

### SOP 1: Manager Approved Check-Out, Worker Has Not Received UPI Payout
* **Symptoms:** Booking shows `COMPLETED`, worker reports money not credited after > 2 minutes.
* **Diagnosis Steps:**
  1. Query `payouts` by `booking_id` (or run MCP tool `get_shift_diagnostics`).
  2. Check `status`, `gateway_transfer_id`, `utr_number`, and `failure_reason`.
  3. Inspect the BullMQ `upi-payouts` queue and Dead Letter Queue in Redis.
* **Resolution:**
  * If `status === 'PROCESSING'` and `utr_number` is null: NPCI/UPI bank switch is experiencing latency. Wait for the 5-minute polling reconciler or query Cashfree/RazorpayX transfer status API.
  * If `status === 'FAILED'` due to transient gateway timeout: Trigger `retry_failed_payout` (which reuses the **exact same `idempotency_key`**).
  * If `status === 'FAILED'` due to invalid/frozen VPA: Prompt worker in-app to re-verify a new UPI ID via penny-drop, then retry payout.
  * **Never** manually insert a second row into `payouts` for the same `booking_id`.

---

### SOP 2: Indoor Mall or Basement Dark Store GPS Drift (`OUTSIDE_GEOFENCE`)
* **Symptoms:** Worker is physically standing at the store counter inside a concrete mall (e.g., City Centre / Axis Mall) or basement dark store, but GPS drifts 110–140m away.
* **Diagnosis Steps:**
  1. Check `check_in_distance_m` and `accuracyMeters` in API logs for the failed `422 OUTSIDE_GEOFENCE` request.
* **Resolution:**
  1. Immediate relief: Store manager generates a 1-time **Floor Override PIN** on the Employer Dashboard so the worker can complete check-in immediately alongside the live selfie + rotating QR scan.
  2. Permanent fix: Update `stores.geofence_radius_m` from `100` to `150`–`180` meters for that indoor venue in the Admin Console.

---

### SOP 3: Nightly Ledger Drift or Unbalanced Transaction Alert
* **Symptoms:** Automated 2:00 AM IST integrity check flags a discrepancy between `ledger_accounts.balance_paise` and `SUM(ledger_entries.amount_paise)`.
* **Diagnosis Steps:**
  1. Run:
     ```sql
     SELECT transaction_id, SUM(amount_paise)
     FROM ledger_entries
     GROUP BY transaction_id
     HAVING SUM(amount_paise) <> 0;
     ```
  2. Run MCP tool `audit_ledger_account` on the flagged account.
* **Resolution:** Freeze automated payouts for the affected account, trace the `correlationId` in Better Stack logs, and post a compensating balanced adjustment entry (`admin_audit_logs` documented).

---

### SOP 4: Payment Gateway Webhook Signature Failure (`401 Invalid Signature`)
* **Symptoms:** Employer topped up wallet or UPI payout settled at bank, but Rozora status did not update; logs show `WEBHOOK_SIGNATURE_MISMATCH`.
* **Diagnosis Steps:**
  1. Verify `CASHFREE_WEBHOOK_SECRET` / `RAZORPAY_WEBHOOK_SECRET` matches the active dashboard secret (check for recent secret rotation).
  2. Confirm Fastify raw-body parser is enabled on `/webhooks/*` routes so JSON whitespace normalization does not alter the HMAC payload.
* **Resolution:** Fix secret / raw-body config and replay the missed webhook event from the Cashfree/Razorpay developer dashboard (idempotency keys ensure safe replay).

---

## 3. Automated Daily Financial Reconciliation (2:00 AM IST)
A scheduled BullMQ cron job downloads the previous day's settlement report from Cashfree/RazorpayX and reconciles every `utr_number` and `gateway_transfer_id` against Rozora's `BANK_SETTLEMENT` ledger entries, posting a daily reconciliation summary to the internal `#finance-alerts` channel.
