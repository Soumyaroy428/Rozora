# Rozora Domain Model

## Actors
- Worker: discovers and performs shifts.
- Employer: business account that creates shifts and funds required amounts.
- Store: physical operating location belonging to an employer.
- Admin/operator: reviews, moderates and supports platform operations.
- Provider: external payment, KYC, messaging or storage service.

## Core entities
- User: authenticated identity and role.
- WorkerProfile: worker skills, availability, profile and verification state.
- Employer: business-level tenant.
- Store: outlet address, coordinates and geofence settings.
- KycCase: verification request, provider reference and outcome.
- Shift: work opportunity, time window, wage, slots and requirements.
- Booking: worker's reservation for a shift.
- Attendance: check-in/out evidence and review status.
- WalletAccount: internal accounting account, not automatically a regulated stored-value wallet.
- LedgerTransaction: immutable accounting event.
- LedgerEntry: debit/credit line in paise.
- Payout: external transfer lifecycle.
- Dispute: contested attendance, wage or cancellation outcome.
- Notification: user delivery record.
- AuditEvent: administrative or security-sensitive action.

## Role boundaries
A user may hold one or more roles only if explicitly supported by the authorization model. Employer staff permissions must be scoped to their employer and permitted stores. Admin permissions must be granular and audited.

## Lifecycle vocabulary
Use explicit enums rather than arbitrary strings. Avoid treating `PROCESSING`, `SUCCESS`, `FAILED`, `REVERSED` and `CANCELLED` as interchangeable.

## State-machine requirement
Every state transition must define:
- allowed source state;
- target state;
- authorized actor;
- preconditions;
- side effects;
- idempotency behavior;
- emitted event;
- audit requirement;
- compensation path.
