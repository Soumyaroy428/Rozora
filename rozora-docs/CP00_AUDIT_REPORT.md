# CP-00 Audit Report — Supplied Documentation Inventory, Conflicts & Risk Register

**Checkpoint:** `CP-00` — Audit all 15 supplied documents  
**Date:** 2026-12-03  
**Status:** `TESTING` (pending final QA & GitHub approval)

---

## 1. Document Inventory (15 Original Baseline Documents + Supporting Docs)

All 15 original documents in `rozora-docs/` were read and audited alongside the 30 supporting governance, operational, and compliance documents listed in `DOCUMENTATION_INDEX.md`.

| # | Document | Primary Domain | Owning Roles | Audit Status |
|---|---|---|---|---|
| 1 | `PRD.md` | Product vision, personas, unit economics, KPIs, NFRs | Team Lead, Architect | Audited — clear baseline; legal/tax items flagged in `DECISIONS.md` |
| 2 | `DESIGN.md` | 3-tap UX, design tokens, mobile/web/admin screens | Frontend Engineer | Audited — complete token & screen baseline |
| 3 | `ARCHITECTURE.md` | High-level system diagram, Redis+PG locking, Socket.io, BullMQ, TOTP QR, monorepo layout | Architect, Backend, DevOps | Audited — **Conflict** with user-requested `server/` & `client/` layout; version checks needed (`ADR-002`, `ADR-003`) |
| 4 | `DATABASE.md` | PostgreSQL 16 + PostGIS DDL, 10 tables, double-entry flow, spatial query | Database Engineer | Audited — **Missing tables** for timetable, disputes, referrals, bans, Floor Override PIN; state enum mismatch with `BOOKING_AND_SHIFT_LIFECYCLE.md` |
| 5 | `API.md` | REST conventions, OTP/KYC endpoints, shift discovery/claim, attendance, Socket.io, webhooks | Backend Engineer | Audited — **Conflicts** on QR expiry & gateway naming; missing endpoints for employer/admin/refresh/logout/selfie presign |
| 6 | `AGENTS.md` | Non-negotiable financial, geospatial, DPDP, webhook, and testing invariants | Security, Backend, Reviewer | Audited — consistent; enforces `LedgerService`, integer paise, PostGIS, BullMQ |
| 7 | `README.md` | Repo structure, tech stack, quick start commands | DevOps, Team Lead | Audited — **Conflict** with `server/` & `client/` layout; references `@rozora/db` workspace |
| 8 | `PLAN.md` | 8-week engineering & Kolkata pilot plan | Team Lead | Audited — needs synchronization with `CHECKPOINTS.md` statuses |
| 9 | `SETUP.md` | Prerequisites, `docker-compose.yml`, `.env` template, migrate/seed/dev commands | DevOps Engineer | Audited — **Conflict** with `ENVIRONMENT_VARIABLES.md` (missing `RAZORPAY_WEBHOOK_SECRET`, `SOCKET_CORS_ORIGINS`, `SENTRY_DSN`, `FCM`) |
| 10 | `FEATURES.md` | Worker, Employer, Admin feature matrix & MVP vs V2 split | Architect, Frontend, Backend | Audited — V2 features (WhatsApp bot, Buddy Shifts, Standby, Pro-Rata) need explicit checkpoint mapping |
| 11 | `AUTH.md` | OTP, RS256 JWT, refresh rotation, RBAC, geofence/TOTP/selfie anti-fraud, DPDP | Security Engineer | Audited — solid baseline; needs exact Redis key TTLs & admin MFA/Zero Trust spec |
| 12 | `MCP.md` | `@rozora/mcp-server` security, 4 tools, 2 resources, audit trail, PII redaction | Backend, Security | Audited — clear; requires `admin_audit_logs` write before returning tool output |
| 13 | `INTEGRATIONS.md` | Cashfree/Razorpay pay-in & payout, Setu/Cashfree KYC, MSG91, FCM, R2, `opossum` | Backend, Security | Audited — **Conflict** on primary vs fallback pay-in/payout gateways |
| 14 | `TESTING.md` | Vitest, Testcontainers, Supertest, Playwright, Maestro, Suites A–D, CI gate | QA Automation Engineer | Audited — **Conflict** on QR expiry (`> 60s` vs `30s` step) |
| 15 | `DEBUGGING.md` | Correlation IDs, Pino, Sentry, SOPs 1–4, 2:00 AM IST reconciliation | DevOps, Performance | Audited — introduces **Floor Override PIN** (SOP 2) not yet in `DATABASE.md` or `API.md` |

