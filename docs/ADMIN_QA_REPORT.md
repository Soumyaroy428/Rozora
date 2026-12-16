# Admin App Integration QA Report (CP-108)

- **Date:** 2026-12-15
- **Scope:** CP-108 integration QA over the admin surfaces built in CP-82 to CP-107: admin login, employer review, worker KYC review, shift monitoring, attendance review, ledger, reconciliation, audit log, plus payments, refunds, risk, notifications, settings, admin users, dashboard, live overview, map, permissions and status.
- **Verdict:** PASS for honest gated readiness — every surface renders its verified state with zero console errors and zero fabricated data. FAIL (blocked, backend-side) for live domain functionality: almost every domain capability has no ADMIN API to call. No P0 frontend defects were found.

## Environment and method

- Runtime: production build (`next build`) served by `next start` on port 3101, against a local mock API on port 4000 implementing only the three registered envelopes: `/api/v1/health`, `/api/v1/me` (role-switchable) and `/api/v1/admin/ping`. This mirrors the per-checkpoint browser verification used since CP-83.
- Browser checks read visible DOM text (`innerText` on `main`), never raw HTML, so server-flight payloads cannot produce false positives.
- Local Postgres (5432) and Redis (6379) are not running and the Docker daemon is unavailable, so DB-backed test suites cannot execute on this machine. CI is authoritative for those suites; local results below state exactly what ran here.

## Gates

| Gate                    | Scope                                                | Result                                                                    |
| ----------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| Format                  | admin-web sources, README, progress ledger           | PASS                                                                      |
| Format                  | repo root `prettier --check .`                       | 12 files flagged locally (see D10); CI format job green on pushed commits |
| Typecheck               | `@rozora/app-admin-web` (`tsc --noEmit`)             | PASS                                                                      |
| Lint                    | `eslint apps/admin-web`                              | PASS                                                                      |
| Build                   | admin-web production build                           | PASS (26 app routes incl. dynamic detail/review routes)                   |
| Unit tests              | `@rozora/validators` (DB-free)                       | PASS (4/4)                                                                |
| Unit/integration suites | `@rozora/db`, server API (Postgres + Redis required) | Not runnable locally; CI authoritative                                    |

CI state at QA time: pushed through CP-104 (`9d9905c`, run in progress); CP-102 (`10195ef`) and CP-103 (`21b2e28`) green. CP-105 to CP-107 were local-only at QA time and need a push for CI signal (see D11).

## Area results

### Admin login — PASS (live shell)

- `/sign-in` renders the OTP form (inputs present, OTP copy present).
- With a server-confirmed ADMIN session (mock `/me` + admin ping), the shell loads and `/dashboard` shows live mock-backed metrics: dependencies ok/up/up, admin API reachable with measured round-trip, metric coverage 2 of 6.
- Unauthenticated access is gated to sign-in; a WORKER session is rejected and cleared (see Denials).

### Employer review — PASS (gated)

- `/employers`, `/employers/[employerId]` (UUID and malformed IDs) render the readiness shell: no rows, no document/history values, no requests. Invalid-ID handling verified.

### Worker KYC review — PASS (gated)

- `/workers`, `/workers/[workerId]`, `/workers/[workerId]/review` render gated shells: no profile values, document URLs, decision controls or requests.

### Shift monitoring — PASS (gated, deep link verified)

- `/shifts` readiness page links to the placeholder detail shell; `/shifts/[shiftId]` renders lifecycle/audit/intervention matrices with UUID-shape checks and no controls or requests.

### Attendance review — PASS (gated, deep link verified)

- `/attendance` renders the monitoring readiness page (no rows, coordinates or freshness claims).
- `/disputes` keeps its resolution form hidden behind the unregistered permission and links to the `/disputes/[disputeId]` review shell; no resolution request is sent.

### Ledger — PASS (gated)

- `/ledger` renders the explorer readiness page: no entries, balances, filters or pager; precision and pagination gaps documented.

### Reconciliation — PASS (gated)

- `/reconciliation` renders the readiness page: no results, drift figures or run state; balance-safety facts verified from code.

### Audit log — PASS (gated, GAP-02)

- `/audit` renders the readiness page: no entries, filters or pager; schema, the three attendance-only writers and coverage gaps documented. No edit/delete control exists anywhere.

### Extended surfaces — PASS (gated or live as designed)

- Live with mock: `/dashboard` (2 of 6 metrics), `/live` polling states, `/status` bootstrap diagnostics, `/permissions` registry (23 unregistered rows).
- Gated: `/payments`, `/refunds`, `/risk`, `/notifications`, `/settings`, `/admin-users`, `/map` — each renders its readiness state with no fabricated data, scores, controls or requests.

### Route smoke and browser totals

- HTTP smoke: 27/27 routes return 200 (including valid and malformed dynamic IDs).
- Browser area pass: 27/27 routes render a `main` containing their expected marker text. Three harness `wait` calls missed on text case only (`dashboard`, `Shift management`, `system status`); DOM assertions confirmed the content on all three — harness artifact, not a product defect.
- Console errors: 0 across the whole pass. Network: only `/me` and admin ping calls were made; zero domain-data requests.

### Denials

- Unauthenticated: gated to sign-in, protected content hidden, session absent.
- WORKER session: rejected, session cleared from storage, protected content hidden (verified on `/audit` and `/ledger`).

## CP-109 identity and role flows (cross-app)

- **Server role binding — PASS (code + CI tests).** OTP signup accepts only `WORKER | EMPLOYER` (ADMIN rejected; covered by `auth.test.ts`), and `verifyOtp` returns the **existing** user for a known phone, ignoring the requested role — first registration wins, so re-signing-up with a different role cannot escalate or switch identity. New phones are created with the challenge role. Role is embedded in JWT claims at sign-in and re-signed from the DB row on refresh; `requireRole` 401/403 matrix is covered by `rbac.test.ts`.
- **Storage isolation — PASS.** Admin web: `rozora_admin_session` (origin-scoped localStorage). Employer web: separate key `rozora_employer_session` on its own origin; browser-verified that neither origin exposes the other's key. Worker mobile: `expo-secure-store` only (`rozora_access_token` / `rozora_refresh_token`, never AsyncStorage). Worker web has no auth at all (landing/download pages only).
- **Admin app — PASS (live).** EMPLOYER and WORKER sessions are rejected against `/me` + admin ping and cleared (browser-verified, including CP-109 EMPLOYER case).
- **Employer app — FAIL (client gate, D12).** No-session correctly redirects to `/login`, but a seeded **WORKER session renders the full Employer Dashboard shell** (browser-verified): the login flow never checks the returned role equals `EMPLOYER`. Server-side `requireRole('EMPLOYER')` still 403s the data calls, so impact is UX confusion, not privilege gain.
- **Worker mobile — SUSPECT (code review).** Sign-in saves tokens and enters the tab shell without a visible role assertion; `restoreSession` validates via `/me` but does not assert `role === 'WORKER'`. Same fix class as D12. Not run live (no emulator this session).

## CP-110 cross-app shift lifecycle

Execution note: the lifecycle needs Postgres + Redis. Locally the PostgreSQL 18
service exists but its server is not running (`pg_ctl start` fails on a stale
postmaster; port 5432 closed), there is no Redis binary, and the Docker daemon
is down — so no live local run was possible. Evidence below is the CI
actual-API suites (`.github/workflows/ci.yml` provisions Postgres + Redis
services; green through CP-106 at QA time) plus a full code trace. The
employer-web publish form exists in code (dashboard create-shift form,
validated by `createShiftFormSchema`); worker-mobile could not be run here.

