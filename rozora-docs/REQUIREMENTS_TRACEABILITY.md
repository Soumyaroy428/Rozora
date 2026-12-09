# Requirements Traceability Matrix — Rozora

Use this file to connect each requirement to its implementation (`server/`, `client/`, `packages/` per `ADR-016`) and verification evidence. Keep it current at every checkpoint.

## Status Values
`NOT_STARTED` | `IN_PROGRESS` | `BLOCKED` | `TESTING` | `APPROVAL_PENDING` | `COMPLETED`

> A requirement is not complete merely because code exists. It needs passing tests and review evidence.

---

## 1. Core Architectural & Security Invariants (Baseline)

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-FIN-001` | Store money as integer paise (`BIGINT`, no floats) | MVP | `AGENTS`, `DATABASE` | `packages/db`, `packages/validators`, `server/api`, `server/worker` | All `*Paise` payloads | `shifts`, `shift_bookings`, `ledger_accounts`, `ledger_entries`, `payouts` | All financial displays (`tabular-nums`) | All authenticated | None | Unit + DB integration | `CP-08`, `CP-16` | `NOT_STARTED` | — |
| `RZ-FIN-002` | Balanced immutable double-entry ledger (`SUM = 0`) | MVP | `AGENTS`, `DATABASE` | `packages/db` (`LedgerService`) | Internal service | `ledger_accounts`, `ledger_transactions`, `ledger_entries` | Admin Ledger Explorer | `ADMIN` (read), System (write) | None | Vitest Suite A (zero-sum & immutability) | `CP-16` | `NOT_STARTED` | — |
| `RZ-FIN-003` | Deterministic idempotency for financial & booking mutations | MVP | `AGENTS`, `API` | `server/api`, `packages/db` | `Idempotency-Key` on wallet/shift/claim/checkout | `ledger_transactions`, `payouts` | All mutation triggers | `WORKER`, `EMPLOYER` | Payment/Payout gateways | Duplicate request & replay tests | `CP-16`–`CP-19`, `CP-23` | `NOT_STARTED` | — |
| `RZ-GEO-001` | Use PostGIS (`GEOGRAPHY(POINT, 4326)`) for all spatial math | MVP | `AGENTS`, `DATABASE` | `packages/db`, `server/api` | `GET /shifts/nearby`, `POST /bookings/:id/check-in` | `stores`, `shift_bookings` | Worker Feed, Check-In Radar | `WORKER`, `EMPLOYER` | None | PostGIS integration & boundary tests | `CP-09`, `CP-22`, `CP-25` | `NOT_STARTED` | — |
| `RZ-BKG-001` | Two-layer locking (`Redis SET NX PX` + PG `FOR UPDATE`) for shift claims | MVP | `AGENTS`, `TESTING` | `server/api` (`BookingService`) | `POST /shifts/:shiftId/claim` | `shifts`, `shift_bookings` | Worker Shift Detail | `WORKER` (KYC verified) | Redis | Vitest Suite B (50-worker stampede) | `CP-23` | `NOT_STARTED` | — |
| `RZ-SEC-001` | Never persist/log raw Aadhaar or unmasked PAN (`aadhaar_ref_hash` only) | MVP | `AGENTS`, `AUTH` | `server/api`, `server/worker` | KYC endpoints | `users` | Worker Onboarding KYC | `WORKER`, `ADMIN` | Setu / Cashfree KYC | Secret/PII log scan + unit tests | `CP-15` | `NOT_STARTED` | — |
| `RZ-SEC-002` | Verify webhook HMAC-SHA256 signature on raw body before parsing/DB | MVP | `AGENTS`, `API` | `server/api` | `POST /webhooks/cashfree/payout`, `POST /webhooks/razorpay/payin` | `payouts`, `ledger_transactions` | None | Gateway webhook | Cashfree / Razorpay | Invalid-signature & replay tests | `CP-18`, `CP-19` | `NOT_STARTED` | — |
| `RZ-API-001` | Standard API response envelope (`success`, `data`, `error`, `requestId`) | MVP | `API` | `server/api` | All REST routes | None | All clients | Public / Authenticated | None | Fastify contract tests | `CP-11` | `NOT_STARTED` | — |
| `RZ-AUTH-001` | Phone OTP login + RS256 15m JWT + 30d rotating refresh tokens | MVP | `AUTH`, `API` | `server/api` | `POST /auth/otp/send`, `POST /auth/otp/verify`, `POST /auth/refresh`, `POST /auth/logout` | `users` (+ Redis session family) | Onboarding / Login | Public -> Authenticated | MSG91 | Auth integration & replay revocation tests | `CP-12`, `CP-13` | `NOT_STARTED` | — |
| `RZ-ATT-001` | Server-authoritative 100m geofence, mock-GPS check, selfie & rotating QR | MVP | `API`, `TESTING` | `server/api` (`AttendanceService`) | `POST /bookings/:id/check-in` | `stores`, `shift_bookings` | Worker Check-In, Employer Live QR | `WORKER`, `EMPLOYER` | Cloudflare R2 | Vitest Suite C (boundary/mock/replay) | `CP-24`–`CP-26` | `NOT_STARTED` | — |
| `RZ-OPS-001` | Queue external HTTP side effects via BullMQ after DB commit | MVP | `AGENTS`, `ARCHITECTURE` | `server/worker`, `server/api` | Queues: `upi-payouts`, `shift-lifecycle`, `notifications`, `gst-invoicing` | `payouts`, `shift_bookings` | Admin Payout Monitor | System | Redis, Cashfree, MSG91, R2 | BullMQ worker & DLQ tests | `CP-19`, `CP-34`, `CP-36` | `NOT_STARTED` | — |
| `RZ-OBS-001` | Propagate `x-request-id` correlation IDs across HTTP, Socket.io, BullMQ & Pino | MVP | `DEBUGGING` | `server/api`, `server/worker` | All routes, sockets, jobs | `admin_audit_logs` | Admin Logs | `ADMIN` | Better Stack / Sentry | Log/trace correlation tests | `CP-11`, `CP-38` | `NOT_STARTED` | — |

---

## 2. Identity, Auth, RBAC & KYC

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-AUTH-002` | OTP rate limiting (3/10m per phone, 10/hr per IP) & max 3 verify attempts | MVP | `AUTH`, `API` | `server/api` | `POST /auth/otp/send`, `POST /auth/otp/verify` | Redis keys | Login Screen | Public | MSG91 | Rate-limit & lockout integration tests | `CP-12` | `NOT_STARTED` | — |
| `RZ-AUTH-003` | RBAC & strict tenant isolation (`WORKER`, `EMPLOYER`, `ADMIN`) | MVP | `AUTH` | `server/api` | All protected routes | `users`, `stores`, `shifts`, `shift_bookings`, `ledger_accounts` | All portals | Role-scoped | None | Cross-role & cross-employer IDOR tests | `CP-14` | `NOT_STARTED` | — |
| `RZ-KYC-001` | DigiLocker / Aadhaar OKYC + PAN verification (age ≥ 18, deduplication) | MVP | `FEATURES`, `INTEGRATIONS` | `server/api`, `client/worker-mobile` | `TBD (CP-15)` KYC endpoints | `users` | Worker KYC Flow | `WORKER`, `ADMIN` | Setu / Cashfree KYC | Sandbox OKYC & PAN state tests | `CP-15` | `NOT_STARTED` | — |
| `RZ-KYC-002` | UPI VPA penny-drop (`₹1`) & ≥ 80% beneficiary name match | MVP | `API`, `INTEGRATIONS` | `server/api`, `client/worker-mobile` | `POST /kyc/upi/penny-drop` | `users` | Worker KYC Step 3 | `WORKER` | Cashfree / Setu | Sandbox penny-drop & mismatch tests | `CP-15` | `NOT_STARTED` | — |
| `RZ-KYC-003` | Optional e-Shram UAN linking & annual engagement-day tracking | V2 | `PRD`, `FEATURES` | `server/api`, `client/worker-mobile` | `TBD` Profile/KYC update | `users` | Worker Profile | `WORKER`, `ADMIN` | e-Shram (future) | Unit + profile persistence tests | `CP-15`, `CP-30` | `NOT_STARTED` | — |

