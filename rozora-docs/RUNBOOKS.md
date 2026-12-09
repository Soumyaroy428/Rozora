# Operations Runbooks

## API unavailable
1. Check uptime and health endpoint.
2. Inspect deployment and recent release.
3. Check database and Redis connectivity.
4. Inspect error rate and logs using request IDs.
5. Roll back application if release regression is confirmed.
6. Record incident and customer impact.

## Queue backlog
1. Check queue depth and oldest job age.
2. Inspect worker health and provider rate limits.
3. Identify poison jobs and retry pattern.
4. Pause unsafe retries if they may duplicate financial actions.
5. Confirm idempotency before replay.
6. Escalate payout queues to finance/operations owner.

## Payout stuck or ambiguous
1. Do not manually create another transfer.
2. Query provider using the original transfer reference.
3. Verify webhook history and signature outcome.
4. Reconcile provider status/UTR.
5. Update internal state through audited reconciliation workflow.
6. Escalate if provider cannot confirm final status.

## Ledger mismatch
1. Freeze affected financial operations if integrity is uncertain.
2. Preserve database and provider evidence.
3. Identify transaction and idempotency key.
4. Compare immutable journal entries and cached balances.
5. Never edit balances directly.
6. Correct through approved compensating journal entry.
7. Obtain finance and engineering approval.

## Shift overbooking
1. Disable affected shift claims if necessary.
2. Preserve booking and lock logs.
3. Verify shift row, booking rows and unique constraints.
4. Identify any duplicate worker assignment.
5. Resolve operationally and notify affected users.
6. Add regression test before re-enabling.

## Webhook failure
1. Confirm endpoint availability.
2. Check signature verification failures and provider retry policy.
3. Check raw-body handling and secret version.
4. Replay only verified events through idempotent processing.
5. Never bypass signature verification to clear a queue.
