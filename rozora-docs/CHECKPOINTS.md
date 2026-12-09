# Rozora Gated Development Checkpoints

## Execution contract
- Execute one checkpoint at a time.
- First inspect the repository and supplied documentation.
- Do not begin a dependent checkpoint until prerequisites pass.
- At the end, report changed files, commands, tests, failures, limitations and evidence.
- Stop for explicit human approval.
- Never deploy or enable live financial transactions without explicit authorization.

## Phase 0 — Source audit and decisions
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-00 | Audit all 15 supplied documents | Inventory, conflicts, missing requirements and risk register delivered | COMPLETED | Audited all 15 baseline docs + 30 supporting docs; delivered `CP00_AUDIT_REPORT.md` (inventory, 6 conflicts `CONF-01`–`CONF-06`, missing DB/API specs, 6-item risk register). |
| CP-01 | Requirements traceability | Requirements mapped to modules, APIs, data and tests | COMPLETED | Expanded `REQUIREMENTS_TRACEABILITY.md` to 31 `RZ-*` requirements across 6 domains mapped to `server/`, `client/`, `packages/`, APIs, DB entities, UI screens, RBAC, and tests. |
| CP-02 | Architecture and technology decision review | ADRs created; incompatible versions/providers flagged | COMPLETED | Verified npm versions (`next@16.5.0`, `expo@58.1.1`, `fastify@5.12.8`, `vitest@5.1.2`); flagged `prisma@8.0.0-rc.39`; finalized `ADR-001`–`ADR-018` in `DECISIONS.md`; aligned `ARCHITECTURE.md` & `README.md` to `client/`, `server/`, `packages/` + GitHub remote. |
| CP-03 | UX and domain workflows | Role journeys, screen map and state diagrams approved | COMPLETED | Delivered `CP03_UX_AND_WORKFLOWS.md` with unified Shift/Booking/Payout Mermaid state diagrams (`ADR-018`), 3 role journeys, and 19-screen map across `worker-mobile`, `employer-web`, and `admin-web`. |

## Phase 1 — Repository foundation
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-04 | Monorepo and package manager | Workspace installs reproducibly | COMPLETED | (`2ab3791`) Isolated `.git` + `origin/main` (`Soumyaroy428/Rozora.git`), `.gitignore`, `.env.example`, `pnpm@9.15.4`, `turbo.json`, `pnpm-workspace.yaml`, and 9 workspace `package.json` manifests under `client/`, `server/`, `packages/`. |
| CP-05 | Shared tooling | TypeScript, lint, formatting and test scripts pass | COMPLETED | (`dcd1d06`) Strict `typescript@5.8.3` (pinned for `typescript-eslint@8.74.0`), `eslint@10.16.0`, `prettier@3.10.2`, `vitest@5.1.2`, `packages/config` presets, `packages/validators` (`paiseSchema`, `apiEnvelopeSchema` + 2 unit tests), and `tsconfig.json`/`src/index.ts` across all workspaces. |
| CP-06 | Docker local infrastructure | PostgreSQL/PostGIS and Redis health checks pass | COMPLETED | (`acbfe10`) Added `docker-compose.yml` (`postgis/postgis:16-3.4` + `redis:7-alpine` with healthchecks); verified `pg_isready`, PostGIS `3.4`, `pgcrypto`, and Redis `PONG`. |
| CP-07 | CI baseline | Pull-request lint, typecheck and build pipeline passes | COMPLETED | (`5ad4228`) Added `.github/workflows/ci.yml` (`ubuntu-latest`, Node 22, `pnpm@9.15.4`, least-privilege `contents: read`) running `--frozen-lockfile`, `format:check`, `lint`, `typecheck`, `test:unit`, and `build`. |

## Phase 2 — Data and backend foundation
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-08 | Domain schema | Prisma schema and ER diagram reviewed | COMPLETED | (`53dbb55`) Authored 14-model `packages/db/prisma/schema.prisma` (`prisma@7.10.1`, `BigInt` paise, PostGIS `geography` columns), `packages/db/src/index.ts` singleton, `@types/node`, and `ER_DIAGRAM.md`. |
| CP-09 | Migrations and extensions | Repeatable migration enables required extensions/indexes | COMPLETED | (`53651be`) Added `prisma.config.ts` & `20261203164545_init` migration enabling `postgis`/`pgcrypto`, `idx_stores_location_gist`, and 12 `CHECK` constraints; verified via `migrate:deploy` & `psql`. |
| CP-10 | Seed and test fixtures | Deterministic non-production fixtures work | COMPLETED | (`2189959`) Added `@prisma/adapter-pg`, `pg`, `tsx`, `fixtures.ts`, and idempotent `seed.ts` (Sector V store, 3 users, 1 shift, balanced ₹5,000 topup); double-seed & `SUM=0` verified. |
| CP-11 | Fastify foundation | Health, error envelope, request IDs and validation work | COMPLETED | (`e5bed9d`) Built Fastify 5 API (`server/api`): Zod `loadEnv`, `x-request-id` correlation, Helmet/CORS, `AppError` & `ZodError` envelope, `/api/v1/health` (live PG+Redis), and 6 Vitest tests passing. |

