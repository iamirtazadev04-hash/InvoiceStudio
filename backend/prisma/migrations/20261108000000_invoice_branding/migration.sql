-- Additive branding settings for existing invoices and organizations.
ALTER TABLE "Organization"
  ADD COLUMN "defaultTemplateKey" VARCHAR(32) NOT NULL DEFAULT 'classic',
  ADD COLUMN "defaultFontKey" VARCHAR(32) NOT NULL DEFAULT 'studio',
  ADD COLUMN "defaultAccentColor" VARCHAR(7) NOT NULL DEFAULT '#F7F2E9';

ALTER TABLE "Invoice"
  ADD COLUMN "templateKey" VARCHAR(32) NOT NULL DEFAULT 'classic',
  ADD COLUMN "fontKey" VARCHAR(32) NOT NULL DEFAULT 'studio',
  ADD COLUMN "accentColor" VARCHAR(7) NOT NULL DEFAULT '#F7F2E9';

-- Backfill the organization:write permission for owner and admin roles.
INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid(), 'organization:write', 'Update organization branding')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" AS role
CROSS JOIN "Permission" AS permission
WHERE role."code" IN ('OWNER', 'ADMIN')
  AND permission."key" = 'organization:write'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
