-- Maps a Safepay tracker to the invoice it pays. Webhooks arrive with no tenant context, so this table is
-- read by tracker first; the invoice itself is then updated inside its own organization's RLS context.
CREATE TABLE "SafepayPayment" (
    "tracker" VARCHAR(128) NOT NULL,
    "invoiceId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "amount" DECIMAL(19,4) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMPTZ(3),
    CONSTRAINT "SafepayPayment_pkey" PRIMARY KEY ("tracker")
);

CREATE INDEX "SafepayPayment_invoiceId_idx" ON "SafepayPayment"("invoiceId");
