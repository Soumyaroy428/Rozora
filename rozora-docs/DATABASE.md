# Database Schema & Double-Entry Ledger — Rozora

## 1. Core Data Engineering Invariants
1. **Integer Paise Currency:** Every monetary column is `BIGINT` denominated in **paise** (`₹400.00` = `40000`). Floating-point types (`FLOAT`, `DOUBLE`, `REAL`) are strictly forbidden.
2. **Meter-Accurate Geospatial:** Store coordinates and check-in pings use PostGIS `GEOGRAPHY(POINT, 4326)` indexed via `GIST` so `ST_DWithin` calculates true spheroidal distance in meters.
3. **Immutable Double-Entry Accounting:** Account balances are never mutated directly via ad-hoc SQL updates. Every rupee movement inserts a balanced `ledger_transactions` header and two or more `ledger_entries` lines whose `SUM(amount_paise)` strictly equals `0`.

---

## 2. Production PostgreSQL + PostGIS DDL

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (Workers, Employers, Admins)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role VARCHAR(20) NOT NULL CHECK (role IN ('WORKER', 'EMPLOYER', 'ADMIN')),
    phone VARCHAR(15) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    kyc_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (kyc_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    aadhaar_ref_hash VARCHAR(64), -- Salted SHA-256 hash for deduplication; raw digits never stored
    pan_verified BOOLEAN NOT NULL DEFAULT FALSE,
    upi_vpa VARCHAR(100), -- Validated via penny-drop
    eshram_uan VARCHAR(20), -- Optional e-Shram Universal Account Number
    reliability_score NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
    completed_shifts_count INT NOT NULL DEFAULT 0,
    suspended_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Stores / Outlets
CREATE TABLE stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id UUID NOT NULL REFERENCES users(id),
    hub_slug VARCHAR(50) NOT NULL, -- e.g., 'kolkata-sector-v'
    name VARCHAR(150) NOT NULL,
    address_line TEXT NOT NULL,
    gstin VARCHAR(15),
    totp_secret VARCHAR(128) NOT NULL,
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    geofence_radius_m INT NOT NULL DEFAULT 100 CHECK (geofence_radius_m BETWEEN 30 AND 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stores_location_gist ON stores USING GIST (location);
CREATE INDEX idx_stores_hub ON stores (hub_slug);

-- 3. Favorite Workers (Unlocks 10% Repeat Commission Tier)
CREATE TABLE store_favorite_workers (
    store_id UUID NOT NULL REFERENCES stores(id),
    worker_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (store_id, worker_id)
);

-- 4. Shifts
CREATE TABLE shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(id),
    title VARCHAR(120) NOT NULL,
    role_category VARCHAR(40) NOT NULL, -- 'PACKING', 'DISHWASHING', 'POS_CASHIER', 'EVENT_USHER'
    min_trust_tier INT NOT NULL DEFAULT 1, -- 1 = Open to all verified, 2 = 10+ shifts & 4.8+ rating
    micro_sop JSONB NOT NULL DEFAULT '[]'::jsonb, -- ["Black T-shirt", "Back Gate Entry", "Report to Rohit"]
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    hourly_wage_paise BIGINT NOT NULL CHECK (hourly_wage_paise > 0),
    total_wage_paise BIGINT NOT NULL CHECK (total_wage_paise > 0),
    platform_fee_paise BIGINT NOT NULL CHECK (platform_fee_paise >= 0),
    gst_paise BIGINT NOT NULL CHECK (gst_paise >= 0),
    slots_total INT NOT NULL CHECK (slots_total > 0),
    slots_filled INT NOT NULL DEFAULT 0 CHECK (slots_filled <= slots_total),
    standby_bonus_paise BIGINT NOT NULL DEFAULT 5000, -- ₹50.00 default surge
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'FILLED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shifts_status_start ON shifts (status, start_time);

-- 5. Shift Bookings & Attendance Telemetry
CREATE TABLE shift_bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_id UUID NOT NULL REFERENCES shifts(id),
    worker_id UUID NOT NULL REFERENCES users(id),
    is_standby_backfill BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED'
        CHECK (status IN ('CONFIRMED', 'STANDBY', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'DISPUTED')),
    check_in_at TIMESTAMPTZ,
    check_in_location GEOGRAPHY(POINT, 4326),
    check_in_distance_m NUMERIC(8, 2),
    check_in_selfie_key TEXT,
    check_out_at TIMESTAMPTZ,
    check_out_location GEOGRAPHY(POINT, 4326),
    approved_wage_paise BIGINT, -- Supports pro-rata adjustment if flagged mid-shift
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shift_id, worker_id)
);

CREATE INDEX idx_bookings_worker_status ON shift_bookings (worker_id, status);

