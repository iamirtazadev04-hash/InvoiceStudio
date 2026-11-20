-- CreateTable
CREATE TABLE "WorkspaceSettings" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "businessName" VARCHAR(255),
    "email" VARCHAR(320),
    "phone" VARCHAR(50),
    "address" TEXT,
    "taxId" VARCHAR(100),
    "logoUrl" TEXT,
    "defaultCurrency" VARCHAR(10),
    "defaultTaxRate" DECIMAL(9,6),
    "invoicePrefix" VARCHAR(32),
    "defaultNotes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WorkspaceSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceSettings_organizationId_key" ON "WorkspaceSettings"("organizationId");

-- AddForeignKey
ALTER TABLE "WorkspaceSettings" ADD CONSTRAINT "WorkspaceSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
