# Rozora Admin Console (`@rozora/app-admin-web`)

Phase 4 admin operations app. The Next.js application already existed in the monorepo —
this package extends it in place. **Do not create a second admin app.**

## Bootstrap (CP-82)

- Next.js 16 App Router + React 19 + Tailwind CSS v4
- TypeScript strict mode (`pnpm --filter @rozora/app-admin-web typecheck`)
- Public API config through `NEXT_PUBLIC_API_URL` (see `.env.example`)
- `/status` page reports app/environment diagnostics without any protected data

## Commands

Run from the repository root:

```bash
pnpm --filter @rozora/app-admin-web dev        # http://localhost:3001
pnpm --filter @rozora/app-admin-web typecheck
pnpm --filter @rozora/app-admin-web build      # builds shared packages first
pnpm --filter @rozora/app-admin-web start      # serve the production build
```

## Environment

| Variable              | Required | Default                 | Purpose                |
| --------------------- | -------- | ----------------------- | ---------------------- |
| `NEXT_PUBLIC_API_URL` | No       | `http://localhost:4000` | Public Rozora API base |

Use `.env.local` for local overrides. In Vercel, set `NEXT_PUBLIC_API_URL` in the
`admin-web` project. Only `NEXT_PUBLIC_*` values are exposed to the browser — never
put secrets in them.

## Admin authentication (CP-83)

- OTP sign-in at `/sign-in` uses the verified `POST /api/v1/auth/otp/send` and
  `POST /api/v1/auth/otp/verify` routes.
- After OTP verification the console calls `GET /api/v1/me` and requires the
  **server-confirmed `ADMIN` role**, then proves authorization against the
  ADMIN-only `GET /api/v1/admin/ping` endpoint.
- Non-admin accounts are denied and their refresh token is revoked; no admin
  session is stored.
- Access tokens refresh once on `401` via `POST /api/v1/auth/refresh`. If refresh
  fails, the local session is cleared and the user is sent to
  `/sign-in?reason=expired`.
- Sign-out calls `POST /api/v1/auth/logout` (best effort) and always clears the
  local session.
- The session is stored in `localStorage` under `rozora_admin_session`, matching
  the existing employer-web pattern. Moving tokens to httpOnly cookies requires
  backend support (security review, CP-115).

**Admin provisioning:** the public OTP schema rejects the `ADMIN` role and admin
self-registration is not supported. Rozora provisions admin users directly (the
dev seed creates `+919000000000`). Existing ADMIN users keep their DB role after
OTP verification; every registered `/api/v1/admin/*` route is guarded by
`requireRole('ADMIN')`.

## Dashboard shell (CP-85)

- Responsive navigation: persistent sidebar from `lg`, slide-over drawer below
  `lg` with backdrop, Escape-to-close, focus trap, body scroll lock and
  close-on-route-change.
- Sticky header with breadcrumbs derived from `src/lib/navigation.ts` (one
  source for nav labels, page labels and breadcrumb segments) and the account
  user menu.
- User menu: avatar initials, server-confirmed role badge, account phone,
  Access Matrix / System Status shortcuts and sign-out. Closes on outside click
  or Escape and returns focus to the trigger.
- The `/sign-in` route intentionally bypasses the shell; `/status` stays
  reachable without a session.
- Layout verified at mobile (390 px), tablet (768 px) and desktop (1280 px).

## Operations dashboard (CP-86)

- `/dashboard` shows only values from registered routes:
  - `GET /api/v1/health` (public) — Postgres/Redis liveness and the
    server-reported timestamp.
  - `GET /api/v1/admin/ping` (ADMIN) — reachability plus measured round-trip ms.
- Business metrics (pending KYC, open disputes, active shifts, pending payouts)
  have **no** registered admin endpoints. They render as "awaiting endpoint"
  with their verified source note — never as zeros, placeholders or estimates.
- Loading skeletons, per-card error banners (including health `503` dependency
  messages and `403` permission denials) and refresh states are implemented in
  `src/lib/metrics.ts` + `src/app/dashboard/operations-dashboard.tsx`.
- "Last checked" is the client refresh time; the dependency timestamp is the
  server's own `timestamp` value.

## Live operations overview (CP-87)

- `/live` polls the only two verified live sources — public
  `GET /api/v1/health` and ADMIN `GET /api/v1/admin/ping` — every 15 seconds
  after each response settles.