---

## 3. Financial Core (Wallet, Escrow, Payouts & Invoicing)

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-PAY-001` | Employer B2B prepaid wallet top-up via VAN / UPI QR & webhook credit | MVP | `INTEGRATIONS`, `DATABASE` | `server/api`, `packages/db`, `client/employer-web` | `POST /wallet/topup`, `POST /webhooks/*/payin` | `ledger_accounts`, `ledger_transactions`, `ledger_entries` | Employer Wallet Top-Up | `EMPLOYER` | Cashfree PG / Razorpay | Sandbox pay-in + webhook idempotency test | `CP-17`, `CP-18` | `NOT_STARTED` | — |
| `RZ-PAY-002` | Automatic escrow hold on shift publish & release/refund on cancel | MVP | `DATABASE`, `PAYMENTS_AND_LEDGER` | `server/api`, `packages/db` | `POST /shifts`, `POST /shifts/:id/cancel` | `shifts`, `ledger_accounts`, `ledger_transactions` | Employer Shift Builder | `EMPLOYER` | None | Insufficient balance (`402`) & escrow reconciliation tests | `CP-17`, `CP-21` | `NOT_STARTED` | — |
| `RZ-PAY-003` | Check-out approval commits `SHIFT_SETTLEMENT` & enqueues instant UPI payout | MVP | `API`, `DATABASE` | `server/api`, `server/worker`, `packages/db` | `POST /bookings/:id/check-out/approve`, `payout:settled` | `shift_bookings`, `payouts`, `ledger_*` | Employer Check-Out Drawer, Worker Receipt | `EMPLOYER` | Cashfree Payouts V2 / RazorpayX | End-to-end settlement + Suite D webhook chaos | `CP-19`, `CP-27` | `NOT_STARTED` | — |
| `RZ-PAY-004` | 5-min fallback payout reconciler & 2:00 AM IST daily settlement reconciliation | MVP | `INTEGRATIONS`, `DEBUGGING` | `server/worker` | BullMQ repeatable jobs | `payouts`, `ledger_entries` | Admin Payout Monitor | System, `ADMIN` | Cashfree / RazorpayX | Reconciler & drift-alert tests | `CP-19`, `CP-36` | `NOT_STARTED` | — |
| `RZ-INV-001` | Automated monthly GST ITC invoice PDF generation on platform fee | MVP | `FEATURES`, `ARCHITECTURE` | `server/worker`, `client/employer-web` | `gst-invoicing` queue, `GET /invoices` | `stores`, `ledger_entries` (+ invoice metadata `CP-08`) | Employer Invoices Tab | `EMPLOYER`, `ADMIN` | Cloudflare R2, React-PDF | PDF render + R2 presigned download test | `CP-36` | `NOT_STARTED` | — |

---

## 4. Marketplace, Stores, Shifts & Booking

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-MKT-001` | Multi-outlet store management with GSTIN, PostGIS pin-drop & geofence radius | MVP | `FEATURES`, `DATABASE` | `server/api`, `client/employer-web` | Store CRUD endpoints | `stores` | Employer Store Setup | `EMPLOYER` | Maps / Geocoding | Tenant-scoped store CRUD + PostGIS tests | `CP-20` | `NOT_STARTED` | — |
| `RZ-MKT-002` | 30-sec shift builder, 1-tap "Clone Shift" & validated lifecycle | MVP | `FEATURES`, `DATABASE` | `server/api`, `client/employer-web` | Shift CRUD, `shift:created` | `shifts` | Employer Shift Builder | `EMPLOYER` | Socket.io | Lifecycle state transition & escrow tests | `CP-21` | `NOT_STARTED` | — |
| `RZ-MKT-003` | PostGIS 2–5 km radius shift feed sorted by time/distance/wage | MVP | `API`, `DATABASE` | `server/api`, `client/worker-mobile` | `GET /shifts/nearby`, `shift:slot_updated` | `shifts`, `stores` | Worker Nearby Feed | `WORKER` | None | PostGIS radius & filter integration tests | `CP-22`, `CP-29` | `NOT_STARTED` | — |
| `RZ-MKT-004` | College timetable sync & server-side class conflict exclusion | V2 | `PRD`, `FEATURES`, `BOOKING_AND_SHIFT_LIFECYCLE` | `server/api`, `client/worker-mobile` | Timetable CRUD, `GET /shifts/nearby?excludeClassConflicts=true` | Timetable table (`TBD CP-08`) | Worker Timetable Grid | `WORKER` | None | Timezone-aware interval overlap tests | `CP-22`, `CP-29` | `NOT_STARTED` | — |
| `RZ-MKT-005` | Role-based trust gating (Tier 2: ≥ 10 shifts & ≥ 4.8 rating) | V2 | `FEATURES`, `DATABASE` | `server/api` | `POST /shifts/:id/claim` | `users`, `shifts` | Worker Feed / Detail | `WORKER` | None | Trust-tier `403 TRUST_TIER_LOCKED` tests | `CP-23` | `NOT_STARTED` | — |
| `RZ-MKT-006` | Favorite worker bookmarking & 10% repeat-booking commission tier | V2 | `PRD`, `FEATURES`, `DATABASE` | `server/api`, `client/employer-web` | `POST /bookings/:id/check-out/approve` | `store_favorite_workers`, `shifts` | Employer Favorites Tab | `EMPLOYER` | None | Fee calculation & favorite persistence tests | `CP-21`, `CP-31` | `NOT_STARTED` | — |
| `RZ-MKT-007` | Paid Standby Bench auto-backfill (+₹50 surge) & "Buddy Shift" pairing | V2 | `FEATURES`, `ARCHITECTURE` | `server/api`, `server/worker`, `client/worker-mobile` | `shift-lifecycle` queue | `shifts`, `shift_bookings` | Worker Standby & Buddy UI | `WORKER` | MSG91, FCM | T-15m no-show trigger & standby tests | `CP-23`, `CP-34` | `NOT_STARTED` | — |
| `RZ-MKT-008` | WhatsApp Bot shift posting parser | V2 | `FEATURES` | `server/api`, `server/worker` | WhatsApp webhook | `stores`, `shifts` | None (WhatsApp) | `EMPLOYER` (verified phone) | MSG91 / Interakt | Parser & authorization unit tests | `CP-34` | `NOT_STARTED` | — |

---

## 5. Attendance, Geofencing, Disputes & Reliability

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-ATT-002` | Dynamic 30s rotating TOTP QR generation & single-use replay rejection | MVP | `ARCHITECTURE`, `AUTH` | `server/api`, `client/employer-web` | `GET /stores/:id/qr-seed`, `POST /bookings/:id/check-in` | `stores` (+ Redis replay cache) | Employer Live Counter QR | `EMPLOYER`, `WORKER` | `otplib`, Redis | TOTP window & replay rejection tests | `CP-24` | `NOT_STARTED` | — |
| `RZ-ATT-003` | Live front-camera selfie upload via 15m presigned R2 URL & Socket.io arrival alert | MVP | `AUTH`, `INTEGRATIONS` | `server/api`, `client/worker-mobile`, `client/employer-web` | `POST /uploads/selfie-presign`, `booking:worker_arrived` | `shift_bookings` | Worker Check-In, Employer Roster | `WORKER`, `EMPLOYER` | Cloudflare R2, Socket.io | Presigned URL MIME/size & signed read tests | `CP-26`, `CP-33` | `NOT_STARTED` | — |
| `RZ-ATT-004` | Indoor venue Floor Override PIN (SOP 2) & configurable geofence radius (30–500m) | MVP | `DEBUGGING`, `DATABASE` | `server/api`, `client/employer-web`, `client/admin-web` | `POST /stores/:id/override-pin` | `stores` (+ PIN store `TBD CP-08`) | Employer Counter, Admin Store Edit | `EMPLOYER`, `ADMIN` | Redis | Override PIN expiry & geofence boundary tests | `CP-25`, `CP-27` | `NOT_STARTED` | — |
| `RZ-TST-001` | Mid-shift flag, pro-rata wage slider, dispute resolution & progressive no-show bans (7d/30d) | V2 | `PRD`, `FEATURES`, `DATABASE` | `server/api`, `client/employer-web`, `client/admin-web` | `POST /bookings/:id/check-out/approve`, Admin dispute routes | `shift_bookings`, `users` (+ Disputes/Bans `TBD CP-08`) | Employer Pro-Rata Drawer, Admin Dispute Desk | `EMPLOYER`, `ADMIN` | None | Pro-rata arithmetic, dispute & suspension tests | `CP-27`, `CP-31`, `CP-32` | `NOT_STARTED` | — |

---

## 6. Applications, Real-Time Events, Notifications & MCP Ops

| ID | Requirement | Release | Primary Doc | Owning Module(s) | API / Event | DB Entities | UI Screen | Permissions | External Deps | Verification | Checkpoint | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RZ-UI-001` | Worker Mobile App (Expo, MMKV offline Micro-SOP cache, 3-tap flow, Shareable Earning Card) | MVP | `DESIGN`, `FEATURES` | `client/worker-mobile` | REST + Socket.io | None (client) | Onboarding, Feed, Detail, Check-In, Receipt | `WORKER` | Expo, MMKV, FCM | Maestro E2E + responsive/a11y checks | `CP-28`–`CP-30`, `CP-37` | `NOT_STARTED` | — |
| `RZ-UI-002` | Employer Web Portal (Next.js + Tailwind + shadcn/ui, Counter Home, Live QR, Roster, Wallet, Invoices) | MVP | `DESIGN`, `FEATURES` | `client/employer-web` | REST + Socket.io | None (client) | Home, Live QR, Pro-Rata Drawer, Favorites/Invoices | `EMPLOYER` | Next.js | Playwright E2E + a11y checks | `CP-31`, `CP-37` | `NOT_STARTED` | — |
| `RZ-UI-003` | Admin Ops Console (War-Room Map, Ledger Explorer, KYC/Fraud Escalation Queue, Payout Monitor) | MVP | `DESIGN`, `FEATURES` | `client/admin-web` | REST + Socket.io | None (client) | War-Room, Ledger, KYC/Dispute Queue | `ADMIN` (MFA) | Next.js | Playwright E2E + RBAC checks | `CP-32`, `CP-37` | `NOT_STARTED` | — |
| `RZ-NTF-001` | Socket.io horizontal pub/sub (`hub:*`, `store:*`, `user:*`) with authorized room joins | MVP | `ARCHITECTURE`, `API` | `server/api` | `shift:created`, `shift:slot_updated`, `booking:worker_arrived`, `payout:settled` | None | All clients | Authenticated & room-authorized | Redis (`@socket.io/redis-adapter`) | Socket room auth & multi-instance tests | `CP-33` | `NOT_STARTED` | — |
| `RZ-NTF-002` | WhatsApp DLT/utility templates, SMS OTP & FCM push with `opossum` circuit breakers & DLQ | MVP | `INTEGRATIONS`, `NOTIFICATIONS_AND_EVENTS` | `server/worker` | `notifications` queue | `shift_bookings`, `payouts` | Mobile Push / WhatsApp | System | MSG91 / Interakt, FCM | Retry, backoff & circuit-breaker tests | `CP-34` | `NOT_STARTED` | — |
| `RZ-OPS-002` | `@rozora/mcp-server` with 4 ops tools, 2 resources, PII redaction & mandatory `admin_audit_logs` | MVP | `MCP` | `server/mcp-server` | MCP `stdio` / `SSE` | `admin_audit_logs`, `shifts`, `ledger_*`, `payouts` | MCP Client | `ADMIN` (`mcp:ops:read/write`) | Cloudflare Zero Trust | MCP tool, PII redaction & audit log tests | `CP-35` | `NOT_STARTED` | — |
| `RZ-OPS-003` | Staging/production readiness (Docker, CI/CD, backups, alerts, p95 < 150ms load test) | MVP | `PRD`, `TESTING`, `DEPLOYMENT` | Root CI, `server/*`, `client/*` | Health & metrics | All | All | DevOps / Admin | GitHub Actions, Docker, Mumbai `ap-south-1` | Load test + full E2E + security audit | `CP-06`, `CP-07`, `CP-37`–`CP-39` | `NOT_STARTED` | — |
