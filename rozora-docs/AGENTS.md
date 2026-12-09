# AGENTS.md — AI Coding Agent Invariants & Engineering Rules

This repository powers **Rozora**, a real-time spot-work marketplace and financial escrow/UPI payout engine in India. Any AI coding assistant (Cursor, Claude Code, Copilot, Gemini CLI) modifying this codebase **must strictly obey the following invariants**.

---

## 1. Non-Negotiable Financial & Ledger Invariants
1. **Integer Paise Only:** Never represent money using `FLOAT`, `DOUBLE`, `REAL`, or unrounded JavaScript floating-point math. All amounts in PostgreSQL (`BIGINT`), API payloads (`*Paise`), and TypeScript services must be integer paise (`₹400.00` = `40000`). Use `Math.round()` only when computing percentage fees/GST from integer inputs.
2. **Never Mutate `ledger_accounts.balance_paise` Directly:** Never write raw `UPDATE ledger_accounts SET balance_paise = ...` queries in feature code. Every balance change must go through `LedgerService.commitBalancedTransaction()`, which atomically:
   * Checks `ledger_transactions.idempotency_key` for duplicate execution.
   * Locks affected `ledger_accounts` rows in deterministic UUID order (`SELECT ... FOR UPDATE`) to prevent deadlocks.
   * Verifies `entries.reduce((sum, e) => sum + e.amountPaise, 0) === 0n`.
   * Inserts immutable `ledger_entries` and updates cached `balance_paise` within a single Prisma `$transaction`.
3. **Mandatory Deterministic Idempotency Keys:** Every wallet top-up, shift escrow hold, shift settlement, and UPI payout must pass a deterministic idempotency key (e.g., `payout_booking_${bookingId}`).

---

## 2. Geospatial & Concurrency Rules
4. **PostGIS for All Spatial Math:** Never implement Haversine distance formulas in TypeScript. Always delegate radius filtering and 100m geofence checks to PostgreSQL PostGIS (`ST_DWithin`, `ST_Distance`) using `GEOGRAPHY(POINT, 4326)`.
5. **Two-Layer Shift Claim Locking:** Any code modifying shift slot availability must acquire the Redis mutex (`lock:shift:claim:${shiftId}`) AND lock the `shifts` database row with `FOR UPDATE` before incrementing `slots_filled`.

---

## 3. Security & Privacy (DPDP Act & Indian KYC)
6. **Zero Raw Government IDs in Logs or DB:** Never log or store raw 12-digit Aadhaar numbers or unmasked PAN numbers. Store only salted SHA-256 deduplication hashes (`aadhaar_ref_hash`) and KYC verification status flags returned by Setu/Cashfree.
7. **Webhook Signature Verification First:** Every payment/payout webhook handler must verify the cryptographic HMAC-SHA256 signature against the raw request body before parsing JSON or touching the database.

---

## 4. Code Architecture & Testing Standards
8. **Thin Fastify Route Handlers:** Route files in `services/api/src/routes/` may only perform Zod/JSON schema validation, extract authenticated `req.user`, and invoke domain services (`BookingService`, `LedgerService`, `PayoutService`).
9. **Async Side Effects via BullMQ:** Never invoke external HTTP APIs (Cashfree Payouts, MSG91 WhatsApp, Cloudflare R2 PDF generation) synchronously inside a database transaction or HTTP request handler. Enqueue a BullMQ job after the DB transaction commits.
10. **Required Test Coverage:** Any PR touching `LedgerService`, `BookingService`, or `PayoutService` must include Vitest unit/integration tests verifying zero-sum ledger balance, concurrency safety, and duplicate webhook idempotency.