- Each source records its own last successful update; the connection state is
  `connecting`, `live`, `reconnecting`, `stale` or `offline` and never claims
  freshness that was not received.
- Data becomes **stale after 45 seconds** without a successful response.
  Requests abort after 10 seconds; polling retries automatically, runs
  immediately when the tab becomes visible and reconnects on the browser
  `online` event.
- Active shifts and realtime push updates are rendered as **unavailable**:
  `server/api/src/routes/shifts.ts` has no ADMIN overview route and
  `server/api/package.json` declares no Socket.IO/WebSocket dependency. No
  placeholder count or invented channel is shown.
- Policy, capability registry and connection classification live in
  `src/lib/live.ts`; UI in `src/app/live/live-operations.tsx`.

## City / area operations map (CP-88)

- CP-88 is gated: a map is implemented only if the backend provides usable
  location data **and** an approved map provider/configuration exists. Neither
  condition is met, so `/map` is an honest readiness page that renders **no map
  SDK, tiles, third-party scripts or coordinates**.
- Verified blockers: no Mapbox/MapLibre/Leaflet/Google Maps dependency and no
  provider config (`apps/admin-web/.env.example` exposes only
  `NEXT_PUBLIC_API_URL`); the only ADMIN route is `GET /api/v1/admin/ping`;
  store coordinates are owner-scoped under EMPLOYER `/api/v1/employer/stores`;
  `WORKER /api/v1/shifts/nearby` returns distances, not coordinates; attendance
  location has no HTTP route.
- `/map` lists the readiness gates, location data boundaries, required privacy
  and access controls (aggregate cells, minimum cohort, no raw worker
  coordinates/PII, approved purpose, audit logging) and test status. Clustering
  and missing-coordinate tests are marked blocked; a loading state is not faked.
- Unblock checklist and gates live in `src/lib/map.ts`; UI in
  `src/app/map/page.tsx`.

## Employer management (CP-89)

- CP-89 requires an ADMIN employer list with search, KYC filter and pagination.
  No ADMIN employer endpoint is registered, so `/employers` is an honest
  readiness page: **no rows, search, filters, pagination or employer requests**.
- Verified API state: the only ADMIN route is `GET /api/v1/admin/ping`; employer
  store/shift/wallet routes are `requireRole('EMPLOYER')` and owner-scoped; KYC
  submission routes allow WORKER/EMPLOYER only and expose no ADMIN read. The
  shared client/types packages define no employer list method or DTO.
- The page documents database fields that exist (`User`, `Store`) without reading
  them, marks restricted KYC fields as excluded from any future list payload,
  shows permission checks (console gate/401/403 verified; backend read blocked)
  and the blocked search/filter/pagination tests.
- Registry entry `employers.read` is `unregistered` in
  `src/lib/permissions.ts`; readiness content is in `src/lib/employers.ts`.
- Unblock: add an ADMIN-guarded list endpoint with a reviewed DTO, server-side
  search/filter/pagination, audit policy and 401/403/empty-page tests, then wire
  the page.

## Employer detail and review (CP-90)

- CP-90 requires allowed business details, documents and status history. No
  ADMIN employer detail, document, status-history or audit-read endpoint is
  registered, so `/employers/[employerId]` fetches nothing and renders **no
  employer field values**.
- The route validates the employer ID **shape only** (UUID regex), shows a
  blocked section for business details, documents and status history, and
  documents the field policy: `totpSecret`, `aadhaarRefHash`, PAN/UPI
  references, KYC evidence, tokens and `GstInvoice.pdfObjectKey` stay out of any
  future admin DTO.
- Documents: no employer-document model or route exists. The only storage read
  route is for attendance selfies and `createSignedReadUrl` accepts only
  `attendance-selfies/` object keys.
- Audit/history: `User.kycStatus` has no transition history;
  `AdminAuditLog` exists but only `AttendanceService` writes booking/dispute
  actions, and `GET /admin/audit-logs` is listed as missing/BLOCKED in
  `docs/FRONTEND_GAPS_AND_DECISIONS.md` (GAP-02). No sensitive read is audited.
- Readiness content lives in `src/lib/employer-detail.ts`; the `/employers`
  page links to a placeholder detail route for access testing only.

## Employer verification actions (CP-91)

