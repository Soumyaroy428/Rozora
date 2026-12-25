# Rozora — MVP Identity Verification Readiness Report (CP-14 → CP-17)

> **Status:** Complete (all checkpoints **CP-01 → CP-17** verified locally).
> **Architecture:** Manual-First, Integration-Ready (`MANUAL` = **ACTIVE**; `AADHAAR_OTP` = **FUTURE — DISABLED**; `DIGILOCKER` = **FUTURE — DISABLED**).

---

## 1. Completed Checkpoints Summary

| CP       | Work                                     | Status | Key Artifact / Verification                                                            |
| -------- | ---------------------------------------- | ------ | -------------------------------------------------------------------------------------- |
| CP-01    | Project inspection & architecture report | Done   | Read-only audit across monorepo                                                        |
| CP-02    | Requirements & existing-flow mapping     | Done   | `docs/MVP_VERIFICATION_MAPPING.md`                                                     |
| CP-03    | Worker verification intro & consent UI   | Done   | `manual-verification-intro.tsx`                                                        |
| CP-04    | Manual document submission UI            | Done   | `manual-document-submission-card.tsx`                                                  |
| CP-05    | Secure file upload backend               | Done   | `storage-service.ts` + `document-upload-security.test.ts` (3/3)                        |
| CP-06    | Verification DB models & migration       | Done   | `IdentityVerification` + `20261225000000_add_identity_verifications`                   |
| CP-07    | Manual verification service              | Done   | `verification-service.ts` + `verification-service.test.ts` (2/2)                       |
| CP-08    | Worker verification status dashboard     | Done   | `verification-status-card.tsx` (all 6 states)                                          |
| CP-09    | Verification & admin API routes          | Done   | `routes/verifications.ts` registered in `app.ts`                                       |
| CP-10    | Admin verification dashboard             | Done   | `apps/admin-web/src/app/verifications/page.tsx`                                        |
| CP-11    | RBAC & audit log verification            | Done   | `routes/verifications.test.ts` (401/403/200 + audit trail)                             |
| CP-12    | Privacy, security & retention policy     | Done   | `docs/MVP_VERIFICATION_PRIVACY_RETENTION.md`                                           |
| CP-13    | Notification integration                 | Done   | `NotificationService` wired + `GET /api/v1/notifications`                              |
| CP-14    | Marketplace flow preservation            | Done   | `booking-service.ts` intact; payout setup stays decoupled in `IdentityVerification`    |
| CP-15/16 | Automated tests & typecheck sweep        | Done   | `@rozora/db`, `@rozora/api`, `@rozora/admin-web`, `@rozora/app-worker-mobile` verified |
| CP-17    | MVP readiness report                     | Done   | This document                                                                          |

---

## 2. Independent Marketplace Status Check (CP-14)

- **Browsing open shifts (`GET /api/v1/shifts/open` / `/nearby`):** Never blocked by payment setup (PAN/UPI).
- **Identity verification (`IdentityVerification`):** Admin approval sets `User.kycStatus = 'VERIFIED'` **without** requiring PAN or UPI penny-drop.
- **Education verification:** Tracked independently on `User.workerType`, `studentIdStatus`, `educationCompletedAt`.
- **Induction Programme:** Shown honestly as `Pending` in **Manage Profile** & **My Profile** (separate from identity verification).
- **Payment setup (`panVerified`, `upiVpa`):** Required before payouts; does not block registration or browsing.

---

## 3. Go-Live Prerequisites (Before Production Launch)

1. Apply additive migration `20261225000000_add_identity_verifications` to **Neon `production`**.
2. Commit & push CP-02 → CP-17 changes to `origin/main` (triggers Render + Vercel + CI).
3. Rebuild & install updated **Rozora Worker** APK onto `ZA222SCJ3J` (and publish GitHub Release).
4. Attach a real private object-storage bucket behind `StorageService` (replacing dev URL `https://private-storage.rozora.local`).
5. Set `KYC_HASH_PEPPER` and `STORAGE_SIGNING_SECRET` on **Render**.
6. Complete legal review of consent notice, DPDP Act obligations, and document retention windows.
7. _(Future only, once authorized)_ Enable `AADHAAR_OTP` / `DIGILOCKER` with official credentials & security review.
