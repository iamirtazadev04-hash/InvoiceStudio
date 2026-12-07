import { PrismaClient } from '@prisma/client';
import { config as loadEnv } from 'dotenv';
import * as argon2 from 'argon2';
import { resolve } from 'node:path';

loadEnv({ path: resolve(__dirname, '..', '.env'), quiet: true });

const TEST_EMAIL = (process.env.TEST_EMAIL ?? '').trim().toLowerCase();
const EXPECTED_DATABASE = 'InvoiceStudio';
const EXPECTED_SCHEMA = 'public';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function assertSafeTarget(databaseUrl: string | undefined): void {
  if (!databaseUrl) throw new Error();

  let target: URL;
  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error();
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
  } catch {
    throw new Error();
  }

  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !LOCAL_HOSTS.has(target.hostname.toLowerCase()) ||
    (target.port !== '' && target.port !== '5432') ||
    databaseName !== EXPECTED_DATABASE
  ) {
    throw new Error();
  }
}

async function main(): Promise<void> {
  if (!TEST_EMAIL) throw new Error('Set TEST_EMAIL to the local test account email.');
  if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error();
  }

  const password = process.env.TEST_PASSWORD_TO_VERIFY;
  if (!password) throw new Error();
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
      throw new Error();
    }

    const user = await prisma.user.findUnique({
      where: { email: TEST_EMAIL },
      select: { passwordHash: true },
    });
    const matches = user
      ? await argon2.verify(user.passwordHash, password)
      : false;

    console.log(`User found: ${user ? 'YES' : 'NO'}`);
    console.log(`Password verification: ${matches ? 'MATCH' : 'NO MATCH'}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error('Password verification diagnostic failed.');
  process.exitCode = 1;
});
