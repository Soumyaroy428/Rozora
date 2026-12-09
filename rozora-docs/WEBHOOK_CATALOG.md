# Webhook Catalogue and Processing Rules

## Known provider events in supplied baseline
- Cashfree payout webhook.
- Razorpay payment/payin webhook.

Exact event names and payload formats must be confirmed against the selected provider product/API version before implementation.

## Processing sequence
1. Capture exact raw request bytes.
2. Verify signature using provider's documented algorithm and secret.
3. Validate timestamp/replay window if supported.
4. Parse payload only after authenticity checks.
5. Validate event schema.
6. Deduplicate by provider event ID or stable event identity.
7. Lock relevant payout/payment record.
8. Apply an allowed state transition.
9. Commit state and outbox event atomically.
10. Acknowledge according to provider retry requirements.

## Out-of-order events
Do not downgrade a terminal success because a stale processing event arrives. Define monotonic state transitions and reconcile ambiguous states with provider status APIs.

## Audit
Store provider, event ID, received timestamp, signature result, processing result and redacted payload reference. Never store secrets or unnecessary personal information.
