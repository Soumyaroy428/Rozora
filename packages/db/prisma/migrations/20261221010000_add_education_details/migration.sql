-- AlterTable: add worker education details & student ID verification status columns.
-- All columns are nullable so existing user rows remain valid.
ALTER TABLE "users"
  ADD COLUMN "worker_type" VARCHAR(20),
  ADD COLUMN "highest_qualification" VARCHAR(120),
  ADD COLUMN "college_name" VARCHAR(160),
  ADD COLUMN "course_name" VARCHAR(120),
  ADD COLUMN "department" VARCHAR(120),
  ADD COLUMN "academic_year" INTEGER,
  ADD COLUMN "student_id_number" VARCHAR(60),
  ADD COLUMN "student_id_status" VARCHAR(20),
  ADD COLUMN "education_completed_at" TIMESTAMPTZ;