| Step                | Actor    | Endpoint                                                               | State consistency                                                                                                           | Evidence                                                                                 |
| ------------------- | -------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Publish             | EMPLOYER | `POST /api/v1/shifts` (Idempotency-Key header required)                | Shift `OPEN`, `slotsFilled 0`; escrow held first under `escrow_hold_<shiftId>`                                              | `shifts.test.ts` in CI: 47080 paise hold, edit, cancel-refund; 402 insufficient          |
| Discover            | WORKER   | `GET /api/v1/shifts/nearby?lat&lng&radiusKm`                           | `OPEN` + future + within `ST_DWithin` radius; optional roleCategory and timetable exclusion; ordered by start then distance | `discovery.test.ts` in CI: radius in/out, conflict exclusion                             |
| Apply (claim)       | WORKER   | `POST /api/v1/shifts/:shiftId/claim` (Idempotency-Key header required) | Booking `CONFIRMED`; `slotsFilled++`; `FILLED` at capacity; Redis lock + `FOR UPDATE` transaction                           | `booking-stampede.test.ts` in CI: exactly 1 of 50 claims a 1-slot shift; KYC 403 covered |
| Assign by employer  | EMPLOYER | — none —                                                               | The worker claim **is** the assignment mechanism; "assigned worker" in attendance errors means the claim holder             | Zero assign endpoints in routes/services (grep)                                          |
| Employer sees claim | EMPLOYER | `GET /api/v1/employer/shifts`                                          | `slotsFilled` + status (`FILLED`) only; no roster of who claimed (D17)                                                      | Code trace of `listEmployerShifts` (ShiftDto only)                                       |
| Worker sees booking | WORKER   | `GET /api/v1/bookings`                                                 | Own bookings with shift summary (title, times, wage, store) newest-first                                                    | Code trace of `listWorkerBookings`                                                       |
| Worker cancel       | WORKER   | `POST /api/v1/bookings/:bookingId/cancel`                              | Booking `CANCELLED`, `slotsFilled--`, `FILLED` → `OPEN`, all in one transaction                                             | Code trace; branch untested (no test references it)                                      |
| Employer cancel     | EMPLOYER | `POST /api/v1/shifts/:shiftId/cancel`                                  | Shift `CANCELLED` + full-hold refund; **bookings are not cascaded** (D13)                                                   | `shifts.test.ts` happy path in CI; zero booking references in `cancelShift`              |

Consistency verdict: happy-path lifecycle is consistent where tested (publish
hold, discovery radius, stampede-safe claim, cancel refund — all CI-green).
The seams are at the joins: employer cancel orphaning bookings (D13),
non-atomic publish with an unused client idempotency key (D14), a required
claim header the service ignores (D15), float money math in publish pricing
(D16), and no employer roster (D17).

## CP-111 attendance lifecycle integration

Execution note: same local infra limits as CP-110 (no running Postgres/Redis),
so live execution evidence is the CI suites (`qr-service.test`,
`attendance-service.test`, `security-audit.test`, e2e journey — the journey
uses HTTP qr-seed/selfie URLs with in-process service check-in/out) plus code
trace. Per the checkpoint guide, conflicting QR rules are documented, not
resolved.

| Stage               | Actor / endpoint                                        | Behaviour                                                                                                        | Evidence                                                                        |
| ------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| QR issuance         | EMPLOYER `GET /api/v1/employer/stores/:storeId/qr-seed` | Returns current 30s TOTP code, `stepSeconds: 30`, `expiresAt` at next boundary; ownership asserted twice         | `qr-service.test` in CI: 200 without secret leak; other-employer and worker 403 |
| Display             | Employer web stores page                                | Renders the code as **text digits** (card + fullscreen), own 30s countdown, refetch at zero; `expiresAt` ignored | Code trace (no QR image rendered anywhere)                                      |
| Scan / entry        | Worker mobile attendance                                | Camera scan via `extractQrToken` (bare code, URL params, or embedded digits) or typed 6-digit entry              | Code trace (`src/lib/qrScan.ts`, CP-72)                                         |
| Backend validation  | `AttendanceService.checkIn` (service only)              | Owner-only 403, CONFIRMED-only 409, QR verify+consume, PostGIS geofence, stores time/distance/selfie key         | `attendance-service.test` + e2e journey in CI                                   |
| Expiry              | `QrService.verifyAndConsumeQrToken`                     | TOTP period 30s with ±1 step tolerance (validity up to ~90s); invalid → 422 `EXPIRED_QR_TOKEN`                   | `qr-service.test` in CI (expired case)                                          |
| Replay protection   | Redis `qr:used:<bookingId>:<token>` NX, EX 90s          | Second use of the same token for the same booking → 422 `QR_TOKEN_REPLAYED`                                      | `qr-service.test` in CI (replay case)                                           |
| Check-out           | `AttendanceService.checkOut` (service only)             | CHECKED_IN-only 409 otherwise; sets `COMPLETED` + `checkOutAt`, reliability +0.1, audit row                      | `attendance-service.test` + e2e in CI                                           |
| Employer visibility | Employer web + selfie read URL                          | No attendance list endpoint; selfie read signs any known `attendance-selfies/` key (CP-97 gap)                   | Code trace; CP-97/CP-98                                                         |
| Admin visibility    | Admin `/attendance`                                     | Gated readiness page only (CP-97)                                                                                | Browser-verified CP-97/CP-108                                                   |

Conflicting QR rules (recorded, deliberately unresolved): the flow is named
and messaged as QR everywhere, but the employer surface renders **text
digits only** — there is no scannable QR payload — while the worker camera
path (`extractQrToken`) permissively accepts bare codes, URL parameters or
embedded digits, masking the mismatch. Manual typing is the only guaranteed
path today. Mobile check-in/out POST to routes that do not exist yet and
handle the 404 honestly ("server endpoint not live", prep kept, nothing
marked locally). Resolution needs a product decision: render a real QR
encoding of the bare code (and pin the payload format), or rename the flow
to a rotating store code with manual entry.

## CP-112 payment lifecycle integration

Execution note: provider test mode today means the sandbox adapter plus
CI-signed fake webhooks — there is no live Cashfree/Razorpay client. Local
Postgres/Redis remain unavailable (see CP-110), so execution evidence is the
CI suites (`payin.test`, `payout.test`, escrow/ledger suites) plus code trace
of both clients.

| Stage              | Flow                                                            | Behaviour                                                                                                                                                                 | Evidence                                                                          |
| ------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Top-up initiation  | EMPLOYER `POST /api/v1/wallet/topup` (Idempotency-Key required) | `SandboxPayinAdapter` returns a synthetic order (`ord_sbx_<key prefix>`, virtual account, UPI URI); **nothing is persisted**                                              | `payin.test` in CI (sandbox order with key)                                       |
| Pay-in settlement  | Gateway webhook `PAYMENT_SUCCESS` → `settleVerifiedPayin`       | HMAC verified on raw bytes first (401 forged); balanced ledger `BANK_SETTLEMENT` → `EMPLOYER_WALLET` under key `payin_<gateway>_<paymentId>`; duplicates replay once-only | `payin.test` in CI: forged 401, 3 concurrent duplicates credit exactly once       |
| Checkout (spend)   | Shift publish                                                   | No checkout endpoint exists; publishing debits escrow hold from the employer wallet (402 if insufficient)                                                                 | `shifts.test` + escrow suites in CI (CP-110)                                      |
| Settlement         | Booking settlement after attendance                             | Escrow → `WORKER_PAYABLE` + platform fee + GST (+ pro-rata refund remainder to wallet)                                                                                    | Escrow suite in CI (zero drift)                                                   |
| Payout initiation  | — none —                                                        | `enqueuePayout` has **no production caller** and no withdraw route exists; `WORKER_PAYABLE` can accumulate with no disbursement path (D24)                                | Grep: only `payout.test` calls it                                                 |
| Payout advancement | Cashfree webhook `TRANSFER_*`                                   | PROCESSING/SUCCESS/FAILED/REVERSED status writes; SUCCESS first commits `UPI_PAYOUT` ledger (idempotent), then updates status; stale/duplicate events ignored             | `payout.test` in CI: forged 401, triple SUCCESS single debit + UTR, stale ignored |
| Refunds            | Employer cancel / settlement remainder                          | Full-hold escrow refund on cancel; pro-rata remainder inside settlement. Payout reversals write **no** compensating entry (D7)                                            | `shifts.test` + escrow suites in CI; code trace                                   |