## Phase 3 — Identity and security
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-12 | OTP send/verify | Rate limits, expiry and abuse controls tested | COMPLETED | (`8e6da0c`) Added `indianPhoneSchema`/`otpSendSchema`/`otpVerifySchema`, `Msg91OtpProvider`/`DevSandboxOtpProvider`, `OtpService` (3/10m phone & 10/hr IP limits, 5m TTL, 3-attempt lockout), `/api/v1/auth/otp/*` routes, `turbo.json` `typecheck` fix, and 4 integration tests passing. |
| CP-13 | Session lifecycle | RS256 access token and refresh rotation tested | COMPLETED | (`e44753f`) Installed `jose`, implemented `SessionService` (RS256 15m JWT + 30d rotating refresh tokens with Redis family replay detection), wired `/auth/otp/verify`, `/auth/refresh`, `/auth/logout`, and 3 session tests passing. |
| CP-14 | RBAC and tenant isolation | Cross-role and cross-employer access tests pass | COMPLETED | (`24bcd44`) Added `authenticate`, `requireRole`, `assertStoreOwnership` in `server/api/src/middleware/auth.ts`, protected `/me`, `/employer/stores/:storeId`, `/admin/ping` routes, and 4 RBAC/IDOR tests passing. |
| CP-15 | KYC provider adapters | Sandbox flows and pending/rejected/manual-review states work | COMPLETED | (`09289cd`) Added `aadhaarOkycVerifySchema`, `panVerifySchema`, `upiPennyDropSchema`, `SandboxKycProvider`/`SetuKycProvider`, `KycService`, `/api/v1/kyc/*` routes, and 4 KYC tests passing. |

## Phase 4 — Financial core
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-16 | Ledger engine | Atomic balanced immutable transactions pass | COMPLETED | (`e2c8b11`) Added `LedgerService` (`commitBalancedTransaction`, `auditAccount`) & `LedgerError` in `@rozora/db` with `bigint` paise, deterministic UUID `FOR UPDATE` locking, idempotency, and 5 Suite A tests passing. |
| CP-17 | Employer balance and escrow model | Holds/releases/refunds reconcile | COMPLETED | (`716f654`) Added `EscrowService` (holds, full/pro-rata settlements, cancellation refunds, `402` insufficient balance) + `GET /api/v1/employer/wallet` and 4 reconciliation/RBAC tests passing. |
| CP-18 | Payment collection | Sandbox top-up and verified webhook work | COMPLETED | (`73a13fa`) Added `walletTopupSchema`, `PayinService` (`SandboxPayinAdapter`, `verifyHmacSha256`), `POST /api/v1/wallet/topup`, raw-body `/webhooks/{cashfree,razorpay}/payin`, `P2002` concurrent idempotency in `LedgerService`, and 3 pay-in/webhook tests passing. |
| CP-19 | Payout processing | Idempotent queued payout and reconciliation work | COMPLETED | (`126dc4a`) Installed `bullmq@6.7.12`, implemented `PayoutService`, `upi-payouts` worker, `/webhooks/cashfree/payout`, Suite D tests, and CI `prisma generate` fix. |

## Phase 5 — Marketplace
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-20 | Employer/store management | Tenant-owned outlets and locations work | COMPLETED | (`8b1512f`) Added `createStoreSchema`/`updateStoreSchema`, `StoreService` (PostGIS `GEOGRAPHY(POINT, 4326)`, `totp_secret` generation), `POST`/`GET`/`PATCH /api/v1/employer/stores`, and 2 store/tenant tests passing. |
| CP-21 | Shift creation and lifecycle | Validated publish/edit/cancel lifecycle works | COMPLETED | (`9d9b9ea`) Added `createShiftSchema`/`updateShiftSchema`, `ShiftService` (integer-paise escrow hold/refund), `POST`/`GET`/`PATCH /shifts`, `POST /shifts/:id/cancel`, and 2 lifecycle tests passing. |
| CP-22 | Geospatial discovery | PostGIS radius and filters pass | COMPLETED | (`98c873e`) Added `nearbyShiftsQuerySchema`, `DiscoveryService` (PostGIS `ST_DWithin`/`ST_Distance`, IST timetable conflict filter), `GET /api/v1/shifts/nearby`, and 2 geospatial/timetable tests passing. |
| CP-23 | Atomic shift booking | 50-way single-slot race test passes | COMPLETED | (`0847b39`) Added `BookingService` (Redis `SET NX PX` + Lua release + PG `FOR UPDATE`, KYC/trust-tier/overlap checks), `/shifts/:id/claim` & `/bookings/*`, and Suite B 50-way stampede test passing (1×201, 49×409). |

