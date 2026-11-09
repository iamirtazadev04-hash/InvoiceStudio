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
