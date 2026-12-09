# 8-Week Engineering & Hyperlocal Launch Plan — Rozora

## Phase 1: Foundation, KYC & Double-Entry Ledger (Weeks 1–2)
* **Deliverables:**
  * Initialize Turborepo monorepo (`apps/*`, `services/*`, `packages/*`) with shared TypeScript & Zod configs.
  * Provision PostgreSQL 16 + PostGIS and Redis 7 in Mumbai (`ap-south-1`).
  * Implement MSG91 DLT SMS OTP authentication with RS256 JWT + Redis refresh token rotation.
  * Integrate Setu / Cashfree Verification Suite (DigiLocker Aadhaar OKYC, PAN validation, and UPI VPA penny-drop).
  * Build and unit-test `LedgerService` with zero-sum double-entry transactions (`EMPLOYER_WALLET`, `ESCROW_HOLD`, `WORKER_PAYABLE`, `PLATFORM_REVENUE`, `GST_PAYABLE`, `BANK_SETTLEMENT`).
* **Exit Criteria:** 100% unit test pass rate on double-entry ledger balancing and duplicate idempotency key rejection.

---

## Phase 2: Core Shift Loop & Instant UPI Payouts (Weeks 3–4)
* **Deliverables:**
  * Build Employer Web Dashboard: store pin-drop setup, B2B prepaid wallet top-up, 30-second shift creator, and full-screen 30-second rotating TOTP QR screen.
  * Build Worker Expo App: PostGIS 5 km radius shift feed, Redis + PostgreSQL atomic shift claiming, 100m geofence + live selfie + QR check-in.
  * Build BullMQ `upi-payouts` worker calling Cashfree Payouts V2 / RazorpayX with HMAC-SHA256 webhook reconciliation and UTR recording.
  * Wire Socket.io real-time slot updates and arrival selfie alerts.
* **Exit Criteria:** End-to-end sandbox shift flow completes from shift post → claim → check-in → check-out approval → UPI webhook UTR in under 30 seconds.

---

## Phase 3: Reliability Moats, Anti-Fraud & Observability (Weeks 5–6)
* **Deliverables:**
  * Ship **Paid Standby Bench** auto-backfill (triggers +₹50 surge alert if primary worker fails to check in 15 minutes before start time).
  * Implement **Favorite Worker Tier** (drops platform commission from 15% to 10% on repeat bookings to prevent off-app poaching).
  * Build **Mid-Shift Flag & Pro-Rata Slider** for partial shift disputes.
  * Automate monthly GST ITC tax invoice PDF generation stored on Cloudflare R2.
  * Configure Sentry crash reporting, Pino log shipping to Better Stack, Cloudflare WAF rate limits, and `@rozora/mcp-server` for internal ops.
* **Exit Criteria:** Concurrency load test passes with 50 simultaneous workers claiming a 1-slot shift (1 success, 49 clean `409 SHIFT_FULL` responses, zero wallet drift).

---

## Phase 4: Kolkata Hyperlocal Pilot Playbook (Weeks 7–8)
* **Target Cluster:** Salt Lake Sector V & New Town (Action Area I), Kolkata.
* **Supply Acquisition (200 Verified College Students — Zero Paid Ads):**
  * Recruit 10 campus ambassadors across engineering and degree colleges near Salt Lake/New Town.
  * Offer a **₹50 UPI referral bonus** unlocked strictly after a referred student completes **3 verified shifts**.
  * Promote the shareable **"Chai-Break" Earning Card** on WhatsApp Status and Instagram Stories.
* **Demand Acquisition (20 Anchor Outlets):**
  * Walk into 25 QSRs, cloud kitchens, and dark stores in Sector V; pitch **zero upfront listing cost**, free first-shift trial credit, and guaranteed standby replacement.
* **Pilot Success Gate:** Achieve ≥ 85% shift fill rate and ≤ 5% no-show rate across 300+ completed shifts before expanding to Park Street and South Kolkata.

---

## Checkpoint Execution Status
- `CP-00` (Audit all 15 supplied documents): `COMPLETED` (local doc audit; GitHub push deferred to code checkpoints per user instruction) — See [CP00_AUDIT_REPORT.md](./CP00_AUDIT_REPORT.md).
- `CP-01` (Requirements traceability): `COMPLETED` — Full traceability matrix delivered in [REQUIREMENTS_TRACEABILITY.md](./REQUIREMENTS_TRACEABILITY.md).
- `CP-02` (Architecture and technology decision review): `COMPLETED` — ADRs `ADR-001`–`ADR-018` finalized in [DECISIONS.md](./DECISIONS.md); `server/`/`client/` layout reflected in [ARCHITECTURE.md](./ARCHITECTURE.md) & [README.md](./README.md).
- `CP-03` (UX and domain workflows): `COMPLETED` — Role journeys, screen map, and unified state diagrams delivered in [CP03_UX_AND_WORKFLOWS.md](./CP03_UX_AND_WORKFLOWS.md).
- `CP-04` (Monorepo and package manager): `COMPLETED` — Committed (`2ab3791`) and pushed to `origin/main` (`https://github.com/Soumyaroy428/Rozora.git`).
- `CP-05` (Shared tooling): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-06` (Docker local infrastructure): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-07` (CI baseline): `COMPLETED` — Committed (`5ad4228`) and pushed to `origin/main` (Phase 1 complete).
- `CP-08` (Domain schema): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-09` (Migrations and extensions): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-10` (Seed and test fixtures): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-11` (Fastify foundation): `COMPLETED` — Committed and pushed to `origin/main` (Phase 2 complete).
- `CP-12` (OTP send/verify): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-13` (Session lifecycle): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-14` (RBAC and tenant isolation): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-15` (KYC provider adapters): `COMPLETED` — Committed and pushed to `origin/main` (Phase 3 complete).
- `CP-16` (Ledger engine): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-17` (Employer balance and escrow model): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-18` (Payment collection): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-19` (Payout processing): `COMPLETED` — Committed and pushed to `origin/main` (Phase 4 complete).
- `CP-20` (Employer/store management): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-21` (Shift creation and lifecycle): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-22` (Geospatial discovery): `COMPLETED` — Committed and pushed to `origin/main`.
- `CP-23` (Atomic shift booking): `COMPLETED` — Committed and pushed to `origin/main` (Phase 5 complete).
- `CP-24` (Dynamic QR validation): `IN_PROGRESS` (Stage 1 Review).
- `CP-05` – `CP-39`: `NOT_STARTED` — See [CHECKPOINTS.md](./CHECKPOINTS.md).
