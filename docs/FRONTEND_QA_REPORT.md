# Rozora Worker — Integration QA Report (`CP-81`)

**Date:** 2026-12-12
**Scope:** `apps/worker-mobile` (Expo SDK 53) — registration, KYC, shift discovery, application/claim, check-in prep, QR validation prep, check-out prep, earnings, notifications, offline behaviour.
**Environment:** TypeScript/eslint via pnpm workspace; Expo export bundle; Android emulator `medium_phone` (Android 36, `emulator-5554`) via adb + Expo Go; Metro on `:8082` with `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000`. Local backend databases were **not** running for most of this run (Docker daemon down, Postgres `:5432` refused), so live-API journeys are partially covered by CI (below) and explicitly listed.

---

## 1. Automated checks (executed this run)

| Check                        | Command                                                          | Result                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format (worker files, batch) | `npx prettier --write <21 files>`                                | **PASS** — all unchanged/clean (`PRETTIER_BATCH_EXIT:0`)                                                                                                                         |
| Typecheck                    | `pnpm --filter @rozora/app-worker-mobile typecheck`              | **PASS** (`TC_EXIT:0`)                                                                                                                                                           |
| Lint                         | `npx eslint apps/worker-mobile`                                  | **PASS** (`LINT_EXIT:0`)                                                                                                                                                         |
| Worker build                 | `pnpm --filter @rozora/app-worker-mobile build` (`tsc --noEmit`) | **PASS** (`BUILD_EXIT:0`)                                                                                                                                                        |
| Full monorepo build          | `pnpm build` (Turbo, 19 packages incl. `worker-web`)             | **PASS** — 18/18 tasks successful                                                                                                                                                |
| Unit tests (local)           | `pnpm test:unit`                                                 | **8/10 tasks pass**; `@rozora/db` ledger suite 3/5 fail with `ECONNREFUSED 127.0.0.1:5432` (no local Postgres — environmental, see §3). `@rozora/validators` 4/4 pass.           |
| Expo bundle                  | `expo export --platform android`                                 | **PASS** — `Android Bundled 26103ms (1122 modules)`, Hermes bundle 3.32 MB, `EXPORT_EXIT:0`                                                                                      |
| Emulator smoke               | adb launch Expo Go `exp://127.0.0.1:8082` + screencap            | **PARTIAL PASS** — bundle loads to Sign-in screen (screenshots §4); cold-boot System UI dialogs recur and block deeper in-app navigation captures without a live backend session |

Full-repo `pnpm format:check` / `pnpm lint` locally also report pre-existing noise in **gitignored/untracked** files only (`.github/modernize` runtime, `android/.cxx` build outputs, CRLF-only stores, untracked `worker-web` next-env). CI (tracked files only) is green on these — see §3.

---

## 2. Journey coverage

| Journey                             | Frontend wiring                                                     | Live-verified today                                                                     | Notes                                      |
| ----------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------ |
| Registration / OTP login (CP-54/55) | Sign-in screen renders, SecureStore handoff, refresh rotation       | Screen renders in emulator (§4). OTP round-trip **not** live-verified (no local API/DB) | CI covers backend OTP/session suites       |
| Onboarding (CP-53)                  | 3-step flow + permission explanations                               | Renders (prior screenshots); smoke this run entered via returning-user path to Sign-in  | —                                          |
| KYC (CP-57/58/60)                   | Status overview + Aadhaar OKYC + PAN + UPI penny-drop forms         | Static/code-verified; sandbox provider flows covered by backend tests in CI             | DigiLocker CP-59 honestly unavailable card |
| Discovery + claim (CP-61/63/64/67)  | Dashboard, nearby feed (filters/sort), claim with `Idempotency-Key` | Static/code-verified; claim contract fixed (was missing key → 400)                      | Needs live DB to exercise                  |
| My Shifts + cancel (CP-68/69)       | Bookings list + CONFIRMED-only cancel w/ confirm                    | Static/code-verified                                                                    | Needs live DB                              |
| Check-in prep (CP-71/72/73)         | Picker, typed/scanned QR, GPS, selfie capture + signed-URL prep     | Static/code-verified; camera flows need device/emulator camera                          | Submit BLOCKED (below)                     |
| Check-out (CP-75)                   | CHECKED_IN section + confirm → submit                               | Static/code-verified                                                                    | Submit BLOCKED (below)                     |
| History (CP-76)                     | Server-evidence rows from bookings                                  | Static/code-verified                                                                    | Needs check-in route + DB                  |
| Earnings (CP-77/78)                 | Completed-wage totals; payout history attempts read                 | Static/code-verified                                                                    | Payouts read API absent (below)            |
| Notifications (CP-79)               | Inbox attempt + push permission-on-tap                              | Static/code-verified                                                                    | Notifications API absent (below)           |
| Offline (CP-80)                     | NetInfo banner + mutation guards                                    | Static/code-verified                                                                    | Needs airplane-mode pass on emulator       |