*(Supporting documents 16–45 in `DOCUMENTATION_INDEX.md` are consistent with the baseline and clarify governance, threat modeling, runbooks, and compliance gates.)*

---

## 2. Conflict & Gap Register

| Conflict ID | Documents Involved | Description | Technical Impact | Proposed Resolution |
|---|---|---|---|---|
| **CONF-01** | User Request vs. `ARCHITECTURE.md` §6, `README.md` | User requested top-level `server/` (backend) and `client/` (frontend) folders. Docs specify `apps/*`, `services/*`, `packages/*`, `mcp-server/`. | Impacts `pnpm-workspace.yaml`, `turbo.json`, TypeScript `tsconfig` paths, Dockerfiles, and CI scripts. | Map `client/` (`worker-mobile`, `employer-web`, `admin-web`) and `server/` (`api`, `worker`, `mcp-server`), keeping shared `packages/` (`db`, `validators`, `config`). Record as `ADR-016` in `DECISIONS.md`. |
| **CONF-02** | `API.md` / `AUTH.md` vs. `TESTING.md` (`ADR-005`, `ADR-006`) | `API.md` & `AUTH.md` specify 30s TOTP QR (`±1` step = up to 60s), while `TESTING.md` Suite C tests expiry at `> 60s`. | Ambiguity in TOTP window tolerance and replay prevention. | Standardize 30s TOTP step with `window: 1` (±30s, max 60s) + Redis single-use nonce/jti replay cache (`ttl = 90s`). Confirm in `CP-02`. |
| **CONF-03** | `API.md` vs. `INTEGRATIONS.md` vs. `SETUP.md` | `API.md` §6 uses Cashfree for payouts and Razorpay for pay-ins; `INTEGRATIONS.md` lists Cashfree PG as primary pay-in and Razorpay as fallback; `SETUP.md` omits Razorpay env vars. | Affects webhook routes, adapter interfaces, and `.env.example`. | Implement provider-agnostic `PayinAdapter` and `PayoutAdapter` interfaces with Cashfree as primary for both and Razorpay/RazorpayX as configurable fallback; include both sets of env vars in `.env.example`. |
| **CONF-04** | `DATABASE.md` vs. `BOOKING_AND_SHIFT_LIFECYCLE.md` | `DATABASE.md` defines 5 shift statuses and 7 booking statuses; `BOOKING_AND_SHIFT_LIFECYCLE.md` proposes `DRAFT`, `PUBLISHED`, `EXPIRED`, `PAUSED`, `CHECKED_OUT_PENDING_REVIEW`, `APPROVED`, `REJECTED`, `REFUNDED`. | Prisma enums and state-machine transitions will diverge if not unified before `CP-08`. | Reconcile exact MVP state enums in `CP-03` / `CP-08` before writing Prisma schema. |
| **CONF-05** | `ARCHITECTURE.md` / `README.md` (`ADR-002`, `ADR-003`) | Docs specify `Expo SDK 58` and `Next.js 16.5`. | Package installation in `CP-04` will fail if exact versions do not exist on npm. | Verify latest compatible LTS/stable versions on npm during `CP-02` / `CP-04` and record pinned versions in `DECISIONS.md`. |
| **CONF-06** | `SETUP.md` vs. `ENVIRONMENT_VARIABLES.md` | `SETUP.md` `.env` template omits `SOCKET_CORS_ORIGINS`, `SENTRY_DSN`, `FCM` credentials, and `RAZORPAY_WEBHOOK_SECRET`. | Startup Zod validation (`ENVIRONMENT_VARIABLES.md`) would fail if `.env.example` is incomplete. | Unify `.env.example` with `ENVIRONMENT_VARIABLES.md` in `CP-04`. |

