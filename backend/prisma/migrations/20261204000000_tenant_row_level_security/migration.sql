CREATE FUNCTION app_current_organization_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

CREATE FUNCTION app_current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE FUNCTION app_public_invoice_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.public_invoice_id', true), '')::uuid
$$;

INSERT INTO "Permission" ("id", "key")
VALUES
  ('00000000-0000-4000-8000-000000000101', 'notifications:read'),
  ('00000000-0000-4000-8000-000000000102', 'notifications:write')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
CROSS JOIN "Permission" permission
WHERE role."code" IN ('OWNER', 'ADMIN', 'MEMBER', 'GUEST')
  AND permission."key" IN ('notifications:read', 'notifications:write')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" FORCE ROW LEVEL SECURITY;
CREATE POLICY organization_tenant_policy ON "Organization"
  USING (
    "id" = app_current_organization_id()
    OR EXISTS (
      SELECT 1
      FROM "OrganizationMember" member
      WHERE member."organizationId" = "Organization"."id"
        AND member."userId" = app_current_user_id()
    )
    OR EXISTS (
      SELECT 1
      FROM "Invoice" invoice
      WHERE invoice."organizationId" = "Organization"."id"
        AND invoice."id" = app_public_invoice_id()
    )
  )
  WITH CHECK ("id" = app_current_organization_id());

ALTER TABLE "OrganizationMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganizationMember" FORCE ROW LEVEL SECURITY;
CREATE POLICY organization_member_tenant_policy ON "OrganizationMember"
  USING (
    "organizationId" = app_current_organization_id()
    OR "userId" = app_current_user_id()
  )
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "Client" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Client" FORCE ROW LEVEL SECURITY;
CREATE POLICY client_tenant_policy ON "Client"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "Invoice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invoice" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoice_tenant_policy ON "Invoice"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());
CREATE POLICY invoice_public_token_policy ON "Invoice"
  FOR SELECT
  USING ("id" = app_public_invoice_id());

ALTER TABLE "InvoiceItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InvoiceItem" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoice_item_tenant_policy ON "InvoiceItem"
  USING (
    EXISTS (
      SELECT 1
      FROM "Invoice" invoice
      WHERE invoice."id" = "InvoiceItem"."invoiceId"
        AND invoice."organizationId" = app_current_organization_id()
    )
    OR "invoiceId" = app_public_invoice_id()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM "Invoice" invoice
      WHERE invoice."id" = "InvoiceItem"."invoiceId"
        AND invoice."organizationId" = app_current_organization_id()
    )
  );

ALTER TABLE "InvoiceSequence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InvoiceSequence" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoice_sequence_tenant_policy ON "InvoiceSequence"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "InvoiceActivityLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InvoiceActivityLog" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoice_activity_log_tenant_policy ON "InvoiceActivityLog"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "EmailSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY email_settings_tenant_policy ON "EmailSettings"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "WorkspaceSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceSettings" FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_settings_tenant_policy ON "WorkspaceSettings"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "Invitation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invitation" FORCE ROW LEVEL SECURITY;
CREATE POLICY invitation_tenant_policy ON "Invitation"
  USING ("organizationId" = app_current_organization_id())
  WITH CHECK ("organizationId" = app_current_organization_id());

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_tenant_policy ON "Notification"
  USING (
    "organizationId" = app_current_organization_id()
    AND "userId" = app_current_user_id()
  )
  WITH CHECK (
    "organizationId" = app_current_organization_id()
    AND "userId" = app_current_user_id()
  );
