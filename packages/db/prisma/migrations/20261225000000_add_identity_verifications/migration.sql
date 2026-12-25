-- Additive MVP manual-first identity verification table and enums.
-- Safe for existing production rows.

CREATE TYPE "VerificationMethod" AS ENUM ('MANUAL', 'AADHAAR_OTP', 'DIGILOCKER');
CREATE TYPE "ManualVerificationStatus" AS ENUM (
  'NOT_STARTED',
  'PENDING',
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'RESUBMISSION_REQUIRED'
);

CREATE TABLE IF NOT EXISTS "identity_verifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "worker_id" UUID NOT NULL,
  "verification_reference" VARCHAR(40) NOT NULL,
  "verification_method" "VerificationMethod" NOT NULL DEFAULT 'MANUAL',
  "verification_status" "ManualVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "document_type" VARCHAR(40) NOT NULL,
  "secure_document_references" JSONB NOT NULL DEFAULT '[]',
  "consent_version" VARCHAR(32) NOT NULL,
  "consent_timestamp" TIMESTAMPTZ NOT NULL,
  "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMPTZ,
  "reviewed_by_id" UUID,
  "rejection_reason" VARCHAR(500),
  "internal_note" VARCHAR(1000),
  "resubmission_required" BOOLEAN NOT NULL DEFAULT FALSE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "identity_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "identity_verifications_verification_reference_key" UNIQUE ("verification_reference"),
  CONSTRAINT "identity_verifications_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "identity_verifications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_identity_verifications_worker"
  ON "identity_verifications"("worker_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_identity_verifications_status"
  ON "identity_verifications"("verification_status", "submitted_at" ASC);