---

## 3. Missing Requirements & Unspecified Contracts

1. **Database Tables Missing from `DATABASE.md`:**
   - Worker college timetable blocks (required by `PRD.md` §6, `API.md` §3 `excludeClassConflicts=true`).
   - Disputes / mid-shift pro-rata flags & appeal records (`FEATURES.md` §2, `ATTENDANCE_AND_GEOFENCING.md`).
   - Referral tracking (`PLAN.md` §4: ₹50 bonus after 3 verified shifts).
   - Progressive no-show ban history (`PRD.md` §6).
   - Floor Override PINs (`DEBUGGING.md` SOP 2).
   - GST monthly invoices metadata & R2 object keys (`ARCHITECTURE.md` §4, `FEATURES.md` §2).
2. **API Endpoints Missing from `API.md`:**
   - Auth: `POST /auth/refresh`, `POST /auth/logout`.
   - KYC: DigiLocker/Aadhaar OKYC initiation & callback, PAN verification.
   - Worker: Timetable CRUD, `GET /bookings`, `POST /bookings/:id/cancel`, `POST /uploads/selfie-presign`, `GET /payouts`.
   - Employer: Store CRUD, `POST /wallet/topup`, `POST /shifts`, `POST /shifts/:id/cancel`, `GET /stores/:id/qr-seed`, `POST /stores/:id/override-pin`, `GET /invoices`.
   - Admin: KYC queue actions, ledger audit, dispute resolution, user suspension.
3. **Commercial & Legal Parameters (`ADR-011`–`ADR-015`):**
   - Exact cancellation windows, pro-rata formula, trust-tier thresholds, and versioned fee/GST config table.

---

## 4. Risk Register

| Risk ID | Category | Description | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| **RISK-01** | DevOps / Git | Parent directory `C:\Users\soumy\` has an active `.git` repo; `Rozora/` has no isolated `.git`. | High | High | Initialize `git init` inside `c:\Users\soumy\OneDrive\Desktop\Rozora` before `CP-04` and configure `.gitignore` before any commit. |
| **RISK-02** | Financial | Floating-point drift or direct `balance_paise` mutation causing ledger imbalance. | Medium | Critical | Enforce `BIGINT` paise, `LedgerService.commitBalancedTransaction()`, and Vitest zero-sum invariants (`CP-16`). |
| **RISK-03** | Concurrency | Double-booking under burst claims (50+ workers on 1 slot). | High | High | Two-layer Redis `SET NX PX` + PostgreSQL `SELECT ... FOR UPDATE` + 50-way Testcontainers stampede test (`CP-23`). |
| **RISK-04** | Security / Fraud | GPS spoofing, QR screenshot replay, or forged payment webhooks. | High | High | Server-side PostGIS `ST_DWithin`, `isMockLocation` + accuracy check, TOTP + Redis replay guard, raw-body HMAC verification (`CP-18`, `CP-24`, `CP-25`). |
| **RISK-05** | Legal / Compliance | Live money movement or Aadhaar/PAN storage violating RBI/DPDP/labour rules. | Medium | Critical | Keep all gateways in sandbox; store only salted SHA-256 `aadhaar_ref_hash`; block production payments until `LEGAL_AND_COMPLIANCE_REVIEW.md` sign-off. |
| **RISK-06** | External Deps | Missing sandbox credentials (Cashfree, Setu, MSG91, R2, FCM) blocking live integration tests. | High | Medium | Build clean adapter interfaces with deterministic local/sandbox mocks and report credential blockers explicitly per checkpoint. |