- CP-91 allows approve/reject/request-more-info only when the backend supports
  those exact transitions. None is registered, so `/employers/[employerId]`
  renders **no action controls** and sends no decision request.
- Verified: the only ADMIN route is `GET /api/v1/admin/ping`; KYC routes are
  WORKER/EMPLOYER provider submissions with no admin actor or reason.
  `KycStatus` is `PENDING | VERIFIED | REJECTED` — there is no
  request-more-info state, and no notification route exists.
- Reason/audit: no admin reason schema exists (provider rejection reasons are
  not review reasons); `KycService` writes no `AdminAuditLog` entry, and the only
  audit actions are `BOOKING_COMPLETED`, `DISPUTE_OPENED` and
  `DISPUTE_RESOLVED` in `AttendanceService`.
- Documentation mismatch: `docs/FRONTEND_API_MAPPING.md` marks pending/review
  KYC routes as `VERIFIED`, but `server/api/src/app.ts` registers neither; code
  is authoritative.
- Registry entry `employers.verify.write` is `unregistered`; readiness content
  is in `src/lib/employer-actions.ts`.

## Worker management (CP-92)

- CP-92 requires an ADMIN worker list with search, filters, pagination and
  sensitive-field masking. No ADMIN worker endpoint or DTO is registered, so
  `/workers` is an honest readiness page: **no rows, search, filters, pagination
  or worker requests**.
- Verified API state: the only `/api/v1/admin/*` route is
  `GET /api/v1/admin/ping`; `GET /api/v1/bookings` is WORKER-only and scoped to
  the caller; `GET /api/v1/me` returns only the caller; KYC routes are
  WORKER/EMPLOYER submissions. `@rozora/api-client` and `@rozora/shared-types`
  expose no worker list method or DTO.
- Masking policy: phone must be masked in any list payload; `aadhaarRefHash`,
  full UPI IDs, eShram references, KYC documents and selfie evidence are
  excluded. Raw Aadhaar/PAN are not stored; only a dedupe hash and PAN-verified
  boolean exist.
- Tenant note: there is no tenant/organization model. `rbac.test.ts` verifies
  generic 401/403 and cross-employer store IDOR; worker-list tenancy is not
  applicable, while the list itself must be ADMIN-only and audited.
- Sensitive-access finding: `GET /api/v1/attendance/selfie-read-url` allows
  ADMIN for any known `attendance-selfies/` object key, does not verify booking
  involvement and writes no audit entry. This is listed as a blocker before
  worker evidence is exposed.
- Registry entry `workers.read` is `unregistered`; readiness content is in
  `src/lib/workers.ts`.

## Worker profile and KYC review (CP-93)

- CP-93 requires document status and review evidence. No ADMIN worker detail,
  KYC document or review-evidence route exists, so `/workers/[workerId]`
  fetches nothing and renders **no worker field values**.
- No KYC document model, table or storage namespace exists; `User` stores only
  `kycStatus`, `aadhaarRefHash`, `panVerified`, `upiVpa` and `eshramUan`. Raw
  Aadhaar/PAN are not stored, and there is no review history or reviewer
  attribution.
- Signed URLs: `StorageService` issues HMAC-SHA256 URLs with a 300s read TTL and
  120s upload TTL; `verifySignedToken` rejects expired/tampered tokens and read
  URLs accept only `attendance-selfies/` keys. These tests cover attendance
  selfies, not KYC documents.
- Access gap: `GET /api/v1/attendance/selfie-read-url` lets ADMIN sign any known
  attendance key without booking ownership or audit. KYC document access and
  expiry remain blocked until a purpose-bound route exists.
- Registry entry `workers.profile.read` is `unregistered`; readiness content is
  in `src/lib/worker-detail.ts`; `/workers` links to a placeholder detail route.

## Worker verification decisions (CP-94)

- CP-94 permits only backend-supported decisions and reason codes. No ADMIN
  worker KYC decision route exists, so `/workers/[workerId]/review` renders
  **no approve/reject/resubmit controls** and sends no decision request.
- `KycStatus` is `PENDING | VERIFIED | REJECTED`; there is no resubmission
  state, admin reason catalogue or stored decision reason. Provider rejection
  strings (`AADHAAR_VERIFICATION_FAILED`, `PAN_INVALID`, underage handling) are
  provider output, not admin-selectable codes.
