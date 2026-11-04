import { PrismaClient, RoleCode } from '@prisma/client';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/common/constants/roles.constants';

const prisma = new PrismaClient();
const roleNames: Record<RoleCode, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
  GUEST: 'Guest',
};

async function seed(): Promise<void> {
  for (const roleCode of Object.values(RoleCode)) {
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      create: { code: roleCode, name: roleNames[roleCode] },
      update: {},
    });
    for (const key of DEFAULT_ROLE_PERMISSIONS[roleCode]) {
      const permission = await prisma.permission.upsert({
        where: { key },
        create: { key },
        update: {},
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        create: { roleId: role.id, permissionId: permission.id },
        update: {},
      });
    }
  }
}

seed()
  .catch((error: unknown) => {
    console.error('Database seeding failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });