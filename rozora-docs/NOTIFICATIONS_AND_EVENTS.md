# Notifications and Event Catalogue

## Delivery channels
The supplied documentation identifies Socket.io, FCM, MSG91 SMS and WhatsApp Business integrations. In-app notifications should be persisted independently of delivery channel.

## Event catalogue
| Event | Recipient | Channel candidates | Trigger |
|---|---|---|---|
| otp.requested | User | SMS | OTP request accepted |
| shift.published | Eligible workers | Push/in-app/socket | Shift committed |
| shift.slot_updated | Nearby workers | Socket/push | Slot count changes |
| booking.confirmed | Worker, employer | Push/in-app | Booking committed |
| booking.worker_arrived | Employer | Socket/push | Attendance validated |
| attendance.checked_out | Employer | Push/in-app | Worker checks out |
| booking.approved | Worker | Push/in-app | Employer approves |
| payout.processing | Worker | In-app/push | Provider transfer submitted |
| payout.settled | Worker | Push/in-app | Verified settlement webhook |
| payout.failed | Worker/admin | In-app/ops alert | Final failure or intervention |
| dispute.opened | Parties/admin | In-app | Dispute created |

## Reliability rules
- Persist event/outbox record in same transaction as domain change where possible.
- Dispatch asynchronously after commit.
- Use stable event IDs and idempotent consumers.
- Retry transient failures with exponential backoff and jitter.
- Send permanently failing messages to a dead-letter queue.
- Do not retry invalid recipient or permanent provider rejection indefinitely.
- Respect user consent and channel preferences.
- Redact personal and financial data from notification payloads.

## Socket security
Authenticate socket connections, authorize every room join, scope rooms to tenant/user/store, validate payload schemas and disconnect revoked sessions. Do not treat hidden room names as authorization.
