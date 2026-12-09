# Security Checklist

## Identity and access
- [ ] OTP rate limits and attempt caps.
- [ ] Refresh token rotation and reuse detection.
- [ ] RBAC and tenant isolation.
- [ ] Admin MFA.
- [ ] Session revocation and device/session inventory.

## Data
- [ ] No raw Aadhaar or unmasked PAN storage.
- [ ] No secrets/OTP/tokens in logs.
- [ ] Private object storage.
- [ ] Encryption in transit and at rest.
- [ ] Retention and deletion process.
- [ ] Sensitive data access audit.

## Financial
- [ ] Integer paise only.
- [ ] Balanced immutable ledger.
- [ ] Deterministic idempotency.
- [ ] No direct balance mutation.
- [ ] Verified webhook signatures.
- [ ] Provider reconciliation.
- [ ] Maker-checker for manual adjustments.

## Marketplace
- [ ] Redis and DB locking for claims.
- [ ] DB constraints prevent duplicate booking.
- [ ] Server-side PostGIS validation.
- [ ] QR replay prevention.
- [ ] Dispute and appeal process.

## Operations
- [ ] Dependency and secret scanning.
- [ ] Rate limiting and request size limits.
- [ ] Audit logging.
- [ ] Backups and restore test.
- [ ] Incident response runbook.
- [ ] Monitoring and alerting.
- [ ] Production release approval.
