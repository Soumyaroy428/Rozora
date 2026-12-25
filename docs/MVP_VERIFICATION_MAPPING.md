# Rozora — MVP Manual-First Identity Verification Mapping (CP-02)

> **Status:** CP-02 complete — awaiting approval for CP-03.
> **Strategy:** Manual-First, Integration-Ready (`MANUAL` = **ACTIVE**; `AADHAAR_OTP` = **FUTURE — DISABLED**; `DIGILOCKER` = **FUTURE — DISABLED**).

---

## 1. Reuse vs Extend vs Create

| Layer                          | Reuse As-Is                                                                         | Extend                                                                            | Create New                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Auth**                       | `auth.ts` OTP send/verify/refresh/logout, `sign-in.tsx`                             | None                                                                              | None                                                                                              |
| **Profile & Onboarding**       | `manage-profile.tsx`, `profile.tsx`, `kyc.tsx` `?section=` routing                  | Separate manual verification intro, consent, document submit & status cards       | `ManualVerificationIntro`, `ManualDocumentSubmissionCard`, `VerificationStatusCard`               |
| **Database (`schema.prisma`)** | `User`, `WorkerDocument`, `AdminAuditLog`                                           | Keep `User.kycStatus` synced on admin approval/rejection                          | `IdentityVerification` (status machine, reference, consent, review fields, private internal note) |
| **File Storage**               | `StorageService` (`worker-documents/<workerId>/`)                                   | Add MIME + size + magic-byte validation & admin read URL helper                   | Real bucket/local adapter behind `StorageService` interface                                       |
| **Verification API**           | `GET /api/v1/kyc/documents`, `POST /api/v1/kyc/documents/upload-url`                | Route `verification/status` & `verification/submit` through `VerificationService` | `GET/POST /api/v1/admin/verifications/*` (queue, detail, doc read URL, decision)                  |
| **Admin Web (`admin-web`)**    | `/workers`, `/workers/[workerId]`, `/workers/[workerId]/review`, `AdminShell`, RBAC | Wire `/workers/[workerId]/review` to real backend `ADMIN` endpoints               | Verification queue filter/search table & document viewer                                          |
| **Notifications**              | `NotificationService` (Redis store)                                                 | Dispatch events on submit/review/approve/reject/resubmit                          | `GET /api/v1/notifications` read endpoint                                                         |

---

## 2. Supported Document Types (Manual MVP)

| Code               | Label                             | Front Required | Back Required | Document Number                  |
| ------------------ | --------------------------------- | -------------- | ------------- | -------------------------------- |
| `VOTER_ID`         | Voter ID (EPIC)                   | Yes            | Yes           | Optional                         |
| `DRIVING_LICENCE`  | Driving Licence                   | Yes            | Yes           | Optional                         |
| `PASSPORT`         | Passport                          | Yes            | Optional      | Optional                         |
| `AADHAAR_OPTIONAL` | Aadhaar (where legally permitted) | Yes            | Yes           | Never store full 12-digit number |
| `OTHER`            | Other Approved Identity Evidence  | Yes            | Optional      | Optional                         |

_(Aadhaar is never forced as the only option; uploading an Aadhaar copy is strictly manual review, never UIDAI authentication.)_

---

## 3. Status State Machine

| Status                  | Worker Visible | Meaning                                            | Allowed Next                                                    |
| ----------------------- | -------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| `NOT_STARTED`           | Yes            | No submission yet                                  | `PENDING`                                                       |
| `PENDING`               | Yes            | Submitted with reference ID, awaiting admin pickup | `UNDER_REVIEW`, `VERIFIED`, `REJECTED`, `RESUBMISSION_REQUIRED` |
| `UNDER_REVIEW`          | Yes            | Admin actively reviewing documents                 | `VERIFIED`, `REJECTED`, `RESUBMISSION_REQUIRED`                 |
| `VERIFIED`              | Yes            | Admin approved identity verification               | None (unless revoked by admin)                                  |
| `REJECTED`              | Yes            | Admin rejected with public reason                  | `PENDING` (if resubmission allowed)                             |
| `RESUBMISSION_REQUIRED` | Yes            | Admin requested clearer/corrected documents        | `PENDING`                                                       |

_(Internal admin notes are stored on `IdentityVerification.internalNote` and strictly excluded from all worker-facing API `SELECT` projections.)_

---

## 4. Provider Architecture

- **`VerificationService`** (orchestrator)
  - **`ManualVerificationProvider`** — **ACTIVE**
  - **`AadhaarOtpProvider`** — **FUTURE — DISABLED** (interface only; throws `503 PROVIDER_DISABLED` unless authorized)
  - **`DigiLockerProvider`** — **FUTURE — DISABLED** in MVP (existing adapter kept isolated; live mode requires official credentials & approval)
  - **`VerificationStatusManager`** — enforces legal state transitions
  - **`VerificationAuditService`** — writes redacted events to `admin_audit_logs`
  - **`VerificationConsentService`** — records `consentVersion` & `consentTimestamp`

---

## 5. Independent Onboarding Statuses (Marketplace Preservation)

Identity verification **must remain independent** from:

1. Education verification (`User.workerType`, `User.studentIdStatus`)
2. Skills & work preferences (future)
3. Gig-category eligibility
4. Induction completion (required before accepting gigs)
5. Payment setup (`User.panVerified`, `User.upiVpa` — **never blocks browsing or applying to eligible gigs**)