Client-side success assumptions:

- **Employer top-up (D23 adjacent):** UI discards the order response (UPI
  URI / virtual account never shown) and announces only "Top-up order
  created", then refreshes a balance that cannot change (sandbox persists
  nothing, no webhook settles it). Wording is technically accurate; the
  missing pending-payment state is the gap.
- **Employer wallet fields (D22):** client reads `availablePaise` /
  `escrowPaise`; the server returns `walletBalancePaise` /
  `escrowBalancePaise`. Balances render blank/NaN in both dashboard and
  wallet page (seen in CP-109 screenshot). Server enforcement unaffected.
- **Worker earnings — PASS:** explicitly honest (fake queued success was
  removed in CP-77); totals are labelled completed-shift wages from
  `GET /bookings`, and the future payouts read renders an unavailable state
  on 404 today.
- **Admin:** payments/refunds surfaces are gated (CP-99/CP-102) — no
  client-side success is possible to assume.

Unsupported cases: pay-in failure/cancel webhooks (schema accepts only
`PAYMENT_SUCCESS`; anything else fails validation after signature), payout
retry scheduling (`retryCount` increments but nothing retries), live gateway
initiation/settlement in either direction, and any reconciliation feed for
unmatched gateway events (idempotency-key absorption only, CP-101).

## CP-113 realtime updates

Transport reality: there is **no socket or SSE anywhere** — no Socket.IO or
WebSocket dependency, no upgrade handler, no emit sites, no EventSource
clients. `SOCKET_CORS_ORIGINS` feeds only the Fastify HTTP CORS allowlist
(legacy naming). `NotificationChannel.SOCKET` is an unwired intent (CP-105).
The single realtime mechanism in the whole system is admin `/live` HTTP
polling, specified and verified as follows.

| Aspect                | Behaviour                                                                                                                                                                                                      | Evidence                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Cadence               | Polls health + admin ping every 15s **after the previous cycle settles**, 10s abort timeout, single-flight (`inFlight` guard)                                                                                  | `live-operations.tsx` code trace         |
| States                | connecting → live → reconnecting → stale (≥45s without success) / offline (navigator offline event)                                                                                                            | CP-113 browser interruption test (below) |
| Partial failure       | Health down + ping up stays **Reconnecting** indefinitely: partial success refreshes `lastSuccessAt`, so Stale requires both sources failing ≥45s. Per-source badges (fresh/last known/stale) carry the detail | CP-113 phases 1-2, screenshot            |
| Last-known retention  | On error, previous payload stays visible with "showing last verified values" and per-source age                                                                                                                | CP-113 phase 2 screenshot                |
| Recovery              | Polling resumes automatically; `online` event and tab-visible trigger an immediate cycle; manual Check now during a cycle is a no-op                                                                           | Code trace + CP-113 phase 3 recovery     |
| Duplicates / ordering | Polling snapshots are idempotent GETs applied per completed cycle in order; single-flight prevents overlapping cycles, so no event IDs or sequence numbers are needed (or exist)                               | Code trace                               |
| Hidden tab            | Polling pauses while hidden, runs immediately on visible                                                                                                                                                       | Code trace (visibilitychange)            |

