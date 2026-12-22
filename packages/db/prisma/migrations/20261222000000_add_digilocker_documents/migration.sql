-- Additive DigiLocker consent session and worker document storage migration.
-- Safe for existing production rows (only adds nullable columns, enums, and new tables).

CREATE TYPE "DocumentCategory" AS ENUM ('IDENTITY', 'ADDRESS', 'EDUCATION', 'STUDENT');
CREATE TYPE "DocumentSource" AS ENUM ('DIGILOCKER_ISSUED', 'DIGILOCKER_UPLOADED', 'MANUAL_UPLOAD', 'MANUAL_ENTRY');
CREATE TYPE "DocumentStatus" AS ENUM (
  'NOT_REQUESTED',
  'REQUESTED',
  'CONSENTED',
  'RETRIEVED',
  'VERIFICATION_PENDING',
  'VERIFIED',
  'REJECTED',
  'FAILED',
  'EXPIRED'
);

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "terms_accepted_at" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "privacy_accepted_at" TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS "digilocker_consent_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "worker_id" UUID NOT NULL,
  "state_hash" VARCHAR(64) NOT NULL,
  "requested_categories" JSONB NOT NULL DEFAULT '[]',
  "status" VARCHAR(32) NOT NULL DEFAULT 'REQUESTED',
  "consent_reference" VARCHAR(128),
  "failure_reason" VARCHAR(256),
  "expires_at" TIMESTAMPTZ NOT NULL,
  "completed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "digilocker_consent_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "digilocker_consent_sessions_state_hash_key" UNIQUE ("state_hash"),
  CONSTRAINT "digilocker_consent_sessions_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_digilocker_sessions_worker"
  ON "digilocker_consent_sessions"("worker_id", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "worker_documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "worker_id" UUID NOT NULL,
  "document_type" "DocumentCategory" NOT NULL,
  "document_source" "DocumentSource" NOT NULL,
  "display_name" VARCHAR(160),
  "issuer_name" VARCHAR(160),
  "issuer_document_reference" VARCHAR(256),
  "object_key" VARCHAR(300),
  "retrieval_status" "DocumentStatus" NOT NULL DEFAULT 'REQUESTED',
  "authenticity_status" VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
  "verification_status" "DocumentStatus" NOT NULL DEFAULT 'VERIFICATION_PENDING',
  "source_snapshot" JSONB,
  "mismatch_note" VARCHAR(500),
  "consent_reference" VARCHAR(128),
  "retrieved_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "worker_documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "worker_documents_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_worker_documents_owner_type"
  ON "worker_documents"("worker_id", "document_type");
