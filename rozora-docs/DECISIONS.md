# Architecture Decision and Open Questions Register — Rozora

Record decisions here. Do not silently resolve open questions in code.

## Summary Register

| ID | Topic | Current Source Position | Status / Action |
|---|---|---|---|
| `ADR-001` | Monorepo & package manager | Turborepo + `pnpm` (`corepack enable` needed locally) | **Accepted** (`CP-02`) |
| `ADR-002` | Mobile framework | `expo@58.1.1` (Expo SDK 58) verified on npm | **Accepted** (`CP-02`) |
| `ADR-003` | Web framework | `next@16.5.0` (Next.js 16.5) verified on npm | **Accepted** (`CP-02`) |
| `ADR-004` | Runtime & core backend | `Node.js v22.21.0` LTS, `fastify@5.12.8`, `socket.io@4.8.4`, `bullmq@6.7.12`, `typescript@7.0.2`, `zod@4.6.7`, `vitest@5.1.2` | **Accepted** (`CP-02`); pin stable `prisma` (avoid `-rc`) |
| `ADR-005` | QR lifetime & clock skew | 30s rotating TOTP (`otplib@13.6.0`), `±1` step (max 60s), `>60s` expired | **Accepted** (`CP-02`) |
| `ADR-006` | QR replay protection | TOTP + Redis single-use nonce/challenge key (`ttl = 90s`) | **Accepted** (`CP-02`) |
| `ADR-007` | Payout provider | Cashfree Payouts V2 primary / RazorpayX fallback behind `PayoutAdapter` | **Accepted (Sandbox)** (`CP-02`) |
| `ADR-008` | Employer funding | Cashfree PG / VAN primary, Razorpay fallback behind `PayinAdapter` | **Open (Legal/Provider)** — Sandbox only |
| `ADR-009` | KYC | Setu / Cashfree Verification Suite behind `KycAdapter` | **Open (Provider)** — Sandbox only |
| `ADR-010` | Aadhaar handling | Salted SHA-256 `aadhaar_ref_hash` only; raw Aadhaar never stored/logged | **Accepted** (`CP-02`) |
| `ADR-011` | Trust score | Role-based trust tier (Tier 2: ≥10 shifts & ≥4.8 rating) with human appeal | **Open (Product/Legal)** |
| `ADR-012` | Worker classification | B2B2C spot-work marketplace model | **Open (Indian Labour Law)** |
| `ADR-013` | GST treatment | 18% GST on platform commission only | **Open (CA/Tax Review)** |
| `ADR-014` | Instant payout SLA | Advertise provider-confirmed UTR status, not guaranteed bank SLA | **Open (Provider SLA)** |
| `ADR-015` | Fee & bonus schedule | Versioned fee/GST/standby config (no hardcoded rates) | **Open (Commercial Approval)** |
| `ADR-016` | `server/` & `client/` layout | Top-level `client/` (`worker-mobile`, `employer-web`, `admin-web`), `server/` (`api`, `worker`, `mcp-server`), shared `packages/` (`db`, `validators`, `config`) | **Accepted** (`CP-02`) |
| `ADR-017` | Pay-in / Payout gateway parity | Unify `API.md` & `INTEGRATIONS.md` via adapter pattern + both webhook routes | **Accepted** (`CP-02`) |
| `ADR-018` | Shift/Booking state enum alignment | Reconcile `DATABASE.md` and `BOOKING_AND_SHIFT_LIFECYCLE.md` enums | **Accepted** (`CP-03`: canonical enums in `CP03_UX_AND_WORKFLOWS.md`) |

---

## Detailed Decision Records

### `ADR-001` & `ADR-016` — Monorepo Layout (`client/`, `server/`, `packages/`) & Tooling
- **Status:** Accepted (`2026-12-03`)
- **Context:** Baseline `ARCHITECTURE.md` / `README.md` used `apps/*` and `services/*`. The user explicitly requested top-level `server/` (backend) and `client/` (frontend) folders. Local environment has `Node v22.21.0` and `Docker 29.4.1`; `pnpm` requires `corepack enable`.
- **Decision:** Configure Turborepo (`turbo@2.11.13`) + `pnpm` workspaces with:
  - `client/worker-mobile`, `client/employer-web`, `client/admin-web`
  - `server/api`, `server/worker`, `server/mcp-server`
  - `packages/db`, `packages/validators`, `packages/config`
- **Consequences:** All workspace imports (`@rozora/db`, `@rozora/validators`, `@rozora/config`) remain identical while respecting `client/` and `server/` separation.
- **Security/Privacy:** Keeps client bundles strictly isolated from server/DB/secrets packages.
- **Approver:** User + Engineering Team Lead.

### `ADR-002`, `ADR-003`, `ADR-004` — Runtime & Package Versions
- **Status:** Accepted (`2026-12-03`)
- **Context:** Verified live npm versions: `next@16.5.0`, `expo@58.1.1`, `fastify@5.12.8`, `socket.io@4.8.4`, `bullmq@6.7.12`, `otplib@13.6.0`, `vitest@5.1.2`, `turbo@2.11.13`, `typescript@7.0.2`, `zod@4.6.7`. Note: `prisma` latest tag on npm returned `8.0.0-rc.39` (release candidate).
- **Decision:** Adopt the verified stable versions above and pin `prisma` to its latest stable GA release (never `-rc`) in `CP-04` / `CP-08`.
- **Migration/Rollback:** Lockfile (`pnpm-lock.yaml`) pins exact versions.

### `ADR-005` & `ADR-006` — Dynamic TOTP QR Lifetime & Replay Protection
- **Status:** Accepted (`2026-12-03`)
- **Context:** `API.md`/`AUTH.md` specify a 30s rotating TOTP QR, while `TESTING.md` tests expiry at `>60s`.
- **Decision:** Use `otplib` with `step = 30s` and `window = 1` (±1 step = 60s max validity). Bind the QR payload to `{ storeId, shiftId, totpCode, timestamp }` and record `(bookingId, totpCode)` or challenge nonce in Redis (`SET NX EX 90`) to reject replay within the 60s window.
- **Security/Privacy:** Prevents QR screenshot sharing and clock-skew false rejections.

### `ADR-007`, `ADR-008`, `ADR-009`, `ADR-017` — Payment & KYC Adapter Boundaries
- **Status:** Accepted for Sandbox (`2026-12-03`); Live Production Blocked Pending Legal/Provider Sign-Off
- **Decision:** Implement `PayinAdapter`, `PayoutAdapter`, and `KycAdapter` interfaces in `server/`. Use Cashfree as primary and Razorpay as fallback for pay-ins/payouts, and Setu/Cashfree for KYC. Keep both `/webhooks/cashfree/*` and `/webhooks/razorpay/*` routes with raw-body HMAC verification.
- **Security/Privacy:** Zero live money movement until `LEGAL_AND_COMPLIANCE_REVIEW.md` and provider onboarding are approved.

### `ADR-010` — DPDP Act & Aadhaar Handling
- **Status:** Accepted (`2026-12-03`)
- **Decision:** Never collect, store, or log raw 12-digit Aadhaar or unmasked PAN. Persist only salted SHA-256 `aadhaar_ref_hash` and provider verification flags.