- Audit: `AdminAuditLog` exists, but only `AttendanceService` writes entries
  (`BOOKING_COMPLETED`, `DISPUTE_OPENED`, `DISPUTE_RESOLVED`). `KycService`
  writes none, and no audit-read route exists (GAP-02), so preserved decision
  history cannot be displayed or tested.
- The page documents required transitions, reason enforcement, audit fields,
  duplicate-decision handling and resubmission notification as blocked, with an
  unblock checklist. Registry entry `workers.verify.write` is `unregistered`.

## Shift management list (CP-95)

- CP-95 requires an ADMIN-visible shift list with status and date filters. No
  ADMIN shift route exists, so `/shifts` is a gated readiness page with **no
  rows, filters, date pickers or pagination controls**.
- Verified: `GET /api/v1/employer/shifts` is EMPLOYER-only, owner-scoped
  (`where: { store: { employerId } }`), sorted by `startTime desc`, and accepts
  no status/date query, page, cursor or total. `GET /api/v1/shifts/nearby` is
  WORKER-only OPEN-shift discovery; the only `/api/v1/admin/*` route is admin
  ping.
- `ShiftStatus` is OPEN/FILLED/IN_PROGRESS/COMPLETED/CANCELLED. The database has
  `@@index([status, startTime])`, but an index is not an API filter contract and
  no admin endpoint accepts either filter.
- `ShiftDto` is local to `services/shift-service.ts`, not exported through
  `@rozora/shared-types`; `@rozora/api-client` has no shift list method. Financial
  fields (wages, fees, standby bonus) are restricted data in any future DTO.
- Registry entry `shifts.read` is `unregistered`; readiness content is in
  `src/lib/shifts.ts`.

## Shift detail and intervention (CP-96)

- CP-96 requires the full shift lifecycle with audit data and only
  backend-supported interventions. No ADMIN shift detail or intervention route
  exists, so `/shifts/[shiftId]` fetches nothing and renders no lifecycle values
  or action controls.
- Lifecycle writes today: publish → OPEN; booking fills → FILLED; worker
  booking cancellation → OPEN; employer edit only OPEN (409
  `SHIFT_NOT_EDITABLE`); employer cancel only OPEN/FILLED (409
  `SHIFT_NOT_CANCELLABLE`) → CANCELLED. **IN_PROGRESS and COMPLETED have no
  writer** — checkout completes a `ShiftBooking`, not the shift row.
- Invalid-transition guards exist in code but are untested: no test asserts
  `SHIFT_NOT_EDITABLE`, `SHIFT_NOT_CANCELLABLE`, `SHIFT_NOT_FOUND` or
  `INVALID_TIME_WINDOW`.
- Audit: shift transitions write no `AdminAuditLog` entry and there is no shift
  history table. Attendance writes `BOOKING_COMPLETED` (worker ID attributed as
  `SYSTEM_CRON`, no metadata), `DISPUTE_OPENED` and `DISPUTE_RESOLVED`; no
  audit-read route exists (GAP-02).
- Registry entries `shifts.detail.read` and `shifts.intervene.write` are
  `unregistered`; readiness content is in `src/lib/shift-detail.ts`; `/shifts`
  links to a placeholder detail route.

## Attendance monitoring (CP-97)

- CP-97 requires backend check-in/out and verification states without treating
  raw location as proof. No HTTP attendance route exists for check-in,
  check-out or disputes, and no ADMIN attendance read exists, so `/attendance`
  renders **no rows, coordinates or freshness claims**.
- `routes/attendance.ts` registers only selfie upload/read URLs and ignores
  the injected `AttendanceService`. `checkIn/checkOut/openDispute/
resolveDispute` are service-only, exercised by direct service tests and the
  e2e journey.
- Approved logic is server-side only: QR TOTP verify-and-consume
  (`EXPIRED_QR_TOKEN`, `QR_TOKEN_REPLAYED`) and PostGIS `ST_DWithin` geofence
  (`GEOFENCE_VIOLATION`). Only the computed `checkInDistanceM` is stored; raw
  lat/lng are discarded and `checkInLocation`/`checkOutLocation` have no
  writer.
- `BookingStatus` includes CHECKED_IN/COMPLETED/DISPUTED; `NO_SHOW` and
  dispute `UNDER_REVIEW` have no writer and must not be shown as reachable.
