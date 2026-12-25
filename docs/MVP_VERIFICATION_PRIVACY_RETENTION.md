# Rozora MVP Identity Verification — Privacy, Security & Retention Safeguards (CP-12)

> **Disclaimer:** Technical safeguards below reduce risk during MVP operation; they do **not** constitute legal compliance certification. Engage legal counsel to review Indian DPDP Act, Aadhaar Act, and state-specific employment requirements before production scale.

---

## 1. Implemented Technical Safeguards

- **Data minimisation:** Workers can choose Voter ID, Driving Licence, Passport, optional Aadhaar, or other approved ID. Full 12-digit Aadhaar numbers are blocked from entry in the mobile form.
- **Consent capture:** Versioned consent (`consentVersion = 'mvp-v1.0'`) and server-side `consentTimestamp` recorded on every `IdentityVerification`.
- **Private storage only:** Signed URLs strictly scoped to `worker-documents/<workerId>/<uuid>.<ext>` (worker reads: 300s; admin reads: max 120s). No public URLs or directory traversal (`..`) allowed.
- **File validation:** Allowlisted MIME types (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), `5 MB` max, executable extension blocking, and magic-byte header verification.
- **RBAC & Audit:** All admin queue, document access, and decision routes enforce `requireRole('ADMIN')` server-side and write immutable rows to `admin_audit_logs`.
- **Internal notes isolation:** `WORKER_VERIFICATION_SELECT` strictly excludes `internalNote` and `reviewedById`.
- **Disabled future providers:** `AADHAAR_OTP` and `DIGILOCKER` return `503 PROVIDER_DISABLED` in `VerificationService` until formally authorized and configured.

---

## 2. MVP Retention & Deletion Policy

| Data Category                           | Recommended Retention                            | Deletion Action                                        |
| --------------------------------------- | ------------------------------------------------ | ------------------------------------------------------ |
| Rejected / abandoned uploaded documents | 30 days after final rejection                    | Delete object from private storage & clear `objectKey` |
| Resubmitted superseded documents        | 30 days after replacement approved               | Delete old object; retain audit metadata only          |
| Verified identity document image/PDF    | Shortest period required by law / dispute window | Retain verification status, reference & audit log only |
| Consent & admin audit records           | Per statutory audit period                       | Redact PII, preserve actor/action/timestamp            |
| Unapplied/expired OAuth states          | 600s (Redis TTL)                                 | Auto-evicted                                           |

---

## 3. Pre-Production Checklist (Required Before Launch)

1. Attach real private object storage bucket (S3 / R2 / Neon Object Storage) behind `StorageService` (replacing the dev host `https://private-storage.rozora.local`).
2. Set `KYC_HASH_PEPPER` and `STORAGE_SIGNING_SECRET` on **Render**.
3. Enable malware scanning on upload pipeline where supported.
4. Configure scheduled retention cleanup job for expired objects.
5. Complete legal review of consent copy, privacy notice, and Indian DPDP / Aadhaar Act obligations.
