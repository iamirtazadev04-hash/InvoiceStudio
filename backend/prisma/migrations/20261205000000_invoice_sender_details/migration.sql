ALTER TABLE "Invoice"
ADD COLUMN "senderName" VARCHAR(255),
ADD COLUMN "senderEmail" VARCHAR(320),
ADD COLUMN "senderPhone" VARCHAR(20),
ADD COLUMN "senderAddress" TEXT,
ADD COLUMN "senderLogoUrl" TEXT;