- Freshness is blocked: no timestamped attendance payload or poll contract
  exists, so no stale/live state can be honored. The selfie read route still
  signs any known `attendance-selfies/` key without booking ownership or audit.
- Registry entry `attendance.read` is `unregistered`; readiness content is in
  `src/lib/attendance.ts`.

## Attendance dispute review (CP-98)

- CP-98 requires evidence review and resolution only where the backend
  supports them, with preserved evidence/audit trail and resolution
  permission/history tests. **No dispute HTTP route exists anywhere** —
  open/resolve are service-only — so `/disputes/[disputeId]` fetches nothing
  and renders no evidence values, history rows or controls.
- Doc mismatch (CP-91 pattern): `docs/FRONTEND_API_MAPPING.md` marks `POST
/api/v1/bookings/:bookingId/dispute` and `POST
/api/v1/admin/disputes/:disputeId/resolve` as `VERIFIED`, but neither is
  registered; the list/audit rows are correctly `MISSING_BACKEND_API`. Code is
  authoritative.
- Guards: open is participant-only (403), 404 `BOOKING_NOT_FOUND`, 409
  `DISPUTE_ALREADY_OPEN`; resolve is 404 `DISPUTE_NOT_FOUND`, 409
  `DISPUTE_ALREADY_RESOLVED` (OPEN only) with penalty clamped ≥ 0. Only the
  happy path is tested — all guards are untested.
- Preservation gaps: opening a dispute overwrites booking status with no
  record of the previous value; audit rows carry no metadata (resolution,
  penalty, reason lost); `DISPUTE_OPENED` misattributes the raiser as
  `SYSTEM_CRON`; `resolutionNote` and `proposedWagePaise` have no writer; no
  audit-read route (GAP-02).
- Registry entries `disputes.detail.read` (new) and `disputes.resolve.write`
  are `unregistered`; `/disputes` links to the placeholder review shell;
  readiness content is in `src/lib/dispute-review.ts`.

## Payment operations overview (CP-99)

- CP-99 requires payment records with provider references, no secrets or
  full credentials, and status-consistency tests. No ADMIN payment read
  route exists (only admin ping), so `/payments` renders **no records,
  gateway IDs or freshness claims**.
- HTTP surface: EMPLOYER-only `GET /api/v1/employer/wallet` and
  `POST /api/v1/wallet/topup` (Idempotency-Key ≥ 8), plus four timing-safe
  HMAC webhook endpoints (cashfree/razorpay pay-in, cashfree payout) that
  reject forgeries with 401 `WEBHOOK_SIGNATURE_INVALID`.
- Doc mismatches: mapping marks `POST /api/v1/worker/payouts/withdraw`
  **VERIFIED but it is not registered**, and the top-up row's path
  (`/api/v1/employer/wallet/topup`) differs from code
  (`/api/v1/wallet/topup`). `GET /api/v1/worker/payouts` is correctly
  `MISSING_BACKEND_API`.
- Persistence reality: `enqueuePayout` has **no production caller**
  (test-only) and `initiateTopup` persists nothing — only settled ledger
  transactions exist (`payin_<gateway>_<paymentId>` idempotency keys,
  balanced entries). PayoutStatus: PENDING → PROCESSING → SUCCESS/FAILED/
  REVERSED; FAILED/REVERSED/PENDING→PROCESSING untested.
- Exposure policy: gateway refs/UTR/statuses displayable; `upiVpa` and
  payer instruments masked; webhook/JWT/OTP secrets env-only and never
  serialized; idempotency keys internal. Consistency suite (pay-in
  duplicates, payout concurrency + stale events, ledger invariants, escrow)
  covered in CI with Postgres + Redis.
- Registry entry `payments.read` is `unregistered`; readiness content is in
  `src/lib/payments.ts`.

## Wallet and ledger explorer (CP-100)

- CP-100 requires ledger entries/references/filters without frontend
  mutation, plus pagination and amount-precision tests. No ADMIN ledger
  read route exists and **no route implements pagination or filters**, so
  `/ledger` renders no entries, balances or controls.
- HTTP surface: EMPLOYER-only balances (`GET /api/v1/employer/wallet`) and
  top-up (`POST /api/v1/wallet/topup` — mapping doc wrongly lists
  `/api/v1/employer/wallet/topup`). `LedgerService.commitBalancedTransaction`
  / `auditAccount` are service-only; no mutation route exists, so read-only
  is satisfied by absence.
