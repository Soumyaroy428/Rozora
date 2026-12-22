# Rozora DigiLocker Security & Privacy Specification

> **Checkpoint:** DL-02

## 1. Threat Controls & Mitigations

| Risk                                | Current Gap (DL-01)                                  | Required Mitigation                                                                                  |
| ----------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| OAuth CSRF / Replay                 | `redis.get` then `redis.del` non-atomic              | Use atomic `GETDEL` (or Lua script) + hash `state` in DB                                             |
| Hardcoded fallback secrets          | `pepper` / `signingSecret` have dev defaults         | Fail fast on startup when `NODE_ENV === 'production'` if unset                                       |
| Token / PII leakage in logs         | Ad-hoc logging risk                                  | Redact `access_token`, `code`, `code_verifier`, `client_secret`, Aadhaar XML, and PAN before logging |
| Cross-worker document access (IDOR) | N/A (new table)                                      | Always filter queries by `workerId: req.user.sub`; reject others with `404`/`403`                    |
| Public document exposure            | `StorageService` only prefixes `attendance-selfies/` | Dedicated private prefix `worker-documents/<workerId>/`, short-lived HMAC signed URLs, never public  |
| Fake verification / self-approval   | Client could tamper status                           | Server owns all statuses (`VERIFIED`, `REJECTED`, `studentIdStatus`); client cannot set them         |
| Overwritten issued data             | Saving personal details overwrites `User`            | Keep immutable `source_snapshot` on `WorkerDocument`; record edits separately & flag mismatch        |
| Abuse / brute-force                 | No rate limit on DigiLocker endpoints                | Add per-worker rate limits on `start`, `exchange`, and `upload-url`                                  |

## 2. Privacy & Data Minimisation

- Store only `digilockerIdHash` / `aadhaarRefHash` (HMAC-SHA256 with server pepper), never raw Aadhaar numbers or DigiLocker passwords/OTPs.
- Request only the document categories relevant to the worker's selection.
- Record explicit consent timestamps & references (`digilocker_consent_sessions`).
- Retain private uploaded documents only for verification/compliance window; support secure deletion of optional documents and expired sessions.

## 3. Audit Trail

Log actor, action, timestamp, session/document ID, and outcome (never raw secrets/PII) to `admin_audit_logs` (or dedicated event table) for:

- `DIGILOCKER_SESSION_STARTED`
- `DIGILOCKER_SESSION_CANCELLED`
- `DIGILOCKER_CALLBACK_RECEIVED`
- `DIGILOCKER_CONSENT_DENIED`
- `DIGILOCKER_DOCUMENTS_RETRIEVED`
- `DIGILOCKER_DOCUMENT_MISMATCH_FLAGGED`
- `VERIFICATION_SUBMITTED` / `VERIFICATION_RESUBMITTED`
