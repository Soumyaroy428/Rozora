# Automated Testing Strategy & QA Pyramid — Rozora

## 1. Testing Pyramid & Tooling
* **Unit Tests (`Vitest`):** Fast, isolated tests for financial calculations, double-entry ledger balancing, TOTP QR verification, and pro-rata wage formulas.
* **Concurrency & Spatial Integration Tests (`Vitest` + `Testcontainers`):** Ephemeral Docker containers running real `postgis/postgis:16-3.4` and `redis:7-alpine` instances in CI.
* **API Contract & Webhook Chaos Tests (`Supertest` + `Vitest`):** End-to-end Fastify HTTP tests simulating duplicate and out-of-order payment webhooks.
* **End-to-End UI Tests:** **Playwright** for Next.js Employer/Admin web portals; **Maestro** for React Native Expo mobile flows.

---

## 2. Mandatory Financial & Concurrency Test Suites

### Suite A: Double-Entry Ledger Invariants
* Verifies `LedgerService.commitBalancedTransaction()` throws `UNBALANCED_LEDGER_TRANSACTION` whenever `SUM(entries.amountPaise) !== 0`.
* Verifies insufficient `EMPLOYER_WALLET` balance blocks shift escrow creation with `402 INSUFFICIENT_WALLET_BALANCE` without partial writes.
* Verifies duplicate `idempotencyKey` calls return the existing transaction cleanly without double-crediting or double-debiting.

### Suite B: 50-Worker Concurrent Shift Claim Stampede
* Spins up a 1-slot shift in Testcontainers PostgreSQL + Redis.
* Fires **50 parallel `POST /shifts/:id/claim` requests** using `Promise.allSettled()`.
* **Assertions:**
  * Exactly **1** request returns `201 Created`.
  * Exactly **49** requests return `409 Conflict` (`SHIFT_FULL`).
  * `shifts.slots_filled === 1` and `COUNT(*) FROM shift_bookings === 1`.

### Suite C: PostGIS 100m Geofence & Mock-GPS Boundary Tests
* Store pinned at Salt Lake Sector V (`22.5726, 88.4339`, `geofence_radius_m = 100`).
* **Assertions:**
  * Worker ping 45 meters away with valid 30s TOTP QR → `200 OK`.
  * Worker ping 135 meters away → `422 OUTSIDE_GEOFENCE`.
  * Worker ping 10 meters away with `isMockLocation: true` → `403 MOCK_LOCATION_DETECTED`.
  * Worker ping 10 meters away with expired TOTP QR (> 60s old) → `422 EXPIRED_QR_TOKEN`.

### Suite D: Payout Webhook Chaos & Idempotency
* Simulates Cashfree/RazorpayX sending the same `TRANSFER_SUCCESS` webhook **3 times concurrently**, followed by a stale `PROCESSING` event.
* **Assertions:** Worker is paid once, `WORKER_PAYABLE` is debited once, and `utr_number` remains intact.

---

## 3. CI/CD Quality Gate (GitHub Actions)
Every pull request executes:
1. `pnpm lint` & `pnpm typecheck` across all Turborepo packages.
2. `pnpm test:unit` (requires ≥ 95% coverage on `LedgerService`, `BookingService`, and `PayoutService`).
3. `pnpm test:integration` (runs Testcontainers PostGIS + Redis suite).
4. `pnpm build` (verifies Next.js, Fastify, and Expo bundles compile cleanly).