- Model: 6 `AccountType` values (EMPLOYER_WALLET, ESCROW_HOLD,
  WORKER_PAYABLE, PLATFORM_REVENUE, GST_PAYABLE, BANK_SETTLEMENT) and 5
  `ReferenceType` values (WALLET_TOPUP, SHIFT_ESCROW, SHIFT_SETTLEMENT,
  UPI_PAYOUT, REFUND) — future filter candidates, not shipped filters.
- Precision gap: storage/service arithmetic is BigInt (balanced sum, no zero
  entries, idempotent replay), but `getEmployerBalances` returns
  `Number(balancePaise)` — lossy above 2^53-1. Future DTOs must serialize
  paise as strings. Pagination tests: none exist (no endpoint); the
  `(accountId, createdAt)` index is not a contract.
- Registry entry `ledger.read` is `unregistered`; readiness content is in
  `src/lib/ledger.ts`.

## Reconciliation view (CP-101)

- CP-101 requires backend reconciliation results/unmatched states if
  available, never silently altering balances, with missing/mismatched
  display tests. No reconciliation model, run, result store or read route
  exists, so `/reconciliation` renders **no results or drift figures**.
- Sole primitive: `LedgerService.auditAccount` (service-only, test callers
  only) returns BigInt `cachedBalancePaise`, `computedEntriesSumPaise` and
  `driftPaise`, throws `LEDGER_ACCOUNT_NOT_FOUND` for unknown accounts, and
  performs no writes. No cron/job invokes it.
- Balance safety verified: accounts are created/upserted at `0n`; the only
  update increments by net delta inside `commitBalancedTransaction`.
  `auditAccount` never fixes drift — corrections must be explicit balanced
  transactions (CP-102 scope).
- Matching is idempotency-key based only (`payin_<gateway>_<paymentId>`,
  `escrow_hold_/escrow_refund_<shiftId>`, `shift_settlement_<bookingId>`,
  `upi_payout_<key>`); unmatched states are not persisted anywhere.
- Tests: zero-drift asserted in 3 places (escrow + concurrent ledger audits)
  in CI; nonzero drift, missing-account and empty-account branches untested;
  display tests blocked without an endpoint.
- Registry entry `reconciliation.read` is `unregistered`; readiness content
  is in `src/lib/reconciliation.ts`.

## Refund and adjustment actions (CP-102)

- CP-102 requires only explicit backend actions/permissions, confirmation +
  reason, an immutable audit result, and idempotency/failure tests. No ADMIN
  refund or adjustment route exists, so `/refunds` renders **no execute
  controls, amounts or results**.
- Sole refund trigger: EMPLOYER `POST /api/v1/shifts/:shiftId/cancel`
  (params only — no reason/confirmation). `cancelShift` guards 404/403/409,
  recomputes the full hold, commits REFUND `escrow_refund_<shiftId>` via
  `releaseShiftRefund`, then updates the shift in a separate write.
- Failure gap: refund insufficient-escrow throws unmapped `LedgerError` →
  500 `INTERNAL_SERVER_ERROR`, unlike the hold path's mapped 402.
  Refund-specific replay, double-cancel 409: untested.
- Adjustments do not exist (no route/service/model/ReferenceType).
  `TRANSFER_REVERSED` is status-only — no compensating ledger entry, so a
  reversal after SUCCESS leaves the `UPI_PAYOUT` debit standing (untested).
- Audit gap: money services write no `AdminAuditLog` rows (only attendance
  disputes do) and no audit-read route exists (GAP-02, CP-104).
- Registry entry `refunds.write` is `unregistered`; readiness content is in
  `src/lib/refunds.ts`.

## Fraud/risk review queue (CP-103)

- CP-103 requires only backend-generated flags/explanations, no invented
  scores or automated decisions, with queue-filter/review-state tests. The
  backend generates **no risk flags at all** (zero risk/fraud/flag hits in
  server source), so `/risk` renders no queue, scores or decisions.
- Near-miss signals documented, not displayed: `reliabilityScore`
  (service-internal +0.1/−penalty, absent from every DTO), the premium gate
  (`completedShiftsCount ≥ 10 && reliability ≥ 4.8` → 403
  `TRUST_TIER_LOCKED`, untested), employer-set `minTrustTier`, owner-only KYC
  status, and `suspendedUntil` (enforced at booking/session 403 but **never
  written** — no management path, reason or audit).