---

## 3. CI evidence (GitHub Actions, Postgres/Redis services)

Latest full-suite CI runs on `main` passed format/lint/typecheck/migrate-seed/unit-tests/build, including backend suites that locally need Postgres: OTP rate-limits/lockout, RS256 session rotation + replay revocation, booking stampede (50-way), PostGIS discovery, KYC 3-step sandbox, payout webhook HMAC/idempotency, security audit. This covers the backend halves of the journeys above that the local run could not (no Docker/Postgres locally).

---

## 4. Emulator evidence

- `cp72-1/2.png`: Expo Go connected to Metro (`Loading from 127.0.0.1:8082…`, “Rozora Worker” splash), then Sign-in screen behind cold-boot dialogs.
- `cp81-1…4.png`: CP-81 smoke — Sign-in screen renders (“Sign in with your phone”, `+91` field, Send OTP, expiry copy) behind recurring **“System UI / Pixel Launcher isn't responding”** dialogs (cold-boot overload on this host; taps miss at screenshot scale). App bundle itself loads and routes correctly; deeper tab navigation needs a live backend session (OTP) plus a warm emulator window.

---

## 5. Blockers (honest list — backend work required, no frontend invention)

1. **Check-in/check-out HTTP routes missing** — `AttendanceService.checkIn/checkOut` exist (owner/CONFIRMED/CHECKED_IN guards, QR consume, geofence, reliability+audit) but `registerAttendanceRoutes` exposes only selfie signed-URLs. CP-71/74/75 submits honestly report unavailable. **Fix:** register `POST /api/v1/bookings/:bookingId/check-in` + `/check-out` (WORKER-only, zod bodies) wrapping the service.
2. **Selfie storage host is a placeholder** — signed URLs point at `https://private-storage.rozora.local` with no PUT handler anywhere. Byte upload will fail until real object storage (R2/S3) is configured; CP-73 surfaces this as retryable error, never fake success.
3. **No worker payouts read API** — `Payout` rows + Cashfree webhooks exist server-side; no `GET /worker/payouts`, balance, or withdraw route. CP-77/78 show wages/unavailable honestly.
4. **No notifications read/registration API** — `NotificationService` (Redis, max 50) has no HTTP list/mark-read/device-token routes. CP-79 attempts read (404 → unavailable card) and requests permission only — no token stored/sent.
5. **No shift-detail endpoint** — `GET /api/v1/shifts/:id` absent; CP-65 renders the nearby DTO via params (documented, no fake refresh).
6. **No KYC document upload endpoint** — signed selfie flow is attendance-only; CP-58 submits typed OKYC/PAN details only. DigiLocker (CP-59) blocked on provider onboarding.
7. **Environment:** local Docker/Postgres/Redis were down for this run (unit DB tests + OTP live flows deferred to CI/emulator-with-backend pass).

---

## 6. Defects found & fixed during Phase 3 (selection)

- Claim missing `Idempotency-Key` → 400 on every claim (fixed CP-67, shared helper)
- Stale `/otp/request` (404) → `/otp/send` (fixed CP-54)
- Fake `/kyc/submit` + `/worker/payouts/withdraw` successes → removed, honest states (CP-57/77)
- Hardcoded Kolkata coordinates in feed + store reload → real CP-62 position (CP-61/63)
- `SafeAreaView` TS2786 on fresh installs → `useSafeAreaInsets` migration (CI fix `b11047c`)
- UTF-16LE landing page breaking CI format → converted (`d6d858c`)

---

## 7. Recommendation

Ship-readiness for the worker app is **blocked on backend items 1–4 above** (routes/storage), not on frontend wiring: every screen degrades honestly today and activates unchanged once those routes land. Next steps: (a) register check-in/check-out routes + real storage + payouts/notifications reads; (b) re-run this QA live (OTP → claim → check-in → check-out → earnings/payout → notification) on emulator with backend up; (c) then CP-82+ (Admin Phase 4) per the Antigravity guide.
