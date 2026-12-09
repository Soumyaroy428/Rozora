# Observability and Service-Level Objectives

## Telemetry
- Structured Pino logs.
- Request and correlation IDs.
- Distributed traces across API, queue and provider calls.
- Metrics for API, database, Redis, queue, payment and notification health.
- Sentry for application exceptions.
- Better Stack/Axiom or approved log platform for log search and alerts.

## Required metrics
- API request rate, p50/p95/p99 latency and error rate.
- Database pool saturation and slow query count.
- Redis availability, command latency and lock contention.
- Queue depth, oldest job age, retries and dead-letter count.
- Shift claim success/conflict rate.
- Booking concurrency conflicts.
- Payment initiation and settlement counts.
- Payout success/failure/aging.
- Reconciliation mismatches.
- OTP delivery and verification rates.
- Attendance validation failures by reason.
- Socket connection count and event delivery latency.

## Source SLO
The supplied architecture mentions API p95 below 150ms and 99.9% availability. Treat these as proposed targets requiring measurement and infrastructure validation, not guaranteed performance.

## Alerting
Alert on:
- API error spikes.
- Database/Redis outage.
- Queue backlog above approved threshold.
- Payout stuck beyond provider SLA.
- Ledger invariant violation.
- Reconciliation mismatch.
- Webhook signature failure spike.
- Admin login anomalies.
- Backup failure.

## Privacy
Never place OTP, JWT, API keys, raw government IDs, full UPI identifiers or selfie URLs in logs, traces or metric labels.
