-- Read-only access across workspaces for platform (super) admins.
-- The API sets app.platform_admin only for users listed in SUPER_ADMIN_EMAILS, and only inside the
-- request's transaction. These policies allow SELECT alone: writes still need the tenant policies.
CREATE FUNCTION app_platform_admin() RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT current_setting('app.platform_admin', true) = 'on'
$$;

CREATE POLICY organization_platform_admin_read ON "Organization"
  FOR SELECT USING (app_platform_admin());

CREATE POLICY organization_member_platform_admin_read ON "OrganizationMember"
  FOR SELECT USING (app_platform_admin());

CREATE POLICY client_platform_admin_read ON "Client"
  FOR SELECT USING (app_platform_admin());

CREATE POLICY invoice_platform_admin_read ON "Invoice"
  FOR SELECT USING (app_platform_admin());
