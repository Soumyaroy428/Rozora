# Rozora DigiLocker Database Design

> **Checkpoint:** DL-02 | Additive Prisma migration plan (Neon PostgreSQL)

## 1. New Enums

```prisma
enum DocumentCategory {
  IDENTITY
  ADDRESS
  EDUCATION
  STUDENT
}

enum DocumentSource {
  DIGILOCKER_ISSUED
  DIGILOCKER_UPLOADED
  MANUAL_UPLOAD
  MANUAL_ENTRY
}

enum DocumentStatus {
  NOT_REQUESTED
  REQUESTED
  CONSENTED
  RETRIEVED
  VERIFICATION_PENDING
  VERIFIED
  REJECTED
  FAILED
  EXPIRED
}
```

## 2. New Tables

### `digilocker_consent_sessions` (`DigiLockerConsentSession`)

Tracks each DigiLocker OAuth2 authorisation attempt & consent outcome (without storing raw `access_token` or `code_verifier`).

| Column                      | Type                 | Notes                                                                                   |
| --------------------------- | -------------------- | --------------------------------------------------------------------------------------- |
| `id`                        | `UUID PK`            | Default `gen_random_uuid()`                                                             |
| `worker_id`                 | `UUID FK → users.id` | Indexed                                                                                 |
| `state_hash`                | `VARCHAR(64) UNIQUE` | SHA-256 of OAuth `state` (never store plaintext)                                        |
| `requested_categories`      | `JSONB`              | Array of `DocumentCategory` values                                                      |
| `status`                    | `VARCHAR(32)`        | `REQUESTED` / `CONSENTED` / `DENIED` / `CANCELLED` / `EXPIRED` / `COMPLETED` / `FAILED` |
| `consent_reference`         | `VARCHAR(128)?`      | Provider reference if returned                                                          |
| `failure_reason`            | `VARCHAR(256)?`      | Safe redacted error summary                                                             |
| `expires_at`                | `TIMESTAMPTZ`        | Matches Redis TTL (600s)                                                                |
| `completed_at`              | `TIMESTAMPTZ?`       | Set on completion/denial/cancel                                                         |
| `created_at` / `updated_at` | `TIMESTAMPTZ`        | Standard timestamps                                                                     |

### `worker_documents` (`WorkerDocument`)

Flexible per-document tracking across DigiLocker and manual sources.

| Column                      | Type                 | Notes                                                         |
| --------------------------- | -------------------- | ------------------------------------------------------------- |
| `id`                        | `UUID PK`            | Default `gen_random_uuid()`                                   |
| `worker_id`                 | `UUID FK → users.id` | Indexed with `document_type`                                  |
| `document_type`             | `DocumentCategory`   | `IDENTITY`, `ADDRESS`, `EDUCATION`, `STUDENT`                 |
| `document_source`           | `DocumentSource`     | Issued / Uploaded / Manual Upload / Manual Entry              |
| `issuer_name`               | `VARCHAR(160)?`      | Issuing authority name when available                         |
| `issuer_document_reference` | `VARCHAR(256)?`      | DigiLocker URI/ref (never raw Aadhaar number)                 |
| `display_name`              | `VARCHAR(160)?`      | Document label returned by provider                           |
| `object_key`                | `VARCHAR(300)?`      | Private storage key (manual uploads only)                     |
| `retrieval_status`          | `DocumentStatus`     | e.g., `RETRIEVED`, `FAILED`, `EXPIRED`                        |
| `authenticity_status`       | `VARCHAR(32)`        | `UNVERIFIED` / `ISSUER_ATTESTED` / `MANUAL_REVIEW`            |
| `verification_status`       | `DocumentStatus`     | e.g., `VERIFICATION_PENDING`, `VERIFIED`, `REJECTED`          |
| `source_snapshot`           | `JSONB?`             | Minimised immutable issued metadata for discrepancy detection |
| `mismatch_note`             | `VARCHAR(500)?`      | Worker-submitted correction/mismatch note                     |
| `consent_reference`         | `VARCHAR(128)?`      | Link to consent event                                         |
| `retrieved_at`              | `TIMESTAMPTZ?`       | Timestamp of retrieval                                        |
| `created_at` / `updated_at` | `TIMESTAMPTZ`        | Standard timestamps                                           |

### `users` Additive Fields

- `terms_accepted_at TIMESTAMPTZ?`
- `privacy_accepted_at TIMESTAMPTZ?`

_(All existing columns—`personalDetailsSource`, `digilockerIdHash`, `aadhaarRefHash`, `workerType`, `studentIdStatus`, etc.—are reused without duplication.)_
