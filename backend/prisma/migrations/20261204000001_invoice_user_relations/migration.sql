-- NOT VALID preserves availability if legacy invoices contain orphaned user IDs.
-- PostgreSQL still enforces these constraints for new or updated rows.
ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