-- 6. Double-Entry Ledger Accounts
CREATE TABLE ledger_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES users(id), -- NULL for system accounts
    account_type VARCHAR(30) NOT NULL CHECK (
        account_type IN (
            'EMPLOYER_WALLET',
            'ESCROW_HOLD',
            'WORKER_PAYABLE',
            'PLATFORM_REVENUE',
            'GST_PAYABLE',
            'BANK_SETTLEMENT'
        )
    ),
    balance_paise BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, account_type)
);

-- 7. Ledger Transaction Headers
CREATE TABLE ledger_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(128) UNIQUE NOT NULL,
    reference_type VARCHAR(30) NOT NULL
        CHECK (reference_type IN ('WALLET_TOPUP', 'SHIFT_ESCROW', 'SHIFT_SETTLEMENT', 'UPI_PAYOUT', 'REFUND')),
    reference_id UUID NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Ledger Immutable Entries (Zero-Sum Constraint)
CREATE TABLE ledger_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES ledger_transactions(id),
    account_id UUID NOT NULL REFERENCES ledger_accounts(id),
    amount_paise BIGINT NOT NULL CHECK (amount_paise <> 0), -- +Credit / -Debit
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ledger_entries_account ON ledger_entries (account_id, created_at DESC);

-- 9. Idempotent UPI Payouts
CREATE TABLE payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID UNIQUE NOT NULL REFERENCES shift_bookings(id),
    worker_id UUID NOT NULL REFERENCES users(id),
    idempotency_key VARCHAR(128) UNIQUE NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    upi_vpa VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'REVERSED')),
    gateway_provider VARCHAR(20) NOT NULL DEFAULT 'CASHFREE',
    gateway_transfer_id VARCHAR(128) UNIQUE,
    utr_number VARCHAR(64),
    failure_reason TEXT,
    retry_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Immutable Admin & MCP Audit Logs
CREATE TABLE admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id VARCHAR(100) NOT NULL,
    actor_type VARCHAR(20) NOT NULL CHECK (actor_type IN ('ADMIN_USER', 'MCP_AGENT', 'SYSTEM_CRON')),
    action VARCHAR(80) NOT NULL,
    target_id VARCHAR(100),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 3. Double-Entry Accounting Flow (4-Hour Shift Example)
For a ₹400.00 shift (`40000` paise) + ₹60.00 fee (`6000` paise) + ₹10.80 GST (`1080` paise) = **₹470.80 (`47080` paise)**:

1. **Employer Wallet Top-Up (`WALLET_TOPUP`):**
   * `BANK_SETTLEMENT`: `-47080`
   * `EMPLOYER_WALLET`: `+47080`
2. **Shift Published (`SHIFT_ESCROW`):**
   * `EMPLOYER_WALLET`: `-47080`
   * `ESCROW_HOLD`: `+47080`
3. **Manager Approves Check-Out (`SHIFT_SETTLEMENT`):**
   * `ESCROW_HOLD`: `-47080`
   * `WORKER_PAYABLE`: `+40000`
   * `PLATFORM_REVENUE`: `+6000`
   * `GST_PAYABLE`: `+1080`
4. **UPI Transfer Webhook Confirms Success (`UPI_PAYOUT`):**
   * `WORKER_PAYABLE`: `-40000`
   * `BANK_SETTLEMENT`: `+40000`

---

## 4. Critical PostGIS Geospatial Queries

### Nearby Open Shifts Within Radius (`5 km`)
```sql
SELECT
    sh.id,
    sh.title,
    sh.start_time,
    sh.end_time,
    sh.total_wage_paise,
    st.name AS store_name,
    ROUND(ST_Distance(st.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)::numeric, 0) AS distance_m
FROM shifts sh
JOIN stores st ON st.id = sh.store_id
WHERE sh.status = 'OPEN'
  AND sh.start_time > NOW()
  AND ST_DWithin(
      st.location,
      ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
      $3 -- radius in meters (e.g., 5000)
  )
ORDER BY sh.start_time ASC, distance_m ASC;
```

---

## 5. Additional Domain Tables (`CP-08`)
Defined in [packages/db/prisma/schema.prisma](../packages/db/prisma/schema.prisma) and visualized in [ER_DIAGRAM.md](./ER_DIAGRAM.md):
- `worker_timetable_blocks`: Recurring college lecture blocks (`day_of_week`, `start_minute`, `end_minute`, `timezone`) used to filter conflicting shifts.
- `shift_disputes`: Mid-shift flag and pro-rata wage dispute records (`booking_id`, `proposed_wage_paise`, `status`, `resolved_by_id`).
- `worker_referrals`: Campus referral tracking (`referrer_id`, `referred_id`, `bonus_paise`, `status`).
- `gst_invoices`: Monthly store GST ITC invoice metadata and Cloudflare R2 `pdf_object_key`.