Network-interruption test (CP-113, toggleable mock health/ping): initial
**Live** → health 503 only → **Reconnecting** with last-known retained → both
sources failing → **Stale data** after the 45s window (per-source "last
known" badges, error banners, countdown to next check) → services restored →
**Live** again. Console showed only the induced 503/403 resource-load errors
(no JS exceptions). The browser `offline` state itself is code-verified
(`online`/`offline` listeners) but was not toggled in the in-app browser.

Other apps: employer-web has one interval (QR countdown, CP-111) and manual
Refresh only; worker-mobile has no socket/polling (notifications comment
confirms no realtime transport). Integrating push (D27) is backend work:
channel, auth, ordering and replay semantics do not exist to integrate with.

## CP-114 file upload and document access

Execution note: same local infra limits (CI suites are the execution
evidence). The entire signed-URL surface is attendance selfies: no document
upload/download flow exists for KYC documents, store media or anything else.

| Stage              | Flow                                                   | Behaviour                                                                                                                            | Evidence                                                                  |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Upload issuance    | WORKER `POST /api/v1/attendance/selfie-upload-url`     | Zod enum content type (jpeg/png/webp, default jpeg); key `attendance-selfies/<bookingId>/<uuid>.<ext>`; HMAC PUT signature, 120s TTL | `storage-service.test` in CI: worker 200, employer 403                    |
| Upload execution   | Worker mobile PUTs the blob directly to the signed URL | No server-side receipt: nothing verifies the PUT, records size/type actually uploaded, or binds the key to the booking (see D21)     | Code trace (`attendance.tsx`); `verifySignedToken` callers are tests only |
| Read issuance      | EMPLOYER/ADMIN `GET /selfie-read-url?objectKey=`       | Any key under `attendance-selfies/` is signed (300s GET) with **no booking-ownership check and no audit row**                        | `storage-service.test`: employer 200, worker 403; CP-97/CP-98             |
| Token verification | `verifySignedToken` (test-only callers)                | Expiry checked **before** signature (403 `SIGNED_URL_EXPIRED`), then timing-safe HMAC compare (403 `INVALID_SIGNATURE`)              | `storage-service.test` + `security-audit.test` in CI                      |
| Storage backend    | `private-storage.rozora.local` (hardcoded)             | Fictional host: no object store exists, so PUTs cannot succeed end-to-end today (D30)                                                | Code trace; R2 env keys unread (D5)                                       |
| File limits        | — none —                                               | No size limit, no multipart handling, no bodyLimit override anywhere; content type is client-declared and never sniffed              | Grep: zero multipart/limit hits in server source                          |

Type validation is declaration-only: the enum picks the extension and the
client sets the PUT Content-Type header itself; bytes are never inspected,
so any payload can be stored under an image key once a real backend exists.
Expired/tampered links behave correctly at the verifier level (CI), but in
production nothing would ever call the verifier. Mobile maps upload failures
honestly (photo kept on screen, retry offered, 401 → session-expired path).

## CP-115 security review

Scope rule from the guide: fix frontend issues, report backend issues
without modifying backend. Result: **zero frontend fixes required** — the
one candidate sink (the only `target="_blank"` anchor in either web app)
already carries `rel="noopener noreferrer"`, and there are no script sinks
or unsafe redirects to remove. All findings below are backend/toolchain
reports (D33-D36) plus previously recorded items.

| Area                      | Frontend finding                                                                                                                                                                                                                                                                                          | Backend / toolchain report                                                                                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| XSS                       | PASS: zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `document.write` in admin/employer/mobile source; all rendering is text-bound                                                                                                                                                                  | —                                                                                                                                                                                                          |
| Unsafe redirects          | PASS: `searchParams` used only for exact-match enums (`reason=expired`, `mode=register`); router pushes are hardcoded internal paths                                                                                                                                                                      | —                                                                                                                                                                                                          |
| CSRF                      | PASS for this architecture: no cookie auth anywhere; bearer header only, no ambient credentials to ride                                                                                                                                                                                                   | CORS allowlist breadth is D28 (below)                                                                                                                                                                      |
| Token handling            | Web apps store access+refresh tokens in localStorage (both apps, origin-scoped keys); worker mobile uses SecureStore correctly. Residual risk = any future XSS would exfiltrate tokens; mitigated today by zero sinks                                                                                     | Backend: RS256 access + rotating single-use refresh with family revocation (CI-tested). Cookie-based sessions would need a CSRF design before adoption                                                     |
| Secrets                   | PASS: no secret values in frontend source (policy pages name keys only); `NEXT_PUBLIC_*` inlines only the API URL                                                                                                                                                                                         | D4: `STORAGE_SIGNING_SECRET` outside schema with hardcoded fallback. D5: example-file drift                                                                                                                |
| Sensitive logging         | PASS: zero console calls in frontend source                                                                                                                                                                                                                                                               | Server logs only unhandled errors with `err` + requestId; no request/response body logging found. Non-production 500s echo `err.message` (deliberate dev aid; ensure NODE_ENV=production in deployed envs) |
| Authorization assumptions | D12 (employer/mobile accept any role client-side). Admin app is the reference pattern (role + ping proof, revoke on denial)                                                                                                                                                                               | Server `requireRole` matrix is enforced and CI-tested (401/403/IDOR)                                                                                                                                       |
| File upload               | No upload surfaces beyond CP-114 selfies; D29-D32 apply                                                                                                                                                                                                                                                   | See CP-114                                                                                                                                                                                                 |
| Security headers          | Admin `next.config.ts` sets only `reactStrictMode` + `poweredByHeader: false`; no CSP/HSTS headers (hosting-dependent)                                                                                                                                                                                    | API uses `@fastify/helmet` defaults. Add explicit frontend headers at deploy review                                                                                                                        |
| Dependency vulns          | `pnpm audit`: 0 critical, 28 high, 10 moderate. Highs cluster in build-time/transitive tooling (postcss, image-size, tar, minimatch/glob, decode-uri-component, effect) plus one runtime-relevant item: **zod** (memory exhaustion on oversized constrained collections — input payloads are small today) | Remediation is lockfile upgrades (owner decision); no frontend code change can fix transitive advisories                                                                                                   |

## CP-116 accessibility review

Scope: admin-web. Automated baseline (Lighthouse on `/dashboard`, desktop):
accessibility 96 before fixes, **100 after** (best-practices and SEO 100 both
runs; performance not scored). Verified live in-browser: drawer focus trap
moves focus to Close on open and returns it to the menu button on Escape;
landmark labels and toggle states read correctly.

| Area                    | Verdict                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Keyboard navigation     | PASS with fixes: sidebar links are native anchors, drawer traps Tab and closes on Escape, user menu closes on Escape/outside click with focus return. Fixed: sidebar/drawer nav landmarks now share `aria-label="Admin navigation"`, and closing the drawer (Escape, backdrop, Close, route change) returns focus to the hamburger instead of dropping it to body. |
| Focus visibility        | PASS: global `:focus-visible` outline plus per-control teal rings/focus styles throughout.                                                                                                                                                                                                                                                                         |
| Labels                  | PASS: the only raw input in the app lives in `TextField` (explicit `htmlFor`/`id`, with `aria-invalid` and `aria-describedby` wired). Fixed: the error paragraph now also carries `role="alert"` so failures announce immediately, not only on focus.                                                                                                              |
| Contrast                | FAIL fixed: 12 text instances used `text-slate-400` (~2.5:1, fails AA for small text) across shell, dashboard, live, attendance, permissions and status. All moved to `text-slate-500` (~4.8:1); Lighthouse color-contrast cleared, accessibility 96 → 100. (Decorative slate-400 icons unchanged.)                                                                |
| Touch targets           | PASS with fix: primary buttons are 40px+; sidebar Sign out bumped from ~26px to ~32px height (`px-2.5 py-1.5`). Residual small targets are dense table-adjacent text links/buttons in readiness matrices — desktop-first console; revisit in CP-117 device testing.                                                                                                |
| Screen-reader semantics | PASS: breadcrumb `aria-current`, drawer `role=dialog` + `aria-modal`, menu `aria-haspopup/expanded/controls`, decorative SVGs `aria-hidden`, ErrorBanner `role=alert`, SuccessBanner + loading `role=status`, live region mirrors connection state, tables use real `th` scope-less headers (all above the fold in the accessibility tree).                        |
| Reduced motion          | PASS with fix: existing global media query already collapses animation/transition durations; added `scroll-behavior: auto` under the same query so smooth scrolling cannot fight the preference. Only motion in the app is pulses/transitions.                                                                                                                     |
| Error announcements     | PASS with fix: ErrorBanner is `role=alert`; field errors now `role=alert` too; live connection described in an `sr-only` aria-live region.                                                                                                                                                                                                                         |

Net code changes: `admin-shell.tsx` (nav labels, focus return, sign-out
target), `form-controls.tsx` (alert role), `globals.css` (scroll behaviour),
and the slate-400 → slate-500 sweep in 6 files. Typecheck, ESLint, build and
Prettier all green; keyboard flow re-verified in browser after the fix.

## CP-117 responsive and device testing

Method: production build against the mock API, in-app browser at its native
1000px viewport (below the `lg` tier, so the mobile shell path was exercised
live), plus DOM probes (`matchMedia`, computed display, scroll widths,
table-wrapper audit) because the harness cannot resize the viewport to
390px. Screenshots recorded for dashboard, open drawer and audit page.
No Android/iOS device or simulator is available on this machine (no `adb`,
no emulator), so native behaviour is recorded as untested below.

| Width / tier       | Result                                                                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ~1000px (below lg) | Mobile shell active: sidebar hidden (`display:none`), hamburger visible, drawer opens at 288px (max 85vw) with focus trap; body has no horizontal overflow (`scrollWidth == clientWidth`) |
| 768px (md)         | Verified by probe: `md` matches; dashboard metric cards and status grids use `md:grid-cols-2/3`. Not screenshot-verified (viewport fixed at 1000px)                                       |
| 1024px+ (lg)       | `lg` tier state confirmed off at 1000px; sidebar/drawer swap is the only `lg` behaviour and switches on the same breakpoint from both sides                                               |
| 390px (phone)      | NOT screenshot-verified (harness limit). By construction: drawer capped at 85vw, tables scroll inside wrappers, `px-6` page padding, user-menu name hidden below `sm`                     |

Matrix tables: every wide table audited (audit 7, ledger 8, attendance 8,
payments 7, permissions 2, workers 5) sits in an `overflow-x-auto` Card with
an explicit `min-w` (30rem-58rem), so phones scroll the table region instead
of breaking the page. Grids collapse single-column below their breakpoints
(`md:`/`lg:` prefixes throughout). No code changes were needed or made —
D37 records the residual dense-target observation from CP-116.

Untested environments (honest record): true 360-430px phone renders and
touch tapping; Android (worker-mobile, no adb/emulator); iOS (no simulator
or Mac); real-device safe-area/keyboard behaviour; landscape phone/tablet.
Web coverage above is viewport-emulation-free DOM evidence at one real
width plus breakpoint probes, not device evidence, and should be repeated
on hardware before any mobile-support claim.

## CP-118 performance review

Method: production-build output analysis (file sizes, per-route manifests),
HTTP header check, and in-browser resource/network measurement against the
mock API. No optimisation was applied: the bundle is already lean for this
architecture, and every candidate change would either be cosmetic or risk a
behaviour change for less than it saves (recorded as D38 options below).

| Area                 | Measurement / verdict                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bundle size          | 19 static files, 770KB total uncompressed. Largest chunks: 224KB + 162KB + 110KB (framework/runtime/polyfill), CSS 24KB. Every route ships the same 4 root chunks (~526KB uncompressed, shared and immutable-cached) plus a small per-route delta — Turbopack chunk sharing works as intended.                                                                 |
| Route loading        | 23/23 static pages prerendered; only dynamic detail routes render on demand. Live audit/workers navigations: 10 JS requests, navigation transfer ~7.5KB (cache-warm), DOMContentLoaded/load ~52ms locally. No route-level code splitting beyond framework defaults; the one existing `dynamic()` usage is sign-in.                                             |
| Images/fonts         | PASS: zero image assets and zero `<img>`/`next/image` usage in admin-web (icons are inline SVG); no webfont loading at all (system stack in `globals.css`) — nothing to optimise.                                                                                                                                                                              |
| List rendering       | Readiness matrices are static server-rendered markup (hundreds of rows max, no virtualisation needed); live pages poll two endpoints (CP-113). No jank observed in browser passes; 0 console errors throughout.                                                                                                                                                |
| Caching              | PASS: `_next/static` served with `public, max-age=31536000, immutable` (verified live). HTML is server-rendered per request as designed for auth-gated pages.                                                                                                                                                                                                  |
| Unnecessary requests | PASS: gated pages send zero domain requests (verified per checkpoint); dashboard fires health + ping only; `/live` polls those two at 15s and pauses hidden. No polling exists anywhere else except the employer QR countdown (not a request loop).                                                                                                            |
| Before/after         | No code change in CP-118, so no delta to claim. Recorded future levers (D38): strip the ~110KB polyfill chunk if browser-support policy allows; move the shell `NavIcon` switch to a data-driven icon map to shrink the shared client chunk; add `experimental.optimizePackageImports` only if a heavy lib is ever adopted. Each needs its own measurement PR. |

## CP-119 error and observability review

**Code change shipped:** `apps/admin-web/src/app/error.tsx` — a safe route
error boundary (reset + dashboard recovery, error detail never rendered,
only `digest` shown). Verified live: induced 500s on `/me` + admin ping
degrade to the sign-in gate with the session cleared and no stack/message
leakage; restoring services + reseeding recovers to the dashboard; an
unknown route shows the default 404 with no leaks; console contained only
the induced 404 resource error.

| Area                  | Verdict                                                                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client classification | PASS: `describeAdminError` maps 401→session (redirect only here), 403→permission denial that never re-logins, 404→unavailable honesty, RATE_LIMITED passthrough; generic errors surface server `message` but never request payloads. |
| Recovery paths        | PASS: session expiry event → sign-in with reason; /live Check-now + auto-retry + last-known values (CP-113); sign-in OTP copy guides retry; new error boundary gives reset/dashboard recovery for render faults.                     |
| Sensitive logging     | PASS: zero console calls in admin/employer/mobile frontend source; server logs only unhandled errors via `req.log.error({err, requestId})` — no body/header/token logging found. Non-production 500 message echo is D36.             |
| Server envelopes      | PASS: uniform `{success,data:null,error:{code,message},requestId}`; Zod failures name fields only (`VALIDATION_ERROR`, CI-tested); production 500s are generic.                                                                      |
| Error boundaries      | FIXED: no `error.tsx`/`global-error.tsx`/`not-found.tsx` existed, so render faults fell to Next defaults. New boundary covers route errors; a branded `not-found` remains a cosmetic follow-up (default 404 verified leak-free).     |

## CP-120 automated test coverage

Starting point: 21 backend test files / 64 `it()` cases (server API + db +
validators), **zero frontend tests**, no coverage tooling, no `test:unit`
script on admin-web. CI runs `pnpm test:unit` (turbo) with Postgres + Redis
services after migrate+seed — the backend suites are integration-heavy by
design (real DB/Redis), which is why local runs here are limited to the
DB-free subsets.

Added in CP-120 (admin-web, first frontend suite):

| File                           | Cases | Covers                                                                                                                                        |
| ------------------------------ | ----- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/admin-errors.test.ts` | 6     | Error classification: session (401/missing/expired), permission denial wording, 404 unavailability honesty, rate-limit passthrough, fallbacks |
| `src/lib/live.test.ts`         | 7     | Freshness policy: offline > stale > reconnecting > live precedence, exact 45s boundary, startedAt fallback, pinned 15s/45s/10s constants      |
| `src/lib/navigation.test.ts`   | 5     | Nav matching, active states, detail breadcrumbs (incl. CP-107 dispute section), unknown-route fallback, avatar initials privacy               |

All 18 pass locally (node environment, deterministic inputs, test
credentials are obviously fake tokens). `test:unit` is wired into turbo via
the package script (same `vitest run src` pattern as validators), so the CI
Unit tests step — and only that step — will pick the suite up on push; CI
execution itself is pending push and is not claimed here.

Deliberately not added: component-render tests (no testing-library/jsdom in
the lockfile; adding a DOM harness for server-rendered readiness markup
would test React more than Rozora), and no percentage-chasing. Backend
suites already cover the money, auth, RBAC, discovery, QR, storage and
ledger journeys against real services in CI; the remaining critical-journey
gaps are the untested branches already registered as D-items (e.g. D13
cascade, D15 claim key, trust-gate 403), which need DB-backed tests by
nature and belong with their fixes.

## CP-121 build and environment verification

**Code/docs shipped:** `.env.example` added for employer-web, worker-web,
worker-mobile and www (root + admin-web already existed). All are tracked
(`!.env.example` negation) and contain placeholders only — verified no real
secrets anywhere in the new files. Prettier has no `.env` parser, so the
root format check ignores them (same as the two pre-existing examples).

| Environment | Verification                                                                                                                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Development | Env inventory below; `loadEnv` boot validation for the server; all app builds green from a clean state.                                                                                                                                                           |
| Test        | CI env (`DATABASE_URL`/`REDIS_URL` service vars) matches the server schema; CP-120 suites run under it.                                                                                                                                                           |
| Production  | Same schema with production hardening present in code (JWT keys required when `NODE_ENV=production`, webhook secrets fall back to test literals if unset — see inventory note). Deployed values live outside the repo; nothing to verify locally beyond examples. |

Complete key inventory (code-read vs documented):

| Key                                                                                                                                                                                    | Read by                                         | In schema             | In an example             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------- | ------------------------- |
| NODE_ENV, PORT, DATABASE_URL, REDIS_URL, SOCKET_CORS_ORIGINS, JWT_PRIVATE_KEY, JWT_PUBLIC_KEY, CASHFREE_WEBHOOK_SECRET, RAZORPAY_WEBHOOK_SECRET, MSG91_AUTH_KEY, MSG91_OTP_TEMPLATE_ID | server                                          | yes (`config/env.ts`) | root (all 11)             |
| STORAGE_SIGNING_SECRET                                                                                                                                                                 | storage-service (ad-hoc)                        | **no** (D4)           | no                        |
| NEXT_PUBLIC_API_URL                                                                                                                                                                    | admin-web, employer-web (`lib/env.ts`/`api.ts`) | build-time            | admin ✓, employer ✓ (new) |
| NEXT_PUBLIC_EMPLOYER_URL                                                                                                                                                               | www, worker-web                                 | build-time            | ✓ (new)                   |
| NEXT_PUBLIC_ANDROID_APP_URL, NEXT_PUBLIC_IOS_APP_URL                                                                                                                                   | worker-web download dialog                      | build-time            | ✓ (new)                   |
| EXPO_PUBLIC_API_URL                                                                                                                                                                    | worker-mobile (14 files)                        | build-time            | ✓ (new)                   |
| EXPO_PUBLIC_DIGILOCKER_URL                                                                                                                                                             | worker-mobile KYC screen                        | build-time            | ✓ (new)                   |
| CASHFREE_PG__, CASHFREE_PAYOUT__, RAZORPAY_KEY__, SETU__, R2__, SENTRY__, FCM_*                                                                                                        | **nothing**                                     | no (stripped)         | root only (D5 drift)      |

Builds: root `pnpm build` (turbo) **18/18 tasks green in 15s** (16 cached).
Truly clean admin-web rebuild (`.next` deleted): green in ~21s. All apps
build: admin-web, employer-web, worker-web, www, worker-mobile (Expo
export/bundle via turbo), server API, and all shared packages. No real
secrets found in any tracked example; `.env`/` .env.*` are gitignored with
the example negation (verified via `git check-ignore` + `git ls-files` —
only `.env.example` files are tracked).

## CP-122 documentation and developer handover

Shipped: root `README.md` (previously absent — the old `rozora-docs/README.md`
described a stale `client/` layout, Socket.io/BullMQ architecture and
`AGENTS.md`/`SETUP.md` links that don't resolve) and
`docs/DEVELOPER_HANDOVER.md` (first-run checklist, command matrix, env
summary, architecture pointers, traps, sign-off criteria). Every command in
both documents was checked against `package.json` scripts this session.

Cold-start walkthrough (this machine): `pnpm install` OK; root turbo build
18/18 green; clean admin-web rebuild green; validators 4/4 and admin-web
18/18 unit tests pass locally; typecheck/lint/format (admin-scoped) green.
Steps that could NOT be executed locally and remain CI/manual: `docker
compose up -d` (daemon down), `migrate:dev`/`seed` and DB-backed suites
(no running Postgres/Redis). Docs now say exactly that instead of implying
a one-command boot. No code changes.

## CP-123 final product acceptance review

Verdict up front: **NOT production-ready.** The frontend honestly presents
every surface, but critical flows remain blocked backend-side (D1 audit
read, D2 ADMIN read APIs, D18 attendance routes, D23/D24 payment
initiation). Screenshots for this review: dashboard live metrics and audit
gated state captured in-browser this session (mock API).

### Corrected traceability (supersedes the CP-04 table, which claimed

`READY` for unregistered routes such as admin KYC review)

| Req                                       | Status CP-123                                                  | Evidence                                                     |
| ----------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------ |
| REQ-AUTH-01 OTP login/refresh             | Implemented + tested                                           | auth/session CI suites; admin sign-in live (CP-83/108/109)   |
| REQ-EMP-01 stores/geofence                | Implemented + tested                                           | stores routes CI-tested incl. QR-seed ownership              |
| REQ-EMP-02 rotating QR                    | Implemented (display conflict D19)                             | qr-seed CI-tested; employer renders digits as text           |
| REQ-EMP-03 wallet/top-up                  | Implemented (sandbox only, D22/D23)                            | payin CI suites; wallet fields mismatch open                 |
| REQ-EMP-04 publish/edit/cancel shift      | Implemented + tested                                           | shifts CI suites (hold/edit/cancel-refund, 402)              |
| REQ-EMP-05 shift roster                   | **Blocked** (D17)                                              | No roster endpoint; employer sees counts only                |
| REQ-WRK-01 KYC submission                 | Implemented + tested                                           | kyc routes CI-tested; admin review is gated (below)          |
| REQ-WRK-02 discovery/claim                | Implemented + tested                                           | discovery + stampede CI suites                               |
| REQ-WRK-03 QR+GPS+selfie check-in/out     | **Blocked over HTTP (D18)**                                    | Service logic CI-tested; no routes; mobile degrades honestly |
| REQ-WRK-04 bookings/payouts/notifications | Partial: bookings read live; payouts/notifications **blocked** | earnings screen honest-unavailable (CP-112)                  |
| REQ-ADM-01 pending KYC review             | **Blocked** (gated shells CP-93/94)                            | No admin KYC read/decision routes                            |
| REQ-ADM-02 disputes + audit logs          | **Blocked** (D1, CP-98/104)                                    | No dispute/audit routes; service-only logic                  |

### Feature classification

- **Implemented + tested (CI):** OTP auth + sessions + RBAC matrix, stores +
  QR seed, shift publish/discovery/claim/cancel-refund, escrow/ledger
  settlement math, pay-in webhook settlement, payout webhook advancement,
  attendance service rules, signed-URL issuance/verification, admin console
  shells/gates/registry, live polling, error boundary, a11y fixes, env
  examples, root docs.
- **Implemented, untested branches:** trust gate 403, booking cancel,
  refund replay/insufficient branches, payout FAILED/REVERSED, drift
  nonzero/missing-account, storage fallback — each registered in its
  checkpoint matrix.
- **Blocked (backend absent):** D1/D2 ADMIN reads, D18 attendance routes,
  D24 payout initiation, D27 realtime transport, D29 real object storage.
- **Deferred by scope:** standby UI, referral UI, GST invoice UI, MCP copilot
  (V2 list in `FRONTEND_DOCUMENTATION_REVIEW.md`).
- **Not started:** payment reconciliation runs, fraud flags, settings
  write paths, role management — all require backend design first.

### Checkpoint ledger state

CP-82 to CP-122 are recorded `APPROVED` (early) or `APPROVAL_PENDING`
(readiness/QA checkpoints) in `FRONTEND_PROGRESS.md`; none claims live
domain functionality that the backend does not have. CI on pushed commits
through CP-121 is green (CP-122 in progress at review time).

## CP-124 release approval gate

Gate presented 2026-12-16. **Recommendation: approve Git push of CP-122 +
CP-123 only. Do NOT approve production deployment yet** (blockers below).
No commit, push, or deploy was executed by this checkpoint; both approvals
are requested separately at the end of this section.

### Release checklist

| Item                                  | State                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Format / lint / typecheck (admin-web) | Green locally and in CI                                                                            |
| Unit tests                            | Green: validators 4/4, admin-web 18/18 (local + CI on push), DB suites CI-green through CP-121     |
| Builds                                | Root turbo 18/18; clean admin-web rebuild green (CP-121)                                           |
| CI on `origin/main`                   | Green through CP-121 (`38cd08a`); CP-122 run queued at gate time                                   |
| Local unpushed commits                | CP-122 `d0a6684`, CP-123 `a49773d` (2 docs commits, 1 ahead after CP-122 push)                     |
| Working tree                          | Clean except untracked `.idea/` and `apps/www/src/app/page.tsx.backup` (excluded from all commits) |
| Secrets scan                          | No real secrets tracked; only `.env.example` files (CP-121)                                        |
| Migrations                            | Single init migration (`20261203164545_init`); no new migration in CP-122/123                      |
| Acceptance verdict                    | CP-123: NOT production-ready (backend-blocked flows)                                               |

### Known risks (release-relevant subset of D1-D42)

- **D1/D2** — No audit-read or ADMIN domain read APIs: admin console cannot
  operate domains live; releasing admin-web as an operations tool would
  present gated shells to operators.
- **D18/D24** — Attendance lifecycle and payout initiation have no HTTP
  paths: the core work→pay loop cannot complete over the API today.
- **D4/D42** — `STORAGE_SIGNING_SECRET` hardcoded fallback and webhook
  secrets defaulting to test literals if env is forgotten: production
  misconfiguration would be silent. Fix before any prod deploy.
- **D7** — Payout reversal leaves ledger debits standing (money correctness).
- **D22** — Employer wallet balances render blank (field mismatch).
- **D35** — 28 high-severity dependency advisories (mostly build-time).
- **D28/D33** — Broad credentialed CORS wildcards (any vercel.app/localhost).
- **CP-117/120 residuals** — no device-tested mobile; component/E2E harness absent.

### Migration and configuration requirements (for any future deploy)

1. Provision Postgres 16 + PostGIS and Redis 7 (compose definitions are the
   reference); run `prisma migrate deploy` then `seed` only for demo data —
   never seed fixtures into production.
2. Required prod env: `DATABASE_URL`, `REDIS_URL`, `JWT_PRIVATE_KEY`,
   `JWT_PUBLIC_KEY` (already required in production), both webhook secrets
   (make required — D42), `STORAGE_SIGNING_SECRET` (declare — D4),
   `NODE_ENV=production` (D36), `MSG91_*` for real OTP delivery,
   `NEXT_PUBLIC_API_URL` per deployment, `EXPO_PUBLIC_API_URL` for mobile.
3. Back up the database before migrating (single init migration today, so
   risk is low, but the habit is the control).

### Rollback plan

- **Git:** revert the release commits (`git revert <sha>`) or redeploy the
  previous known-good SHA (`38cd08a` / CP-121). Docs-only CP-122/123 need no
  data rollback.
- **Migrations:** no new migration in this release slice — nothing to roll
  back. Future migrations: `prisma migrate resolve` only with a tested
  down-path; never hand-edit `ledger_entries` (append compensating
  transactions instead, per AGENTS.md invariants).
- **Config:** revert env changes and restart; boot-time config means no
  half-applied runtime state.
- **Data:** restore from pre-deploy backup if a migration ever misapplies.

### Proposed deployment steps (only after separate deployment approval)

1. Push CP-122 + CP-123 (if Git approved), wait for CI green on the new HEAD.
2. Provision infra + env per the requirements above; run migrate deploy.
3. Deploy API (`pnpm --filter @rozora/api build && start`), then web apps.
4. Smoke: `/api/v1/health`, admin sign-in with a provisioned ADMIN,
   employer/worker OTP flows, one full shift lifecycle against test data.
5. Monitor `/live` freshness and CI; hold rollback trigger = any P0.

## Defect and gap register

Severity key: **Blocker** = checkpoint capability cannot function; **Major** = wrong behaviour or security-relevant gap; **Minor** = documentation/tooling drift.

| ID  | Severity | Finding                                                                                                                                                                                                                                                                                                                                     |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Blocker  | GAP-02: no audit read route exists. `AdminAuditLog` is written by attendance flows only, with empty metadata and two `SYSTEM_CRON` misattributions. Blocks CP-96, CP-98, CP-101, CP-102, CP-104, CP-107 audit surfaces.                                                                                                                     |
| D2  | Blocker  | No ADMIN read APIs for domains: employers, workers, shifts, payments/payouts, ledger, notifications, settings, users/roles. Only `GET /api/v1/admin/ping` and public health are registered, so every domain page is a gated shell by necessity.                                                                                             |
| D3  | Major    | `docs/FRONTEND_API_MAPPING.md` marks unregistered routes VERIFIED: dispute open/resolve, worker payout withdraw, KYC pending/review. Top-up path row also differs from code (`/api/v1/employer/wallet/topup` vs `/api/v1/wallet/topup`). Code is authoritative; docs should be corrected.                                                   |
| D4  | Major    | `STORAGE_SIGNING_SECRET` is read ad-hoc outside the env schema with a hardcoded dev fallback secret. Declare and validate it in `config/env.ts`; remove the default.                                                                                                                                                                        |
| D5  | Minor    | Root `.env.example` documents 15+ keys (Cashfree/Razorpay credentials, Setu, R2, Sentry, FCM) that the schema strips and no code reads. Operators setting them expect effects that never happen.                                                                                                                                            |
| D6  | Major    | Refund insufficient-escrow failure is unmapped: `LedgerError` falls through to 500 `INTERNAL_SERVER_ERROR` (message exposed outside production), unlike the hold path's mapped 402. Map it in `releaseShiftRefund`.                                                                                                                         |
| D7  | Major    | Payout `TRANSFER_REVERSED` is status-only: no compensating ledger entry, so a reversal after SUCCESS leaves the `UPI_PAYOUT` debit standing. FAILED/REVERSED transitions are also untested.                                                                                                                                                 |
| D8  | Major    | Dead enforcement/notification paths: `suspendedUntil` is enforced (403) but never written; `NotificationService` is never instantiated, its delivery queue has no consumer, and `read` can never become true. Dead code that looks operational.                                                                                             |
| D9  | Minor    | Audit fidelity: domain coverage (money, shifts, KYC decisions, sensitive reads, admin auth) writes no audit rows; the three existing writers omit metadata entirely.                                                                                                                                                                        |
| D10 | Minor    | Local repo-wide `prettier --check .` flags 12 files (4 generated `next-env.d.ts`, 5 Android build artifacts, 2 worker-mobile stores, 1 `.github` script) due to CRLF/generated-file noise on this Windows checkout. CI (LF checkout) is green; admin-scoped format checks pass. Re-verify on a clean LF tree if this ever blocks a release. |
| D11 | Minor    | At QA time CP-105 (`f338ba8`), CP-106 (`81bb732`) and CP-107 (`47690a5`) were committed locally but unpushed, so they had no CI signal. Push before relying on their gates.                                                                                                                                                                 |

| D12 | Major | Employer web (and by code review worker mobile) accept any returned session without verifying role client-side: a WORKER session renders the Employer Dashboard shell (CP-109 browser-verified). Server enforcement still prevents data access, but wrong-role users land in the wrong app shell. Fix: assert role after OTP verify (admin-app pattern), clear session and error otherwise. |

| D13 | Major | Employer shift cancel does not cascade bookings: shift becomes `CANCELLED` with a full-hold refund while its bookings stay `CONFIRMED`, and attendance check-in never re-checks shift status. Orphaned bookings remain actionable. Cascade-cancel bookings in the same transaction and test it. |
| D14 | Major | Publish is non-atomic and its client Idempotency-Key is unused: escrow hold commits before `shift.create` with no compensating release on failure, and duplicate publishes double-hold. Wire the key through the service or drop the requirement; add compensation. |
| D15 | Minor | Claim route requires an Idempotency-Key header that `claimShift` never receives or uses; dedup actually relies on the Redis lock, overlap 409 and the `(shiftId, workerId)` unique constraint. Align the contract with the mechanism. |
| D16 | Minor | Publish pricing uses float money math: fractional `durationHours`, fee/GST computed via `Number(BigInt)` with rounding. Paise boundary errors are possible; same class as the CP-100 narrowing gap. Price in integer/BigInt arithmetic. |
| D17 | Minor | No employer roster endpoint: employers see `slotsFilled`/status counts but never who claimed (no bookings include on the employer list), and the nearby DTO narrows wages via `Number()` and omits fee/GST/status, so the three views of one shift diverge undocumented. |

| D18 | Major | No check-in/check-out HTTP routes exist (`AttendanceService` is unwired in routes, CP-97). Worker mobile POSTs to them and degrades honestly on 404, but the attendance lifecycle cannot complete over HTTP today — only in-process service calls (tests/e2e) exercise it. Register the routes with the verified service rules. |
| D19 | Major | QR display/scan conflict (unresolved per CP-111 guide): employer renders the rotating code as text only, worker camera expects a scannable payload, and `extractQrToken` permissiveness hides the mismatch. Needs an approved payload-format decision before either side changes. |
| D20 | Minor | Expiry clocks can drift: employer countdown restarts at each fetch and ignores the server `expiresAt` boundary, and the 30s period is defined twice (`TOTP_STEP_SECONDS` server-side, `QR_TOTP_PERIOD_SECONDS` in constants). The ±1-step tolerance absorbs this today; single-source the period and honour `expiresAt`. |
| D21 | Major | Check-in stores the client-supplied `selfieObjectKey` unverified — no existence, ownership or namespace check against the signed-upload flow, and the selfie read URL signs any known key without booking ownership or audit (CP-97). Bind keys to booking/worker at upload and verify at check-in; scope and audit reads. |

| D22 | Major | Employer wallet contract mismatch: employer-web reads `availablePaise`/`escrowPaise` while `GET /api/v1/employer/wallet` returns `walletBalancePaise`/`escrowBalancePaise`. Balances render blank or NaN (seen CP-109). Align field names client-side and add a contract test. |
| D23 | Major | No live pay-in adapter exists: `SandboxPayinAdapter` is the only implementation, and the webhook contract is bespoke (employerId/gatewayPaymentId/amountPaise fields no real gateway sends). Provider test mode is CI-signed fake webhooks only; the top-up UI also discards the order payment instructions. |
| D24 | Major | Payout initiation absent: `enqueuePayout` has no production caller, no worker withdraw route, and no retry scheduler despite `retryCount`. Settled `WORKER_PAYABLE` balances have no disbursement path; FAILED payouts never retry automatically. |
| D25 | Minor | Pay-in webhook schema accepts only `PAYMENT_SUCCESS` (failed/cancelled pay-ins fail validation after signature checks) and ingests `amountPaise` as a JS number, losing integer precision above 2^53 before the BigInt conversion. |
| D26 | Minor | Top-up idempotency is cosmetic: the client mints a fresh key per submit and the server only checks presence (the derived sandbox orderId changes per retry). Duplicate orders are indistinguishable server-side because nothing is persisted. |

| D27 | Major | No realtime transport exists: no socket/SSE dependency, handler, emit site or client anywhere; `SOCKET_CORS_ORIGINS` configures HTTP CORS only, and the `SOCKET` notification channel is unwired intent. Push updates cannot be integrated frontend-only; needs a backend channel with auth, ordering and replay design. |
| D28 | Minor | HTTP CORS allowlist regex permits any `*.vercel.app` origin and any `localhost` port with credentials enabled, far broader than the env allowlist suggests. Bearer-token auth limits the blast radius; review properly in CP-115 (security review). |

| D29 | Major | Signed-URL verification is dead code in production: `verifySignedToken` has no non-test callers, and signed URLs point at a fictional host (`private-storage.rozora.local`). Expiry/tamper rejection is proven only in unit tests; no real upload or download can complete today. |
| D30 | Major | Upload issuance is not booking-bound: any WORKER can mint a PUT URL for any bookingId (no ownership/existence check), and check-in accepts the resulting key unverified (D21). Bind issuance and check-in to the booking owner. |
| D31 | Major | Selfie reads are unscoped and unaudited: EMPLOYER/ADMIN can sign any known `attendance-selfies/` key (cross-employer reads included) with no audit entry. Scope reads to the caller\u2019s bookings/stores and log access. |
| D32 | Minor | No file-size limits or content sniffing anywhere: content type is a client-declared enum used for the extension, the PUT header is client-set, and Fastify runs with default body limits. When a real store lands, enforce max bytes + magic-byte validation server-side. |

| D33 | Major | CORS wildcard regexes: any `*.vercel.app` origin and any `localhost` port are allowed with credentials, far broader than `SOCKET_CORS_ORIGINS` implies (already D28 from CP-113, restated here for the security record). Bearer auth limits impact; tighten to the env allowlist plus explicitly approved preview domains. |
| D34 | Minor | Frontend security headers are hosting-dependent: admin `next.config.ts` sets only `reactStrictMode` and `poweredByHeader: false` (no CSP, HSTS, frame or referrer policy). API side uses `@fastify/helmet` defaults. Decide headers at deploy review; not fixable by page code. |
| D35 | Minor | Dependency audit: 0 critical, 28 high, 10 moderate (`pnpm audit`). Highs are mostly build-time transitive tooling (postcss/tar/glob/image-size); the runtime-relevant one is zod (memory exhaustion on oversized inputs). Remediation is a lockfile-upgrade owner decision; no frontend code change can fix transitive advisories. |
| D36 | Minor | Non-production 500 responses echo the raw error message to clients (dev aid in the global handler). Safe only while NODE_ENV=production is guaranteed on deployed environments; keep the production branch pinned by test. |

| D37 | Minor | Dense readiness-matrix links/buttons are desktop-sized touch targets (below 44px in places). Acceptable for the desktop-first internal console; revisit with real-device testing before any mobile/tablet support claim. |

| D38 | Minor | Performance headroom options (not applied): the ~110KB polyfill chunk ships on every route (drop only with an explicit browser-support decision); the shell NavIcon switch inflates the shared client chunk (data-driven map could shrink it). Both are measurable but cosmetic at current sizes; revisit if the shared chunk grows. |

| D39 | Minor | No branded `not-found.tsx`: unknown routes show the stock Next 404 (verified leak-free in CP-119). Add a branded page with recovery links for polish; cosmetic only. |
| D40 | Minor | No client error-reporting pipeline (Sentry DSN documented in `.env.example` but unread by any app — D5). Errors are classified and shown in-product today; if reporting is ever added, it must scrub tokens/OTPs/PII first. Observability beyond request-id logs does not exist yet. |

| D41 | Minor | No frontend component/E2E harness exists (no testing-library, jsdom, or Playwright in the lockfile). CP-120 added the first pure-logic unit suites (18 cases, local + CI after push); component rendering remains covered only by per-checkpoint browser verification. Add a DOM harness only when a component-level regression justifies it. |

| D42 | Minor | Webhook secrets default to test literals in `app.ts` when env is unset (`whsec_test_*` fallbacks), mirroring the D4 storage-secret pattern: a production deploy that forgets the env vars silently verifies with public test secrets. Make webhook secrets required in the schema (production) like JWT keys already are. |

| D43 | Minor | `rozora-docs/README.md` describes a stale architecture (`client/` primary layout, Socket.io + BullMQ flagship, `SETUP.md`/`AGENTS.md` links that don't resolve from that folder) contradicting the shipped system (apps/* + server/api, HTTP polling, no socket transport). Root `README.md` (CP-122) is now canonical; the rozora-docs file should be refreshed or retired by its owners. |

## Live-vs-gated summary

- **Live today (with a real backend):** sign-in/session flow, dashboard health + ping metrics, live-overview polling of health/ping, status diagnostics, permissions registry. Everything else renders an honest gated state.
- **Gated (backend absent):** employer/worker/shift/attendance/payment/ledger/reconciliation/refund/risk/notification/settings/role/audit domain data and actions. Each gate was verified to send no fabricated requests and show no placeholder values.

## Recommended unblock order

1. Push CP-105 to CP-107 and confirm CI (D11).
2. Ship the audit-read endpoint with writer fidelity and coverage (D1, D9) — it unblocks six checkpoints at once.
3. Add ADMIN read APIs per domain (D2), starting with the ones already shelled (employers, workers, shifts).
4. Fix the small, sharp defects: refund 500 mapping (D6), payout-reversal compensation (D7), storage-secret schema (D4).
5. Correct the API mapping doc (D3) and reconcile `.env.example` with the schema (D5).
6. Decide dead paths deliberately: wire or remove notifications pipeline and `suspendedUntil` writes (D8).

## Conclusion

The admin console built across CP-82 to CP-107 is internally consistent: every screen either calls a registered endpoint or honestly renders its absence, with role gating, denial handling and zero console errors verified end to end. All remaining red items are backend absences or backend defects (D1–D9), not frontend fabrication. The console is ready to light up surface-by-surface as each ADMIN endpoint lands.
