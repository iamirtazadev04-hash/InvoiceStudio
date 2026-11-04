ALTER TABLE "User"
  ADD COLUMN "emailVerificationTokenHash" VARCHAR(64),
  ADD COLUMN "emailVerificationExpiresAt" TIMESTAMPTZ(3),
  ADD COLUMN "passwordResetTokenHash" VARCHAR(64),
  ADD COLUMN "passwordResetExpiresAt" TIMESTAMPTZ(3);

CREATE UNIQUE INDEX "User_emailVerificationTokenHash_key"
  ON "User"("emailVerificationTokenHash");

CREATE UNIQUE INDEX "User_passwordResetTokenHash_key"
  ON "User"("passwordResetTokenHash");
