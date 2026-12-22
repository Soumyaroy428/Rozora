# Rozora DigiLocker API Mapping

> **Checkpoint:** DL-02 | Grounded in existing `server/api/src/routes/`

## 1. Existing Endpoints (Reuse / Extend)

| Method | Path                              | Auth            | Current State | Planned DL Change                                                                                       |
| ------ | --------------------------------- | --------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/otp/send`           | Public          | Live          | Reuse as-is                                                                                             |
| `POST` | `/api/v1/auth/otp/verify`         | Public          | Live          | Record optional `termsAccepted` / `privacyAccepted` (DL-03)                                             |
| `GET`  | `/api/v1/me`                      | JWT             | Live          | Include decoupled verification/document summary (DL-18)                                                 |
| `GET`  | `/api/v1/kyc/digilocker/status`   | WORKER/EMPLOYER | Live          | Keep `{ available, mode }`                                                                              |
| `POST` | `/api/v1/kyc/digilocker/start`    | WORKER/EMPLOYER | Live          | Accept `requestedCategories[]`, persist `DigiLockerConsentSession`, add rate limit (DL-06)              |
| `GET`  | `/api/v1/kyc/digilocker/callback` | Public callback | Live          | Sanitize error params, log callback event safely, deep-link back (DL-09)                                |
| `POST` | `/api/v1/kyc/digilocker/exchange` | WORKER/EMPLOYER | Live          | Atomic `GETDEL`, store structured `WorkerDocument` rows, return partial/full/empty result (DL-09–DL-11) |
| `POST` | `/api/v1/kyc/personal-details`    | WORKER/EMPLOYER | Live          | Preserve original document snapshot; flag mismatch if edited value differs (DL-13)                      |
| `POST` | `/api/v1/kyc/education-details`   | WORKER/EMPLOYER | Live          | Reuse as-is                                                                                             |
| `POST` | `/api/v1/kyc/aadhaar/verify`      | WORKER/EMPLOYER | Live          | Keep as manual/OKYC fallback                                                                            |
| `POST` | `/api/v1/kyc/pan/verify`          | WORKER/EMPLOYER | Live          | Keep separate (payout setup)                                                                            |
| `POST` | `/api/v1/kyc/upi/penny-drop`      | WORKER          | Live          | Keep separate (payout setup)                                                                            |

## 2. New Endpoints to Add (Strictly Missing)

| Method   | Path                                            | Auth            | Checkpoint | Purpose                                                     |
| -------- | ----------------------------------------------- | --------------- | ---------- | ----------------------------------------------------------- |
| `POST`   | `/api/v1/kyc/digilocker/sessions/:state/cancel` | WORKER/EMPLOYER | DL-06      | Cancel active session and invalidate Redis state            |
| `GET`    | `/api/v1/kyc/digilocker/sessions/:id/status`    | WORKER/EMPLOYER | DL-10      | Fetch session & retrieval status (owner-only)               |
| `GET`    | `/api/v1/kyc/documents`                         | WORKER/EMPLOYER | DL-11      | List worker's own documents & statuses                      |
| `POST`   | `/api/v1/kyc/documents/upload-url`              | WORKER/EMPLOYER | DL-11      | Issue short-lived signed PUT URL for manual fallback upload |
| `DELETE` | `/api/v1/kyc/documents/:documentId`             | WORKER/EMPLOYER | DL-13      | Remove optional document from submission (owner-only)       |
| `POST`   | `/api/v1/kyc/documents/:documentId/mismatch`    | WORKER/EMPLOYER | DL-13      | Flag discrepancy without mutating issued document record    |
| `POST`   | `/api/v1/kyc/verification/submit`               | WORKER/EMPLOYER | DL-14      | Validate & create `VerificationSubmission`                  |
| `GET`    | `/api/v1/kyc/verification/status`               | WORKER/EMPLOYER | DL-15      | Return submission status, reasons, outstanding items        |
| `POST`   | `/api/v1/kyc/verification/retry`                | WORKER/EMPLOYER | DL-15      | Resubmit after rejection or additional-info request         |

## 3. Shared Security Contract (All KYC Endpoints)

- JWT authentication + `requireRole` + strict `workerId === req.user.sub` ownership check.
- Zod validation via `@rozora/validators`.
- Per-worker rate limiting on session creation, exchange, and upload URL generation.
- Redacted audit logging (no tokens, secrets, OTPs, or raw Aadhaar XML).
- Idempotent callback/exchange handling (duplicate code/state returns `401 DIGILOCKER_STATE_INVALID` cleanly).
