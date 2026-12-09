# Shift and Booking Lifecycle

## Shift lifecycle (proposed explicit states)
`DRAFT -> PUBLISHED -> FILLED` or `IN_PROGRESS -> COMPLETED`
Alternative transitions: `CANCELLED`, `EXPIRED`, `PAUSED`.
Exact transitions must be reviewed against the supplied feature requirements.

## Booking lifecycle (proposed)
`REQUESTED/CONFIRMED -> CHECKED_IN -> CHECKED_OUT_PENDING_REVIEW -> APPROVED -> COMPLETED`
Alternative states: `CANCELLED`, `NO_SHOW`, `DISPUTED`, `REJECTED`, `REFUNDED` where appropriate.

## Claim algorithm
1. Authenticate worker.
2. Verify worker eligibility, KYC/trust restrictions and shift visibility.
3. Validate time conflicts and timetable rules.
4. Acquire Redis lock with bounded wait and expiry.
5. Begin database transaction.
6. Lock shift row using `SELECT ... FOR UPDATE`.
7. Re-read status and remaining slots.
8. Enforce no duplicate/overlapping active booking.
9. Create booking and update slot count atomically.
10. Commit.
11. Release Redis lock in a `finally` path.
12. Publish event/enqueue notifications only after commit.

Database constraints must provide a final defense against duplicate bookings and invalid state. Redis locking alone is insufficient.

## Cancellation and expiry
Define:
- worker cancellation deadline;
- employer cancellation deadline;
- refund/fee treatment;
- no-show classification;
- notification schedule;
- whether a standby worker is offered the slot;
- dispute and appeal process.

## Timetable conflict
Use timezone-aware intervals. Store timestamps in UTC and interpret college timetable recurrence in the user's declared timezone. Define buffer time for travel if the product requires it. Do not rely on client-side conflict checks.

## Concurrency tests
Test same worker/same shift, same worker/overlapping shifts, multiple workers/one slot, lock expiry, process crash and retry after ambiguous network response.
