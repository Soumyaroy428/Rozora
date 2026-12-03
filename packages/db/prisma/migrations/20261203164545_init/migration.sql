-- Enable required PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('WORKER', 'EMPLOYER', 'ADMIN');

-- CreateEnum
CREATE TYPE "KycStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('OPEN', 'FILLED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'STANDBY', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('EMPLOYER_WALLET', 'ESCROW_HOLD', 'WORKER_PAYABLE', 'PLATFORM_REVENUE', 'GST_PAYABLE', 'BANK_SETTLEMENT');

-- CreateEnum
CREATE TYPE "ReferenceType" AS ENUM ('WALLET_TOPUP', 'SHIFT_ESCROW', 'SHIFT_SETTLEMENT', 'UPI_PAYOUT', 'REFUND');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'REVERSED');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('ADMIN_USER', 'MCP_AGENT', 'SYSTEM_CRON');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'QUALIFIED', 'PAID', 'EXPIRED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "role" "UserRole" NOT NULL,
    "phone" VARCHAR(15) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "kyc_status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "aadhaar_ref_hash" VARCHAR(64),
    "pan_verified" BOOLEAN NOT NULL DEFAULT false,
    "upi_vpa" VARCHAR(100),
    "eshram_uan" VARCHAR(20),
    "reliability_score" DECIMAL(3,2) NOT NULL DEFAULT 5.00,
    "completed_shifts_count" INTEGER NOT NULL DEFAULT 0,
    "suspended_until" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "employer_id" UUID NOT NULL,
    "hub_slug" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "address_line" TEXT NOT NULL,
    "gstin" VARCHAR(15),
    "totp_secret" VARCHAR(128) NOT NULL,
    "location" geography(Point, 4326) NOT NULL,
    "geofence_radius_m" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_favorite_workers" (
    "store_id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_favorite_workers_pkey" PRIMARY KEY ("store_id","worker_id")
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "store_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "role_category" VARCHAR(40) NOT NULL,
    "min_trust_tier" INTEGER NOT NULL DEFAULT 1,
    "micro_sop" JSONB NOT NULL DEFAULT '[]',
    "start_time" TIMESTAMPTZ NOT NULL,
    "end_time" TIMESTAMPTZ NOT NULL,
    "hourly_wage_paise" BIGINT NOT NULL,
    "total_wage_paise" BIGINT NOT NULL,
    "platform_fee_paise" BIGINT NOT NULL,
    "gst_paise" BIGINT NOT NULL,
    "slots_total" INTEGER NOT NULL,
    "slots_filled" INTEGER NOT NULL DEFAULT 0,
    "standby_bonus_paise" BIGINT NOT NULL DEFAULT 5000,
    "status" "ShiftStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shift_id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "is_standby_backfill" BOOLEAN NOT NULL DEFAULT false,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "check_in_at" TIMESTAMPTZ,
    "check_in_location" geography(Point, 4326),
    "check_in_distance_m" DECIMAL(8,2),
    "check_in_selfie_key" TEXT,
    "check_out_at" TIMESTAMPTZ,
    "check_out_location" geography(Point, 4326),
    "approved_wage_paise" BIGINT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shift_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID,
    "account_type" "AccountType" NOT NULL,
    "balance_paise" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idempotency_key" VARCHAR(128) NOT NULL,
    "reference_type" "ReferenceType" NOT NULL,
    "reference_id" UUID NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "transaction_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "amount_paise" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "amount_paise" BIGINT NOT NULL,
    "upi_vpa" VARCHAR(100) NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'PENDING',
    "gateway_provider" VARCHAR(20) NOT NULL DEFAULT 'CASHFREE',
    "gateway_transfer_id" VARCHAR(128),
    "utr_number" VARCHAR(64),
    "failure_reason" TEXT,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_id" VARCHAR(100) NOT NULL,
    "actor_type" "ActorType" NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "target_id" VARCHAR(100),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_timetable_blocks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "worker_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "worker_timetable_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_disputes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_id" UUID NOT NULL,
    "raised_by_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "proposed_wage_paise" BIGINT,
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" UUID,
    "resolution_note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "shift_disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_referrals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "referrer_id" UUID NOT NULL,
    "referred_id" UUID NOT NULL,
    "bonus_paise" BIGINT NOT NULL DEFAULT 5000,
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "qualified_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "worker_referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gst_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "store_id" UUID NOT NULL,
    "billing_month" VARCHAR(7) NOT NULL,
    "platform_fee_paise" BIGINT NOT NULL,
    "gst_paise" BIGINT NOT NULL,
    "pdf_object_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gst_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "idx_stores_hub" ON "stores"("hub_slug");

