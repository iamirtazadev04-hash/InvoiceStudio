-- No-op: invoiceNumber is unique per organization via Invoice_organizationId_invoiceNumber_key, not globally unique across tenants.
SELECT 1;
