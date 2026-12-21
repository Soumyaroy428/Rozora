-- AlterTable: add worker personal details & DigiLocker consent/source columns.
-- All columns are nullable so existing user rows remain valid.
ALTER TABLE "users"
  ADD COLUMN "dob_year" INTEGER,
  ADD COLUMN "gender" VARCHAR(24),
  ADD COLUMN "address_line" VARCHAR(300),
  ADD COLUMN "city" VARCHAR(80),
  ADD COLUMN "state" VARCHAR(80),
  ADD COLUMN "pincode" VARCHAR(10),
  ADD COLUMN "personal_details_source" VARCHAR(20),
  ADD COLUMN "personal_details_completed_at" TIMESTAMPTZ,
  ADD COLUMN "digilocker_id_hash" VARCHAR(64);
