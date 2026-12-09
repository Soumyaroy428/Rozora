# Rozora Threat Model

## Assets
- User accounts and sessions.
- KYC verification references.
- Employer business and store data.
- Worker location and attendance evidence.
- Employer funds, escrow and worker payables.
- Payment-provider credentials and webhooks.
- Admin privileges and audit trail.
- Availability of booking and payout services.

## Trust boundaries
1. Worker/employer mobile and browser clients to API.
2. API to PostgreSQL and Redis.
3. API/background workers to payment/KYC/messaging providers.
4. Provider webhook to public webhook endpoint.
5. Admin console to privileged operations.
6. MCP client to internal operations server.
7. Object storage upload/download boundary.

## Threats and controls
| Threat | Control |
|---|---|
| Credential stuffing / OTP abuse | Rate limits, anomaly detection, attempt caps |
| Token theft/replay | Short access lifetime, refresh rotation, revocation |
| Cross-tenant data access | Tenant-scoped queries and authorization tests |
| Shift overselling | Redis mutex plus DB row lock and constraints |
| Duplicate payout | Idempotency, unique provider reference, webhook dedupe |
| Forged webhook | Raw-body signature verification and timestamp/replay checks |
| Ledger tampering | Append-only journal, restricted DB roles, audit |
| GPS spoofing | Multiple risk signals, QR, review and dispute path |
| QR replay | Short validity, nonce/one-time use, server-side state |
| Malicious uploads | Size/type checks, private storage, malware scanning |
| Admin abuse | MFA, least privilege, maker-checker, immutable audit |
| MCP tool misuse | Read-only default, scoped auth, confirmation for writes |
| Secret leakage | Secret manager, scanning, redaction, rotation |

## Review process
Perform threat modeling at design time and before launch. Record threat, likelihood, impact, mitigation owner, test evidence and residual risk. A passing automated test suite does not replace an independent security review.
