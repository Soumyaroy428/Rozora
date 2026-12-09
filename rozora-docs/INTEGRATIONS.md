# Third-Party Indian Integrations & Resilience — Rozora

## 1. B2B Wallet Collections (Pay-Ins)
* **Providers:** **Cashfree Payment Gateway** (primary) / **Razorpay** (fallback).
* **Integration Pattern:**
  * Provision a dedicated **Virtual Bank Account (VAN)** + static B2B UPI QR per registered `store` so businesses can top up via NEFT, RTGS, or UPI at flat/minimal transaction fees instead of 2% credit card fees.
  * Listen to `PAYMENT_SUCCESS` webhooks, verify HMAC-SHA256 signatures, and execute `LedgerService.commitBalancedTransaction()` (`BANK_SETTLEMENT → EMPLOYER_WALLET`) keyed by `payin_${gatewayPaymentId}`.

---

## 2. Instant 24/7 Worker UPI Payouts
* **Providers:** **Cashfree Payouts V2** (`Standard Transfer V2` / `Validate Payout V2`) or **RazorpayX Payouts API**.
* **Execution Flow:**
  1. Manager approves check-out → DB commits `SHIFT_SETTLEMENT` and inserts `payouts` row (`status = 'PENDING'`, `idempotency_key = 'payout_booking_' + bookingId`).
  2. BullMQ `upi-payouts` worker sends `POST /payout/v2/transfers` passing `transfer_id = idempotency_key` and `transfer_mode = 'upi'`.
  3. **Webhook Handling (`TRANSFER_SUCCESS` / `TRANSFER_FAILED` / `TRANSFER_REVERSED`):**
     * On `SUCCESS`: Record `utr_number`, update `payouts.status = 'SUCCESS'`, commit `WORKER_PAYABLE → BANK_SETTLEMENT`, and emit `payout:settled` via Socket.io + WhatsApp.
     * On `REVERSED` (e.g., beneficiary bank frozen): Transition `payouts.status = 'REVERSED'`, notify worker to update UPI VPA, and page on-call ops.
  4. **Fallback Polling Reconciler:** A BullMQ repeatable job runs every 5 minutes to query `GET /payout/v2/transfers/:transferId` for any payout stuck in `PROCESSING` for > 3 minutes.

---

## 3. KYC & Bank Account Verification
* **Providers:** **Setu** or **Cashfree Verification Suite**.
* **3-Step Verification Pipeline:**
  1. **DigiLocker / Aadhaar OKYC:** Confirms legal name, age (≥ 18 years), and salted deduplication hash.
  2. **PAN Verification:** Validates PAN status for annual TDS compliance tracking.
  3. **UPI VPA Penny-Drop (`₹1` Reverse Penny-Drop / Validate VPA):** Confirms the UPI ID is active and performs fuzzy name matching (`≥ 80%` similarity) against the worker's Aadhaar name to prevent third-party account fraud.

---

## 4. Messaging, Push & Object Storage
* **WhatsApp Business API (MSG91 / Interakt):** Pre-approved utility templates for:
  * `shift_confirmed_sop`: Booking confirmation + 3-point Micro-SOP.
  * `shift_reminder_1h`: Automated T-60 min reminder with Google Maps link.
  * `standby_surge_alert`: Urgent backfill dispatch (`+₹50` bonus).
  * `upi_payout_receipt`: Instant wage credit confirmation with UTR.
* **Transactional SMS OTP (MSG91):** DLT-registered Principal Entity & Template IDs for Indian telecom delivery.
* **Push Notifications:** Firebase Cloud Messaging (FCM) via `expo-notifications`.
* **Object Storage (Cloudflare R2):** S3-compatible API with zero egress fees for live check-in selfies and generated GST ITC invoice PDFs, accessed exclusively via 15-minute presigned URLs.

---

## 5. Circuit Breakers & Retry Policies
* Wrap all external gateway SDKs in **`opossum` circuit breakers** (opens if error rate > 50% over 10 requests; half-opens after 30s).
* Configure BullMQ exponential backoff (`10s → 30s → 2m → 10m → 30m`) with Dead Letter Queue (DLQ) alerting to Slack/Better Stack.
