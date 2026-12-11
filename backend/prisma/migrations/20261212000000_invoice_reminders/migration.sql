-- Automatic payment reminder emails: when the last one went out and how many.
ALTER TABLE "Invoice" ADD COLUMN "lastReminderAt" TIMESTAMPTZ(3);
ALTER TABLE "Invoice" ADD COLUMN "reminderCount" INTEGER NOT NULL DEFAULT 0;
