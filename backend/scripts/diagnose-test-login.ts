import { PrismaClient, UserStatus } from '@prisma/client';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

loadEnv({ path: resolve(__dirname, '..', '.env') });

const TEST_EMAIL = (process.env.TEST_EMAIL ?? '').trim().toLowerCase();
const EXPECTED_DATABASE = 'InvoiceStudio';
const EXPECTED_SCHEMA = 'public';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function assertSafeTarget(databaseUrl: string | undefined): void {
  if (!databaseUrl) {
    throw new Error('Database target is unavailable.');
  }

  let target: URL;
  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error('Database target is invalid.');
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
  } catch {
    throw new Error('Database target is invalid.');
  }

  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !LOCAL_HOSTS.has(target.hostname.toLowerCase()) ||
    (target.port !== '' && target.port !== '5432') ||
    databaseName !== EXPECTED_DATABASE
  ) {
    throw new Error('Refusing to inspect an unapproved database target.');
  }
}

async function main(): Promise<void> {
  if (!TEST_EMAIL) throw new Error('Set TEST_EMAIL to the local test account email.');
  if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error('Refusing to run in production.');
  }

  assertSafeTarget(process.env.DATABASE_URL);

  const prisma = new PrismaClient();
  try {
    await prisma.$connect();

    const [target] = await prisma.$queryRaw<
      Array<{ databaseName: string; schemaName: string }>
    >`SELECT current_database() AS "databaseName", current_schema() AS "schemaName"`;
    if (
      target?.databaseName !== EXPECTED_DATABASE ||
      target.schemaName !== EXPECTED_SCHEMA
    ) {
      throw new Error('Refusing to inspect an unapproved database target.');
    }

    const user = await prisma.user.findUnique({
      where: { email: TEST_EMAIL },
      select: {
        status: true,
        memberships: { select: { id: true }, take: 1 },
      },
    });

    console.log(`User found: ${user ? 'YES' : 'NO'}`);
    console.log(
      `User active: ${user?.status === UserStatus.ACTIVE ? 'YES' : 'NO'}`,
    );
    console.log(
      `Workspace membership exists: ${user?.memberships.length ? 'YES' : 'NO'}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error('Diagnostic failed; no account details were output.');
  process.exitCode = 1;
});