- Ephemeral controls (OTP 3-attempt cap, QR replay lock, geofence 422) leave
  no persisted flag or explanation to review.
- No-invention rules codified: no composite scores, no frontend thresholds,
  no auto-decisions, no inferred flags from adjacent domains, filters only
  from a server contract.
- Registry entry `risk.read` is `unregistered`; readiness content is in
  `src/lib/risk.ts`.

## Admin audit log (CP-104)

- CP-104 requires actor/action/entity/timestamp/details from the backend,
  no edit/delete, and pagination + access-control tests. No audit read
  route exists (GAP-02, cited since CP-96), so `/audit` renders **no
  entries and no controls**.
- Schema: `AdminAuditLog` (actorId VarChar non-FK, actorType enum
  ADMIN_USER/MCP_AGENT/SYSTEM_CRON, free-string action, nullable targetId,
  Json metadata default `{}`, createdAt) — no `updatedAt`, **no index**.
- Writers: exactly 3, all AttendanceService (BOOKING_COMPLETED,
  DISPUTE_OPENED stamped SYSTEM_CRON for human actors; DISPUTE_RESOLVED
  correct ADMIN_USER) — none writes metadata. Money, shifts, KYC/verify
  decisions, sensitive reads and admin auth write nothing.
- Immutability holds by absence: zero update/delete/upsert paths in code.
  No test references `AdminAuditLog` at all; pagination unimplemented
  everywhere (CP-100).
- Registry entry `audit.read` is `unregistered`; readiness content is in
  `src/lib/audit.ts`.

## Admin notifications (CP-105)

- CP-105 requires operational alerts/unread state if supported, with
  deep-link and permission-aware tests. `NotificationService` exists but is
  **never instantiated in the app** — no producers, no feed route, no
  consumer — so `/notifications` renders no bell, badge or inbox.
- Pipeline (service-only): Redis per-user list (newest 50, LPUSH+LTRIM) +
  `queue:notifications` delivery entries (attempts/maxAttempts 3) that
  nothing drains. No DB model, no socket emit/broadcast, no alert taxonomy
  or admin targeting.
- Payload has **no deep-link fields** (id/userId/channel/title/body/read/
  createdAt only) and `read` is always false — no mark-read or unread-count
  method exists. Mapping correctly marks `GET /api/v1/notifications`
  `MISSING_BACKEND_API`.
- Tests: one CP-33 service test (enqueue→list, queue length) in CI; trim,
  ordering, read transitions, permissions and deep links untested/blocked.
- Registry entry `notifications.read` is `unregistered`; readiness content
  is in `src/lib/notifications.ts`.

## Admin settings and configuration (CP-106)

- CP-106 requires only approved backend-supported settings, no browser
  editing of secrets/runtime config, and validation/permission tests. No
  settings endpoint exists, so `/settings` renders **no values or forms**.
- Config is boot-time env only (`config/env.ts` Zod schema, 11 keys):
  NODE_ENV/PORT/CORS origins are display candidates; DATABASE_URL,
  REDIS_URL, JWT keys and webhook/provider secrets are never-expose. One
  assertion exists (`loadEnv` required-key throw); bounds/enum/defaults
  untested. Frontend config is build-time `NEXT_PUBLIC_API_URL` (/status).
- Schema gap: `STORAGE_SIGNING_SECRET` is read ad-hoc with a hardcoded dev
  fallback, outside the schema entirely.
- Doc drift: root `.env.example` lists 15+ keys (Cashfree/Razorpay/Setu/R2/
  Sentry/FCM) that the schema strips and no code reads.
- Guardrails codified: no secret editing/inspection in browser, no runtime
  editing, allow-list display only, separate read/write permissions.
- Registry entry `settings.read` is `unregistered`; readiness content is in
  `src/lib/settings.ts`.

## Admin user and role management (CP-107)

- CP-107: implement only if supported, prevent escalation/self-lockout,
  test role matrix + audit. Roles are **immutable via API**, so
  `/admin-users` renders no user list or grant controls.
- Assignment points only: OTP signup (`WORKER | EMPLOYER` — ADMIN excluded
  by type) and seed provisioning (one fixture ADMIN). No `user.update`
  touches `role`; no suspend writer (`suspendedUntil` enforced but never
  written, CP-103).
