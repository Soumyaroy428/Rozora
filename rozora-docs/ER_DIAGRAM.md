# Rozora Entity-Relationship (ER) Diagram (`CP-08`)

Canonical 14-model domain schema in [schema.prisma](../packages/db/prisma/schema.prisma), extending [DATABASE.md](./DATABASE.md) with `worker_timetable_blocks`, `shift_disputes`, `worker_referrals`, and `gst_invoices`.

```mermaid
erDiagram
    users ||--o{ stores : "employer owns"
    users ||--o{ store_favorite_workers : "worker favorited"
    stores ||--o{ store_favorite_workers : "store favorites"
    stores ||--o{ shifts : "hosts"
    shifts ||--o{ shift_bookings : "has"
    users ||--o{ shift_bookings : "worker books"
    shift_bookings ||--o| payouts : "settles"
    users ||--o{ payouts : "worker receives"
    shift_bookings ||--o| shift_disputes : "disputed via"
    users ||--o{ shift_disputes : "raises / resolves"
    users ||--o{ worker_timetable_blocks : "blocks class hours"
    users ||--o{ worker_referrals : "refers"
    users ||--o| worker_referrals : "referred by"
    stores ||--o{ gst_invoices : "billed monthly"
    users ||--o{ ledger_accounts : "owns (nullable for system)"
    ledger_accounts ||--o{ ledger_entries : "records"
    ledger_transactions ||--o{ ledger_entries : "groups zero-sum entries"
```

## Key Invariants
1. **Integer Paise (`BigInt`):** Every monetary column (`*Paise`, `balance_paise`, `amount_paise`) uses `BIGINT`.
2. **PostGIS Spatial Columns:** `stores.location`, `shift_bookings.check_in_location`, and `shift_bookings.check_out_location` use `GEOGRAPHY(POINT, 4326)` with `GIST` indexing applied via SQL migration in `CP-09`.
3. **DPDP Act Compliance:** `users.aadhaar_ref_hash` stores only a salted SHA-256 hash; raw Aadhaar/PAN numbers are never persisted.
4. **Immutable Zero-Sum Ledger:** `ledger_entries` are append-only and every `ledger_transactions` group must sum to `0`.
