# Performance and Scalability

## Source targets
The supplied architecture proposes API p95 below 150ms and 99.9% availability. These are targets to validate under realistic deployment conditions.

## Performance principles
- Add indexes based on query plans and real access patterns.
- Use PostGIS spatial indexes for location search.
- Use cursor pagination for large feeds.
- Avoid N+1 queries.
- Bound database connection pools.
- Use Redis for cache/locks only with correct invalidation and durability assumptions.
- Keep provider calls out of request-critical transactions.
- Use queues for slow or retryable side effects.
- Apply per-user, per-IP and per-tenant rate limits.
- Set payload size limits and upload limits.

## Load scenarios
- 50 concurrent claims against a single available slot.
- Nearby shift search at expected launch density.
- OTP burst and provider throttling.
- Payment webhook duplicate/out-of-order delivery.
- Payout queue backlog and recovery.
- Socket fan-out for hub/store/user rooms.
- Admin reporting over large date ranges.

## Capacity planning
Do not invent capacity claims. Record measured throughput, p95/p99 latency, error rate, database utilization, queue age and cost for each load test.