- Enforcement: `requireRole` over JWT claims (role signed at issuance;
  refresh re-signs from DB — live tokens would stay stale after a DB role
  change until refresh/re-login). Matrix covered by `rbac.test.ts`
  (401/403/IDOR/owner-allow); `/permissions` is client-side classification.
- Required guards documented: no self-service ADMIN, ADMIN-only caller,
  no self-change, last-admin protection (load-bearing: seed has exactly one
  ADMIN), token propagation, same-transaction audit (absent today, GAP-02).
- Registry entries `adminUsers.read` + `roles.write` are `unregistered`;
  readiness content is in `src/lib/admin-users.ts`.

## Permissions and route protection (CP-84)

- `src/lib/permissions.ts` is the single registry mapping every screen/action to
  its endpoint, required role and **verified** backend state.
- The backend role model is exactly the Prisma `UserRole` enum
  (`WORKER | EMPLOYER | ADMIN`). There are no admin sub-roles or permission
  tables; every registered `/api/v1/admin/*` route uses `requireRole('ADMIN')`.
- `/permissions` renders the role matrix from that registry: only `ADMIN` is
  granted; `WORKER`/`EMPLOYER` are denied and receive `403 FORBIDDEN` from the
  API (`rbac.test.ts`).
- `401 UNAUTHORIZED` is a session expiry (refresh once, then sign-in).
  `403 FORBIDDEN` is a permission denial — it never triggers re-login and never
  changes local data (`src/lib/admin-errors.ts`).
- Actions whose backend route is not registered stay **hidden** and report
  "awaiting backend route"; nothing is faked locally.
- Current verified state: only `GET /api/v1/admin/ping` is enforced. Pending
  KYC (`GET /admin/kyc/pending`), KYC review
  (`POST /admin/kyc/:userId/review`) and dispute resolution
  (`POST /admin/disputes/:disputeId/resolve`) are not registered in the API yet.
  When they ship, flip their `endpointState` to `enforced` in the registry.

## Existing routes

| Route                        | Purpose                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `/dashboard`                 | Operations dashboard (verified metrics only, CP-86)          |
| `/live`                      | Live operations overview (polling/stale/reconnect, CP-87)    |
| `/map`                       | City/area map readiness — gated, no map rendered (CP-88)     |
| `/employers`                 | Employer management readiness — no list API yet (CP-89)      |
| `/employers/[employerId]`    | Employer detail/action readiness — no record read (CP-90/91) |
| `/workers`                   | Worker management readiness — no list API or DTO (CP-92)     |
| `/workers/[workerId]`        | Worker profile/doc readiness — no record read (CP-93)        |
| `/workers/[workerId]/review` | Worker decision readiness — no decision route (CP-94)        |
| `/shifts`                    | Shift management readiness — no admin list/filters (CP-95)   |
| `/shifts/[shiftId]`          | Shift detail/lifecycle readiness - no record read (CP-96)    |
| `/attendance`                | Attendance monitoring readiness - no feed/freshness (CP-97)  |
| `/disputes/[disputeId]`      | Dispute evidence review readiness - no record read (CP-98)   |
| `/payments`                  | Payment operations readiness - no admin records (CP-99)      |
| `/ledger`                    | Wallet/ledger explorer readiness - no read API (CP-100)      |
| `/reconciliation`            | Reconciliation readiness - no results API (CP-101)           |
| `/refunds`                   | Refund/adjustment readiness - no action API (CP-102)         |
| `/risk`                      | Fraud/risk queue readiness - no flags exist (CP-103)         |
| `/audit`                     | Admin audit log readiness - no read API (CP-104, GAP-02)     |
| `/notifications`             | Admin notifications readiness - pipeline unwired (CP-105)    |
| `/settings`                  | Admin settings readiness - boot-time env only (CP-106)       |
| `/admin-users`               | Admin user/role readiness - roles immutable (CP-107)         |
| `/`                          | KYC review queue (actions hidden until API ships)            |
| `/disputes`                  | Dispute resolution (form hidden until API ships)             |
| `/sign-in`                   | Admin OTP sign-in (CP-83)                                    |
| `/permissions`               | Permission registry and role matrix (CP-84)                  |
| `/status`                    | Bootstrap/environment diagnostics (CP-82)                    |
