-- AlterTable: add optional unique email as an alternate OTP login identity.
-- Phone remains the primary unique identity; existing rows keep NULL email.
ALTER TABLE "users" ADD COLUMN "email" VARCHAR(254);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