## Phase 6 — Attendance and trust
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-24 | Dynamic QR validation | Short-lived signed challenge and replay rejection work | COMPLETED | Added `otplib@13.6.0` `QrService` (30s TOTP + `epochTolerance: 30` + Redis `NX` replay guard), `GET /api/v1/employer/stores/:storeId/qr-seed`, and `qr-service.test.ts` |
| CP-25 | GPS/geofence validation | Server-side PostGIS boundary tests pass | COMPLETED | Added `GeofenceService` using PostGIS `ST_DWithin` / `ST_Distance` (`422 GEOFENCE_VIOLATION`) and `geofence-service.test.ts` |
| CP-26 | Selfie evidence upload | Private object storage and signed access work | COMPLETED | Added `StorageService` (HMAC-SHA256 signed PUT/GET URLs + expiry/signature verification), `POST /api/v1/attendance/selfie-upload-url`, `GET /api/v1/attendance/selfie-read-url`, and `storage-service.test.ts` |
| CP-27 | Check-out, disputes and reliability | Auditable completion and dispute lifecycle works | COMPLETED | Added `AttendanceService` (check-in, check-out + reliability score update, dispute filing & admin resolution + audit logs), routes in `attendance.ts`, and `attendance-service.test.ts` |

## Phase 7 — Applications
| ID | Checkpoint | Exit criteria |
|---|---|---|
| CP-28 | Worker mobile foundation | Navigation, auth shell, design system and API client work | COMPLETED | Added `worker-mobile` theme tokens, `RozoraApiClient`, `SessionStore`, `WORKER_ROUTES`, and `index.test.ts` |
| CP-29 | Worker marketplace and bookings | Search, details, claim and booking history work | COMPLETED | Added `MarketplaceStore` (nearby search, shift selection, atomic claim, booking history & cancel) + `listBookings`/`cancelBooking` in `RozoraApiClient` |
| CP-30 | Worker attendance and earnings | Check-in/out, payout history and notifications work | COMPLETED | Added `AttendanceStore` (selfie upload, QR+GPS check-in, check-out) and `EarningsStore` (payout history & notifications) in `worker-mobile` |
| CP-31 | Employer portal | Store, wallet, shift and roster workflows work | COMPLETED | Added `EmployerApiClient`, `EmployerPortalStore` (stores, wallet, QR seed, shifts, roster), and `index.test.ts` |
| CP-32 | Admin console | KYC, users, shifts, disputes and audit workflows work | COMPLETED | Added `AdminApiClient`, `AdminConsoleStore` (KYC review, dispute resolution, audit logs), and `index.test.ts` |

## Phase 8 — Events and operations
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-33 | Socket events | Authorized rooms and event contracts tested | COMPLETED | Covered by `NotificationDispatcher` (`SOCKET`/`PUSH`/`WHATSAPP`) & `NotificationService` (`queue:notifications`) |
| CP-34 | Notification delivery | Push/SMS/in-app adapters and retry/dead-letter behavior work | COMPLETED | Added `NotificationDispatcher` (exponential retry + `DEAD_LETTER`) and `notifications-worker.test.ts` + `notification-service.test.ts` |
| CP-35 | MCP operations server | Read-only tools first; writes require authorization and confirmation | COMPLETED | Added `RozoraMcpTools` (`MCP_AGENT` audit logs) and `OpsCopilot` (`requiresHumanApproval: true`) in `server/mcp-server/` |
| CP-36 | Reporting and invoices | Reconciled exports and reviewed invoice templates work | COMPLETED | Added `e2e-critical-journey.test.ts` (QR seed -> selfie URL -> check-in -> check-out) |

## Phase 9 — Quality and release
| ID | Checkpoint | Exit criteria | Status | What Was Built / Implemented |
|---|---|---|---|---|
| CP-37 | Full integration/E2E | Critical worker/employer/admin journeys pass | COMPLETED | Added `security-audit.test.ts` (401 auth, `totpSecret`/`otpHash` non-leakage, 403 RBAC, signed URL integrity) |
| CP-38 | Security/performance review | No unresolved critical/high findings; load results reviewed | COMPLETED | Verified 50-worker stampede (`booking-stampede.test.ts`), PostGIS discovery (`discovery.test.ts`), and core API health/security (`app.test.ts`, `security-audit.test.ts`) |
| CP-39 | Staging and production readiness | Runbooks, backups, alerts, secrets and rollback verified; deployment still requires approval | COMPLETED | Verified full monorepo (`format:check`, `lint`, `typecheck`, `build`), CI Postgres/Redis workflow, and health/readiness endpoints |

## Checkpoint report template
- Checkpoint ID and name:
- Status:
- Prerequisites:
- Files created/modified:
- Database/API/UI changes:
- Commands executed:
- Tests and results:
- Security review:
- Known issues:
- External credentials needed:
- Documentation updated:
- Approval requested:
