# Data Dictionary and Classification

This document defines minimum data governance expectations. The final Prisma schema must be reviewed against `DATABASE.md`.

| Domain | Example fields | Classification | Rule |
|---|---|---|---|
| User | id, phone, role, status | Personal | Restrict access; mask in logs |
| Worker profile | display name, skills, availability | Personal | Share only what employer needs |
| Employer | legal name, business identifiers | Confidential business | Tenant-scoped |
| Store | address, coordinates, geofence | Business/location | Restrict operational access |
| KYC case | provider reference, status, timestamps | Highly sensitive metadata | Do not store raw government ID |
| Aadhaar reference | salted hash only if approved | Highly sensitive | Keyed/salted approach reviewed; never log |
| PAN | verification status/reference | Highly sensitive | No unmasked PAN persistence |
| UPI VPA | masked/necessary beneficiary reference | Financial personal | Encrypt/restrict; never expose in broad APIs |
| Attendance | timestamp, GPS, selfie object key | Sensitive personal | Purpose limitation and retention |
| Ledger | account, amount_paise, transaction ref | Financial | Immutable entries; integer paise |
| Payout | provider reference, UTR, status | Financial | Restricted finance permissions |
| Audit event | actor, action, target, timestamp | Security | Append-only; redact secrets |

## Common field rules
- IDs: opaque, non-sequential public identifiers where appropriate.
- Timestamps: UTC in storage; render in Asia/Kolkata for users.
- Money: integer paise (`BIGINT`/safe integer handling); serialize safely as decimal strings if values may exceed JavaScript safe integer range.
- Coordinates: PostGIS geography point with SRID 4326.
- Status: controlled enums with documented transitions.
- Secrets: never store in application tables or logs.
- Retention: define per data category in `PRIVACY_AND_DATA_GOVERNANCE.md`.

## Data minimization
Collect only what is necessary for a documented purpose. Every sensitive field must have an owner, purpose, access policy, retention period, deletion/archival behavior and audit trail.
