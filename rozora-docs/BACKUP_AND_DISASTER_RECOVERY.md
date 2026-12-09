# Backup and Disaster Recovery

## Data requiring protection
- PostgreSQL database and WAL.
- Redis data required for queue durability and operational recovery.
- Object storage evidence and generated invoices.
- Configuration and infrastructure definitions.
- Encryption keys and secrets metadata (not plaintext secrets in backups).

## Required controls
- Automated encrypted database backups.
- Point-in-time recovery where supported.
- Defined RPO/RTO approved by business owners.
- Object versioning or equivalent protection for critical objects.
- Separate backup access controls.
- Backup success/failure alerts.
- Periodic restore drills.
- Documented recovery order.

## Recovery sequence
1. Establish incident scope and recovery point.
2. Restore PostgreSQL and verify integrity.
3. Restore/reattach object storage.
4. Restore Redis/queue state carefully; reconcile jobs against database state.
5. Start API in restricted mode.
6. Reconcile payments and payouts with provider records before replaying financial jobs.
7. Start workers.
8. Run smoke and integrity checks.
9. Reopen user traffic after approval.

Never replay payout jobs blindly after disaster recovery.