-- CreateIndex
CREATE INDEX "idx_shifts_status_start" ON "shifts"("status", "start_time");

-- CreateIndex
CREATE INDEX "idx_bookings_worker_status" ON "shift_bookings"("worker_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "shift_bookings_shift_id_worker_id_key" ON "shift_bookings"("shift_id", "worker_id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_owner_id_account_type_key" ON "ledger_accounts"("owner_id", "account_type");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_transactions_idempotency_key_key" ON "ledger_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "idx_ledger_entries_account" ON "ledger_entries"("account_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "payouts_booking_id_key" ON "payouts"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "payouts_idempotency_key_key" ON "payouts"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "payouts_gateway_transfer_id_key" ON "payouts"("gateway_transfer_id");

-- CreateIndex
CREATE INDEX "idx_timetable_worker_day" ON "worker_timetable_blocks"("worker_id", "day_of_week");

-- CreateIndex
CREATE UNIQUE INDEX "shift_disputes_booking_id_key" ON "shift_disputes"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "worker_referrals_referred_id_key" ON "worker_referrals"("referred_id");

-- CreateIndex
CREATE UNIQUE INDEX "gst_invoices_store_id_billing_month_key" ON "gst_invoices"("store_id", "billing_month");

-- AddForeignKey
ALTER TABLE "stores" ADD CONSTRAINT "stores_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_favorite_workers" ADD CONSTRAINT "store_favorite_workers_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_favorite_workers" ADD CONSTRAINT "store_favorite_workers_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_bookings" ADD CONSTRAINT "shift_bookings_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_bookings" ADD CONSTRAINT "shift_bookings_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "shift_bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_timetable_blocks" ADD CONSTRAINT "worker_timetable_blocks_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_disputes" ADD CONSTRAINT "shift_disputes_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "shift_bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_disputes" ADD CONSTRAINT "shift_disputes_raised_by_id_fkey" FOREIGN KEY ("raised_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_disputes" ADD CONSTRAINT "shift_disputes_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_referrals" ADD CONSTRAINT "worker_referrals_referrer_id_fkey" FOREIGN KEY ("referrer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_referrals" ADD CONSTRAINT "worker_referrals_referred_id_fkey" FOREIGN KEY ("referred_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gst_invoices" ADD CONSTRAINT "gst_invoices_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PostGIS Spatial Index
CREATE INDEX "idx_stores_location_gist" ON "stores" USING GIST ("location");

-- Domain & Financial CHECK Constraints (DATABASE.md)
ALTER TABLE "stores" ADD CONSTRAINT "chk_stores_geofence_radius" CHECK ("geofence_radius_m" BETWEEN 30 AND 500);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_hourly_wage" CHECK ("hourly_wage_paise" > 0);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_total_wage" CHECK ("total_wage_paise" > 0);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_platform_fee" CHECK ("platform_fee_paise" >= 0);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_gst" CHECK ("gst_paise" >= 0);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_slots_total" CHECK ("slots_total" > 0);
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_slots_filled" CHECK ("slots_filled" >= 0 AND "slots_filled" <= "slots_total");
ALTER TABLE "shifts" ADD CONSTRAINT "chk_shifts_time_window" CHECK ("end_time" > "start_time");
ALTER TABLE "ledger_entries" ADD CONSTRAINT "chk_ledger_entries_nonzero" CHECK ("amount_paise" <> 0);
ALTER TABLE "payouts" ADD CONSTRAINT "chk_payouts_amount" CHECK ("amount_paise" > 0);
ALTER TABLE "worker_timetable_blocks" ADD CONSTRAINT "chk_timetable_day" CHECK ("day_of_week" BETWEEN 0 AND 6);
ALTER TABLE "worker_timetable_blocks" ADD CONSTRAINT "chk_timetable_minutes" CHECK ("start_minute" >= 0 AND "end_minute" <= 1440 AND "end_minute" > "start_minute");
